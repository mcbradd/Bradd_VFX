import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const [base,out]=process.argv.slice(2)
assert(base&&out)
mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu']})
try{
for(const name of ['water','walker','smoke','engine']){
 const p=await b.newPage({viewport:{width:3840,height:2160},reducedMotion:'no-preference'})
 await p.route('**/common.js*',()=>{})
 await p.goto(base+'studies/lab/?study='+name,{waitUntil:'commit'})
 await p.waitForFunction(()=>document.getElementById('preview')?.currentTime>.38)
 await p.evaluate(()=>document.getElementById('preview').pause())
 assert.equal(await p.locator('#preview').evaluate(v=>getComputedStyle(v).filter),'opacity(1)')
 await p.addStyleTag({content:'#screen>*:not(#preview){visibility:hidden!important}'})
 const img=p.locator('#preview')
 const captures=[]
 for(const value of ['none','','none']){
  await p.evaluate(async value=>{
    document.getElementById('preview').style.filter=value
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  },value)
  const t=await img.evaluate(v=>v.currentTime)
  const png=await img.screenshot({path:out+'/video-'+name+'-'+captures.length+'.png'})
  captures.push({t,frame:PNG.sync.read(png)})
 }
 for(const {t,frame} of captures.slice(1)){
  const a=captures[0].frame.data,bytes=frame.data
  assert.equal(a.length,bytes.length)
  let max=0,changed=0,total=0
  for(let i=0;i<a.length;i++){
    const d=Math.abs(a[i]-bytes[i])
    max=Math.max(d,max);changed+=+(d!==0);total+=d
  }
  console.log(name,captures[0].t,t,changed,max,total/bytes.length)
  assert.equal(t,captures[0].t,'Reference time changed')
  assert.equal(changed,0,'Preview pixel difference in '+name)
 }
 await p.close()
}
}finally{await b.close()}
