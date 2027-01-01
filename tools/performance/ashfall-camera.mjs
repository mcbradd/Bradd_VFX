// Run from the Pages checkout. Supply a served root with its trailing slash.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'
import {stageSpace} from '../../studies/ashfall/stage-space.js'
const [site]=process.argv.slice(2)
assert(site?.endsWith('/'))
const source=execFileSync('git',['show','a180a17:studies/ashfall/stage-space.js'])
const {stageSpace:previous}=await import('data:text/javascript;base64,'+source.toString('base64'))
function camera(frame,lens=frame,yaw=0,pitch=0){
 const t=Math.min(1,Math.max(0,(lens-36)/86))
 return {frame,pivot:1.59+2.32*t*t*(3-2*t),yaw,pitch}
}
for(let f=0;f<=360;f++){
 for(const [yaw,pitch] of [[0,0],[1.7,.8],[-1.8,-.4]]){
   const reference=previous(camera(f,f,yaw,pitch))
   assert.deepEqual(stageSpace(camera(f,f,yaw,pitch)),reference)
   for(const phase of [0,.25,.5,.75]){
     const time=Math.min(360,f+phase)
     const state=stageSpace({...camera(f,time,yaw,pitch),cameraFrame:time})
     assert.deepEqual(state.anchor,previous(camera(time,time,yaw,pitch)).anchor)
     assert.deepEqual(state.boots,reference.boots)
     assert.equal(state.frame,f)
     if(!phase)assert.deepEqual(state,{...reference,cameraFrame:f})
   }
 }
}
console.log('361 ticks at three angles and four camera phases matched the spline and held foot contacts')

async function test(browser,shot,slow){
 const page=await browser.newPage({viewport:{width:960,height:640},reducedMotion:'no-preference'})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(/INVALID_|Shader Error|Using the still edition/.test(m.text()))errors.push(m.text().slice(0,200))})
 await page.addInitScript(()=>{
   const proto=WebGL2RenderingContext.prototype
   const lookup=proto.getUniformLocation,vec=proto.uniform3fv,num=proto.uniform1f
   const locations=new WeakMap()
   const log=window.ashProbe={rows:[],delay:false}
   let origin,pending=false,frame
   proto.getUniformLocation=function(program,name){
     const location=lookup.apply(this,arguments)
     if(location&&this.canvas.id==='film')locations.set(location,name)
     return location
   }
   proto.uniform1f=function(location,value){
     if(locations.get(location)==='frame')frame=value
     return num.apply(this,arguments)
   }
   proto.uniform3fv=function(location,value){
     if(locations.get(location)==='anchor'){
       origin=Array.from(value)
       if(!pending){
         pending=true
         queueMicrotask(()=>{
           pending=false
           if(document.querySelector('#studio.ready'))log.rows.push({frame,origin})
         })
       }
     }
     return vec.apply(this,arguments)
   }
   const raf=window.requestAnimationFrame.bind(window)
   // The pressure test delays only the gallery loop, after the scene
   // is ready. Leave browser time and the audio sample clock intact.
   window.requestAnimationFrame=fn=>raf(t=>{
     if(log.delay&&fn.name==='loop')setTimeout(()=>fn(performance.now()),29)
     else fn(t)
   })
 })
 try{
   await page.goto(site+'studies/'+(shot?'?shot=ashfall':'#ashfall'),{waitUntil:'commit'})
   await page.waitForSelector('#studio.ready',{timeout:60000})
   await page.waitForFunction(()=>ashProbe.rows.length>12,null,{timeout:15000})
   await page.evaluate(slow=>{ashProbe.delay=slow;ashProbe.rows=[]},slow)
   if(slow){
     await page.waitForTimeout(2400)
     await page.evaluate(()=>{ashProbe.delay=false;ashProbe.rows=[]})
   }
   await page.waitForFunction(()=>ashProbe.rows.length>=48,null,{timeout:15000})
   const rows=await page.evaluate(()=>ashProbe.rows)
   let moves=0,intermediate=0
   for(const [i,{frame,origin}] of rows.entries()){
     assert(Number.isInteger(frame)&&frame>=0&&frame<=360)
     const exact=previous(camera(frame)).anchor
     if(origin.some((v,k)=>Math.abs(v-exact[k])>1e-9))intermediate++
     if(rows[i-1]?.frame===frame&&origin.some((v,k)=>v!==rows[i-1].origin[k]))moves++
   }
   if(slow)assert.equal(intermediate,0,'pressure fallback failed')
   else assert(moves>4&&intermediate>10,'No continuous camera motion between ticks')
   if(shot){
     for(const frame of [0,77,181,232,360,111]){
       const result=await page.evaluate(async frame=>{
         const seek=document.querySelector('#seek')
         ashProbe.rows=[]
         seek.value=frame
         seek.dispatchEvent(new Event('input'))
         await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
         return ashProbe.rows.at(-1)
       },frame)
       assert.equal(result?.frame,frame)
       assert.deepEqual(result.origin,previous(camera(frame)).anchor)
     }
   }
   assert.deepEqual(errors,[])
   console.log({shot,slow,count:rows.length,intermediate,moves})
 }finally{await page.close()}
}
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu']})
try{
 await test(browser,true,false)
 await test(browser,false,false)
 await test(browser,true,true)
}finally{await browser.close()}
