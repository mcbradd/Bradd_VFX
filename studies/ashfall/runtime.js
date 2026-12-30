// The tracked camera looks along +Z. A fragment at source pixel (x,y) and
// depth d lies on the same ray in every department, including the glass.
const common = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
uniform float frame,energy,wind,flow,tapAge,yaw,pitch,pivot,split;
uniform int pass;
uniform vec3 anchor, focus;
uniform vec4 boots;
uniform float inspect, distanceToTarget;
float inspection(){return inspect;}
vec3 anchored(vec3 asset){return asset+anchor;}
uniform vec2 resolution;
vec3 lift(vec2 px, float d){return vec3((px-vec2(640,352))*(d/1152.),d);}
vec3 turnCamera(vec3 v){
 vec2 a=vec2(cos(yaw),sin(yaw)),b=vec2(cos(pitch),sin(pitch));
 v.xz=mat2(a.x,-a.y,a.y,a.x)*v.xz;
 v.yz=mat2(b.x,b.y,-b.y,b.x)*v.yz;
 return v;
}
vec3 cameraPoint(vec3 p){
 return turnCamera(p-focus)+vec3(0.,0.,distanceToTarget);
}
vec4 project(vec3 point){
 vec3 p=cameraPoint(point);
 float aspect=resolution.x/resolution.y;
 float lens=1152./352.*min(1.,.55*aspect);
 // Outside of the fitted cinema frame, a portrait crop favors the performer.
 lens*=mix(1.,1.48,1.-smoothstep(.54,1.16,aspect));
 return vec4(p.xy*vec2(lens/aspect,-lens),p.z*1.0004-.06,p.z);
}
`
const fragment=`
int view(){return pass==3?(gl_FragCoord.x<split*resolution.x?1:0):pass;}
`
// Two normalised channels, no mip levels. The source PNG is the fallback.
// tools/ashfall/pack-fields.py verifies the predictor and decoded digest.
const dataMaps=new Map([
 ['advection.png?v=2',[1520,1368,0,'77b8ca894ba7738f417dfd4bb3cea3dccd60deee1f952e44acb13dc7cc883dcc']],
 ['relief.png?v=1',[512,1824,1,'b5bb87a5564e85fb3170d186fa0025d53af9a7c063e82394f1bc080a7de9ce20']],
 ['hatch-uv.png?v=1',[779,1305,2,'d7346dad5cfdfa04d096ad6aa05ad469f8877a0913ba192d6175431213f816f4']]
])
export function runtime(gl,field){
 function valid(){
   return !gl.isContextLost()&&(!field||gl.isTexture(field))
 }
 const locations=new Map()
 // Start downloads on the original critical path. Share one decoder only
 // while maps are pending, then release it before the first frame.
 let worker
 const pending=new Map()
 function finish(id,pixels){
   const job=pending.get(id)
   if(!job)return
   pending.delete(id)
   clearTimeout(job.timer)
   if(!pixels)job.controller.abort()
   job.resolve(pixels)
   if(!pending.size){
     gl.canvas.removeEventListener('webglcontextlost',stop)
     worker.terminate()
     worker=null
   }
 }
 function stop(){
   for(const id of pending.keys())finish(id)
 }
 let serial=0
 async function decodeMap(url,map){
   const controller=new AbortController()
   if(!worker){
     const current=new Worker(new URL('./fields.js?v=1',import.meta.url))
     worker=current
     gl.canvas.addEventListener('webglcontextlost',stop)
     current.onmessage=({data})=>{
       if(worker===current)finish(data.id,data.pixels)
     }
     current.onerror=current.onmessageerror=event=>{
       event.preventDefault()
       if(worker===current)stop()
     }
   }
   return new Promise(resolve=>{
     const id=++serial
     const job={resolve,controller,timer:setTimeout(()=>finish(id),30000)}
     pending.set(id,job)
     const path=new URL(url.replace('.png?', '.rg?'),import.meta.url)
     fetch(path,{signal:controller.signal}).then(response=>{
       if(!response.ok)throw Error('Missing Ashfall field')
       return response.blob()
     }).then(blob=>{
       if(!pending.has(id))return
       clearTimeout(job.timer)
       job.timer=setTimeout(()=>finish(id),5000)
       worker.postMessage({id,map,blob})
     }).catch(()=>finish(id))
   })
 }
 function program(vertex,fs){
   const p=gl.createProgram()
   for(const [stage,body] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment+fs]]){
     const shader=gl.createShader(stage)
     gl.shaderSource(shader,common+body)
     gl.compileShader(shader)
     gl.attachShader(p,shader)
     gl.deleteShader(shader)
   }
   gl.linkProgram(p)
   return p
 }
 function bind(p,s){
   let u=locations.get(p)
   if(!u){
     if(!gl.getProgramParameter(p,gl.LINK_STATUS))
       throw new Error(gl.getProgramInfoLog(p)+' '+gl.getAttachedShaders(p).map(v=>gl.getShaderInfoLog(v)).join(' '))
     u=Object.fromEntries(['frame','energy','wind','flow','tapAge','yaw','pitch','pivot','split','pass','resolution','focus','anchor','boots','distanceToTarget','inspect'].map(k=>[k,gl.getUniformLocation(p,k)]))
     locations.set(p,u)
   }
   gl.useProgram(p)
   gl.uniform2f(u.resolution,gl.drawingBufferWidth,gl.drawingBufferHeight)
   gl.uniform1i(u.pass,s.pass)
   gl.uniform3fv(u.focus,s.focus)
   gl.uniform3fv(u.anchor,s.anchor)
   gl.uniform4fv(u.boots,s.boots)
   gl.uniform1f(u.distanceToTarget,s.distance)
   gl.uniform1f(u.inspect,s.inspect)
   for(const k of ['frame','energy','wind','flow','tapAge','yaw','pitch','pivot','split'])
     if(u[k]!==null)gl.uniform1f(u[k],s[k])
 }
 const compact=gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096||navigator.deviceMemory<=4||matchMedia('(pointer:coarse)').matches
 function checkUpload(){
   if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Ashfall texture upload failed')
 }
 function tryRG(upload){
   checkUpload()
   try{upload()}catch(error){
     if(!(error instanceof TypeError))throw error
     checkUpload()
     return false
   }
   const status=gl.getError()
   if(gl.isContextLost())throw Error('Ashfall context lost')
   if(status===gl.INVALID_OPERATION||status===gl.INVALID_ENUM)return false
   if(status!==gl.NO_ERROR)throw Error('Ashfall field upload failed')
   return true
 }
 async function texture(url){
   const chart=/^(suit-|basalt|atmosphere)/.test(url)
   const mip=!chart&&!url.includes('.png')&&!url.startsWith('heat.')
   if((chart||url.startsWith('hatch-front.'))&&compact)url='compact/'+url.replace('?v=1','?v=2')
   const map=dataMaps.get(url)
   let pixels
   if(map&&typeof DecompressionStream==='function'&&globalThis.crypto?.subtle){
     try{pixels=await decodeMap(url,map)}catch{}
   }
   let im
   async function bitmap(){
     const response=await fetch(new URL(url,import.meta.url))
     if(!response.ok)throw Error('Missing Ashfall texture '+url)
     return createImageBitmap(await response.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
   }
   if(!valid())throw Error('Ashfall context changed')
   if(!pixels)im=await bitmap()
   if(!valid()){
     im?.close()
     throw Error('Ashfall context changed')
   }
   const t=gl.createTexture()
   try{
     gl.bindTexture(gl.TEXTURE_2D,t)
     if(pixels){
       const ok=tryRG(()=>{
         const alignment=gl.getParameter(gl.UNPACK_ALIGNMENT)
         gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
         try{
           gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,map[0],map[1],0,gl.RG,gl.UNSIGNED_BYTE,pixels)
         }finally{gl.pixelStorei(gl.UNPACK_ALIGNMENT,alignment)}
       })
       if(!ok){
         gl.bindTexture(gl.TEXTURE_2D,null)
         im=await bitmap()
         if(!valid()){
           im.close()
           throw Error('Ashfall context changed')
         }
         gl.bindTexture(gl.TEXTURE_2D,t)
       }
     }
     if(im){
       try{
         gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
         if(map)checkUpload()
       }finally{im.close()}
     }
     for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
     if(mip)gl.generateMipmap(gl.TEXTURE_2D)
     gl.bindTexture(gl.TEXTURE_2D,null)
   }catch(error){
     gl.deleteTexture(t)
     throw error
   }
   return t
 }
 function begin(){
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.bindVertexArray(null)
   gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
   gl.disable(gl.CULL_FACE)
   gl.disable(gl.BLEND)
   gl.disable(gl.SCISSOR_TEST)
   gl.enable(gl.DEPTH_TEST)
   gl.depthFunc(gl.LEQUAL)
   gl.depthMask(true)
   gl.colorMask(true,true,true,true)
   gl.clearColor(.065,.04,.027,1)
   gl.clearDepth(1)
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 }
 return {gl,program,bind,texture,begin}
}
