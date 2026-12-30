import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

// Serve the candidate and supply the original checkout for two reference renders.
const [site,referenceRoot,...args]=process.argv.slice(2)
assert(site&&referenceRoot,'Pass local candidate URL and reference checkout path')
const flags=args.filter(arg=>arg.startsWith('--'))
const paths=args.filter(arg=>!arg.startsWith('--'))
assert(paths.length<=1,'Pass one optional JSON output path')
const output=paths[0]??'wire.json'
const root=new URL(site)
assert(root.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(root.hostname),'Use a loopback test server')
assert(flags.every(f=>['--full','--software','--reverse'].includes(f)))
const baseline=readFileSync(join(referenceRoot,'studies/redline-car.js'),'utf8')
const raw=readFileSync(join(referenceRoot,'studies/rosso.mesh'))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
assert.equal(sha(raw),'df3221d2cda08d8c651fcb08498d2fd3952d584dff1e140ede1dd005d7b8d5ed')
assert.equal(raw.readUInt32LE(0),212280)
assert.equal(raw.readUInt32LE(4),630204)
const expectedIndexHash=sha(raw.subarray(8,8+630204*4))
const width=1920,height=1080
const poses=flags.includes('--full')?
  [-1,0,288].flatMap(frame=>[-1.7,-.4,0,.4,1.7].flatMap(pitch=>
    Array.from({length:16},(_,i)=>[frame,i*Math.PI/8,pitch]))):
  [[0,0,0],[288,0,0],[-1,0,0],[120,.45,-.55],[288,1.96,-.4],[288,4.71,-.4],
   [288,5.5,-.4],[288,1.18,0],[288,5.1,0],[-1,1.7,.35],[0,-2.3,1.4],[-1,3.1,-1.7]]
