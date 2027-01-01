// Compare reference, real worker playback and worker failure on the same backend.
// node tools/performance/undertow-frames.mjs <reference Pages root> <candidate Pages root>
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const [reference,site]=process.argv.slice(2)
assert(reference&&site)
let expected
for(const trial of ['reference','workers','blocked']){
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu']})
 try{
   const p=await b.newPage({viewport:{width:1280,height:720}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   const root=trial==='reference'?reference:site
   const html=await (await p.request.get(root+'studies/')).text()
   const version=html.match(/stage\.js\?v=\d+/)[0]
   const map=html.match(/<script type="importmap">.+?<\/script>/)?.[0]||''
   await p.route(root+'studies/test-poses.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'+map+'<canvas width="1280" height="720"></canvas>'}))
   await p.goto(root+'studies/test-poses.html')
   const result=await p.evaluate(async({trial,version})=>{
     const responses=new Map(),workerErrors=[]
     let requests=0,recycled=0
     const Native=Worker
     window.Worker=class extends Native{
       constructor(url,opts){
         const stream=String(url).includes('pose-worker')
         if(stream){
           requests++
           if(trial==='blocked')throw Error('Workers disabled for comparison')
         }
         super(url,opts)
         if(stream)this.addEventListener('message',({data})=>{
           if(data.error){workerErrors.push(data);return}
           const record=responses.get(data.frame)||new Set()
           record.add(data.buffer.byteLength)
           responses.set(data.frame,record)
         })
       }
       postMessage(data,transfer){
         if(data?.buffer instanceof ArrayBuffer&&transfer?.length)recycled++
         return super.postMessage(data,transfer)
       }
     }
     const canvas=document.querySelector('canvas')
     const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})
     const {createStage}=await import('./'+version)
     const stage=createStage(canvas)
     if(!await stage.select(1))throw Error('Could not select Undertow')
     const raw=new Uint8Array(canvas.width*canvas.height*4),hashes=[]
     const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('')
     let hits=0
     async function draw(f,pass,active,free=false){
       const t=f/24
       if(trial!=='reference'&&free)await stage.preparePose?.(t)
       if(trial==='workers'&&free&&responses.get(((24*t%360)+360)%360)?.size!==2)
         throw Error('Missing fractional pose '+f+' / '+JSON.stringify([...responses.keys()]))
       stage.draw(t,.2,.17,pass,.65,{shot:active?t:-1,streamPoses:trial!=='reference'&&(active||free),yaw:active?0:.75,pitch:active?0:-.28,steering:.32,split:.62,amount:.65})
       gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,raw)
       if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('GPU read failed')
       hashes.push([f,pass,hex(await crypto.subtle.digest('SHA-256',raw))])
     }
     for(const start of [0,71,142,266,358]){
       responses.clear()
       await draw(start,0,true)
       for(let i=1;i<=5;i++){
         const f=(start+i)%360
         if(trial==='workers'){
           const end=performance.now()+5000
           while(responses.get(f)?.size!==2&&performance.now()<end)await new Promise(r=>setTimeout(r,10))
           if(responses.get(f)?.size!==2)throw Error('Missing exposure '+f+' / '+requests+' requests / '+workerErrors.length+' errors')
           hits++
         }
         await draw(f,i%5,true)
       }
       await draw(123.25,0,false)
       for(const f of [start+.1725,259.333,0,359.999])
         await draw(f,Math.floor(start/71)%5,false,true)
       await draw(123.25,0,false)
     }
     return {requests,recycled,hits,hashes}
   },{version,trial})
   const {hashes,...meta}=result
   assert.deepEqual(errors,[])
   if(trial==='workers')assert(meta.hits===25&&meta.recycled>0)
   if(trial==='blocked')assert.equal(meta.requests,2)
   const diffs=expected?hashes.filter((row,i)=>expected[i][2]!==row[2]):[]
   console.log(trial,meta,hashes.length,'views',diffs.length,'differences')
   assert.deepEqual(diffs,[])
   expected=hashes
 }finally{await b.close()}
}
