import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const mode of ['reduce','small','desktop','no-worker']){
 const page=await browser.newPage({viewport:{width:mode==='small'?390:1920,height:1080},reducedMotion:mode==='reduce'?'reduce':'no-preference'})
 const hits=[],errors=[]
 page.on('request',r=>hits.push(r.url()))
 page.on('pageerror',e=>errors.push(e.message))
 if(mode==='no-worker')await page.addInitScript(()=>window.Worker=undefined)
 await page.goto(process.argv[2]+'studies/lab/?study=water',{waitUntil:'domcontentloaded'})
 await page.waitForSelector('canvas.live',{timeout:45000})
 const first=hits.filter(url=>url.endsWith('/0.m4s')).length
 console.log(mode,first,await page.evaluate(()=>performance.now()),errors)
 assert.equal(first,['reduce','small'].includes(mode)?0:1)
 assert.deepEqual(errors,[])
 assert.equal(hits.filter(url=>url.endsWith('/shore.png')).length,1)
 const fields=hits.map(url=>new URL(url).pathname.split('/').pop()).filter(name=>/^(reef|drift)-(fields-|delta)/.test(name))
 assert.deepEqual(fields.sort(),['drift-fields-c0c3666e15df.gz','reef-fields-a4e91d5150f5.gz'])
 console.log(mode,fields)
 await page.close()
 }
}finally{await browser.close()}
