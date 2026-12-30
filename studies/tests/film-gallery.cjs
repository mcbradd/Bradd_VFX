const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const site=process.env.SITE||'http://127.0.0.1:8241/'
const library=site+'films/'
const films=['still-water','last-orders','contour','forest-delivery','salt-circuit']

async function check(cache){
  const browser=await chromium.launch({channel:'chrome',ignoreDefaultArgs:cache?['--disable-back-forward-cache']:[]})
  try{
    const page=await browser.newPage({viewport:{width:360,height:250},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.addInitScript(()=>addEventListener('pageshow',event=>window.wasCached=event.persisted))
    const selected=async(id,top)=>{
      await page.waitForTimeout(150)
      await page.waitForFunction(id=>document.activeElement.id===id,id,{timeout:4000})
      const pos=await page.locator('.collection').evaluate(el=>el.scrollTop)
      assert.equal(page.url(),library+'#'+id)
      if(top!==undefined)assert.equal(pos,top)
    }
    let hits=0
    for(const [i,id] of films.entries()){
      const other=films[(i+1)%films.length]
      await page.goto(library+'#'+other)
      await selected(other)
      await page.focus('#'+id)
      const top=await page.locator('.collection').evaluate(el=>el.scrollTop)
      await page.keyboard.press('Enter')
      await page.waitForFunction(url=>location.href===url && !!document.querySelector('.return'),site+id+'/',{timeout:8000})
      await page.goBack({waitUntil:'commit'})
      await selected(id,top)
      if(await page.evaluate(()=>window.wasCached))hits++
      await page.goForward({waitUntil:'commit'})
      await page.waitForFunction(url=>location.href===url && !!document.querySelector('.return'),site+id+'/',{timeout:8000})
      await page.goBack({waitUntil:'commit'})
      await selected(id,top)
      await page.reload()
      await selected(id,top)
      console.log(id,top,hits)
    }
    await page.goto(library+'#missing')
    assert.equal(await page.locator('.films a:visible').count(),5)
    await page.close()
    for(const width of [390,1366]){
      const page=await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'})
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto(site+'#flux',{waitUntil:'domcontentloaded'})
      if(width===390)await page.click('.bar [data-open=navigation]')
      const link=page.locator('a[href="films/"]:visible').first()
      const popup=page.context().waitForEvent('page',{timeout:5000})
      await link.click({modifiers:['Control']})
      await (await popup).close()
      assert(!await page.evaluate(()=>history.state?.fromFilms))
      await link.click()
      await page.waitForURL(library)
      await page.goBack({waitUntil:'commit'})
      await page.waitForTimeout(150)
      await page.waitForFunction(()=>document.activeElement.matches('a[href="films/"],[data-open=navigation]')&&document.activeElement.offsetWidth>0,null,{timeout:5000})
      await page.close()
    }
    assert.deepEqual(errors,[])
    console.log('cache enabled',cache,'persisted returns',hits)
  }finally{await browser.close()}
}
check(true).then(()=>check(false))
