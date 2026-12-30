// node tools/performance/tide-uploads.mjs <reference-root> <candidate-root> [report.json]
// Run against local Pages trees. Requires Express, Playwright and Chrome.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import express from 'express'
import {chromium} from 'playwright'

const [reference,candidate,output='tide-uploads.json']=process.argv.slice(2)
assert(reference&&candidate,'Pass the two Pages checkout roots')
const full=192*192*32*2
function serve(root){
 const server=express()
 server.use('/Bradd_VFX',express.static(resolve(root)))
 const listener=server.listen(0,'127.0.0.1')
 return new Promise(resolve=>listener.once('listening',()=>resolve(listener)))
}

// Observe real uploads and retain the WebGL texture bound at submission.
// The production renderer owns the texture and its state throughout.
function instrument(){
 const trace=window.__tide={uploads:[],storage:[],readbacks:0}
 const owners=new WeakMap()
 const proto=WebGL2RenderingContext.prototype
 for(const name of ['texImage3D','texSubImage3D','texStorage3D']){
  const original=proto[name]
  proto[name]=function(...args){
   const history=args[0]===this.TEXTURE_2D_ARRAY
   if(!history&&args[0]!==this.TEXTURE_3D)return original.apply(this,args)
   const storage=name==='texStorage3D',sub=name==='texSubImage3D'
   const [w,h,d]=args.slice(sub?5:3,sub?8:6)
   if(storage){
    if(!history&&args[2]===this.RG8)trace.storage.push([w,h,d])
    return original.apply(this,args)
   }
   const format=args[sub?8:7],type=args[sub?9:8],pixels=args[sub?10:9]
   if(history){
    if(format===this.RGBA&&type===this.UNSIGNED_BYTE&&w===128&&h===128&&pixels?.buffer){
     owners.set(pixels.buffer,this.getParameter(this.TEXTURE_BINDING_2D_ARRAY))
    }
    return original.apply(this,args)
   }
   if(format!==this.RG||type!==this.UNSIGNED_BYTE||!pixels)return original.apply(this,args)
   const texture=this.getParameter(this.TEXTURE_BINDING_3D)
   if(!texture)throw Error('Missing bound wetness texture')
   const origin=sub?args.slice(2,5):[0,0,0]
   if(args[1]!==0||[w,h,d].some((v,i)=>v<=0||origin[i]<0||origin[i]+v>[192,192,32][i])){
    throw Error('Invalid RG8 upload bounds')
   }
   const start=performance.now()
   const result=original.apply(this,args)
   trace.uploads.push({name,origin,size:[w,h,d],bytes:2*w*h*d,ms:performance.now()-start})
   owners.set(pixels.buffer,texture)
   return result
  }
 }
 trace.verify=(map,history=false)=>{
  const gl=trace.renderer.getContext(),data=map.image.data
  const texture=owners.get(data.buffer)
  if(!texture||!gl.isTexture(texture))throw Error('Missing live wetness texture')
  const fb=gl.createFramebuffer(),previous=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  const {width,height,depth}=map.image
  const channels=history?4:2
  const pixels=new Uint8Array(width*height*4)
  let mismatches=0
  try{
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb)
   for(let layer=0;layer<depth;layer++){
    gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,texture,0,layer)
    if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
     throw Error('Incomplete RG8 layer '+layer)
    }
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    const error=gl.getError()
    if(error!==gl.NO_ERROR)throw Error('Readback GL error '+error)
    for(let i=0,j=layer*width*height*channels;i<pixels.length;i+=4,j+=channels){
     for(let c=0;c<channels;c++)if(pixels[i+c]!==data[j+c]){
      if(!history)throw Error('Stale GPU spray at layer '+layer+' byte '+(j+c))
      mismatches++
     }
    }
   }
   if(!history)trace.readbacks++
   return mismatches
  }finally{
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous)
   gl.deleteFramebuffer(fb)
  }
 }
}

async function expose(page){
 await page.addInitScript(instrument)
 await page.route(/\/studies\/lab\/(water|wetness)\.js(?:\?|$)/,async route=>{
  const response=await route.fetch()
  const source=await response.text()
  const water=route.request().url().includes('/water.js')
  const anchor=water?'const wet=wetness(shore,flow,rollers,impact,spray,rain)':'export function wetness('
  assert.equal(source.split(anchor).length,2,'Update wetness instrumentation anchor')
  const body=water?source.replace(anchor,anchor+`
   Object.assign(window.__tide,{wet,renderer,advance:(t,g,k)=>wet.update(t,g,k,at=>seaState(at,g,k,reef,flow))})`)
   :source.replace(anchor,'window.__tide.make=splashes\n'+anchor)
  await route.fulfill({response,body})
 })
}

