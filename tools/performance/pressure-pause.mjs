import {chromium} from 'playwright'
import assert from 'node:assert/strict'
// Repeatedly freeze the native media clock while 3D preparation is held.
const root=process.argv[2]
assert(root,'Pass a site root URL')
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{

 const page=await b.newPage()
 let held=false
 await page.route('**/common.js*',()=>{held=true})
 await page.goto(root.replace(/\/$/,'')+'/studies/lab/?study=smoke',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>document.querySelector('video').currentTime>.1)

 const samples=await page.evaluate(async()=>{
   const v=document.querySelector('video'),t=document.querySelector('#time'),btn=document.querySelector('#play'),out=[]
   for(let i=0;i<64;i++){
     await new Promise(r=>setTimeout(r,39+i%12))
     btn.click()
     await new Promise(r=>setTimeout(r,16))
     out.push([v.paused,Math.round(v.currentTime*100),Number(t.value),v.readyState])
     if(i<63)btn.click()
   }
   return out
 })
 assert(held&&await page.locator('canvas.live').count()===0,'3D loaded during preview test')
 assert(new Set(samples.map(row=>row[1])).size>40,'Preview did not advance between pauses')
 const bad=samples.filter(([paused,clock,slider])=>!paused||clock!==slider)
 console.log(root,'pauses',samples.length,'mismatches',bad.length, bad.slice(0,6))
 assert.deepEqual(bad,[])
 await page.close()
}finally{await b.close()}
