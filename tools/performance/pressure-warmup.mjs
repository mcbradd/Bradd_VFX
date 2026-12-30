import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Hold a real response. Neither a fast cache nor an idle GPU may let the
// application advance to live 3D before every required resource is present.
const root=process.argv[2]
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 for(const mode of ['dial','flow','environment','broken']){
  const p=await b.newPage({viewport:{width:1360,height:930}})
  const errors=[]
  p.on('pageerror',error=>errors.push(error.message))
  let release,held=false
  const gate=new Promise(done=>release=done)
  const match=mode==='dial'?/boiler-dial\.webp/:mode==='environment'?/industrial_workshop_foundry\.delta\.gz/:/boiler-flow\.(delta\.gz|rgba)/
  await p.route(match,async route=>{
   held=true
   await gate
   if(mode==='broken')await route.fulfill({status:404})
   else await route.continue()
  })
  await p.addInitScript(()=>{
   window.links=0
   const gl=WebGL2RenderingContext.prototype,link=gl.linkProgram
   gl.linkProgram=function(program){window.links++;return link.call(this,program)}
  })
  await p.goto(new URL('studies/lab/?study=smoke',root).href,{waitUntil:'domcontentloaded'})
  await p.waitForFunction(()=>window.links>=3&&document.querySelector('#preview').currentTime>.05)
  const pre=await p.evaluate(()=>({links,progress:document.querySelector('progress')?.value,live:!!document.querySelector('canvas.live')}))
  assert(held&&pre.progress===2&&!pre.live,JSON.stringify(pre))
  release()
  if(mode==='broken'){
   await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Preview only'))
   const time=await p.locator('video').evaluate(v=>v.currentTime)
   await p.waitForFunction(t=>document.querySelector('video').currentTime>t+.2,time)
   assert.equal(await p.locator('canvas.live').count(),0)
  }else{
   await p.waitForSelector('canvas.live',{timeout:45000})
   assert(await p.evaluate(()=>links)>pre.links)
  }
  assert.deepEqual(errors,[])
  console.log(mode,pre.links,await p.locator('#status').innerText())
  await p.close()
 }
}finally{await b.close()}