async function run(){
 const trace=window.__tide,{renderer,wet,advance}=trace
 const gl=renderer.getContext(),map=wet.uniforms.sprayMap.value
 const data=map.image.data
 if(!(data instanceof Uint8Array)||data.byteLength!==2359296||map.image.width!==192||
    map.image.height!==192||map.image.depth!==32)throw Error('Unexpected wetness volume')
 const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const pending=[],rows=[],controls=[],dry=[]
 let disjoint=0
 const digest=async array=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',array)),
  x=>x.toString(16).padStart(2,'0')).join('')
 function poll(){
  if(!ext||!pending.length)return
  if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
   disjoint+=pending.length
   for(const {query} of pending)gl.deleteQuery(query)
   pending.length=0
   return
  }
  while(pending.length&&gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)){
   const {query,row}=pending.shift()
   row.gpuNs=gl.getQueryParameter(query,gl.QUERY_RESULT)
   gl.deleteQuery(query)
  }
 }
 async function update(volume,texture,action,row,readback){
  const start=trace.uploads.length
  const begin=performance.now()
  action()
  const afterUpdate=performance.now()
  const query=ext?gl.createQuery():null
  if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
  const beforeFlush=performance.now()
  // Mirror the beauty flush, then consume any full upload through Three.
  // Actual paused draws below exercise the renderer's material binding path.
  volume.flush?.(renderer)
  renderer.initTexture(texture)
  const afterFlush=performance.now()
  if(query){
   gl.endQuery(ext.TIME_ELAPSED_EXT)
   pending.push({query,row})
  }
  row.updateMs=afterUpdate-begin
  row.flushMs=afterFlush-beforeFlush
  row.uploads=trace.uploads.slice(start)
  row.bytes=row.uploads.reduce((n,u)=>n+u.bytes,0)
  if(texture.image.data.byteLength!==2359296)throw Error('Changed volume size')
  if(readback)trace.verify(texture)
  row.readback=readback
  row.hash=await digest(texture.image.data)
  poll()
 }
 // All ticks are hashed. Read every layer at both ring boundaries and
 // representative sequential, rewound and changed-gain states.
 const probes=new Set([0,1,28,119,120,121,123,124,191,215])
 for(let mode=0;mode<4;mode++){
  for(let tick=0;tick<216;tick++){
   const elapsed=(tick+.1)/12
   const row={mode,tick,elapsed,gain:1}
   await update(wet,map,()=>advance(elapsed,1,mode),row,probes.has(tick))
   rows.push(row)
  }
  for(const gain of [.3,1.7,1])for(const elapsed of [18,7.9,.1,49.1,75.4,0]){
   const row={mode,elapsed,gain,seek:true}
   await update(wet,map,()=>advance(elapsed,gain,mode),row,true)
   rows.push(row)
  }
 }
 const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 const input=(id,v)=>{
  const element=document.getElementById(id)
  element.value=v
  element.dispatchEvent(new Event('input'))
 }
 const select=(id,index)=>document.querySelectorAll('#'+id+' button')[index].click()
 const control=async(pass,mode,seconds,gain)=>{
  const start=trace.uploads.length
  select('passes',pass)
  select('variants',mode)
  input('gain',gain*100)
  input('time',Math.round(seconds*100))
  await frame()
  if(document.querySelector('#play').getAttribute('aria-label')!=='Play')throw Error('Expected paused controls')
  const row={pass,mode,seconds,gain,uploads:trace.uploads.slice(start),hash:await digest(data)}
  if(pass!==1&&pass!==2)trace.verify(map)
  controls.push(row)
 }
 await control(0,2,2.4,1)
 await control(1,0,3.1,.3)
 await control(2,3,17.99,1.7)
 await control(0,3,17.99,1.7)
 await control(1,1,9.25,1)
 await control(2,2,10.5,1)
 await control(4,2,10.5,1)
 await control(3,2,10.5,1)
 await control(0,0,0,1)
 // Isolate a single hit and an empty history on a fresh production volume.
 const mist=trace.make()
 const hit={p:{x:0,y:.25,z:0},r:.14,amount:1,time:0}
 for(const [elapsed,hits] of [[0,[]],[0,[hit]],[2.4,[hit]],[9.9,[hit]],[10,[hit]],[10,[]]]){
  const row={elapsed,hits:hits.length}
  await update(mist,mist.map,()=>mist.draw([{hits}],elapsed),row,true)
  row.nonzero=mist.map.image.data.reduce((n,v)=>n+Number(v!==0),0)
  if((elapsed>=10||!hits.length)!==(row.nonzero===0))throw Error('Unexpected wetness after drying')
  dry.push(row)
 }
 mist.map.dispose()
 gl.flush()
 for(let i=0;pending.length&&i<90;i++){
  await new Promise(requestAnimationFrame)
  poll()
 }
 const unresolved=pending.length
 for(const {query} of pending)gl.deleteQuery(query)
 pending.length=0
 const restore=gl.getExtension('WEBGL_lose_context')
 let restored=false,historyRecovery=null
 if(restore){
  const canvas=renderer.domElement
  const event=name=>new Promise(resolve=>canvas.addEventListener(name,resolve,{once:true}))
  const history=wet.uniforms.historyMap.value
  if(trace.verify(history,true))throw Error('Stale history before context loss')
  // Leave a mix of previously uploaded layers and dirty layers. A full
  // mode reset would mask a partial upload into newly allocated storage.
  await control(1,0,.3,1)
  await control(2,0,.67,1)
  const pendingLayers=history.layerUpdates.size
  if(!pendingLayers||pendingLayers>=history.image.depth)throw Error('Expected a partial history update')
  const lost=event('webglcontextlost'),ready=event('webglcontextrestored')
  restore.loseContext()
  await lost
  await new Promise(resolve=>setTimeout(resolve,200))
  restore.restoreContext()
  await ready
  await frame()
  await control(0,0,.67,1)
  historyRecovery={pendingLayers,mismatches:trace.verify(history,true)}
  restored=true
 }
 return {rows,controls,dry,storage:trace.storage,readbacks:trace.readbacks,restored,historyRecovery,
  timer:!!ext,disjoint,unresolved,renderer:gl.getParameter(gl.RENDERER)}
}

