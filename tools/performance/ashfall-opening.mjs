// Exercise only transport behavior. The player and audio decoder run normally.
// Hold the stage selection to verify request order without relying on GPU speed.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const [root]=process.argv.slice(2)
assert(root?.endsWith('/'))
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 for(const trial of ['handoff','muted','reduced','data','free','blocked','late','failure','exit','switch','renderer','corrupt','missing']){
  const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:trial==='reduced'?'reduce':'no-preference'})
  try{
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.addInitScript(mode=>{
     if(mode==='muted')localStorage.setItem('Bradd_VFX.muted','true')
     if(mode==='data')Object.defineProperty(navigator.connection,'saveData',{get:()=>true})
     window.sounds={starts:[],requests:0,aborted:0,decoded:0,wav:0}
     const start=AudioBufferSourceNode.prototype.start,decode=AudioContext.prototype.decodeAudioData,resume=AudioContext.prototype.resume
     AudioBufferSourceNode.prototype.start=function(t,s){
       sounds.starts.push([this.buffer.length,s,this.loop,this.buffer.sampleRate])
       return start.apply(this,arguments)
     }
     AudioContext.prototype.decodeAudioData=function(...args){sounds.decoded++;return decode.apply(this,args)}
     let denied=mode==='blocked'
     AudioContext.prototype.resume=function(...args){
       if(denied){denied=false;return new Promise(()=>{})}
       return resume.apply(this,args)
     }
     const request=window.fetch
     window.fetch=async(url,opts)=>{
       if(String(url).includes('ashfall.wav?'))sounds.wav++
       if(String(url).includes('ashfall.wgp?')){
         sounds.requests++
         opts.signal.addEventListener('abort',()=>{if(!window.settled)sounds.aborted++})
         if(['late','exit','switch','renderer'].includes(mode)){
           await new Promise((resolve,reject)=>{
             window.releasePacket=resolve
             opts.signal.addEventListener('abort',()=>reject(new DOMException('Cancelled','AbortError')))
           })
         }
         if(mode==='corrupt')return new Response(new Uint8Array([1,9,2]))
         if(mode==='missing')return new Response('',{status:404})
         if(mode==='failure'&&sounds.requests===1)throw Error('Interrupted')
         const response=await request(url,opts)
         window.settled=true
         return response
       }
       return request(url,opts)
     }
   },trial)
   await p.route('**/studies/stage.js?*',r=>r.fulfill({contentType:'text/javascript',body:
     'export function loadScene(){}; export function createStage(){return {select:(i,options)=>i!==0?true:new Promise((resolve,reject)=>{window.loaded=options.onAssetsReady;window.enter=()=>resolve(true);window.fail=()=>reject(Error("No renderer"))}),draw(){}}}'}))
   await p.goto(root+'studies/'+(trial==='free'?'#ashfall':'?shot=ashfall'),{waitUntil:'domcontentloaded'})
   await p.waitForFunction(()=>window.enter!=null)
   const suppressed=['muted','reduced','data','free'].includes(trial)
   const stats=()=>p.evaluate(()=>window.sounds)
   assert.equal((await stats()).requests,0,trial)
   await p.evaluate(()=>window.loaded())
   const before=await stats()
   assert.equal(before.requests,suppressed?0:1,trial)
   assert.equal(before.decoded,0)
   assert.deepEqual(before.starts,[])
   if(trial==='renderer'||trial==='exit'||trial==='switch'){
     if(trial==='renderer')await p.evaluate(()=>window.fail())
     if(trial==='exit')await p.locator('#exit').click()
     if(trial==='switch')await p.locator('#strip button:not([aria-current])').first().evaluate(el=>el.click())
     await p.waitForFunction(()=>sounds.aborted===1)
     assert.deepEqual((await stats()).starts,[])
   }else{
     await p.evaluate(()=>window.enter())
     if(['muted','reduced','free'].includes(trial)){
       await p.waitForTimeout(300)
       assert.deepEqual(await stats(),before)
     }else{
       if(trial==='blocked'){
         await p.waitForFunction(()=>document.querySelector('#sound').textContent==='Play sound')
         assert.deepEqual((await stats()).starts,[])
         await p.locator('#sound').click()
       }
       if(trial==='late'){
         await p.waitForFunction(()=>Number(document.querySelector('#seek').value)>6)
         await p.evaluate(()=>window.releasePacket())
       }
       await p.waitForFunction(()=>window.sounds.starts.length,{},{timeout:8000})
       const s=await stats()
       assert.equal(s.starts.length,1)
       assert.equal(s.decoded,1)
       assert.equal(s.starts[0][0],481333)
       assert.equal(s.starts[0][2],true)
       assert.equal(s.starts[0][3],32000)
       if(trial==='late')assert(s.starts[0][1]>.2)
       if(trial==='handoff')assert.equal(s.starts[0][1],0)
       if(!['blocked','failure'].includes(trial))assert.equal(s.requests,1)
       if(['corrupt','missing','failure'].includes(trial))assert.equal(s.wav,1)
     }
   }
   assert.deepEqual(errors,[])
   console.log(trial,'passed')
  }finally{await p.close()}
 }
}finally{await browser.close()}
