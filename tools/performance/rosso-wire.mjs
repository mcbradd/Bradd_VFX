import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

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
   await route.fulfill({response,body:code+'\nexport {assemble,stride,carVertex,carFragment}\n'})
  })
  await page.goto(new URL('studies/site.css',root).href)
  const report=await page.evaluate(async ({candidate,width,height,poses})=>{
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
   const {vertices,indices}=car.assemble()
   check(car.stride===7&&vertices instanceof Float32Array,'Unexpected CPU vertex layout')
   check(vertices.length===212280*7&&vertices.byteLength===5943840,'Unexpected CPU vertex count')
   check(indices instanceof Uint32Array&&indices.length===630204&&indices.byteLength===2520816,'Unexpected CPU index count')
   if(candidate)check(indices.byteOffset===0&&indices.buffer.byteLength===indices.byteLength,'CPU index view retains unrelated bytes')
   const source=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.length)
   const sourceHash=await digest(vertices)
   check(sourceHash==='94be0cc9ca00ff1885c5f55efbabb5d1862c8f03ef151fd36e2d0981b689541a','CPU vertex bytes differ')
   const indexHash=await digest(indices)
   const shaderHash=await digest(new TextEncoder().encode(car.carVertex+'\n'+car.carFragment))
   const count=indices.length
   const read=(buffer,expected)=>{
    const old=gl.getParameter(gl.COPY_READ_BUFFER_BINDING)
    gl.bindBuffer(gl.COPY_READ_BUFFER,buffer)
    const bytes=gl.getBufferParameter(gl.COPY_READ_BUFFER,gl.BUFFER_SIZE)
    check(bytes===expected,'GPU buffer size '+bytes+' vs '+expected)
    const raw=new Uint32Array(bytes/4)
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
   function record(kind,args){
    const vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
    const vertex=gl.getVertexAttrib(0,gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)
    const element=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)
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
    const expected=[[true,3,gl.FLOAT,false,false,28,0,0,true],[true,3,gl.FLOAT,false,false,28,12,0,true],
     [true,4,gl.UNSIGNED_BYTE,false,false,28,24,0,true]]
    check(JSON.stringify(attributes)===JSON.stringify(expected),'Unexpected wire attribute binding')
    check(vao&&vertex,'Missing VAO or vertex buffer')
    check(args[0]===gl.TRIANGLES,'Expected triangles')
    if(kind==='elements')check(args[1]===count&&args[2]===gl.UNSIGNED_INT&&args[3]===0&&element,'Incorrect indexed draw')
    else check(args[1]===0&&args[2]===count&&!element,'Incorrect legacy draw')
    calls.push({kind,vao,vertex,element})
   }
   gl.drawElements=function(...args){
    if(args[1]===count)record('elements',args)
    return drawElements(...args)
   }
   gl.drawArrays=function(...args){
    if(args[2]===count)record('arrays',args)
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
    check(normal.length>0&&normal.every(x=>x.kind==='elements'),'Missing original indexed draw')
    const main=normal[0]
    check(normal.every(x=>x.vao===main.vao&&x.vertex===main.vertex&&x.element===main.element),'Main draws changed VAO')
    const mainBytes=read(main.vertex,vertices.byteLength)
    const mainIndices=read(main.element,indices.byteLength)
    check(mainBytes.every((x,i)=>x===source[i]),'Main vertex bytes changed')
    check(mainIndices.every((x,i)=>x===indices[i]),'Main index order changed')
    const before=uploads.length
    const wireDraws=render(poses[0],4)
    check(wireDraws.length===1,'Expected one car wire draw')
    const wire=wireDraws[0]
    check(wire.vao!==main.vao,'Wire must use a separate VAO')
    check(wire.kind===(candidate?'elements':'arrays'),'Wrong wire draw path')
    if(candidate)check(wire.element!==main.element,'Wire must use a separate element buffer')
    const created=uploads.slice(before)
    check(created.length===1+(candidate?1:0),'Unexpected lazy wire upload count '+created.length)
    check(created.filter(x=>x.target===gl.ARRAY_BUFFER&&x.buffer===wire.vertex).length===1,'Missing wire vertex upload')
    if(candidate)check(created.filter(x=>x.target===gl.ELEMENT_ARRAY_BUFFER&&x.buffer===wire.element&&x.n===indices.byteLength).length===1,'Missing wire index upload')
    const bytes=created.find(x=>x.target===gl.ARRAY_BUFFER).n
    check(bytes%28===0&&bytes>0,'Invalid wire record size')
    if(candidate)check(bytes+indices.byteLength<count*28,'Wire allocation did not shrink')
    else check(bytes===count*28,'Unexpected reference wire allocation')
    const wireWords=read(wire.vertex,bytes)
    const wireIndices=candidate?read(wire.element,indices.byteLength):null
    const records=wireWords.length/7
    let changedOrder=0
    const permutations=[0,0,0,0,0,0]
    const texts=['012','021','102','120','201','210']
    for(let i=0;i<count;i+=3){
     let mask=0,permutation=''
     for(let corner=0;corner<3;corner++){
      const slot=i+corner
      const id=wireIndices?wireIndices[slot]:slot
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
    const elementHash=wireIndices?await digest(wireIndices):null
    const rgba=()=>{
     const data=new Uint8Array(width*height*4)
     gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
     check(!gl.getError()&&!gl.isContextLost(),'Invalid wire readback')
     return digest(data)
    }
    // Re-render the first pose synchronously. The default framebuffer may
    // have been discarded during the asynchronous buffer hashes above.
    const hashes=[]
    const initialUploadCount=uploads.length
    for(const pose of poses){
     const draws=render(pose,4)
     check(draws.length===1&&draws[0].vao===wire.vao&&draws[0].element===wire.element,'Wire VAO or elements changed')
     hashes.push(await rgba())
    }
    check(new Set(hashes).size>1,'Repeated or blank wire frames')
    check(uploads.length===initialUploadCount,'Reallocated wire or other buffers during inspection')
    const returnDraw=render([0,0,0],0)
    check(returnDraw.length>0&&returnDraw.every(x=>x.vao===main.vao&&x.element===main.element),'Main VAO lost original elements')
    check(read(main.element,indices.byteLength).every((x,i)=>x===indices[i]),'Wire overwrote the main element buffer')
    check(await digest(vertices)===sourceHash&&await digest(indices)===indexHash,'CPU assembly mutated in the wire path')
    return {report:{bytes,records,indexBytes:wireIndices?.byteLength??0,changedOrder,permutations,wireHash,elementHash,hashes},
      main,wire}
   }
   const first=await checkState()
   let restored=null
   if(candidate){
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
    check(next.main.vao!==first.main.vao&&next.wire.vao!==first.wire.vao&&next.wire.element!==first.wire.element,
      'Restoration reused invalid GPU objects')
    const before=first.report,after=next.report
    check(before.wireHash===after.wireHash&&before.elementHash===after.elementHash,'Restored wire bytes diverged')
    restored=after
   }
   return {renderer,stageURL,sceneURL,carURL,sourceHash,indexHash,shaderHash,poses,
     cpu:{vertices:vertices.byteLength,indices:indices.byteLength,indexBacking:indices.buffer.byteLength},
     first:first.report,restored}
  },{candidate,width,height,poses})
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
}
const groups={reference:reference.first.hashes,repeat:repeat.first.hashes,candidate:candidate.first.hashes,restored:candidate.restored.hashes}
results.differences={}
for(const group of ['repeat','candidate','restored'])
 results.differences[group]=groups[group].flatMap((hash,i)=>hash===groups.reference[i]?[]:[i])
results.differences.restoreAgainstCandidate=groups.restored.flatMap((hash,i)=>hash===groups.candidate[i]?[]:[i])
save()
console.log('Discrepant pose indices',results.differences)
assert.deepEqual(results.differences,{repeat:[],candidate:[],restored:[],restoreAgainstCandidate:[]})