const results={}
const save=()=>writeFileSync(output,JSON.stringify(results,null,2))
const order=flags.includes('--reverse')?['candidate','reference','repeat']:['reference','repeat','candidate']
for(const arm of order){
 const candidate=arm==='candidate'
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio',...(flags.includes('--software')?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[])]})
 try{
  const page=await browser.newPage({viewport:{width,height}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text())})
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.url())})
  const requested=[]
  await page.route('**/redline-car.js?*',async route=>{
   const response=await route.fetch()
   const source=await response.text()
   const code=candidate?source:baseline
   assert(code.includes('function assemble()')&&code.includes('stride=7'))
   requested.push(new URL(route.request().url()).search)
   await route.fulfill({response,body:code+'\nexport {assemble,stride,carVertex,carFragment,wireGeometry}\n'})
  })
  await page.goto(new URL('studies/site.css',root).href)
  const report=await page.evaluate(async ({candidate,width,height,poses,expectedIndexHash})=>{
   const check=(condition,message)=>{if(!condition)throw Error(message)}
   const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')
   const html=await (await fetch('./')).text()
   const stageURL=html.match(/stage\.js\?v=\d+/)?.[0]
   check(stageURL,'Missing stage module URL')
   const stageSource=await (await fetch('./'+stageURL)).text()
   const sceneURL=stageSource.match(/redline\.js\?v=\d+/)?.[0]
   check(sceneURL,'Missing Redline module URL')
   const sceneSource=await (await fetch('./'+sceneURL)).text()
   const carURL=sceneSource.match(/redline-car\.js\?v=\d+/)?.[0]
   check(carURL,'Missing car module URL')
   const deps=JSON.parse(html.match(/const sceneModules=(\{[^\n]+\})/)[1]).redline
   check(deps.includes(sceneURL)&&deps.includes(carURL),'Inline preloads differ from scene graph')
   const {createStage}=await import('./'+stageURL)
   const car=await import('./'+carURL)
   const canvas=document.createElement('canvas')
   canvas.width=width
   canvas.height=height
   const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'})
   const info=gl.getExtension('WEBGL_debug_renderer_info')
   const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown'
   await car.prepareCar()
   const geometry=car.assemble()
   const {vertices,indices}=geometry
   check(car.stride===7&&vertices instanceof Float32Array,'Unexpected CPU vertex layout')
   check(vertices.length===212280*7&&vertices.byteLength===5943840,'Unexpected CPU vertex count')
   check(indices.length===630204,'Unexpected CPU index count')
   check(indices instanceof Uint32Array,'Wrong main index type')
   if(candidate)check(indices.byteOffset===8&&indices.buffer.byteLength===5492744&&geometry.packed.buffer===indices.buffer,'Expected one decoded backing store')
   check(indices.every(i=>i<212280),'CPU restart or overflow')
   const indexHash=await digest(indices)
   check(indexHash===expectedIndexHash,'CPU triangle order differs from original mesh')
   const roofHashes=[]
   for(const n of [512,1,31,513,1024]){
    const hits=car.roofContacts(n)
    check(hits.length===n,'Missing roof hits '+n)
    const hash=await digest(new TextEncoder().encode(JSON.stringify(hits)))
    if(n===512)check(hash==='d51edc8507d06bf05f260923ae44ab647a5dafdc932b401a8d6e37e182dd0cf8','Roof contact drift')
    roofHashes.push(hash)
   }
   const source=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.length)
   const sourceHash=await digest(vertices)
   check(sourceHash==='94be0cc9ca00ff1885c5f55efbabb5d1862c8f03ef151fd36e2d0981b689541a','CPU vertex bytes differ')
   check(await digest(indices)===indexHash,'Roof samples mutated CPU indices')
   const shaderHash=await digest(new TextEncoder().encode(car.carVertex+'\n'+car.carFragment))
   const count=indices.length
   const read=(buffer,expected,Type=Uint32Array)=>{
    const old=gl.getParameter(gl.COPY_READ_BUFFER_BINDING)
    gl.bindBuffer(gl.COPY_READ_BUFFER,buffer)
    const bytes=gl.getBufferParameter(gl.COPY_READ_BUFFER,gl.BUFFER_SIZE)
    check(bytes===expected,'GPU buffer size '+bytes+' vs '+expected)
    const raw=new Type(bytes/Type.BYTES_PER_ELEMENT)
    gl.getBufferSubData(gl.COPY_READ_BUFFER,0,raw)
    gl.bindBuffer(gl.COPY_READ_BUFFER,old)
    check(!gl.getError()&&!gl.isContextLost(),'GPU buffer read failed')
    return raw
   }
   const drawElements=gl.drawElements.bind(gl)
   const drawArrays=gl.drawArrays.bind(gl)
   const bufferData=gl.bufferData.bind(gl)
   let calls=[],uploads=[]
   gl.bufferData=function(target,value,...args){
    const n=value?.byteLength??value
    if(target===gl.ARRAY_BUFFER||target===gl.ELEMENT_ARRAY_BUFFER)
     uploads.push({target,n,buffer:gl.getParameter(target===gl.ARRAY_BUFFER?gl.ARRAY_BUFFER_BINDING:gl.ELEMENT_ARRAY_BUFFER_BINDING)})
    return bufferData(target,value,...args)
   }
   function record(args){
    const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
    const vertex=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)
    const element=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)
    if(!vao||!vertex||gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_STRIDE)!==28)return
    const attributes=[0,1,2].map(i=>[
     gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_ENABLED),
     gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_SIZE),
     gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_TYPE),
     gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),
     gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_INTEGER),
     gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_STRIDE),
     gl.getVertexAttribOffset(i,gl.VERTEX_ATTRIB_ARRAY_POINTER),
     gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_DIVISOR),
     gl.getVertexAttrib(i,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)===vertex])
    const offset=attributes[0][6]
    check(offset%28===0,'Misaligned base')
    const expected=[[true,3,gl.FLOAT,false,false,28,offset,0,true],[true,3,gl.FLOAT,false,false,28,offset+12,0,true],
     [true,4,gl.UNSIGNED_BYTE,false,false,28,offset+24,0,true]]
    check(JSON.stringify(attributes)===JSON.stringify(expected),'Unexpected car attributes')
    check(args[0]===gl.TRIANGLES&&element,'Missing indexed geometry')
    calls.push({vao,vertex,element,base:offset/28,count:args[1],type:args[2],offset:args[3],
     framebuffer:gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),program:gl.getParameter(gl.CURRENT_PROGRAM)})
   }
   gl.drawElements=function(...args){
    record(args)
    return drawElements(...args)
   }
   gl.drawArrays=function(...args){
    check(args[2]!==count,'Unexpected expanded array draw')
    return drawArrays(...args)
   }
   async function checkState(){
    calls=[];uploads=[]
    const stage=createStage(canvas)
    check(await stage.select(3,{deferUpgrade:true}),'Redline selection failed')
    const render=(pose,pass)=>{
     const [frame,yaw,pitch]=pose
     const time=frame<0?5:frame/24
     calls=[]
     stage.draw(time,0,0,pass,.65,{shot:frame<0?-1:time,yaw,pitch,split:.37,quality:{width,height}})
     check(!gl.isContextLost()&&!gl.getError(),'Invalid scene draw')
     check(gl.getParameter(gl.VERTEX_ARRAY_BINDING)===null,'VAO leaked into later layers')
     return calls.slice()
    }
    const normal=render([0,0,0],0)
    check(normal.length>0,'Missing main draw')
    const main=normal[0]
    const verifyMain=draws=>{
     check(draws.length>0,'Missing car pass')
     for(const draw of draws){
      check(draw.vao===main.vao&&draw.vertex===main.vertex&&draw.element===main.element,'Main buffers changed')
      check(draw.type===gl.UNSIGNED_INT&&draw.count===count&&draw.base===0&&draw.offset===0,'Main draw changed')
     }
    }
    verifyMain(normal)
    check(normal.some(x=>x.framebuffer===null)&&normal.some(x=>x.framebuffer!==null),'Missing display or mirror draw')
    const mainBytes=read(main.vertex,vertices.byteLength)
    const mainIndices=read(main.element,indices.byteLength,indices.constructor)
    check(mainBytes.every((x,i)=>x===source[i]),'Main vertex bytes changed')
    check(mainIndices.every((x,i)=>x===indices[i]),'GPU local indices differ')
    check(uploads.filter(x=>x.buffer===main.vertex).length===1&&uploads.filter(x=>x.buffer===main.element).length===1,'Main buffers duplicated')
    const before=uploads.length
    const started=performance.now()
    const wireDraws=render(poses[0],4)
    const firstMeshMs=performance.now()-started
    check(wireDraws.length===1,'Expected one car wire draw')
    const wire=wireDraws[0]
    check(normal.every(x=>wire.vao!==x.vao)&&wire.vertex!==main.vertex&&wire.element!==main.element,'Wire must use separate buffers')
    check(wire.type===gl.UNSIGNED_INT&&wire.count===count&&wire.offset===0&&wire.base===0,'Incorrect wire draw')
    const created=uploads.slice(before)
    check(created.length===2,'Unexpected lazy wire upload count '+created.length)
    check(created.filter(x=>x.target===gl.ARRAY_BUFFER&&x.buffer===wire.vertex).length===1,'Missing wire vertex upload')
    check(created.filter(x=>x.target===gl.ELEMENT_ARRAY_BUFFER&&x.buffer===wire.element&&x.n===count*4).length===1,'Missing wire index upload')
    const bytes=created.find(x=>x.target===gl.ARRAY_BUFFER).n
    check(bytes%28===0&&bytes>0&&bytes+count*4<count*28,'Unexpected wire allocation')
    const wireWords=read(wire.vertex,bytes)
    const wireIndices=read(wire.element,count*4)
    const wireSource=car.wireGeometry(geometry)
    check(wireSource.vertices instanceof Uint32Array&&wireSource.indices instanceof Uint32Array,'Expected original wire representation')
    check(wireSource.vertices.length===wireWords.length&&wireSource.vertices.every((x,i)=>x===wireWords[i]),'CPU wire records differ from GPU')
    check(wireSource.indices.length===count&&wireSource.indices.every((x,i)=>x===wireIndices[i]),'CPU wire indices differ from GPU')
    const records=wireWords.length/7
    let changedOrder=0
    const permutations=[0,0,0,0,0,0]
    const texts=['012','021','102','120','201','210']
    for(let i=0;i<count;i+=3){
     let mask=0,permutation=''
     for(let corner=0;corner<3;corner++){
      const slot=i+corner
      const id=wireIndices[slot]
      check(id<records,'Out-of-range or restart element at '+slot)
      const color=id%3
      permutation+=color
      mask|=1<<color
      const original=indices[slot]*7
      for(let k=0;k<7;k++)if(wireWords[id*7+k]!==source[original+k])
       throw Error('Position, normal or detail changed at corner '+slot+' word '+k)
     }
     check(mask===7,'Duplicate barycentric labels at triangle '+i/3)
     if(permutation!=='012')changedOrder++
     permutations[texts.indexOf(permutation)]++
    }
    const wireHash=await digest(wireWords)
    const elementHash=await digest(wireIndices)
    const rgba=()=>{
     const data=new Uint8Array(width*height*4)
     gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
     check(!gl.getError()&&!gl.isContextLost(),'Invalid wire readback')
     return digest(data)
    }
    // Re-render the first pose synchronously. The default framebuffer may
    // have been discarded during the asynchronous buffer hashes above.
    const hashes=[],mainHashes=[],mainPasses=[]
    const initialUploadCount=uploads.length
    for(const pose of poses){
     const beauty=render(pose,0)
     verifyMain(beauty)
     const programs=new Map(),targets=new Map()
     const label=(map,key)=>{
      if(!map.has(key))map.set(key,map.size)
      return map.get(key)
     }
     mainPasses.push(beauty.map(draw=>[
      label(programs,draw.program),draw.framebuffer===null?-1:label(targets,draw.framebuffer)]))
     mainHashes.push(await rgba())
     const draws=render(pose,4)
     check(draws.length===1&&draws[0].vao===wire.vao&&draws[0].element===wire.element&&
      draws[0].type===gl.UNSIGNED_INT&&draws[0].count===count&&draws[0].offset===0&&draws[0].base===0,
      'Wire VAO or elements changed')
     hashes.push(await rgba())
    }
    check(new Set(mainHashes).size>1&&new Set(hashes).size>1,'Repeated or blank wire frames')
    check(uploads.length===initialUploadCount,'Reallocated wire or other buffers during inspection')
    const returnDraw=render([0,0,0],0)
    verifyMain(returnDraw)
    check(read(main.element,indices.byteLength,indices.constructor).every((x,i)=>x===indices[i]),'Wire overwrote the main element buffer')
    check(await digest(vertices)===sourceHash&&await digest(indices)===indexHash,'CPU assembly mutated in the wire path')
    return {report:{firstMeshMs,bytes,records,indexBytes:wireIndices.byteLength,changedOrder,permutations,wireHash,elementHash,hashes,mainHashes,mainPasses},
      main,wire}
   }
   const first=await checkState()
   let restored=null
   if(candidate){
    check(geometry.vertices===null,'Expanded vertices retained after upload and rain contacts')
    const rebuilt=car.assemble()
    check(rebuilt.packed===geometry.packed&&rebuilt.indices===indices,'Lost packed data during re-expansion')
    check(await digest(rebuilt.vertices)===sourceHash,'Fresh expansion differs')
    const ext=gl.getExtension('WEBGL_lose_context')
    check(ext,'Context loss extension unavailable')
    const waitEvent=(type,callback)=>new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Missing '+type)),15000)
     canvas.addEventListener(type,e=>{clearTimeout(timer);callback?.(e);resolve()},{once:true})
    })
    const lost=waitEvent('webglcontextlost',e=>e.preventDefault())
    ext.loseContext()
    await lost
    check(gl.isContextLost(),'Context was not lost')
    const restore=waitEvent('webglcontextrestored')
    await new Promise(r=>setTimeout(r,250))
    ext.restoreContext()
    await restore
    check(!gl.isContextLost(),'Context remained lost')
    const next=await checkState()
    check(next.main.vao!==first.main.vao&&next.main.element!==first.main.element&&next.main.vertex!==first.main.vertex&&
      next.wire.vao!==first.wire.vao&&next.wire.vertex!==first.wire.vertex&&next.wire.element!==first.wire.element,
      'Restoration reused invalid GPU objects')
    const before=first.report,after=next.report
    check(before.wireHash===after.wireHash&&before.elementHash===after.elementHash,'Restored wire bytes diverged')
    restored=after
   }
   return {renderer,stageURL,sceneURL,carURL,sourceHash,indexHash,shaderHash,roofHashes,poses,
     cpu:{vertices:vertices.byteLength,indices:indices.byteLength,indexBacking:indices.buffer.byteLength},
     first:first.report,restored}
  },{candidate,width,height,poses,expectedIndexHash})
  results[arm]={...report,errors,requested}
  save()
  assert.deepEqual(errors,[])
  assert.equal(requested.length,1,'Expected one network request for the car module')
  console.log(arm,report.first.records,report.first.permutations,report.first.hashes.length)
 }finally{await browser.close()}
}
const {reference,repeat,candidate}=results
for(const run of [repeat,candidate]){
 for(const key of ['renderer','stageURL','sceneURL','carURL','sourceHash','indexHash','shaderHash'])
  assert.equal(run[key],reference[key],key+' mismatch')
 assert.deepEqual(run.roofHashes,reference.roofHashes,'Roof samples differ')
 assert.deepEqual(run.first.mainPasses,reference.first.mainPasses,'Changed car pass count or order')
 for(const key of ['wireHash','elementHash'])assert.equal(run.first[key],reference.first[key],key+' mismatch')
}
assert.deepEqual(candidate.restored.mainPasses,reference.first.mainPasses,'Restored car pass changes')
const both=report=>[...report.hashes,...report.mainHashes]
const groups={reference:both(reference.first),repeat:both(repeat.first),candidate:both(candidate.first),restored:both(candidate.restored)}
results.differences={}
for(const group of ['repeat','candidate','restored'])
 results.differences[group]=groups[group].flatMap((hash,i)=>hash===groups.reference[i]?[]:[i])
results.differences.restoreAgainstCandidate=groups.restored.flatMap((hash,i)=>hash===groups.candidate[i]?[]:[i])
save()
console.log('Discrepant pose indices',results.differences)
assert.deepEqual(results.differences,{repeat:[],candidate:[],restored:[],restoreAgainstCandidate:[]})
