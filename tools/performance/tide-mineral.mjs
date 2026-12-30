import assert from 'node:assert/strict'
import {once} from 'node:events'
import fs from 'node:fs'
import express from 'express'
import {chromium} from 'playwright'

const [base,candidate]=process.argv.slice(2)
assert(base&&candidate,'Pass reference checkout and candidate checkout or overlay')
const names=['old','repeat','trial']
const app=express()
app.get('/',(_,res)=>res.send('<!doctype html><style>iframe{width:1920px;height:1200px;transform-origin:0 0;transform:scale(.30);position:absolute;top:0;border:0}</style>'+names.map((name,i)=>'<iframe style="left:'+i*600+'px" src="/'+name+'/studies/lab/?study=water"></iframe>').join('')))
for(const name of ['old','repeat'])app.use('/'+name,express.static(base))
for(const name of ['trial','Bradd_VFX'])app.use('/'+name,express.static(candidate),express.static(base))
const server=app.listen(0,'127.0.0.1')
await once(server,'listening')
const root='http://127.0.0.1:'+server.address().port+'/'
const output='tide-mineral.json'
const report={arms:{},pixels:[],fallback:{}}
const save=()=>fs.writeFileSync(output,JSON.stringify(report,null,2))
const raw='19651bb95d9163aba28f36d5267379a8370047016b72eac12709042864e102b9'