function summarize(rows){
 const median=values=>{
  const sorted=values.slice().sort((a,b)=>a-b)
  return sorted.length?(sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2:null
 }
 const sequential=rows.filter(r=>!r.seek)
 return {ticks:sequential.length,seeks:rows.length-sequential.length,
  bytes:sequential.reduce((n,r)=>n+r.bytes,0),
  commands:sequential.reduce((n,r)=>n+r.uploads.length,0),
  updateMs:median(sequential.map(r=>r.updateMs)),
  flushMs:median(sequential.map(r=>r.flushMs)),
  gpuNs:median(sequential.filter(r=>r.gpuNs!==undefined).map(r=>r.gpuNs))}
}

const report={}
let browser,listener
try{
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 for(const name of ['reference','candidate']){
  listener=await serve(name==='reference'?reference:candidate)
  const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await expose(page)
  const url='http://127.0.0.1:'+listener.address().port+'/Bradd_VFX/studies/lab/?study=water'
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000})
  await page.waitForSelector('canvas.live',{timeout:60000})
  let timer
  try{
   report[name]=await Promise.race([page.evaluate(run),new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(new Error(name+' wetness run timed out')),180000)
   })])
  }finally{clearTimeout(timer)}
  await page.close()
  listener.close()
  listener=null
  assert.deepEqual(errors,[])
  const result=report[name]
  assert.equal(result.rows.length,936)
  assert.equal(result.rows.filter(r=>!r.seek).length,864)
  assert.equal(result.readbacks,40+72+5+6+Number(result.restored))
  if(name==='candidate'&&result.restored)assert.equal(result.historyRecovery.mismatches,0,'Full history restoration')
  console.log(name,'history recovery',result.historyRecovery)
  result.summary=summarize(result.rows)
  console.log(name,result.summary,'readbacks',result.readbacks,'disjoint',result.disjoint,'pending',result.unresolved)
  writeFileSync(output,JSON.stringify(report))
 }
 for(const key of ['rows','controls','dry']){
  const a=report.reference[key],b=report.candidate[key]
  assert.equal(a.length,b.length,key)
  for(const [i,row] of a.entries())assert.equal(row.hash,b[i].hash,key+' sample '+i)
 }
 assert.equal(report.reference.summary.bytes,full*864,'Reference transfer must include all 864 full uploads')
 assert.equal(report.reference.summary.commands,864)
 console.log('All CPU hashes and sampled GPU layers matched')
}finally{
 await browser?.close()
 listener?.close()
}
