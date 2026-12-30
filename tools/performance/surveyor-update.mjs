import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {appendFileSync} from 'node:fs'
// Local test only. Expose the production update method without changing its inputs.
// Avoid presentation and readback inside the timed section.
const [prior,current,out]=process.argv.slice(2)
assert(prior&&current&&out,'Pass two served site roots and a new JSONL file')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try {
 const pages=[]
 for(const site of [prior,current]){
  const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/lab.js?*',async route=>{
   const res=await route.fetch()
   const source=await res.text()
   const body=source.replace('progress.value=3','window.auditDemo=demo;progress.value=3')
   assert.notEqual(body,source)
   await route.fulfill({response:res,body})
  })
  await page.goto(site.replace(/\/$/,'')+'/studies/lab/?study=walker',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('canvas.live',{timeout:45000})
  const client=await page.context().newCDPSession(page)
  pages.push({site,page,client,errors})
 }

 for(let i=-1;i<4;i++)for(let mode=0;mode<4;mode++){
  const pair=[]
  for(const {site,page,client,errors} of (i%2?[...pages].reverse():pages)){
   await client.send('HeapProfiler.collectGarbage')
   const data=await page.evaluate(mode=>{
    const result=new Float64Array(360*5)
    const start=performance.now()
    for(let j=0;j<360;j++){
     const t=j/20
     const s=auditDemo.update(t,1,mode,t)
     result.set([s.peak,s.sliding,s.here.x,s.here.yaw,s.base],5*j)
    }
    if(!result.every(Number.isFinite))throw Error('Nonfinite state')
    return {elapsed:performance.now()-start,result:[...result]}
   },mode)
   await client.send('HeapProfiler.collectGarbage')
   const {usedSize,backingStorageSize}=await client.send('Runtime.getHeapUsage')
   assert.deepEqual(errors,[])
   pair.push(data.result)
   const row={site,i,mode,elapsed:data.elapsed,usedSize,backingStorageSize}
   if(i>=0)appendFileSync(out,JSON.stringify(row)+'\n')
   console.log(i,mode,site,Math.round(row.elapsed),usedSize,backingStorageSize)
  }
  assert.deepEqual(pair[0],pair[1])
 }
}finally{await browser.close()}
