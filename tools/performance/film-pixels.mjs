// Compare all authored exposures and inspection poses on two served Pages roots.
// node tools/performance/film-pixels.mjs <reference/> <release/> <evidence directory>
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import fs from 'node:fs'
import {routes} from './matrix.mjs'
import {films} from '../../studies/realtime/clock.mjs'

const [reference,release,out]=process.argv.slice(2)
assert(reference?.endsWith('/')&&release?.endsWith('/')&&out)
fs.mkdirSync(out,{recursive:true})
async function capture(root,name,tag) {
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--mute-audio']})
  const errors=[]
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
    await page.goto(root+routes[name],{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.atelierPlayer?.state.ready,null,{timeout:45000})
    const frames=await page.evaluate(async edit=>{
      const a=window.atelierPlayer,gl=a.canvas.getContext('webgl2')
      const {width,height,frames,cuts}=edit
      if(a.state.playing||width!==gl.drawingBufferWidth||height!==gl.drawingBufferHeight)throw Error('Invalid inspection setup')
      const pixels=new Uint8Array(width*height*4)
      const hashes={}
      async function read(frame,label){
        a.seek(frame)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(gl.getError()||gl.isContextLost()||!a.state.ready||a.state.frame!==frame)throw Error('Capture failed at '+label)
        const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',pixels))
        hashes[label]=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
      }
      for(let frame=0;frame<frames;frame++)await read(frame,'directed/'+frame)
      for(const pass of ['final','clay','mesh','effects','split','ids']){
        a.setPass(pass)
        for(const [yaw,pitch,intensity] of [[-.7,-.53,0],[.9,.17,.45],[.18,-.08,1]]){
          a.orbit(yaw,pitch)
          a.setIntensity(intensity)
          for(const cut of cuts.slice().reverse()){
            const end=(cuts[cuts.indexOf(cut)+1]??frames)-1
            for(const frame of [end,cut+22,cut])await read(frame,[pass,intensity,frame].join('/'))
          }
        }
      }
      a.reset()
      await read(0,'returned')
      return hashes
    },films[name])
    assert.deepEqual(errors,[])
    assert.equal(frames.returned,frames['directed/0'])
    assert(new Set(Object.values(frames)).size>films[name].frames/2,'Insufficient variation')
    fs.writeFileSync(out+'/'+name+'-'+tag+'.json',JSON.stringify({root,frames}))
    return frames
  }finally{await browser.close()}
}
for(const name of ['still-water','last-orders']){
  const before=await capture(reference,name,'before')
  const after=await capture(release,name,'after')
  const mismatches=Object.keys(before).filter(k=>before[k]!==after[k])
  console.log(name,Object.keys(before).length,'comparisons, differing frames',mismatches.length,mismatches.slice(0,12))
  if(mismatches.length)process.exitCode=1
}
