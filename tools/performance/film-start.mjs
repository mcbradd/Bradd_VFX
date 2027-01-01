// Run with Playwright and installed Chrome, against a served Pages root.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {routes} from './matrix.mjs'

const site=process.argv[2]
assert(site?.endsWith('/'))
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-gpu']})
const hashes=new Map()
const key=data=>createHash('sha256').update(data).digest('hex')
async function checkClock(page,capture,reference) {
  // The browser is muted, but the player runs its own decoded audio clock.
  await page.setViewportSize({width:1180,height:820})
  assert.equal(await capture(),reference,'resize changed the film buffer')
  await page.evaluate(()=>{
    const start=AudioBufferSourceNode.prototype.start
    window.mixStarts=[]
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer)mixStarts.push([this.buffer.sampleRate,this.buffer.numberOfChannels,this.buffer.length,this.loop])
      return start.apply(this,args)
    }
    atelierPlayer.seek(230)
  })
  await page.locator('[data-action="sound"]').click()
  await page.waitForFunction(()=>{
    const s=atelierPlayer.state
    return s.ready&&s.playing&&s.sound&&s.frame<40
  },null,{timeout:20000})
  const result=await page.evaluate(()=>{
    const a=atelierPlayer
    a.pause()
    return [mixStarts.slice(),a.state.presentationFrame]
  })
  assert.deepEqual(result[0],[[48000,2,720000,true]],'expected one continuously looping mix')
  await page.waitForTimeout(120)
  assert.equal(await page.evaluate(()=>atelierPlayer.state.presentationFrame),result[1])
  await page.locator('[data-action="sound"]').click()
  assert.equal(await page.evaluate(()=>atelierPlayer.state.sound),false)
  await page.setViewportSize({width:820,height:1180})
  assert.equal(await capture(),reference,'return to portrait changed the film buffer')
}
async function test(slug,mode) {
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:820,height:1180},
    isMobile:true,hasTouch:true,deviceScaleFactor:2})
  const errors=[],requests=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>requests.push(r.url()))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  page.on('console',m=>{
    if(m.type()==='error'&&!m.text().includes('WebGL context lost'))errors.push(m.text().slice(0,180))
  })
  if(slug==='still-water')await page.addInitScript(mode=>{
    const Native=window.Worker
    window.probe={started:0,posted:0,bytes:0,closed:0}
    window.Worker=class {
      constructor(url,options) {
        if(!String(url).includes('landscape-worker.js'))return new Native(url,options)
        probe.started++
        if(mode==='blocked')throw new Error('Worker unavailable')
        if(mode==='normal'){
          const w=new Native(url,options)
          w.addEventListener('message',e=>{
            for(const batch of e.data.batches)for(const v of Object.values(batch))probe.bytes+=v.byteLength
          })
          const stop=w.terminate.bind(w)
          w.terminate=()=>{probe.closed++;stop()}
          return w
        }
      }
      terminate(){probe.closed++}
      postMessage(){
        probe.posted++
        if(mode==='failed')queueMicrotask(()=>this.onerror(new Event('error')))
        if(mode==='damaged')queueMicrotask(()=>this.onmessage({data:{format:1,batches:[{}]}}))
      }
    }
  },mode)
  const ready=()=>page.waitForFunction(()=>window.atelierPlayer?.state.ready,null,{timeout:45000})
  await page.goto(site+routes[slug],{waitUntil:'domcontentloaded'})
  if(mode==='cancel'){
    await page.waitForFunction(()=>window.atelierPlayer&&inkOpening===null&&probe.posted===1&&!probe.closed)
    assert.equal(await page.evaluate(()=>{
      atelierPlayer.release()
      return probe.closed
    }),1)
    await page.evaluate(()=>atelierPlayer.open())
  }
  await ready()
  const state=await page.evaluate(()=>{
    const a=atelierPlayer
    return {paused:!a.state.playing,size:[a.canvas.width,a.canvas.height],probe:window.probe,
      gl:a.canvas.getContext('webgl2').getError()}
  })
  assert(state.paused&&state.size.every(n=>n>=300))
  assert.equal(state.gl,0)
  if(slug==='still-water'){
    assert.equal(state.probe.started,1)
    assert.equal(state.probe.closed,mode==='blocked'?0:1)
    assert.equal(state.probe.bytes,mode==='normal'?28022112:0)
    if(!['blocked','normal'].includes(mode))assert.equal(state.probe.posted,1)
    if(mode!=='cancel')assert.equal(requests.filter(url=>url.endsWith('/measurements.json')).length,1)
  }
  const capture=async()=>key(await page.evaluate(()=>atelierPlayer.capture(33)))
  const hash=await capture()
  if(!hashes.has(slug))hashes.set(slug,hash)
  assert.equal(hash,hashes.get(slug),mode+' opening mismatch')
  if(mode==='normal'&&['last-orders','still-water'].includes(slug)){
    const session=await page.context().newCDPSession(page)
    const rect=await page.evaluate(()=>{
      const {left,top,width,height}=atelierPlayer.canvas.getBoundingClientRect()
      return {x:left+width*.45,y:top+height*.45}
    })
    for(const [type,dx] of [['touchStart',0],['touchMove',40],['touchMove',75],['touchEnd',0]]){
      await session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:rect.x+dx,y:rect.y}]})
    }
    await page.waitForFunction(()=>Math.abs(atelierPlayer.state.yaw)>0)
    assert.notEqual(await capture(),hash)
    await page.evaluate(()=>{
      const a=atelierPlayer
      a.reset()
      for(const [frame,pass,amount] of [[239,'effects',0],[80,'clay',.55],[159,'split',1],[79,'mesh',1],[160,'final',1]]){
        a.setPass(pass);a.setIntensity(amount);a.seek(frame)
        if(a.state.frame!==frame||a.state.playing)throw Error('Incorrect seek to '+frame)
      }
      a.reset()
    })
    assert.equal(await capture(),hash)
    await page.evaluate(()=>atelierPlayer.canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
    await page.waitForFunction(()=>!atelierPlayer.state.ready&&!document.querySelector('[data-action="retry"]').hidden)
    await page.locator('[data-action="retry"]').click()
    await ready()
    assert.equal(await capture(),hash,'context recovery mismatch')
    await checkClock(page,capture,hash)
  }
  assert.deepEqual(errors,[])
  console.log(slug,mode,state.size.join('x'),hash.slice(0,12))
  await page.close()
}
try {
  for(const mode of ['normal','blocked','failed','damaged','timeout','cancel'])await test('still-water',mode)
  for(const film of ['last-orders','contour','forest-delivery','salt-circuit'])await test(film,'normal')
}finally{await browser.close()}
