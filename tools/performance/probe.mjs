import {chromium} from 'playwright'
import fs from 'node:fs'
const [dir,root='https://mcbradd.github.io/Bradd_VFX/',count=1,...filter]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
for(let i=0;i<count;i++)for(const [name,path] of Object.entries({home:'',redline:'studies/?shot=redline',water:'studies/lab/?study=water',smoke:'studies/lab/?study=smoke',ashfall:'studies/?shot=ashfall',ashfallFree:'studies/#ashfall',walker:'studies/lab/?study=walker'})){
if(filter.length&&!filter.includes(name))continue
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
const p=await b.newPage({viewport:{width:1920,height:1080}})
const c=await p.context().newCDPSession(p)
await c.send('Network.enable');await c.send('Performance.enable')
let bytes=0,errors=[]
c.on('Network.dataReceived',x=>bytes+=x.encodedDataLength)
p.on('pageerror',e=>errors.push(String(e)))
await p.addInitScript(()=>{
new MutationObserver(()=>{if(!window.first&&document.querySelector('#surface.active,#studio.ready,canvas.live'))window.first=performance.now()}).observe(document,{subtree:true,attributes:true,attributeFilter:['class']})
document.addEventListener('playing',()=>window.motion??=performance.now(),true)
})
await p.goto(root+path,{waitUntil:'domcontentloaded'})
await p.waitForFunction(()=>window.first,null,{timeout:20000}).catch(()=>{errors.push('No interactive frame within 20 seconds');process.exitCode=1})
const metrics=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
const m=await metrics(),firstBytes=bytes
const data=await p.evaluate(()=>{const gl=document.querySelector('canvas.live,#surface.active,#film')?.getContext('webgl2');return {ready:window.first,motion:window.motion,renderer:gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL),title:document.title,ttfb:performance.getEntriesByType('navigation')[0].responseStart}})
await p.waitForTimeout(4000)
const end=await metrics()
let row={name,i,...data,firstBytes,bytes,taskMs:m.TaskDuration*1000,heap:end.JSHeapUsedSize,runMs:(end.TaskDuration-m.TaskDuration)*1000,errors}
console.log(JSON.stringify(row));fs.appendFileSync(dir+'/probe.jsonl',JSON.stringify(row)+'\n')
await p.screenshot({path:dir+'/'+name+i+'.png',timeout:6000})
} catch(e){console.error(e);process.exitCode=1}finally{await b.close()}
}
