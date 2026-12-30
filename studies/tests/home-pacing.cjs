const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const site=process.env.PORTFOLIO||'http://127.0.0.1:8340/Bradd_VFX/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const hz of [60,90,120,144]){
 const p=await b.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/stage.js*',async r=>{
   const response=await r.fetch()
   const body=(await response.text()).replace('if(shot<0)return','if(shot<0)return;window.draws.push([t,controls.yaw,controls.pitch,canvas.width])')
   await r.fulfill({response,body})
 })
 await p.addInitScript(hz=>{
   const next=requestAnimationFrame
   window.draws=[]
   window.step=0
   window.requestAnimationFrame=fn=>next.call(window,now=>{
     if(fn.name!=='frame')return fn(now)
     if(!step)draws.length=0
     fn(1000+step*1000/hz)
     if(++step===2*hz){
       window.samples=draws.slice()
       document.querySelector('#play').click()
     }
   })
 },hz)
 await p.goto(site)
 await p.waitForFunction(()=>window.samples)
 const outcome=await p.evaluate(async()=>{
   const c=document.querySelector('#surface')
   c.setPointerCapture=()=>{}
   draws.length=0
   const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   for(const [type,x] of [['pointerdown',100],['pointermove',110],['pointermove',120],['pointermove',160],['pointerup',200]]){
     c.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,clientX:x,clientY:150}))
   }
   await wait()
   const result={count:samples.length,elapsed:(samples.at(-1)[0]-samples[0][0]+15)%15,burst:draws.length,yaw:draws.at(-1)?.[1]}
   draws.length=0
   await wait()
   result.idle=draws.length
   c.dispatchEvent(new MouseEvent('dblclick'))
   await wait()
   result.reset=draws.at(-1)?.[1]
   return result
 })
 console.log(hz,outcome,errors)
 {
   assert.equal(outcome.count,120)
   assert(Math.abs(outcome.elapsed-119/60)<.012)
   assert.equal(outcome.burst,1)
   assert.equal(outcome.yaw,.6)
   assert.equal(outcome.idle,0)
   assert.equal(outcome.reset,0)
   assert.deepEqual(errors,[])
 }
 await p.close()
 }
 }finally{await b.close()}
})()
