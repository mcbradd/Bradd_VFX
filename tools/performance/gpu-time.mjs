import {chromium} from 'playwright'
import fs from 'node:fs'
const [dir,root,...only]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
const targets={home:'',redline:'studies/?shot=redline',water:'studies/lab/?study=water',smoke:'studies/lab/?study=smoke',ashfall:'studies/?shot=ashfall',ashfallFree:'studies/#ashfall',walker:'studies/lab/?study=walker'}
const films=['still-water','last-orders']
for(const name of films)if(only.includes(name))targets[name]='studies/'+name+'/'
for(const [name,path] of Object.entries(targets)){
 if(only.length&&!only.includes(name))continue
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu']})
 try{
 const page=await b.newPage({viewport:{width:1920,height:1080}})
 page.on('pageerror',e=>console.error(name,e.message))
 await page.addInitScript(()=>{
 let current=null,enabled=false,inside=false
 const native=window.requestAnimationFrame.bind(window),pending=[]
 const samples=window.results=[]
 window.discards=0
 function poll(){
  for(let i=pending.length-1;i>=0;i--){
   const {gl,ext,q,record}=pending[i]
   if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
    for(const item of pending)item.gl.deleteQuery(item.q)
    window.discards+=pending.length
    pending.length=0
    break
   }
   if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))continue
   record.ns=gl.getQueryParameter(q,gl.QUERY_RESULT)
   samples.push(record)
   gl.deleteQuery(q)
   pending.splice(i,1)
  }
 }
 window.requestAnimationFrame=function(cb){
  return native(t=>{
   if(!enabled)return cb(t)
   poll()
   inside=true
   try{return cb(t)}finally{
    inside=false
    if(current){
     current.gl.endQuery(current.ext.TIME_ELAPSED_EXT)
     pending.push(current)
     current=null
    }
   }
  })
 }
 for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
  const original=WebGL2RenderingContext.prototype[key]
  WebGL2RenderingContext.prototype[key]=function(...a){
   if(inside&&this.canvas instanceof HTMLCanvasElement&&this.canvas.matches('canvas.live,#surface,#film,[data-film] canvas')){
    if(!current){
     const ext=this.getExtension('EXT_disjoint_timer_query_webgl2')
     if(!ext)throw Error('Timing extension missing')
     const q=this.createQuery()
     this.beginQuery(ext.TIME_ELAPSED_EXT,q)
     current={gl:this,ext,q,record:{t:performance.now(),w:this.drawingBufferWidth,h:this.drawingBufferHeight,draws:0}}
    }
    current.record.draws++
   }
   return original.apply(this,a)
  }
 }
 window.sampleGPU=async duration=>{
  enabled=true
  await new Promise(r=>setTimeout(r,duration))
  enabled=false
  for(let i=0;i<60&&pending.length;i++){await new Promise(native);poll()}
  return {samples,discards:window.discards,pending:pending.length}
 }
 })
 await page.goto(root+path,{waitUntil:'domcontentloaded'})
 if(films.includes(name))await page.waitForFunction(()=>window.atelierPlayer?.state.ready,undefined,{timeout:45000})
 else await page.waitForSelector('#studio.ready,#surface.active,canvas.live',{timeout:45000})
 await page.waitForTimeout(600)
 const data=await page.evaluate(duration=>window.sampleGPU(duration),Number(process.env.SAMPLE_MS||19500))
 fs.writeFileSync(dir+'/'+name+'.json',JSON.stringify(data))
 if(!data.samples.length)throw Error('No timer samples')
 const ms=data.samples.map(s=>s.ns/1e6).sort((a,b)=>a-b)
 const mean=f=>data.samples.reduce((sum,item)=>sum+f(item),0)/ms.length
 console.log(name,ms.length,ms[Math.floor(ms.length*.5)],ms[Math.floor(ms.length*.95)],mean(x=>x.w*x.h),mean(x=>x.draws),data.discards,data.pending)
 }catch(e){console.error(name,e);process.exitCode=1}finally{await b.close()}
}
