import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
import express from 'express'
import assert from 'node:assert/strict'
const root=process.argv[2]||'.'
const app=express()
let mode,attempts,sent,native
app.use('/Bradd_VFX',(req,res,next)=>{
 if(req.path.endsWith('.mp4')&&req.path.includes('start'))native++
 if(!/^\/assets\/(start|water)[^/]+\/1\.m4s$/.test(req.path))return next()
 attempts++
 if(req.query.retry==='1'&&!['both','retryRelease'].includes(mode))return next()
 const data=readFileSync(root+req.path)
 res.writeHead(200,{'Content-Type':'video/iso.segment','Content-Length':data.length})
 let pos=0
 const tick=()=>{
  if(res.destroyed)return
  const n=Math.min(data.length-pos,65536)
  res.write(data.subarray(pos,pos+n))
  sent+=n;pos+=n
  if(pos===data.length)return res.end()
  if(mode==='slow')setTimeout(tick,800)
 }
 tick()
})
app.use('/Bradd_VFX',express.static(root))
const server=app.listen(0,'127.0.0.1')
const b=await chromium.launch({channel:'chrome'})
try{
 for(const [name,water] of [['stall',false],['slow',false],['pause',false],['handoff',false],['both',false],['stall',true],['pausedTimeout',false],['hiddenTimeout',false],['retryRelease',false]]){
  mode=name;attempts=sent=native=0
  const page=await b.newPage({viewport:{width:880,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/stage.js*',()=>{})
  await page.route('**/common.js*',()=>{})
  if(name.endsWith('Timeout'))await page.addInitScript(()=>{
   const timer=window.setTimeout
   window.setTimeout=(fn,ms,...args)=>timer(fn,ms===12000?1000:ms,...args)
  })
  const base='http://127.0.0.1:'+server.address().port+'/Bradd_VFX/'
  const pending=page.waitForResponse(r=>r.url().endsWith('/1.m4s'),{timeout:8000})
  await page.goto(base+(water?'studies/lab/?study=water':''),{waitUntil:'commit'})
  await pending
  const start=Date.now()
  if(name==='pause'){
   await page.evaluate(()=>document.querySelector('video').pause())
   await page.waitForTimeout(1850)
   assert.equal(attempts,1)
   await page.evaluate(()=>document.querySelector('video').play())
  }
  if(name.endsWith('Timeout')){
   await page.evaluate(hidden=>{
    const v=document.querySelector('video')
    if(hidden){
     Object.defineProperty(document,'hidden',{value:true,configurable:true})
     document.dispatchEvent(new Event('visibilitychange'))
    }else v.pause()
   },name==='hiddenTimeout')
   await page.waitForTimeout(1400)
   assert.equal(native,0)
   await page.evaluate(()=>{
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
    document.querySelector('video').play().catch(()=>{})
   })
  }
  if(name==='retryRelease')await page.waitForTimeout(1700)
  if(name==='handoff'||name==='retryRelease'){
   await page.evaluate(()=>{const v=document.querySelector('video');v.pause();v.releaseStream()})
   await page.waitForTimeout(1800)
  }else{
   await page.waitForFunction(()=>document.querySelector('video').currentTime>1.45,null,{timeout:18000})
  }
  console.log(name,water?'water':'home',attempts,sent,native,Date.now()-start,errors)
  assert.deepEqual(errors,[])
  assert.equal(attempts,(name.endsWith('Timeout')||['handoff','slow'].includes(name))?1:2)
  if(name==='both'||name.endsWith('Timeout'))assert(native>0)
  else assert.equal(native,0)
  await page.close()
 }
}finally{await b.close();server.close()}
