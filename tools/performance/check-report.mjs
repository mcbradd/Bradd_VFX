import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
// node tools/performance/check-report.mjs <Pages root> <measured SHA> <screenshot directory>
const [root,rev,dir]=process.argv.slice(2)
assert(root && /^[a-f0-9]{7,40}$/.test(rev) && dir)
const b=await chromium.launch({channel:'chrome'})
try{
 fs.mkdirSync(dir,{recursive:true})
 for(const width of [1440,390,320,920,921]){
   const p=await b.newPage({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
   const url=root+'docs/perf-2027/'
   await p.goto(url)
   await p.waitForSelector('tbody tr')
   const all=width>920
   const display=await p.evaluate(async()=>{
     await document.fonts.ready
     return {width:innerWidth,scroll:document.documentElement.scrollWidth,title:document.querySelector('h1').innerText,count:document.querySelector('#count').innerText,rows:document.querySelectorAll('tbody tr').length,revision:JSON.parse(document.querySelector('#data').textContent).revision}
   })
   console.log(width,display)
   assert.equal(display.rows,27)
   assert.equal(display.revision,rev)
   assert(display.scroll<=display.width)
   await p.screenshot({path:dir+'/'+width+'.png'})
   assert.equal(await p.locator('thead th').count(),all?6:2)
   if(width===1440||width===390){
     await p.selectOption('#measure','fps')
     await p.locator('thead button').nth(1).click()
     const numbers=await p.locator('td:nth-child(2)').allTextContents()
     assert.deepEqual(numbers.map(Number),numbers.map(Number).sort((x,y)=>x-y))
     assert.equal(await p.locator('thead th').nth(1).getAttribute('aria-sort'),'ascending')
     await p.selectOption('#device','workstation')
     await p.selectOption('#run','delta')
     assert.equal(await p.locator('thead th').count(),2)
     assert.equal(await p.locator('tbody tr').count(),27)
     await p.screenshot({path:dir+'/'+width+'-delta.png'})
     for(const run of ['before','delta','after']){
       await p.selectOption('#run',run)
       for(const key of await p.locator('#measure option').evaluateAll(x=>x.map(o=>o.value))){
         await p.selectOption('#measure',key)
         assert(!/NaN|undefined/.test(await p.locator('tbody').innerText()))
       }
     }
     const file=await p.request.get(url+'measurements.csv')
     assert.equal(file.status(),200)
     assert.equal((await file.text()).trim().split('\n').length,136)
     const counts=await p.evaluate(()=>['.visit','td:first-child a:first-child'].map(q=>new Set([...document.querySelectorAll(q)].map(a=>a.href)).size))
     assert.deepEqual(counts,[27,23])
   }
   assert.deepEqual(errors,[])
   await p.close()
 }
}finally{await b.close()}
