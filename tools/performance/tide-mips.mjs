import express from 'express'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const [original,candidate]=process.argv.slice(2)
assert(original&&candidate,'Pass reference and candidate checkout paths')
const expected=['blade','shelf','chip','sand'].flatMap(asset=>['base','normal','orm'].map(tag=>asset+'-'+tag+'.jpg'))
const app=express()
app.use('/Bradd_VFX',express.static(original))
app.use('/original',express.static(original))
app.use('/candidate',express.static(candidate))
const server = app.listen(0,'127.0.0.1')
await once(server,'listening')
const root = 'http://127.0.0.1:'+server.address().port+'/'
const output = 'tide-mips.json'
const results = {}
const baseline = new Map()
const hash = b => createHash('sha256').update(b).digest('hex')
const browser = await chromium.launch({channel:'chrome',args:['--mute-audio']})
try {
 for (const mode of ['original','candidate']) {
  const page = await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
  const errors = []
  const requests = []
  const levels = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.route('**/assets/tide/*.jpg*',async route=>{
   const name = new URL(route.request().url()).pathname.split('/').at(-1)
   const response=await route.fetch()
   assert(response.ok(),name)
   const raw=await response.body()
   requests.push({name,bytes:raw.length,sha256:hash(raw)})
   await route.fulfill({response})
  })
  await page.route('**/water.js*',async route=>{
   const res = await route.fetch()
   const source = await res.text()
   const marker = 'const [,a,b,flow,reef,coast,spume,chip,bed,grain]=assets'
   assert.equal(source.split(marker).length,2)
   const tap = 'window.textureProbe={renderer,materials:{blade:a.children[0].material,shelf:b.children[0].material,chip:chip.children[0].material,sand:bed.material}}'
   await route.fulfill({response:res,body:source.replace(marker,marker+'\n '+tap)})
  })
  await page.route('**/mip-readback',async route=>{
   const id = route.request().headers()['x-image-level']
   const bytes = route.request().postDataBuffer()
   assert(bytes?.length)
   if(mode==='original')baseline.set(id,bytes)
   else assert(baseline.get(id)?.equals(bytes),'RGBA mismatch '+mode+' '+id)
   levels.push({id,bytes:bytes.length,sha256:hash(bytes)})
   await route.fulfill({status:204})
  })
  await page.goto(root+mode+'/studies/lab/?study=water',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('canvas.live',{timeout:75000})
  const data = await page.evaluate(async ()=>{
   const {renderer,materials} = window.textureProbe
   const gl = renderer.getContext()
   const device = gl.getExtension('WEBGL_debug_renderer_info')
   const info = device ? gl.getParameter(device.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
   const framebuffer = gl.createFramebuffer()
   const previous = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
   const textures = []
   const specs = {base:'map',normal:'normalMap',orm:'roughnessMap'}
   for(const [surface,material] of Object.entries(materials)){
    for(const [kind,field] of Object.entries(specs)){
     const texture = material[field]
     if(!texture || !texture.generateMipmaps)throw Error('Missing texture or mip generation '+surface+' '+kind)
     const name = surface+'-'+kind+'.jpg'
     const {width,height} = texture.image
     const props = renderer.properties.get(texture)
     const handle = props.__webglTexture
     if(!handle)throw Error('Production renderer did not upload '+name)
     const row = {name,width,height,colorSpace:texture.colorSpace,flipY:texture.flipY,format:texture.format,
      minFilter:texture.minFilter,magFilter:texture.magFilter,wrapS:texture.wrapS,wrapT:texture.wrapT,
      anisotropy:texture.anisotropy,levels:0,source:texture.image.constructor.name}
     gl.bindFramebuffer(gl.READ_FRAMEBUFFER,framebuffer)
     for(let level=0;level<=Math.floor(Math.log2(Math.max(width,height)));level++){
      const w=Math.max(1,width>>level),h=Math.max(1,height>>level)
      gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,handle,level)
      if(gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
       throw Error('Invalid mip framebuffer '+name+' '+level)
      const pixels = new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('Readback failed '+name+' '+level)
      const response=await fetch('/mip-readback',{method:'POST',headers:{'x-image-level':name+'@'+level},body:pixels})
      if(!response.ok)throw Error('Readback transfer failed '+name+' '+level)
      row.levels++
     }
     textures.push(row)
    }
   }
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,previous)
   gl.deleteFramebuffer(framebuffer)
   return {info,textures}
  })
  assert.deepEqual(errors,[])
  assert.deepEqual(requests.map(r=>r.name).sort(),expected.slice().sort())
  assert.equal(data.textures.length,12)
  assert.equal(levels.length,data.textures.reduce((sum,t)=>sum+t.levels,0))
  assert.equal(new Set(levels.map(r=>r.id)).size,levels.length)
  if(mode!=='original'){
   assert.deepEqual(data,results.original.data)
   assert.deepEqual(levels,results.original.levels)
  }
  results[mode]={data,requests,levels,errors,bytes:levels.reduce((sum,l)=>sum+l.bytes,0)}
  writeFileSync(output,JSON.stringify({chrome:browser.version(),results},null,2))
  console.log(mode,requests.length,'maps',levels.length,'levels',results[mode].bytes,'RGBA bytes')
  await page.close()
 }
 console.log('All mip RGBA bytes matched both encodings.')
}finally{
 await browser.close()
 server.close()
}
