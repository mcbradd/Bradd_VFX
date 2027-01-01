// Compare nonsequential seeks to an unchanged repeat on the same driver.
// node tools/performance/tide-seek-paired.mjs <reference URL> <candidate URL> [--software]
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

const [base,site,...flags]=process.argv.slice(2)
assert(base&&site)
const samples=[...[0,1,2,3].map(m=>[m,240]),...[211,228,247,260,419,586,831,1263,1584,1750].map(t=>[3,t]),
 ...[0,86,146,825,1799].map(t=>[2,t])]
const browser=await chromium.launch({channel:'chrome',args:flags.includes('--software')?['--use-angle=swiftshader']:[]})
async function capture(url,width,height){
 const page=await browser.newPage({viewport:{width,height},hasTouch:width<500,isMobile:width<500,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'studies/lab/?study=water')
 await page.waitForSelector('#status:text("orbit")')
 const frame=async pose=>{
   const data=await page.evaluate(([variant,centiseconds])=>new Promise(done=>{
     const t=document.getElementById('time')
     document.querySelectorAll('#variants button')[variant].click()
     t.value=centiseconds
     t.dispatchEvent(new Event('input'))
     requestAnimationFrame(()=>done(document.querySelector('canvas.live').toDataURL()))
   }),pose)
   assert(data.length>30000)
   return Buffer.from(data.split(',')[1],'base64')
 }
 const output=[]
 for(const pair of samples)output.push(await frame(pair))
 await page.locator('canvas').press('ArrowLeft')
 assert(!output[6].equals(await frame([3,247])))
 await page.locator('#reset').click()
 if(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('coastal-horizon'))))await page.waitForTimeout(20200)
 for(const pair of samples.slice().reverse())output.push(await frame(pair))
 assert.deepEqual(errors,[])
 await page.close()
 return output
}
function diff(a,b){
 assert.equal(a.length,b.length)
 let frames=0,peak=0,pixels=0
 for(let i=0;i<a.length;i++){
   if(a[i].equals(b[i]))continue
   const x=PNG.sync.read(a[i]),y=PNG.sync.read(b[i])
   assert.equal(x.width,y.width);assert.equal(x.height,y.height)
   let changed=0
   for(let j=0;j<x.data.length;j+=4){
     const delta=Math.max(...[0,1,2,3].map(k=>Math.abs(x.data[j+k]-y.data[j+k])))
     if(delta)changed++
     peak=Math.max(delta,peak)
   }
   if(changed)frames++
   pixels+=changed
 }
 return {frames,pixels,peak}
}
try{
 for(const [width,height] of [[1340,870],[390,844]]){
   const a=await capture(base,width,height),b=await capture(base,width,height),c=await capture(site,width,height)
   const checks={repeat:diff(a,b),candidate:diff(a,c)}
   for(const [key,rows] of Object.entries({stock:a,again:b,trial:c})){
     checks[key]=diff(rows.slice(0,19),rows.slice(19).reverse())
   }
   console.log(width,checks)
   assert(Object.values(checks).every(r=>r.peak<=1),'Inspect unexpected seek variance')
 }
}finally{await browser.close()}
