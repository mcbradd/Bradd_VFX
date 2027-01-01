import {chromium} from 'playwright'
import express from 'express'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const [base,candidate,mode='normal']=process.argv.slice(2)
const arm=candidate===base?'control':'trial'
assert(['normal','capture'].includes(mode))
// When both builds already use shadow caching, require the same caster
// counts in every pass instead of expecting a new reduction in Final.
const control=arm==='control'||process.argv.includes('--same-policy')
const cold=process.argv.includes('--cold')
const restore=process.argv.find(x=>x.startsWith('--restore='))?.split('=')[1]
assert([undefined,'mesh','final'].includes(restore))

assert(base&&candidate,'Pass paths to reference and candidate Pages checkouts')
const app=express()
app.get('/',(req,res)=>res.send('<!doctype html><style>iframe{width:1920px;height:1200px;transform-origin:0 0;transform:scale(.3);position:absolute;top:0;border:0}</style>'+['old','repeat','candidate'].map((id,i)=>'<iframe style="left:'+i*600+'px" src="/'+id+'/studies/lab/?study=smoke'+(mode==='capture'?'&capture':'')+'" ></iframe>').join('')))
for(const id of ['old','repeat','candidate'])app.use('/'+id,express.static(id==='candidate'?candidate:base))
app.use('/candidate',express.static(base));app.use('/Bradd_VFX',express.static(candidate));app.use('/Bradd_VFX',express.static(base))
const server=app.listen(0,'127.0.0.1')
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 const p=await b.newPage({viewport:{width:1920,height:1080},reducedMotion:'reduce'})
 const loaded=[]
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 await p.addInitScript(({cold})=>{
  if(window===top)return
  window.cold=cold
  window.shadow=0
  window.sections=[]
  window.onFrame=(time,renderer,pass,cam)=>{
   if(window.cold&&!window.first){
    if(pass!==2||time!==0||window.sections.length!==1)throw Error('bad first draw')
    window.first={pass,time,section:window.sections[0]}
   }
   if(!window.send)return
   if(Math.abs(time-window.want)>1e-7||renderer.getRenderTarget()||renderer.info.render.calls<1)throw Error('missed frame')
   const gl=renderer.getContext()
   if(gl.drawingBufferWidth!==1920||gl.drawingBufferHeight!==1080)throw Error('size '+gl.drawingBufferWidth+'x'+gl.drawingBufferHeight)
   const a=new Uint8Array(1920*1080*4)
   gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,a)
   if(gl.getError())throw Error('readback')
   if(pass!==window.wantPass)throw Error('wrong pass')
   const pixels=new Uint32Array(a.buffer)
   let detail=0,wire=0
   const bg=pixels[0]&0xffffff
   for(let j=0;j<pixels.length;j++){
    if((pixels[j]&0xffffff)!==bg)detail++
    if(a[4*j+1]>90&&a[4*j+2]>100&&a[4*j+2]>a[4*j])wire++
   }
   if(detail<4096||pass===2&&wire<1024)throw Error('blank or missing geometry '+detail+' '+wire)
   send({a,cam,shadow:window.shadow,sections:window.sections,pass,time,detail,wire})
   window.send=null
  }
 },{cold})
 await p.route('**/boiler.js?*',async route=>{
  const res=await route.fetch(),source=await res.text()
  const id=new URL(route.request().url()).pathname.split('/')[1]
  const file=(id==='candidate'?candidate:base)+'/studies/lab/boiler.js'
  loaded.push([id,source===fs.readFileSync(file,'utf8')])
  const marker='   dials.covers(mode)'
  assert.equal(source.split(marker).length,2)
  const body=source.replace(marker,marker+`
   window.activeCasters=[]
   if(!window.shadowProbe){
    scene.traverse(o=>{
     if(!o.isMesh&&!o.isLine&&!o.isPoints&&!o.isSprite)return
     const previous=o.onBeforeShadow
     o.onBeforeShadow=function(...args){
      window.shadow++
      window.sections.at(-1).draws++
      // Compare the original renderer to its own preceding draw, including
      // instance transforms. Object IDs stay local to each renderer.
      const pose=[o.id,o.geometry.id,...o.matrixWorld.elements]
      if(o.isInstancedMesh){
       pose.push(o.count)
       const matrices=o.instanceMatrix.array
       for(let j=0;j<o.count*16;j++)pose.push(matrices[j])
      }
      const positions=o.geometry.attributes.position
      if(positions.version)for(const x of positions.array)pose.push(x)
      window.activeCasters.push(pose.join(','))
      return previous.apply(this,args)
     }
    })
    window.shadowProbe=true
   }
   const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)
   if(!sun)throw Error('missing key')
   const section={mode,draws:0,before:!!sun.shadow.map}
   window.sections.push(section)
   if(mode===2&&(!scene.overrideMaterial?.isMeshBasicMaterial||!scene.overrideMaterial.wireframe))throw Error('wrong override')
   if(mode===2)scene.traverseVisible(o=>{
    if(o.material&&[o.material].flat().some(m=>!m.allowOverride))throw Error('override escape')
   })
  `)
  await route.fulfill({response:res,body:body.replace('   lens.render(renderer,camera,mode)',`
   lens.render(renderer,camera,mode)
   section.after=!!sun.shadow.map
   if(section.draws){
    const sample=window.activeCasters.join('|')
    section.same=sample===window.lastCasters
    window.lastCasters=sample
   }`)})
 })
 await p.route('**/lab.js?*',async route=>{
  const res=await route.fetch()
  const source=await res.text()
  const root=new URL(route.request().url()).pathname.startsWith('/candidate/')?candidate:base
  assert.equal(source,fs.readFileSync(root+'/studies/lab/lab.js','utf8'))
  let body=source.replace(/(renderer\.(?:setPixelRatio\(|setDrawingBufferSize\(w,h,))capture\?.*\)/,(_,prefix)=>prefix+'1)')
  assert.notEqual(body,source)
  body=body.replace('const d=zoom*demo.distance','if(window.pose)[yaw,pitch,zoom]=window.pose; const d=zoom*demo.distance')
  const marker='}else render(pass)'
  assert.equal(body.split(marker).length,2)
  body=body.replace(marker,marker+'\n window.onFrame(time,renderer,pass,[yaw,pitch,zoom,variant,gain,...camera.matrixWorld.elements,...camera.projectionMatrix.elements])')
  const launch='last=performance.now()\n frame(last)'
  body=body.replaceAll('\r\n','\n')
  assert.equal(body.split(launch).length,2)
  body=body.replace(launch,"if(window.cold){play(false);time=0;get('passes').children[2].click()}\n "+launch)
  body=body.replace('canvas.hidden=false','window.probeGL=renderer.getContext();canvas.hidden=false')
  await route.fulfill({response:res,body})
 })
 await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'})
 assert.equal(p.frames().length,4)
 for(const f of p.frames().slice(1)){
  await f.waitForSelector('canvas.live',{timeout:75000})
  await f.addStyleTag({content:'#screen{width:1920px!important;height:1080px!important}'})
 }
 await p.waitForTimeout(300)
 const first=await p.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>f.contentWindow.first))
 if(cold)for(const [i,entry] of first.entries()){
  assert.equal(entry.section.before,false)
  const skip=true
  assert.equal(entry.section.after,!skip)
  assert.equal(entry.section.draws===0,skip)
 }
 const data=[]
 const steps=[{frame:0,pass:2}]
 for(const frame of [1,120,236,237,321,334,336,345]){
   for(let j=0;j<26;j++)steps.push({frame,pass:0,pose:[(j+.1)*Math.PI/13,[-.9,.2,1.27,.08][Math.floor(j/7)],[.64,1.7,1][Math.floor(j/10)]]})
 }
 for(let j=0;j<60;j++)steps.push({frame:j*4,pass:0,key:'ArrowRight'})

 for(const frame of [0,120,236,237,321,334,336,345,360,0]){
  for(const pass of [2,2,0,2,1,2,3,2,4,2,0])steps.push({frame,pass})
 }
 for(const key of ['ArrowLeft','ArrowUp','+','ArrowRight','ArrowDown','-']){
  for(const pass of [2,0])steps.push({frame:336,pass,key:pass===2?key:null})
 }
 steps.push({frame:321,pass:2,variant:3},{frame:321,pass:0,variant:3},{frame:0,pass:2,variant:0})
 if(restore){
  const pass=restore==='mesh'?2:0
  steps.push({frame:0,pass},{frame:0,pass:0,restore:true})
 }
 for(let i=0;i<steps.length;i++){
  if(steps[i].restore)await p.evaluate(async()=>{
   await Promise.all([...document.querySelectorAll('iframe')].map(f=>new Promise((resolve,reject)=>{
    const w=f.contentWindow,gl=w.probeGL,ext=gl.getExtension('WEBGL_lose_context')
    if(!ext)return reject(Error('context loss unavailable'))
    const timeout=setTimeout(()=>reject(Error('context recovery timeout')),15000)
    gl.canvas.addEventListener('webglcontextlost',e=>{
     e.preventDefault()
     setTimeout(()=>ext.restoreContext(),100)
    },{once:true})
    gl.canvas.addEventListener('webglcontextrestored',()=>{
     clearTimeout(timeout)
     requestAnimationFrame(()=>requestAnimationFrame(resolve))
    },{once:true})
    ext.loseContext()
   })))
  })
  const result=await p.evaluate(async ({frame,pass,key,variant,control,pose})=>{
   const snaps=await Promise.all([...document.querySelectorAll('iframe')].map(f=>new Promise((resolve,reject)=>{
    const w=f.contentWindow,t=w.document.getElementById('time')
    const timeout=setTimeout(()=>reject(Error('no readback')),5000)
    w.pose=pose;w.want=frame/24
    w.wantPass=pass
    w.shadow=0
    w.sections=[]
    if(key)w.probeGL.canvas.dispatchEvent(new w.KeyboardEvent('keydown',{key}))
    if(variant!=null)w.document.getElementById('variants').children[variant].click()
    w.document.getElementById('passes').children[pass].click()
    w.send=a=>{clearTimeout(timeout);resolve(a)}
    t.step='any';t.value=100*frame/24;t.dispatchEvent(new w.Event('input'))
   })))
   function diff(a,b){
    let peak=0,count=0
    const changed=[]
    const x=new Uint32Array(a.buffer),y=new Uint32Array(b.buffer)
    for(let j=0;j<x.length;j++)if(x[j]!==y[j]){
     count++
     if(changed.length<10)changed.push([j%1920,Math.floor(j/1920),...a.subarray(4*j,4*j+4),...b.subarray(4*j,4*j+4)])
     for(let k=4*j;k<4*j+4;k++)peak=Math.max(peak,Math.abs(a[k]-b[k]))
    }
    return {count,peak,changed}
   }
   for(const s of snaps){
    if(JSON.stringify(s.cam)!==JSON.stringify(snaps[0].cam)||s.time!==snaps[0].time)throw Error('control mismatch')
   }
   const shadow=snaps.map(s=>s.shadow)
   const sections=snaps.map(s=>s.sections)
   for(const [i,list] of sections.entries()){
    const wanted=pass===4?[1,0]:[pass]
    if(JSON.stringify(list.map(x=>x.mode))!==JSON.stringify(wanted))throw Error('pass sequence')
    for(const section of list){
     const skip=pass===2
     if(skip&&section.draws!==0||pass===2&&!skip&&section.draws===0||
       (pass===1||pass===4)&&section.draws===0)throw Error('missing or unexpected casters '+JSON.stringify(list))
    }
    if((pass!==0||control||i<2)&&list.some((x,j)=>x.draws!==sections[0][j].draws))throw Error('shadow mismatch')
   }
   const hashes=await Promise.all(snaps.map(async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',s.a)),v=>v.toString(16).padStart(2,'0')).join('')))
   return {frame,pass,shadow,sections,hashes,cam:snaps[0].cam,detail:snaps.map(s=>s.detail),wire:snaps.map(s=>s.wire),
    repeat:diff(snaps[0].a,snaps[1].a),candidate:diff(snaps[0].a,snaps[2].a),third:diff(snaps[1].a,snaps[2].a)}
  },{...steps[i],control})
  if(result.pass===0&&steps[i-1]?.pass===2)assert(result.shadow[2]>0,'stale depth after Mesh')
  if(steps[i].key)assert.notDeepEqual(result.cam.slice(0,3),data.at(-1).cam.slice(0,3))
  if(steps[i].variant!=null)assert.equal(result.cam[3],steps[i].variant)
  data.push(result)
  if(i%60===0||result.candidate.count||result.repeat.count)console.log(i,result.pass,result.repeat.count,result.candidate.count)
 }
 const resultFile='casters-'+arm+'-'+mode+(cold?'-cold':'')+(restore?'-restore-'+restore:'')+'.json'
 fs.writeFileSync(resultFile,JSON.stringify({first,steps,data,errors}))
 console.log(resultFile,'changed pixel layout x, y from bottom, reference RGBA, comparison RGBA')
 for(const k of ['repeat','candidate'])console.log(k,data.reduce((n,r)=>n+r[k].count,0),Math.max(...data.map(r=>r[k].peak)))
 // A single level of MSAA variance still needs comparison with the repeat.
 console.log('Mesh casters',data.filter(r=>r.pass===2).reduce((n,r)=>n+r.shadow[0],0))
 const sources=await Promise.all(loaded)
 if(!control){
  const saved=data.filter(row=>row.shadow[2]<row.shadow[0])
  assert(saved.length>100&&saved.every(row=>row.pass===0),'Expected shadow reuse in Final only')
  const changed=saved.filter(row=>!row.sections[0][0].same)
  assert.deepEqual(changed.map(row=>row.frame),[],'Reused a shadow after a reference caster changed')
  console.log('Reused shadows on',saved.length,'additional frames')
 }
 console.log(sources)
 assert.deepEqual(sources.sort(),[['candidate',true],['old',true],['repeat',true]])
 assert.deepEqual(errors,[])
 const mesh=data.filter(r=>r.pass===2)
 assert(mesh.every(r=>!r.candidate.count&&!r.repeat.count&&!r.third.count),'Mesh mismatch')
 const nonMesh=data.filter(r=>r.pass!==2&&(r.candidate.count||r.repeat.count))
 if(nonMesh.length){
  console.log('Non-Mesh parity unresolved',nonMesh.length)
  process.exitCode=2
 }else console.log('Exact parity across all views')
}finally{await b.close();server.close()}
