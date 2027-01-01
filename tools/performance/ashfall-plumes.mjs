// node tools/performance/ashfall-plumes.mjs BEFORE AFTER [--short] [--cycle] [--serial] [--coarse] [--reverse]
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import express from 'express'
import {once} from 'node:events'
import {resolve,sep} from 'node:path'
const [before,after,...flags]=process.argv.slice(2)
assert(before&&after,'Provide the complete before and after checkouts')
const root=resolve(before)+sep
assert(flags.every(x=>['--short','--cycle','--serial','--reverse','--odd','--portrait','--software','--coarse'].includes(x)))
const poses=[]
const short=flags.includes('--short')
const sourceFrames=short?[0,110,111,122,123,124,125,126,163,181,331,348,354,360]:
 [0,1,23,29,30,83,107,108,109,110,111,112,120,121,122,123,124,125,126,127,141,142,151,152,162,163,164,180,181,184,187,188,189,193,229,230,231,304,305,306,330,331,332,347,348,349,353,354,355,359,360]
const settings=[[.5,.65,.65],[0,0,0],[1,1,1],[0,1,0],[1,0,1]]
function add(frame,extra={}){
 poses.push({frame,pass:0,wind:.5,energy:.65,amount:.65,split:.5,yaw:0,pitch:0,x:0,y:0,mode:'directed',...extra})
}
for(const frame of sourceFrames){
 add(frame)
 if(!short||[122,123,124,348].includes(frame)){
   for(const [wind,energy,amount] of settings.slice(1))add(frame,{wind,energy,amount})
 }
}
for(const frame of [122,123,124,348])for(const pass of [1,2,3,4,5,6]){
 for(const split of pass===3?[.04,.5,.96]:[.5])add(frame,{pass,split,wind:frame%2,energy:1,amount:0})
}
for(const frame of [122,123,124,348]){
 const angles=short?[[0,0],[Math.PI,-.86],[-Math.PI/2,1.12]]:
   [0,1e-6,.023999,.024001,.479999,.480001,Math.PI/2,Math.PI,-Math.PI/2,-Math.PI].flatMap(yaw=>
     [-.86,-.207,0,.4,1.12].map(pitch=>[yaw,pitch]))
 for(const [yaw,pitch] of angles)add(frame,{mode:'free',yaw,pitch,x:frame%2?1:-1,y:frame%2?-1:1,wind:frame%2,energy:frame%2,amount:1})
}
for(const tick of short?[0,10,11,12,13,14,102,103]:[0,1,9,10,11,12,13,14,15,16,17,52,69,70,71,102,103,104,219,220,221,236,237,238,249,250,251,361,372,373,374]){
 for(const pass of short?[0]:[0,2,3]){
   const frame=(111+tick)%361
   add(frame,{mode:'tap',tick,pass,split:.37,yaw:-.23,pitch:.19,x:1,y:-1,wind:tick%2,energy:1-tick%2,amount:tick%2})
 }
}
for(const tick of [11,12,13])for(const shift of [-2e-6,2e-6])
 add(111+tick+(shift<0?-1:0),{mode:'tap',tick,shift,yaw:.17,pitch:-.13,wind:1,energy:.85})
