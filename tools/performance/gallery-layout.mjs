import {chromium} from 'playwright'
import express from 'express'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {once} from 'node:events'

// From the audit workspace run node gallery-layout.mjs <before-root> <after-root> [--quick].
// Both checkouts must contain matching scene assets and packed gallery code.
assert(process.argv[2]&&process.argv[3])
const roots=process.argv.slice(2,4).map(dir=>resolve(dir))
const pages=roots.map(dir=>readFileSync(resolve(dir,'studies/index.html')))
const quick=process.argv.includes('--quick')
const cases=quick?['?shot=redline','?shot=ashfall']:['?shot=redline','?shot=ashfall','?shot=orrery','?shot=REDLINE','#redline','#ashfall','#orrery','#flux','?shot=flux','?shot=unknown','?shot=redline#ashfall']
const sizes=quick?[[1350,940]]:[[1350,940],[390,844],[844,390]]
const splits=quick?['stage']:['stage','poster','none']
const marker=Buffer.from('<div id="stage">')
const poster=Buffer.from("document.getElementById('stage').append(galleryEntry.poster)")
const logs=record=>console.log(JSON.stringify(record))
const servers=[]
let browser
try{
 const expired=[]
 for(const [index,bytes] of pages.entries()){
  const root=roots[index]
  const app=express()
  let painted
  app.get('/__painted',(req,res)=>{painted?.();res.end()})
  app.get('/Bradd_VFX/studies/',(req,res)=>{
   const target=req.get('x-split')
   res.type('html')
   if(target==='none')return res.end(bytes)
   const part=target==='stage'?marker:poster
   const found=bytes.indexOf(part)
   assert.notEqual(found,-1)
   const offset=found+part.length
   res.write(bytes.subarray(0,offset))
   if(target==='stage'){
    const timeout=setTimeout(()=>{expired.push(index);res.end(bytes.subarray(offset))},15000)
    painted=()=>{clearTimeout(timeout);painted=null;setTimeout(()=>res.end(bytes.subarray(offset)),900)}
   }else setTimeout(()=>res.end(bytes.subarray(offset)),900)
  })
  app.use('/Bradd_VFX',express.static(root))
  const server=app.listen(0,'127.0.0.1')
  await once(server,'listening')
  servers.push(server)
 }
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 for(const route of cases)for(const [width,height] of sizes)for(const split of splits){
  const rows=[]
  for(const [index,server] of servers.entries()){
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,
    reducedMotion:'reduce',extraHTTPHeaders:{'x-split':split}})
   const page=await context.newPage()
   const errors=[]
   const imageRequests=[]
   page.on('pageerror',error=>errors.push(error.message))
   page.on('request',request=>{
    const url=new URL(request.url())
    if(/-pass0(?:-\d+)?\.webp$/.test(url.pathname))imageRequests.push(url.pathname+url.search)
   })
   await page.addInitScript(()=>{
    const audit=window.clsAudit={samples:[],shifts:[],paints:[]}
    new PerformanceObserver(list=>{
     for(const item of list.getEntries()){
      if(item.hadRecentInput)continue
      audit.shifts.push({time:item.startTime,value:item.value,sources:item.sources.map(s=>({
       id:s.node?.id,previous:s.previousRect.toJSON(),current:s.currentRect.toJSON()
      }))})
     }
    }).observe({type:'layout-shift',buffered:true})
    new PerformanceObserver(list=>audit.paints.push(...list.getEntries().map(e=>[e.name,e.startTime]))).observe({type:'paint',buffered:true})
    const frame=()=>{
     const studio=document.querySelector('#studio')
     const stage=document.querySelector('#stage')
     if(stage){
      const {x,y,width,height}=stage.getBoundingClientRect()
      const state={box:[x,y,width,height],cinema:studio.classList.contains('cinema'),
       poster:!!document.querySelector('#poster'),parsing:document.readyState==='loading'}
      if(!audit.samples.length)fetch('/__painted').catch(()=>{})
      const prev=audit.samples.at(-1)
      if(!prev||JSON.stringify(prev.state)!==JSON.stringify(state))audit.samples.push({time:performance.now(),state})
     }
     requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
   })
   await page.goto('http://127.0.0.1:'+server.address().port+'/Bradd_VFX/studies/'+route,{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>document.querySelector('#studio.inactive')||
    (document.querySelector('#studio.ready')&&!document.querySelector('#studio.cinema #player[hidden]')),null,{timeout:60000})
   await page.waitForTimeout(350)
   const report=await page.evaluate(()=>{
    const rect=id=>{
     const {x,y,width,height}=document.getElementById(id).getBoundingClientRect()
     return [x,y,width,height]
    }
    const studio=document.getElementById('studio')
    const poster=document.getElementById('poster')
    const state={ready:studio.classList.contains('ready'),cinema:studio.classList.contains('cinema'),
     selected:document.querySelector('#strip [aria-current]')?.getAttribute('aria-label'),
     title:document.getElementById('title').textContent,
     poster:poster.dataset.source,source:new URL(poster.currentSrc).pathname,
     posterCount:document.querySelectorAll('#poster').length,
     stage:rect('stage'),image:rect('poster'),film:rect('film'),player:rect('player'),
     canvas:[document.getElementById('film').width,document.getElementById('film').height],
     transport:document.getElementById('transport').getAttribute('aria-label'),
     enabled:!document.getElementById('sequence').disabled}
    const shifts=window.clsAudit.shifts
    const cls=shifts.reduce((sum,row)=>sum+row.value,0)
    const stageCls=shifts.filter(row=>row.sources.some(s=>s.id==='stage')).reduce((sum,row)=>sum+row.value,0)
    return {...window.clsAudit,state,cls,stageCls}
   })
   const row={route,width,height,split,arm:index?'trial':'base',errors,imageRequests,...report}
   if(report.state.cinema){
    await page.locator('#roll').click({timeout:4000})
    await page.waitForFunction(()=>document.getElementById('roll').getAttribute('aria-label')?.includes('Pause'),null,{timeout:4000})
    await page.locator('#roll').click({timeout:4000})
   }
   assert.deepEqual(expired,[],'Stage paint barrier expired')
   logs(row)
   rows.push(row)
   await context.close()
   assert.deepEqual(errors,[])
  }
  const [base,trial]=rows
  assert.deepEqual(trial.errors,[])
  assert.deepEqual(base.errors,[])
  assert.equal(trial.state.ready,true,'Inactive preview cannot prove interactive parity')
  assert.deepEqual(trial.state,base.state)
  assert.equal(trial.state.posterCount,1)
  assert.deepEqual(trial.imageRequests.sort(),base.imageRequests.sort())
  assert.equal(trial.stageCls,0,'Stage layout shift')
  assert.ok(trial.cls<=base.cls+0.00001,'New layout shift')
  if(trial.state.cinema){
   assert.ok(trial.samples.length)
   assert.ok(trial.samples.every(sample=>sample.state.cinema),'Directed stage appeared before cinema class')
   assert.deepEqual(trial.samples[0].state.box,trial.state.stage)
   if(split==='stage'){
    assert.ok(base.samples.some(s=>s.state.parsing&&!s.state.cinema),'Baseline missed the parser boundary')
    assert.ok(trial.samples.some(s=>s.state.parsing&&s.state.cinema),'Candidate missed the parser boundary')
   }
  }
 }
}finally{
 await browser?.close()
 for(const server of servers)server.close()
}
