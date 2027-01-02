import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const root=process.argv[2]||'http://localhost:8414/Bradd_VFX/'
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const reducedMotion of ['no-preference','reduce']){
 const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion})
 let urls=[],errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('request',r=>urls.push(r.url()))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 await page.goto(root,{waitUntil:'domcontentloaded'})
 await page.waitForSelector('#surface.active',{timeout:45000})
 assert.deepEqual(urls.map(u=>new URL(u).pathname.split('/').pop()).filter(n=>n.startsWith('rosso.')),['rosso.r10'])
 assert.equal(urls.filter(u=>new URL(u).pathname.endsWith('/redline.js')).length,1)
 assert(!urls.some(u=>new URL(u).pathname.endsWith('/ashfall.webp')))
 console.log(reducedMotion,urls.filter(u=>u.includes('.m4s')).length,await page.locator('#mode').innerText(), await page.title())
 if(reducedMotion==='reduce')assert(!urls.some(u=>u.includes('.m4s')))
 else await page.click('#play')
 assert.equal(await page.locator('.sceneLamp').innerText(),'Realtime 3D')
 assert.equal(await page.locator('#play').getAttribute('aria-label'),'Play animation')
 const c=page.locator('#surface'),rect=await c.boundingBox()
 await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2)
 await page.mouse.down();await page.mouse.move(rect.x+rect.width*.75,rect.y+rect.height*.65,{steps:8});await page.mouse.up()
 await page.click('#play')
 await page.evaluate(()=>{window.ext=document.querySelector('#surface').getContext('webgl2').getExtension('WEBGL_lose_context');ext.loseContext()})
 await page.waitForFunction(()=>document.querySelector('video').currentTime>0&&!document.querySelector('video').paused)
 await page.evaluate(()=>ext.restoreContext())
 await page.waitForSelector('#surface.active',{timeout:40000})
 await page.click('a[href="#scenes"]')
 await page.waitForSelector('#scenes[open]')
 assert.equal(await page.locator('#watchReel, #originalReel').count(),0)
 assert(!urls.some(u=>new URL(u).pathname.endsWith('/reel.mp4')))
 await page.click('#scenes a[href="studies/?shot=redline"]')
 await page.waitForSelector('#studio.ready',{timeout:45000})
 assert.equal(await page.locator('[data-open="reel"], #reel, [href$="reel.mp4"]').count(),0)
 console.log(page.url(),errors)
 assert.deepEqual(errors,[])
 await page.close()
 }
}finally{await browser.close()}