// A future tap must not activate the launch until its timestamp.
add(122,{mode:'future',x:-1,y:1})
// Preserve the boundary and diagnostic poses, then run a continuous take.
if(flags.includes('--cycle')){
 for(let frame=0;frame<=360;frame++)add(frame)
 add(0)
}
const width=flags.includes('--portrait')?1080:flags.includes('--odd')?1919:1920
const height=flags.includes('--portrait')?1920:flags.includes('--odd')?1079:1080
const variants=['stock','repeat','candidate']
const results={}
const app=express();app.get('/favicon.ico',(_,r)=>r.status(204).end())
const checkout=name=>name==='candidate'?resolve(after)+sep:root
for(const name of variants)app.use('/'+name,express.static(checkout(name)))
const server=app.listen(0,'127.0.0.1')
await once(server,'listening')
try{
 for(const name of flags.includes('--reverse')?variants.slice().reverse():variants){
   const browser=await chromium.launch({channel:'chrome',args:flags.includes('--software')?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]})
   try{
     const page=await browser.newPage({viewport:{width,height},hasTouch:flags.includes('--coarse')})
     const responses=new Map(),errors=[]
     page.on('pageerror',e=>errors.push(e.message))
     page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
     page.on('response',r=>{
       const {pathname}=new URL(r.url())
       if(r.status()>=400)errors.push(pathname)
       // A module shared with the worker can have two responses. Collect
       // the body immediately, before a finished worker drops its handle.
       if(pathname.endsWith('.js')){
         const key=pathname.slice(name.length+2)
         if(!responses.has(key))responses.set(key,[])
         responses.get(key).push(r.body().then(body=>createHash('sha256').update(body).digest('hex'),
           error=>({error:error.message})))
       }
     })
     await page.goto('http://127.0.0.1:'+server.address().port+'/'+name+'/studies/site.css')
     const renderer=await page.evaluate(async ({width,height,serial})=>{
       const html=await (await fetch('./')).text()
       const tag=html.match(/stage\.js\?v=\d+/)[0]
       const {createStage}=await import('./'+tag)
       const canvas=document.createElement('canvas')
       canvas.width=width
       canvas.height=height
       const stage=createStage(canvas)
       const gl=canvas.getContext('webgl2')
       const extension=gl.getExtension.bind(gl)
       if(serial)gl.getExtension=name=>name==='KHR_parallel_shader_compile'?null:extension(name)
       const get=gl.getUniformLocation.bind(gl),use=gl.useProgram.bind(gl)
       const uniform=gl.uniform3f.bind(gl),set=gl.uniform1f.bind(gl)
       const draw=gl.drawArrays.bind(gl),disable=gl.disable.bind(gl)
       const shaderSource=gl.shaderSource.bind(gl)
       const programs=new WeakSet(),frames=new WeakSet(),origins=new WeakSet()
       let current,frameUniform,origin,checkpoint,draws=[],steps
       const read=()=>{
         const pixels=new Uint8Array(width*height*4)
         gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
         if(gl.getError())throw Error('Invalid plume checkpoint')
         return pixels
       }
       gl.shaderSource=(shader,source)=>{
         if(source.includes('float stepT=farT/float(')){
           const m=source.match(/float stepT=farT\/float\((\d+)\)/)
           if(!m)throw Error('Missing plume step count')
           steps=Number(m[1])
         }
         shaderSource(shader,source)
       }
       gl.getUniformLocation=(program,name)=>{
         const loc=get(program,name)
         if(loc&&name==='origin'){programs.add(program);origins.add(loc)}
         if(loc&&name==='frame')frames.add(loc)
         return loc
       }
       gl.useProgram=program=>{current=program;use(program)}
       gl.uniform3f=(loc,x,y,z)=>{
         if(loc&&origins.has(loc))origin=x
         uniform(loc,x,y,z)
       }
       // The fourth vent is a vector uniform, and the summit opens at 124.
       const vector=gl.uniform3fv.bind(gl)
       gl.uniform3fv=(loc,values,...rest)=>{
         if(loc&&origins.has(loc))origin=values[rest[0]||0]
         vector(loc,values,...rest)
       }
       gl.uniform1f=(loc,value)=>{
         if(loc&&frames.has(loc)&&programs.has(current))frameUniform=value
         set(loc,value)
       }
       gl.drawArrays=(...args)=>{
         if(programs.has(current)){
           if(args[0]!==gl.TRIANGLES||args[1]!==0||args[2]!==36)
             throw Error('Unexpected plume submission')
           if(!gl.isEnabled(gl.BLEND)||gl.getParameter(gl.DEPTH_WRITEMASK)||
              gl.getParameter(gl.BLEND_SRC_RGB)!==gl.ONE||gl.getParameter(gl.BLEND_DST_RGB)!==gl.ONE_MINUS_SRC_ALPHA)
             throw Error('Unexpected plume blend or depth state')
           draws.push(origin)
         }
         draw(...args)
       }
       gl.disable=cap=>{
         disable(cap)
         if(cap===gl.BLEND&&programs.has(current)&&draws.length)checkpoint=read()
       }
       // Startup may warm programs. It must never draw on the visible canvas.
       const submissions=[]
       const duringLoad=gl.drawArrays
       gl.drawArrays=(...args)=>{
         if(!gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING))throw Error('Startup drew on screen')
         const viewport=gl.getParameter(gl.VIEWPORT)
         if(viewport.join(',')==='1,1,1,1'){
           if(args.join(',')!==[gl.TRIANGLES,0,3].join(','))throw Error('Invalid startup triangle')
           submissions.push(gl.getParameter(gl.DRAW_BUFFER1)===gl.COLOR_ATTACHMENT1?2:1)
         }
         duringLoad(...args)
       }
       await stage.select(0)
       gl.drawArrays=duringLoad
       if(gl.getError()||gl.isContextLost())throw Error('Invalid startup state')
       const parallel=gl.getExtension('KHR_parallel_shader_compile')
       if(!parallel&&submissions.length)throw Error('Unsupported parallel startup')
       if(location.pathname.startsWith('/candidate/')&&parallel&&submissions.sort().join(',')!=='1,1,2')
         throw Error('Expected two mesh programs and a two-target volume program')
       const coarse=matchMedia('(pointer: coarse)').matches
       if(steps!==(coarse?24:42))throw Error('Unexpected sample budget')
       const info=gl.getExtension('WEBGL_debug_renderer_info')
       const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
       window.capture=async poses=>{
         const hashes=[]
         for(const p of poses){
           const {frame,pass,mode,tick,x,y,yaw,pitch,energy,wind,amount,split}=p
           const time=mode==='tap'?1.125+(tick+(p.shift||0))/24:frame/24
           const tap=mode==='tap'?{time:1.125,x,y}:mode==='future'?{time:time+.1,x,y}:undefined
           draws=[];checkpoint=null;frameUniform=null;origin=null
           stage.draw(time,x,y,pass,energy,{tap,shot:mode==='directed'?time:-1,yaw,pitch,amount,steering:wind,split})
           const active=pass!==1&&pass!==4
           const expected=active?[-8.2,4.54,1.15]:[]
           if(active&&frame>123)expected.push(5.845)
           if(active)expected.push(3.23)
           if(JSON.stringify(draws)!==JSON.stringify(expected)||active&&frameUniform!==frame||active!==!!checkpoint)
             throw Error('Unexpected plume coverage '+JSON.stringify({draws,expected,frameUniform,p}))
           if(gl.isContextLost()||gl.getError())throw Error('Failed draw')
           const raw=read()
           hashes.push([checkpoint?await hash(checkpoint):null,await hash(raw)])
         }
         return hashes
       }
       return [steps,coarse,gl.getParameter(gl.DEPTH_BITS),info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown']
     },{width,height,serial:flags.includes('--serial')})
     const sources=['stage','ashfall','ashfall/valley','ashfall/plumes','ashfall/runtime',
       'ashfall/hatch','ashfall/fittings','ashfall/air','ashfall/contact','ashfall/meteor']
     if(name==='candidate')sources.push('ashfall/turbulence')
     for(const module of sources){
       const key='studies/'+module+'.js'
       assert.ok(responses.has(key),key)
       const copies=await Promise.all(responses.get(key))
       const digests=copies.filter(value=>typeof value==='string')
       assert.ok(digests.length,key+' '+JSON.stringify(copies))
       const expected=createHash('sha256').update(readFileSync(checkout(name)+key)).digest('hex')
       for(const digest of digests)assert.equal(digest,expected,key)
     }
     assert.equal(renderer[1],flags.includes('--coarse'),'Pointer profile mismatch')
     const hashes=[]
     for(let i=0;i<poses.length;i+=8)hashes.push(...await page.evaluate(poses=>window.capture(poses),poses.slice(i,i+8)))
     assert.deepEqual(errors,[])
     assert.equal(hashes.length,poses.length)
     results[name]={hashes,renderer}
     console.log(name,renderer,hashes.length)
   }finally{await browser.close()}
 }
 for(const [base,test] of variants.slice(1).map(x=>['stock',x])){
   assert.deepEqual(results[test].renderer,results[base].renderer)
   for(const [j,checkpoint] of ['plumes','final'].entries()){
     const misses=poses.filter((_,i)=>results[test].hashes[i][j]!==results[base].hashes[i][j])
     console.log(base,test,checkpoint,misses.length,misses.slice(0,6))
     if(misses.length)process.exitCode=1
   }
 }
}finally{server.close()}
