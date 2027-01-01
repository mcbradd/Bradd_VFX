import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const site=new URL('studies/field/',process.argv[2]).href
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu']})
try{
 for(const trial of ['partial','no-worker','slow-worker','reduced']){
  const reduced=trial==='reduced'
  const page=await browser.newPage({reducedMotion:reduced?'reduce':'no-preference'})
  const requests=[],errors=[],events=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',r=>{
    const name=r.url().split('/').pop()
    requests.push(name)
    events.push('start '+name)
  })
  page.on('requestfinished',r=>events.push('end '+r.url().split('/').pop()))
  let release
  const gate=new Promise(resolve=>release=resolve)
  if(trial==='partial')await page.route('**/pilot-1.webp',async r=>{await gate;await r.continue()})
  await page.addInitScript(trial=>{
   window.partial=[]
   if(trial==='no-worker')window.Worker=undefined
   if(trial==='slow-worker')window.Worker=class{postMessage(){}terminate(){}}
   function poll(){
     const node=document.getElementById('frame')
     if(node&&document.getElementById('seek').max==='7')window.partial.push(node.value)
     requestAnimationFrame(poll)
   }
   requestAnimationFrame(poll)
  },trial)
  await page.goto(site,{waitUntil:'domcontentloaded'})
  if(trial==='partial'){
    await page.waitForFunction(()=>window.partial.some(v=>v.endsWith('½')))
    await page.waitForTimeout(850)
    const frames=new Set(await page.evaluate(()=>window.partial))
    assert(!frames.has('F 019½'),'Interpolation ran into a missing atlas')
    assert([...frames].every(v=>/^F 01[2-9]½?$/.test(v)))
    console.log('First atlas',frames.size,'distinct poses while frame 20 was held')
  }
  release()
  await page.waitForSelector('#seek[max="31"]:enabled')
  if(reduced){
    await page.waitForTimeout(250)
    assert(!requests.includes('pilot-motion.bin'))
    assert.equal(await page.textContent('#frame'),'F 012')
  }else{
    await page.waitForFunction(()=>document.getElementById('rate').textContent==='32 FPS')
    await page.waitForFunction(()=>document.getElementById('frame').value.endsWith('½'))
    await page.evaluate(()=>document.getElementById('play').click())
    assert(!((await page.textContent('#frame')).endsWith('½')))
    assert.notEqual(await page.textContent('#score'),'—')
    assert.equal(requests.filter(u=>u==='pilot-motion.bin').length,1)
  }
  for(const key of ['rest','opening',1,2,3])
    assert.equal(requests.filter(u=>u==='pilot-'+key+'.webp').length,1,'duplicated '+key)
  // The opening and seven following exposures should never have to
  // compete with later atlases on a slow connection.
  const finished=(name,next)=>{
    const end=events.indexOf('end pilot-'+name+'.webp')
    assert(end>=0&&end<events.indexOf('start pilot-'+next+'.webp'),name+' before '+next)
  }
  finished('opening','rest')
  for(const i of [1,2,3])finished('rest',i)
  assert.deepEqual(errors,[])
  console.log(trial,'passed')
  await page.close()
 }
}finally{await browser.close()}