function replace(source,anchor,addition){
 assert.equal(source.split(anchor).length,2,anchor)
 return source.replace(anchor,addition)
}
function instrument(source,lab){
 if(!lab){
  const anchor='renderer.initTexture(map)'
  return replace(source,anchor,anchor+`
  if(map===grain){
   const gl=renderer.getContext()
   const handle=renderer.properties.get(grain).__webglTexture
   if(!handle||!gl.isTexture(handle))throw Error('Missing grain preupload')
   const sampler=Object.fromEntries(['format','type','colorSpace','wrapS','wrapT','magFilter','minFilter','anisotropy','flipY','generateMipmaps','premultiplyAlpha','unpackAlignment'].map(k=>[k,grain[k]]))
   const {width,height,data}=grain.image
   if(width!==768||height!==768)throw Error('Bad grain dimensions')
   const previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
   const fbo=gl.createFramebuffer()
   const levels=[]
   const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
   try{
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo)
    for(let level=0;level<=9;level++){
     const w=width>>level,h=height>>level
     gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,level)
     if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Invalid grain mip '+level)
     const pixels=new Uint8Array(w*h*4)
     gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
     if(gl.getError()||gl.isContextLost())throw Error('Grain read failed '+level)
     levels.push({level,w,h,pixels})
    }
   }finally{
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous)
    gl.deleteFramebuffer(fbo)
   }
   const image=levels[0].pixels
   const upright=new Uint8Array(image.length)
   for(let y=0;y<height;y++)upright.set(image.subarray(y*width*4,(y+1)*width*4),(height-1-y)*width*4)
   window.__grainProbe=(async()=>({
    sampler,source:grain.isDataTexture?'data':'image',raw:data?await digest(data):null,
    backing:data?.buffer.byteLength??null,upright:await digest(upright),
    levels:await Promise.all(levels.map(async({level,w,h,pixels})=>({level,w,h,sha256:await digest(pixels)})))
   }))()
  }`)
 }
 const resize=source.match(/renderer\.setDrawingBufferSize\(w,h,capture\?[^\r\n]+/)?.[0]
 assert(resize)
 source=replace(source,resize,'renderer.setDrawingBufferSize(w,h,1)')
 const anchor="get('reset').disabled=false"
 return replace(source,anchor,anchor+`
 window.__grainFrame=({elapsed,mode,level,yaw:azimuth,pitch:elevation,zoom:distance,view,wipe})=>{
  const gl=renderer.getContext()
  if(active||pending||document.hidden||id!=='water'||gl.isContextLost())throw Error('Expected paused Tide')
  time=elapsed%duration; laps=Math.floor(elapsed/duration)
  gain=level;variant=mode;pass=view
  yaw=azimuth;pitch=elevation;zoom=distance
  get('wipe').value=wipe
  dirty=true
  frame(performance.now())
  if(gl.drawingBufferWidth!==1920||gl.drawingBufferHeight!==1080||canvas.clientWidth!==1920||canvas.clientHeight!==1080)throw Error('Bad capture dimensions')
  const pixels=new Uint8Array(1920*1080*4)
  gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  if(gl.getError()||gl.isContextLost())throw Error('Frame read failed')
  return {pixels,sky:!!demo.sky}
 }`)
}

const poses=[]
for(const mode of [0,1,2,3]){
 for(const [i,elapsed] of [0,2.4,5.5,12.63,17.99,18,36.25,74.813].entries()){
  poses.push({mode,elapsed,level:[.3,1,1.7][i%3],view:0,wipe:50,yaw:.13+i*.79,pitch:[.48,.7,1.34][i%3],zoom:[.64,1,1.7][i%3]})
 }
 for(const view of [1,2,3,4,4,0])poses.push({mode,elapsed:12.63,level:1,view,wipe:poses.length%2?5:95,yaw:.13,pitch:.46,zoom:1})
}
const errors=[],requests=[]
async function setup(browser,variant){
 const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&!(variant==='missing'&&m.text().includes('404')))errors.push(m.text().slice(0,200))})
 page.on('request',r=>{if(/(?:grain|\.wasm)/.test(r.url()))requests.push(r.url())})
 if(variant==='no-wasm')await page.addInitScript(()=>{window.WebAssembly=undefined})
 if(variant==='cpu')await page.addInitScript(()=>Object.defineProperty(navigator,'hardwareConcurrency',{value:2}))
 if(variant==='constructor')await page.addInitScript(()=>{const W=window.Worker;window.Worker=class extends W{constructor(u,...rest){if(String(u).includes('mineral'))throw Error('Blocked');super(u,...rest)}}})
 if(variant==='corrupt')await page.route('**/mineral.js*',r=>r.fulfill({contentType:'text/javascript',body:'self.onmessage=()=>postMessage(new Uint8Array(768*768*4))'}))
 if(variant==='stall')await page.route('**/mineral.js*',r=>r.fulfill({contentType:'text/javascript',body:'self.onmessage=()=>{}'}))
 if(variant==='disabled')await page.addInitScript(()=>{window.Worker=undefined})
 if(variant==='missing')await page.route('**/*.wasm*',r=>r.fulfill({status:404,body:'missing'}))
 await page.route(/\/studies\/lab\/(lab|water)\.js(?:\?|$)/,async route=>{
  const res=await route.fetch()
  await route.fulfill({response:res,body:instrument(await res.text(),route.request().url().includes('/lab.js'))})
 })
 await page.goto(root+(variant?'trial/studies/lab/?study=water':''),{waitUntil:'domcontentloaded'})
 for(const frame of variant?[page.mainFrame()]:page.frames().slice(1)){
  await frame.waitForSelector('canvas.live',{timeout:90000})
  await frame.addStyleTag({content:'#screen,#screen canvas{width:1920px!important;height:1080px!important;max-width:none!important;max-height:none!important}'})
 }
 await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
 return page
}
let browser
try{
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 report.chrome=browser.version()
 const page=await setup(browser)
 const frames=page.frames().slice(1)
 assert.equal(frames.length,3)
 for(const [i,frame] of frames.entries())report.arms[names[i]]=await frame.evaluate(()=>window.__grainProbe)
 report.requests=requests.slice()
 save()
 const {old,repeat,trial}=report.arms
 assert.deepEqual(repeat,old)
 assert.equal(old.source,'image')
 assert.equal(trial.source,'data')
 assert.equal(trial.raw,raw)
 assert.equal(trial.backing,768*768*4)
 assert.equal(old.upright,raw)
 assert.equal(trial.upright,raw)
 assert.deepEqual(trial.sampler,old.sampler)
 assert.deepEqual(trial.levels,old.levels)
 assert.equal(trial.levels.length,10)
 assert.equal(requests.filter(x=>x.includes('/trial/')&&x.includes('grain.webp')).length,0)
 assert.deepEqual(errors,[])
 console.log('All 10 production preupload mips matched, including orientation and sampler state')
 for(const pose of poses){
  const row=await page.evaluate(async pose=>{
   await new Promise(requestAnimationFrame)
   const results=[...document.querySelectorAll('iframe')].map(f=>f.contentWindow.__grainFrame(pose))
   if(results.some(r=>r.sky!==results[0].sky))throw Error('Unequal horizon state')
   function diff(a,b){
    const x=new Uint32Array(a.buffer),y=new Uint32Array(b.buffer)
    let count=0,peak=0
    const examples=[]
    for(let i=0;i<x.length;i++)if(x[i]!==y[i]){
     count++
     if(examples.length<12)examples.push([i%1920,Math.floor(i/1920),x[i],y[i]])
     for(let k=i*4;k<i*4+4;k++)peak=Math.max(peak,Math.abs(a[k]-b[k]))
    }
    return {count,peak,examples}
   }
   return {pose,repeat:diff(results[0].pixels,results[1].pixels),trial:diff(results[0].pixels,results[2].pixels)}
  },pose)
  report.pixels.push(row)
  save()
 }
 await page.close()
 for(const variant of ['missing','disabled','no-wasm','cpu','constructor','corrupt','stall']){
  const start=requests.length
  const fallback=await setup(browser,variant)
  const probe=await fallback.evaluate(()=>window.__grainProbe)
  const hits=requests.slice(start)
  report.fallback[variant]={probe,hits}
  save()
  assert.deepEqual(probe,old)
  assert.equal(hits.filter(x=>x.includes('grain.webp')).length,1)
  if(variant==='missing')assert(hits.some(x=>x.includes('.wasm')))
  await fallback.close()
 }
 assert.deepEqual(errors,[])
 for(const k of ['repeat','trial']){
  const sum=report.pixels.reduce((n,v)=>n+v[k].count,0)
  const peak=Math.max(...report.pixels.map(v=>v[k].peak))
  console.log(k,report.pixels.length,'frames,',sum,'differing pixels, peak',peak)
 }
 assert(report.pixels.every(row=>row.trial.peak<=row.repeat.peak&&row.trial.count<=row.repeat.count),'Differences beyond unchanged repeat. Review tide-mineral.json')
}finally{
 report.errors=errors
 save()
 await browser?.close()
 server.close()
}
