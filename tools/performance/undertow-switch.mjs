// Verify the real transport under pressure and while worker replies are missing.
// node tools/performance/undertow-switch.mjs <Pages root>
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const root=process.argv[2],browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--mute-audio']})
try{
 for(const missing of [false,true]){
   const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.addInitScript(missing=>{
     const Native=Worker
     window.draws=[]
     window.poses=0
     window.replies=0
     window.Worker=class extends Native{
       constructor(url,options){
         super(url,options)
         this.tracked=String(url).includes('pose-worker')
         if(this.tracked)this.addEventListener('message',()=>window.replies++)
       }
       postMessage(...args){
         if(this.tracked){window.poses++;if(missing)return}
         super.postMessage(...args)
       }
     }
   },missing)
   await page.route('**/stage.js*',async route=>{
     const response=await route.fetch()
     // Force a short run of slow frames to activate the free camera path.
     const body=(await response.text()).replace('if(shot<0)return',`if(shot<0)return
       if(shot===1&&draws.length<6){
          const stop=performance.now()+39
          while(performance.now()<stop){}
       }
       draws.push([shot,t,controls.shot])`)
     await route.fulfill({response,body})
   })
   await page.goto(root+'studies/#undertow')
   await page.waitForSelector('#studio.ready')
   await page.waitForFunction(()=>poses>=6&&draws.length>36)
   if(!missing)await page.waitForFunction(()=>replies>6)
   await page.evaluate(()=>document.querySelector('#toggle').click())
   await page.waitForTimeout(180)
   const n=await page.evaluate(()=>draws.length)
   await page.waitForTimeout(200)
   assert.equal(await page.evaluate(()=>draws.length),n)
   await page.evaluate(()=>document.querySelector('#sequence').click())
   await page.waitForFunction(()=>draws.at(-1)[2]>0)
   await page.evaluate(()=>{
     const seek=document.querySelector('#seek')
     for(const f of [287,319,57,0,183]){
       seek.value=f
       seek.dispatchEvent(new Event('input',{bubbles:true}))
     }
   })
   await page.waitForFunction(()=>draws.at(-1)[1]===183/24)
   await page.waitForTimeout(150)
   assert.equal(await page.evaluate(()=>draws.at(-1)[1]),183/24)
   await page.evaluate(()=>{document.querySelector('#exit').click();location.hash='flux'})
   await page.waitForFunction(()=>draws.at(-1)[0]===2)
   await page.waitForTimeout(250)
   const state=await page.evaluate(()=>({poses,replies,stable:draws.slice(draws.findIndex(r=>r[0]===2)).every(r=>r[0]===2)}))
   console.log({missing,...state,errors})
   assert(state.stable)
   assert.deepEqual(errors,[])
   await page.close()
 }
}finally{await browser.close()}
