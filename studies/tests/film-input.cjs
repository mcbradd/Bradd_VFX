const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const site=process.env.SITE||'http://127.0.0.1:8241/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 for(const name of ['contour','forest-delivery','salt-circuit','still-water','last-orders']){
  const page=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'})
  const errors=[],workers=[]
  page.on('worker',worker=>workers.push(worker.url()))
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/realtime/player.js*',async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replace('const reused = layers.draw','window.filmDraws++; const reused = layers.draw')
    await route.fulfill({response,body})
  })
  await page.addInitScript(()=>window.filmDraws=0)
  await page.goto(site+name+'/')
  await page.waitForFunction(()=>window.atelierPlayer?.state.ready,null,{timeout:60000})
  // Worker startup has its own resource entries, even on a cache hit.
  // Account for them separately from the page's static preload list.
  const modules=await page.evaluate(()=>({
    hints:[...document.querySelectorAll('link[rel=modulepreload]')].map(link=>link.href).sort(),
    loaded:performance.getEntriesByType('resource')
      .filter(r=>/\.m?js$/.test(new URL(r.name).pathname))
      .map(r=>r.name).sort()
  }))
  assert.deepEqual(modules.loaded,[...modules.hints,...workers].sort())
  assert.equal(new Set(modules.hints).size,modules.hints.length)
  const results=await page.evaluate(async()=>{
    const player=atelierPlayer, canvas=player.canvas
    const wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const burst=(control,values)=>{
      const range=document.querySelector('[data-control='+control+']')
      for(const v of values){range.value=v;range.dispatchEvent(new Event('input'))}
    }
    const result={}
    async function count(k){
      await wait()
      result[k]=window.filmDraws
      window.filmDraws=0
    }
    window.filmDraws=0
    burst('frame',[9,11,20,38,52,65,80,92])
    await count('scrub')
    result.frame=player.state.frame
    burst('light',[10,20,30])
    burst('intensity',[70,80,90])
    await count('lighting')
    result.intensity=player.state.intensity
    result.light=player.state.light
    const stroke=node=>{
      node.setPointerCapture=()=>{}
      const {left,width}=canvas.getBoundingClientRect()
      for(const [type,x] of [['pointerdown',.25],['pointermove',.3],['pointermove',.35],['pointerup',.75]]){
        node.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:1,clientX:left+x*width,clientY:200}))
      }
    }
    stroke(canvas)
    await count('orbit')
    result.yaw=player.state.yaw
    player.setPass('split')
    window.filmDraws=0
    stroke(document.querySelector('[data-divider]'))
    await count('divider')
    result.split=player.state.split
    await count('idle')
    player.reset()
    window.filmDraws=0
    burst('frame',[5,30,45])
    // Compare decoded channels. A repeated Contour draw can round a
    // multisampled edge to the adjacent 8-bit value.
    const pixels=frame=>{
      const png=player.capture(frame)
      if(!png.startsWith('data:image/png;base64,'))throw Error('Capture failed')
      const copy=document.createElement('canvas')
      copy.width=canvas.width
      copy.height=canvas.height
      const ctx=copy.getContext('2d')
      ctx.drawImage(canvas,0,0)
      return ctx.getImageData(0,0,copy.width,copy.height).data
    }
    const a=pixels(), b=pixels(45)
    result.captureDelta=0
    for(let i=0;i<a.length;i++)result.captureDelta=Math.max(result.captureDelta,Math.abs(a[i]-b[i]))
    await count('captureDraws')
    burst('light',[10,20])
    player.play()
    await wait()
    result.playing=player.state.playing
    burst('intensity',[90,70])
    player.pause()
    await wait()
    result.pausedIntensity=player.state.intensity
    window.filmDraws=0
    burst('light',[40,50])
    player.release()
    await count('released')
    return result
  })
  console.log(name,JSON.stringify(results),errors)
  {
    for(const k of ['scrub','lighting','orbit','divider'])assert.equal(results[k],1,k)
    assert.equal(results.frame,92)
    assert.equal(results.intensity,.9)
    assert(Math.abs(results.light-Math.PI/6)<.001)
    assert(Math.abs(results.yaw-Math.PI/2)<.01)
    assert(Math.abs(results.split-.75)<.01)
    assert.equal(results.idle,0)
    assert(results.captureDelta<=1)
    assert.equal(results.captureDraws,2)
    assert(results.playing)
    assert.equal(results.pausedIntensity,.7)
    assert.equal(results.released,0)
    assert.deepEqual(errors,[])
  }
  await page.close()
 }
 }finally{await browser.close()}
})()
