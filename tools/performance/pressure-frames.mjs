import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [name='normal',...urls]=process.argv.slice(2)
assert(['normal','capture'].includes(name)&&urls.length===2,'Pass normal or capture and two site roots')
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
let base
for(const [idx,root] of urls.entries()){
 const p=await b.newPage({viewport:{width:1920,height:1200},reducedMotion:'reduce',deviceScaleFactor:1})
 const errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 await p.route('**/lab.js?*',async route=>{
  const res=await route.fetch(),source=await res.text()
  let body=source.replace(/(renderer\.(?:setPixelRatio\(|setDrawingBufferSize\(w,h,))capture\?.*\)/,(_,prefix)=>prefix+'1)')
  assert.notEqual(body,source)
  const marker='}else render(pass)'
  assert.equal(body.split(marker).length,2)
  // Capture inside the actual draw branch. An idle animation callback is
  // not evidence that the seek reached the drawing buffer.
  body=body.replace(marker,marker+'\n window.inspectPressure(time,renderer)')
  await route.fulfill({response:res,body})
 })
 await p.addInitScript(()=>{
  window.drawCount=0
  window.inspectPressure=(time,renderer)=>{
   window.drawCount++
   const request=window.afterFrame
   if(!request)return
   if(Math.abs(time-request.seconds)>1e-7||window.drawCount<=request.before)
    throw Error('Readback does not match requested time or draw')
   if(renderer.getRenderTarget()!==null||renderer.info.render.calls<1)
    throw Error('No completed final render')
   const gl=renderer.getContext()
   const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
   if(width!==1920||height!==1080)throw Error('Incorrect drawing buffer')
   const buffer=new Uint8Array(width*height*4)
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
   if(gl.getError())throw Error('readPixels failure')
   const end=request.resolve
   window.afterFrame=null
   if(time===0||time===15){
    if(!window["first"+time])window["first"+time]=buffer
    else{
     const ref=window["first"+time]
     let count=0,peak=0,first=-1
     for(let j=0;j<buffer.length;j++){
      if(ref[j]===buffer[j])continue
      if(first<0)first=j
      count++
      peak=Math.max(peak,Math.abs(buffer[j]-ref[j]))
     }
     if(count)window.repeatErrors.push({time,draw:window.drawCount,count,peak,first})
    }
   }
   crypto.subtle.digest('SHA-256',buffer).then(hash=>end(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')))
  }
  window.repeatErrors=[]
 })
 await p.goto(root+'studies/lab/?study=smoke'+(name==='capture'?'&capture':''),{waitUntil:'domcontentloaded'})
 await p.waitForSelector('canvas.live',{timeout:45000})
 await p.addStyleTag({content:'#screen{width:1920px!important;height:1080px!important}'})
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const traces=[]
 const steps=Array.from({length:362},(_,i)=>i%361)
 for(let n=0;n<12;n++)steps.push(360,0,0)
 for(const [i,step] of steps.entries()){
  const trace=await p.evaluate(frame=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('No live frame')),8000)
   const time=document.querySelector('#time')
   time.step='any'
   time.value=(frame%361)*100/24
   window.afterFrame={seconds:frame/24,before:window.drawCount,resolve:hash=>{clearTimeout(timer);resolve(hash)}}
   time.dispatchEvent(new Event('input'))
  }),step)
  traces.push(trace)
  if([0,180,333,334,360].includes(i))await p.locator('canvas.live').screenshot({path:name+'-'+idx+'-'+i+'.png'})
 }
 fs.writeFileSync(name+'-'+idx+'.json',JSON.stringify(traces))
 console.log(name,idx,'unique',new Set(traces).size,'seam',traces[0]===traces.at(-1),'errors',errors)
 const repeatErrors=await p.evaluate(()=>window.repeatErrors)
 console.log('zero redraws',steps.filter(t=>t===0).length-1,'differences',repeatErrors)
 if(repeatErrors.length||traces.some((h,i)=>h!==traces[steps[i]]))process.exitCode=1
 assert(new Set(traces).size>=350)
 assert.deepEqual(errors,[])
 if(base){
  const mismatches=traces.filter((x,i)=>x!==base[i]).length
  console.log('mismatches',mismatches)
  if(mismatches)process.exitCode=1
 }
 else base=traces
 await p.close()
}
}finally{await b.close()}
