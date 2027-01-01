import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const root=process.argv[2]||'http://localhost:8414/Bradd_VFX/'
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 for(const [id,seconds] of [['water',14.7],['walker',3.4],['walker',14.7],['smoke',11.8]]){
  const p=await browser.newPage({reducedMotion:'reduce'})
  const errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await p.route('**/common.js*',()=>{})
  await p.goto(root+'studies/lab/?study='+id,{waitUntil:'commit'})
  await p.waitForFunction(()=>document.querySelector('#time')?.oninput)
  await p.evaluate(seconds=>{
   const t=document.querySelector('#time')
   t.value=seconds*100
   t.dispatchEvent(new Event('input'))
   const b=document.querySelector('#play')
   b.click();b.click();b.click()
  },seconds)
  await p.waitForFunction(()=>{const v=document.querySelector('video');return v.readyState>=2&&!v.paused},null,{timeout:12000})
  await p.waitForTimeout(300)
  const state=await p.evaluate(()=>{
   const v=document.querySelector('video')
   return {time:v.currentTime,paused:v.paused,clock:document.querySelector('#time').value/100}
  })
  console.log(id,seconds,state,errors)
  assert.equal(state.paused,false)
  assert.deepEqual(errors,[])
  assert(state.clock>=seconds-.02&&state.clock<seconds+2)
  await p.close()
 }
 for(const id of ['home','water','smoke']){
  const p=await browser.newPage()
  await p.route('**/common.js*',()=>{})
  await p.route('**/stage.js*',()=>{})
  await p.route('**/0.m4s',()=>{})
  await p.addInitScript(()=>{
   const timer=window.setTimeout
   window.setTimeout=(fn,ms,...args)=>timer(fn,ms===12000?800:ms,...args)
  })
  await p.goto(root+(id==='home'?'':'studies/lab/?study='+id),{waitUntil:'commit'})
  await p.waitForFunction(()=>{const v=document.querySelector('video');return v?.currentSrc.includes('.mp4')&&v.currentTime>.12},null,{timeout:8000})
  console.log(id,'native fallback after stalled segment')
  await p.close()
 }
}finally{await browser.close()}
