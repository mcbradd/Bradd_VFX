import {chromium} from 'playwright'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const root=new URL('studies/lab/',process.argv[2]).href
const b=await chromium.launch({channel:'chrome'})
try{
 for(const mode of ['packed','missing','damaged','wrong','short','long','unsupported','nohash']){
  const p=await b.newPage()
  const seen=[]
  p.on('request',r=>seen.push(r.url()))
  await p.route(root+'fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Verify</title>'}))
  if(mode==='missing')await p.route('**/*.delta.gz*',r=>r.fulfill({status:404}))
  if(mode==='damaged')await p.route('**/*.delta.gz*',r=>r.fulfill({body:Buffer.from([31,139,8])}))
  if(['wrong','short','long'].includes(mode))await p.route('**/*.delta.gz*',async r=>{
   const source=gunzipSync(await (await r.fetch()).body())
   source[0]^=1
   const payload=mode==='wrong'?source:mode==='short'?source.subarray(1):Buffer.concat([source,Buffer.from([0])])
   await r.fulfill({body:gzipSync(payload)})
  })
  if(mode==='nohash')await p.addInitScript(()=>Object.defineProperty(crypto,'subtle',{value:null}))
  if(mode==='unsupported')await p.addInitScript(()=>window.DecompressionStream=undefined)
  await p.goto(root+'fixture.html')
  const results=await p.evaluate(async mode=>{
   const {T,environment,scene}=await import('./common.js')
   const {HDRLoader}=await import('./vendor/HDRLoader.js')
   const results=[]
   for(const name of ['industrial_workshop_foundry','coastal_rocks']){
    const tex=await environment(name,.37,.15,1.25)
    if(scene.environment!==tex||scene.background!==tex||scene.environmentIntensity!==.37||
      scene.backgroundIntensity!==.15||scene.environmentRotation.y!==1.25||scene.backgroundRotation.y!==1.25)
     throw Error(name+' lighting state')
    const ref=await new HDRLoader().loadAsync('assets/'+name+'.hdr?reference')
    ref.mapping=T.EquirectangularReflectionMapping
    for(const key of ['anisotropy','type','format','mapping','colorSpace','unpackAlignment','flipY','minFilter','magFilter','wrapS','wrapT','generateMipmaps','version']){
     if(tex[key]!==ref[key])throw Error(name+' mismatch '+key)
    }
    const a=tex.image,b=ref.image
    if(a.width!==b.width||a.height!==b.height||a.data.constructor!==b.data.constructor||a.data.length!==b.data.length||!a.data.every((v,i)=>v===b.data[i]))throw Error(name+' pixels')
    results.push([name,a.data.length])
   }
   const {atmosphere}=await import('./boiler-fx.js?v=prime7')
   const mist=await atmosphere()
   let field
   await mist.warm({extensions:{has:()=>false},compileAsync(scene){
    scene.traverse(o=>{
     if(Array.isArray(o.material))field=o.material[0].uniforms.flow.value
    })
   }})
   const raw=new Uint8Array(await (await fetch('assets/boiler-flow.rgba?reference')).arrayBuffer())
   const flow=field.image.data
   if(flow.length!==raw.length||!flow.every((v,i)=>v===raw[i]))throw Error('turbulence mismatch')
   if(!field.isData3DTexture||field.format!==T.RGBAFormat||
     [field.wrapR,field.wrapS,field.wrapT].some(x=>x!==T.RepeatWrapping)||
     [field.minFilter,field.magFilter].some(x=>x!==T.LinearFilter))throw Error('flow texture settings')
   return results
  },mode)
  assert.equal(seen.filter(x=>x.endsWith('.hdr')).length,mode==='packed'?0:2)
  assert.equal(seen.filter(x=>x.endsWith('boiler-flow.rgba')).length,mode==='packed'?0:1)
  assert.equal(seen.filter(x=>x.includes('.delta.gz')).length,['unsupported','nohash'].includes(mode)?0:3)
  console.log(mode,JSON.stringify(results))
  await p.close()
 }
}finally{await b.close()}
