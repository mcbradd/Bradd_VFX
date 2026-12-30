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
  const body=source.replace(/(renderer\.(?:setPixelRatio\(|setDrawingBufferSize\(w,h,))capture\?.*\)/,(_,prefix)=>prefix+'1)')
  assert.notEqual(body,source)
  await route.fulfill({response:res,body})
 })
 await p.addInitScript(()=>{
  const raf=window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame=fn=>raf(t=>{
   if(!window.afterFrame||fn.name!=='frame')return fn(t)
   fn(t)
   const gl=document.querySelector('canvas').getContext('webgl2')
   const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
   if(width!==1920||height!==1080)throw Error('Incorrect drawing buffer')
   const buffer=new Uint8Array(width*height*4)
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
   if(gl.getError())throw Error('readPixels failure')
   const end=window.afterFrame;window.afterFrame=null
   crypto.subtle.digest('SHA-256',buffer).then(hash=>end(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')))
  })
 })
 await p.goto(root+'studies/lab/?study=smoke'+(name==='capture'?'&capture':''),{waitUntil:'domcontentloaded'})
 await p.waitForSelector('canvas.live',{timeout:45000})
 await p.addStyleTag({content:'#screen{width:1920px!important;height:1080px!important}'})
 await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 const traces=[]
 for(let i=0;i<=361;i++){
  const trace=await p.evaluate(frame=>new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('No live frame')),8000)
   const time=document.querySelector('#time')
   time.step='any'
   time.value=(frame%361)*100/24
   window.afterFrame=hash=>{clearTimeout(timer);resolve(hash)}
   time.dispatchEvent(new Event('input'))
  }),i)
  traces.push(trace)
  if([0,180,333,334,360].includes(i))await p.locator('canvas.live').screenshot({path:name+'-'+idx+'-'+i+'.png'})
 }
 fs.writeFileSync(name+'-'+idx+'.json',JSON.stringify(traces))
 console.log(name,idx,'unique',new Set(traces).size,'seam',traces[0]===traces.at(-1),'errors',errors)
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
