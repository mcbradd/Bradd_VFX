const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.env.SITE||'http://127.0.0.1:8241/'

async function checkLayout(b){
  for(const width of [379,380,381,770,771,1366]){
  const p=await b.newPage({viewport:{width,height:844},reducedMotion:'reduce'})
  let release;const gate=new Promise(resolve=>release=resolve),images=[]
  await p.route(/(tetris-falling-fantasy|saw-hires|ultimate-rivals-hires|bradd)\.webp$/,async r=>{images.push(r.request().url());await gate;await r.continue()})
  await p.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject()}})})
  await p.goto(base+'#flux')
  assert.equal(images.length,0)
  const open=async name=>{if(!(await p.locator('.bar [data-open='+name+']').isVisible()))await p.click('.bar [data-open=navigation]');await p.click('button[data-open='+name+']:visible');await p.waitForSelector('#'+name+'[open]')}
  const rect=()=>p.locator('.credits img').evaluateAll(els=>els.map(e=>[e.offsetWidth,e.offsetHeight,e.offsetTop]))
  await open('work')
  await p.waitForTimeout(100)
  const before=await rect()
  release()
  if(width>380)await p.locator('.credits img').evaluateAll(els=>Promise.all(els.map(e=>e.decode())))
  const after=await rect()
  assert.deepEqual(after,before)
  assert.equal(images.length,width>380?3:0)
  console.log(width,images.length,JSON.stringify(before),JSON.stringify(after))
  assert.deepEqual(await p.locator('.credits a').evaluateAll(els=>els.map(e=>e.href.split('/').pop())),['qe5BrP','dKoq3J','kNERqn'])
  await p.keyboard.press('Escape');await p.waitForTimeout(100)
  await open('about')
  if(width>380)await p.locator('.portrait').evaluate(e=>e.decode())
  await p.click('#about [data-open=contact]');await p.click('#copyEmail')
  assert(await p.evaluate(()=>getSelection().toString()===document.querySelector('.email a').textContent))
  await p.click('#contact .dismiss');await p.waitForTimeout(100)
  assert(await p.evaluate(()=>document.activeElement.matches('.bar button')&&!document.querySelector('#status').textContent))
  if(width<=380)assert.equal(images.length,0)
  await p.close()
  }
}

async function checkRotation(b){
  const p=await b.newPage({viewport:{width:375,height:800},reducedMotion:'reduce'})
  p.setDefaultTimeout(6000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>new Promise((_,reject)=>window.deny=reject)}})})
  await p.goto(base+'#flux')
  const act=async()=>p.evaluate(()=>[document.activeElement.tagName,document.activeElement.dataset.open,document.activeElement.getBoundingClientRect().width,document.querySelector('#status').textContent,getSelection().toString().length])
  const open=async name=>{await p.click((await p.locator('dialog[open]').count()?'dialog[open] ':'.bar ')+'[data-open='+name+']:visible');await p.waitForSelector('#'+name+'[open]')}
  const esc=async()=>{await p.keyboard.press('Escape');await p.waitForTimeout(100)}
  await open('navigation');await open('about');await open('work')
  await p.setViewportSize({width:1366,height:768});await esc()
  assert.deepEqual((await act()).slice(0,2),['BUTTON','work'])
  await open('about');await open('reel');await open('work')
  await p.setViewportSize({width:375,height:800});await esc()
  assert.deepEqual((await act()).slice(0,2),['BUTTON','navigation'])
  await open('navigation');await open('contact')
  await p.click('#copyEmail');await esc();await p.evaluate(()=>window.deny());await p.waitForTimeout(100)
  assert.deepEqual((await act()).slice(3),['',0])
  assert.deepEqual(errors,[])
  await p.close()
}

;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    await checkLayout(browser)
    await checkRotation(browser)
  }finally{await browser.close()}
})()
