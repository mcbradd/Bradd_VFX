// Run from the Pages checkout. Supply a served root with its trailing slash.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {stageSpace,blocking,smooth} from '../../studies/ashfall/stage-space.js'
const [site]=process.argv.slice(2)
assert(site?.endsWith('/'))
function camera(frame,phase=0,yaw=0,pitch=0){
 return stageSpace({frame,cameraFrame:frame+phase,yaw,pitch})
}
function eye(s){
 const c=Math.cos(s.pitch)
 const ray=[-Math.sin(s.yaw)*c,Math.sin(s.pitch),Math.cos(s.yaw)*c]
 return s.focus.map((v,i)=>v-s.anchor[i]-s.distance*ray[i])
}
const start=camera(0),wide=camera(159)
assert(start.distance<3&&wide.distance>6)
let last=start.distance
const cues=[[111,11],[181,9],[193,5],[331,8]]
for(let f=0;f<=360;f++){
 const {l,r}=blocking(f)
 for(const phase of [0,.25,.5,.75]){
   const state=camera(f,phase)
   assert(state.distance>=last&&state.distance-last<.011)
   if(f+phase<=14)assert.equal(state.distance,start.distance)
   else if(f+phase<=159)assert(state.distance>last)
   else assert.equal(state.distance,wide.distance)
   last=state.distance
   assert.deepEqual(state.boots,[l[0],l[2],r[0],r[2]])
   const unshaken={...state,focus:[0,0,state.distance],
     yaw:.36-.386*smooth(14,144,f+phase),
     pitch:.012-.172*smooth(54,150,f+phase)}
   assert(eye(state).every((x,i)=>Math.abs(x-eye(unshaken)[i])<1e-9))
   const delta=Math.hypot(state.yaw-unshaken.yaw,state.pitch-unshaken.pitch)
   if(!cues.some(([t,n])=>f>=t&&f<t+n))assert(delta<1e-9)
   if(cues.some(([t])=>f===t)&&!phase)assert(delta>.001&&delta<.01)
 }
 for(const yaw of [1.7,-1.8])assert.equal(camera(f,0,yaw,.2).yaw,yaw)
}
console.log('361 ticks, one continuous pullback and a wide hold, four impact cues, orbit available')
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
   let origin,pending=false,frame,distance,focus,yaw,pitch
   proto.getUniformLocation=function(program,name){
     const location=lookup.apply(this,arguments)
     if(location&&this.canvas.id==='film')locations.set(location,name)
     return location
   }
   proto.uniform1f=function(location,value){
     if(locations.get(location)==='frame')frame=value
     if(locations.get(location)==='distanceToTarget')distance=value
     if(locations.get(location)==='yaw')yaw=value
     if(locations.get(location)==='pitch')pitch=value
     return num.apply(this,arguments)
   }
   proto.uniform3fv=function(location,value){
     if(locations.get(location)==='focus')focus=Array.from(value)
     if(locations.get(location)==='anchor'){
       origin=Array.from(value)
       if(!pending){
         pending=true
         queueMicrotask(()=>{
           pending=false
           if(document.querySelector('#studio.ready'))log.rows.push({frame,origin,distance,focus,yaw,pitch})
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
   function check(row){
     assert(Number.isInteger(row.frame)&&row.frame>=0&&row.frame<=360)
     const lo=camera(row.frame),hi=camera(row.frame,1)
     assert(row.distance>=lo.distance-1e-8&&row.distance<=hi.distance+1e-8)
     assert.equal(row.origin[2],row.distance)
     if(row.frame>=159){
       assert.deepEqual(row.origin,wide.anchor)
       assert(eye({...row,anchor:row.origin}).every((v,i)=>Math.abs(v-eye(wide)[i])<1e-6))
     }
   }
   rows.forEach(check)
   assert(new Set(rows.map(r=>r.frame)).size>10)
   if(shot){
     for(const frame of [0,68,110,111,158,181,193,213,254,305,331,360]){
       const result=await page.evaluate(async frame=>{
         const seek=document.querySelector('#seek')
         ashProbe.rows=[]
         seek.value=frame
         seek.dispatchEvent(new Event('input'))
         await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
         return ashProbe.rows.at(-1)
       },frame)
       assert.equal(result?.frame,frame)
       check(result)
       assert(Math.abs(result.yaw-camera(frame).yaw)<1e-8)
       assert(Math.abs(result.distance-camera(frame).distance)<1e-8)
     }
   }
   assert.deepEqual(errors,[])
   console.log({shot,slow,count:rows.length,wide:wide.distance})
 }finally{await page.close()}
}
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu']})
try{
 await test(browser,true,false)
 await test(browser,false,false)
 await test(browser,true,true)
}finally{await browser.close()}
