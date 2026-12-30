// node tools/performance/redline-frames.mjs startup|settled <reference site root> <candidate site root>
// Compare each as the first context in a fresh Chrome process. A second
// context in the same process can change the reference's own frame hashes.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const [suite,...sites]=process.argv.slice(2)
assert(['startup','settled'].includes(suite)&&sites.length===2,'Pass startup or settled and two site roots')
const id=3,frames=360
let reference
const poses=[
   ...Array.from({length:frames},(_,i)=>[i,0,0,0]),
   ...[-1,0,Math.floor(frames*.8)].flatMap(f=>[-1.7,-.4,0,.4,1.7].flatMap(p=>Array.from({length:16},(_,i)=>[f,i*Math.PI/8,p,0]))),
   ...[0,1,2,3,4].flatMap(pass=>[0,frames*.8,-1].map(f=>[f,Math.PI*.45,-.3,pass,true]))
  ]

for(const site of sites){
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
   const page=await browser.newPage({viewport:{width:1920,height:1080}})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
   page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text())})
   const root=site.replace(/\/$/,'')+'/studies/'
   await page.goto(root+'site.css')
   const setup=await page.evaluate(async ([id,suite])=>{
    const html=await (await fetch('./')).text()
    const {createStage}=await import('./'+html.match(/stage\.js\?v=\d+/)[0])
    const canvas=document.createElement('canvas')
    canvas.width=1920
    canvas.height=1080
    const stage=createStage(canvas),gl=canvas.getContext('webgl2')
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown'
    const start=performance.now()
    await stage.select(id,{deferUpgrade:true})
    const selected=performance.now()-start
    if(id===3&&suite==='settled'){
     const remove=gl.deleteProgram.bind(gl)
     let replaced=0
     gl.deleteProgram=p=>{replaced++;remove(p)}
     stage.draw(0,0,0,0,.65,{upgrade:true,shot:0})
     for(let i=0;i<500&&replaced<3;i++)await new Promise(r=>setTimeout(r,20))
     if(replaced!==3)throw Error('Expected exactly three retired backdrop programs, saw '+replaced)
    }
    window.capture=async ([frame,yaw,pitch,pass,interact])=>{
     const t=frame<0?5:frame/24
     const opts={shot:frame<0?-1:t,yaw,pitch,split:.37,quality:{width:1920,height:1080}}
     if(interact)Object.assign(opts,{tap:{time:t-.13,x:.3,y:.6},steering:.2,amount:.8})
     const query=ext&&gl.createQuery()
     if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
     const start=performance.now()
     stage.draw(t,interact ? .31:0,interact?-.2:0,pass,.65,opts)
     const submit=performance.now()-start
     if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)
     const raw=new Uint8Array(1920*1080*4)
     gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,raw)
     const wait=performance.now()-start
     if(gl.isContextLost()||gl.getError())throw Error('Invalid WebGL draw')
     let gpu=null
     if(query){
      for(let i=0;i<80&&!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE);i++)await new Promise(r=>setTimeout(r,10))
      if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(ext.GPU_DISJOINT_EXT))gpu=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
      gl.deleteQuery(query)
     }
     const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',raw))
     return {hash:Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join(''),gpu,submit,wait}
    }
    return {renderer,selected,hasTimer:!!ext}
   },[id,suite])
   console.log(site,setup)
   const results=[]
   for(const [i,pose] of poses.entries()){
    const result=await page.evaluate(pose=>window.capture(pose),pose)
    results.push({pose,...result})
    if(i<4||i%100===0)console.log(i,pose,result)
   }

   assert.deepEqual(errors,[])
   if(reference){
    assert.equal(reference.setup.renderer,setup.renderer)
    const differences=results.filter((r,j)=>r.hash!==reference.results[j].hash)
    console.log(suite,'different frames',differences.length,'of',results.length)
    assert.deepEqual(differences.map(r=>r.pose),[])
   }else reference={setup,results}
 }finally{await browser.close()}
}
