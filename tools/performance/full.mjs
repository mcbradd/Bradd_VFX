import {chromium} from 'playwright'
import fs from 'node:fs'
const [dir,base,candidate,...filter]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
for(const [name,path] of Object.entries({home:'',redline:'studies/?shot=redline',water:'studies/lab/?study=water',smoke:'studies/lab/?study=smoke',ashfall:'studies/?shot=ashfall',ashfallFree:'studies/#ashfall',walker:'studies/lab/?study=walker'})){
 if(filter.length&&!filter.includes(name))continue
 for(const [version,root] of Object.entries({base,candidate})){
 const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
 const p=await b.newPage({viewport:{width:1920,height:1080}})
 let bytes=0,errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const c=await p.context().newCDPSession(p)
 await c.send('Network.enable');await c.send('Performance.enable')
 c.on('Network.dataReceived',e=>bytes+=e.encodedDataLength)
 await p.addInitScript(()=>{
 let state=null,prev=0,draws=0,vertices=0
 const proto=WebGL2RenderingContext.prototype
 for(const fn of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
 const draw=proto[fn]
 proto[fn]=function(...args){
 if(this.canvas===state){
 draws++
 vertices+=args[fn.includes('Arrays')?2:1]*(fn.includes('Instanced')?args.at(-1):1)
 }
 return draw.apply(this,args)
 }
 }
 window.begin=()=>{
 state=document.querySelector('canvas.live,#film,#surface')
 const samples=window.samples=[]
 const tick=t=>{
 if(prev&&draws)samples.push([t-prev,state.width,state.height,draws,vertices])
 if(draws)prev=t
 draws=vertices=0
 requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
 }
 })
 await p.goto(root+path,{waitUntil:'domcontentloaded'})
 await p.waitForSelector('canvas.live,#studio.ready,#surface.active',{timeout:45000})
 await p.waitForTimeout(500)
 const perf=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
 const before=await perf(),first=bytes
 await p.evaluate(()=>begin())
 await p.waitForTimeout(19500)
 const after=await perf()
 const frames=await p.evaluate(()=>window.samples)
 const n=frames.length
 if(!n)throw Error('No rendered frames')
 fs.writeFileSync(dir+'/'+name+'-'+version+'.json',JSON.stringify(frames))
 const times=frames.map(f=>f[0]).sort((a,b)=>a-b)
 const mean=f=>Math.round(frames.reduce((s,row)=>s+f(row),0)/n)
 const row={name,version,n,interval50:times[Math.floor(n*.5)],interval95:times[Math.floor(n*.95)],pixels:mean(f=>f[1]*f[2]),draws:mean(f=>f[3]),vertices:mean(f=>f[4]),taskPerFrame:(after.TaskDuration-before.TaskDuration)*1000/n,bytes,late:bytes-first,errors}
 console.log(JSON.stringify(row))
 fs.appendFileSync(dir+'/summary.jsonl',JSON.stringify(row)+'\n')
 }catch(e){console.error(name,version,e)}finally{await b.close()}
 }
}
