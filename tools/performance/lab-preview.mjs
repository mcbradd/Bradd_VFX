import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome'})
const url=new URL('studies/lab/?study=water',process.env.SITE||'http://localhost:8414/Bradd_VFX/').href
const tests=process.argv.slice(2)
const cases=tests.length?tests:['pause','seek','error0','error2','waiting','mobile','reduce','loop']
try{
 for(const test of cases){
  let release
  const gate=new Promise(done=>release=done)
  const page=await browser.newPage({viewport:test==='mobile'?{width:375,height:812}:{width:1360,height:930},reducedMotion:test==='reduce'?'reduce':'no-preference',hasTouch:test==='mobile'})
  const errors=[],files=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/\.m4s|\.mp4/.test(r.url()))files.push(r.url().split('/').pop())})
  await page.addInitScript(()=>{
   window.events=[]
   for(const event of ['waiting','playing','pause','seeking','seeked','error','loadedmetadata','ended']){
    document.addEventListener(event,e=>{
     if(e.target.tagName==='VIDEO')window.events.push([event,e.target.currentTime])
    },true)
   }
   Object.defineProperty(navigator,'connection',{value:{effectiveType:'4g',saveData:false,downlink:10}})
  })
  await page.route('**/common.js*',async route=>{await gate;await route.continue()})
  await page.route('**/*.m4s',async route=>{
   const n=Number(route.request().url().split('/').pop().split('.')[0])
   if(test==='error'+n)return route.fulfill({status:503,body:'error'})
   if(test==='waiting'&&n===2)await new Promise(done=>setTimeout(done,2200))
   await route.continue()
  })
  const state=()=>page.evaluate(()=>{
   let v=document.querySelector('video')
   return {time:v.currentTime,src:v.src.split('/').pop(),paused:v.paused,hidden:v.hidden,clock:document.querySelector('#time').value,stream:!!v.releaseStream,ready:v.readyState,events:window.events}
  })
  const wait=(expression,timeout=15000)=>page.waitForFunction(expression,null,{timeout})
  const play=()=>page.locator('#play').click()
  const check=(condition,msg)=>{if(!condition)throw Error(msg)}
  try{
   await page.goto(url,{waitUntil:'domcontentloaded'})
   await page.waitForSelector('#play')
   if(test==='reduce'){
    await page.waitForTimeout(300)
    check(!files.length,'Reduced motion fetched media')
    await play()
   }
   await wait('document.querySelector("video").currentTime>.13')
   const initial=await state()
   if(test==='mobile')check(initial.src.includes('water-small.mp4'),'Mobile native preview missing')
   if(test==='pause'||test==='seek'){
    await play()
    await wait('document.querySelector("video").paused')
    const before=await state()
    await page.waitForTimeout(350)
    const after=await state()
    check(Math.abs(before.time-after.time)<.02,'Playback continued on pause')
    if(test==='seek'){
     await page.evaluate(()=>{let s=document.querySelector('#time');s.value=1470;s.dispatchEvent(new Event('input'))})
     await wait('document.querySelector("video").readyState>=2&&Math.abs(document.querySelector("video").currentTime-12.3)<.04')
     const after=await state()
     check(after.paused&&after.src.includes('water.mp4')&&after.clock==='1470','Seek fallback did not retain time')
    }
   }else if(test.startsWith('error')){
    await wait('document.querySelector("video").src.includes("water.mp4")&&document.querySelector("video").currentTime>.8')
    check(!(await state()).paused,'Fallback paused')
   }else if(test==='waiting'){
    await wait('document.querySelector("video").currentTime>2.5')
    check((await state()).events.some(([e,t])=>e==='waiting'&&t>1),'No stall reproduced')
   }else if(test==='loop'){
    await wait('document.querySelector("video").currentTime>17.8',23000)
    await wait('document.querySelector("video").currentTime<.7')
    await wait('document.querySelector("video").currentTime>.2')
    check(files.length===18,'Unexpected segment count')
   }
   const before=await state()
   release()
   await page.waitForSelector('canvas.live',{timeout:35000})
   await wait('document.querySelector("video").hidden')
   const after=await state()
   check(!after.stream&&after.paused,'Handoff did not release media')
   if(test==='seek'||test==='pause')check(after.clock===before.clock,'Paused handoff moved the clock')
   else check(Number(after.clock)!==Number(before.clock),'Clock stalled')
   check(!errors.length,'Browser errors '+errors.join(','))
   console.log('PASS',test,files.join(' '),before.clock,after.clock)
  }catch(e){
   console.log('FAIL',test,e.message,files,errors,await state())
   process.exitCode=1
  }finally{release();await page.close()}
 }
}finally{await browser.close()}
