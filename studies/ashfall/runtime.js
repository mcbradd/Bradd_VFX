import {runoffLights} from './runoff.js?v=64515'

// The tracked camera looks along +Z. A fragment at source pixel (x,y) and
// depth d lies on the same ray in every department, including the glass.
const common = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
uniform float frame,energy,wind,flow,tapAge,yaw,pitch,pivot,split;
uniform int pass;
uniform vec4 lavaLoads[2];
uniform vec3 anchor, focus;
uniform vec4 boots,solePressure;
uniform float coneRadiance,fractureHeat;
uniform vec2 impactLight;
uniform float inspect, distanceToTarget;
float inspection(){return inspect;}
// Geological coordinates are relative to the survey point above the apron.
// One unit on the distant relief is 96 metres. The fixed survey origin
// keeps both stereo parallax and user orbits independent of the shot clock.
const vec3 survey=vec3(-.145,-1.57,-3.98);
vec3 summitPoint(vec3 p){return survey+96.*(p-survey);}
// Carry the launch and its wake down the survey rays into the local
// ballistic solve. Each parcel keeps the scale of its emission point.
vec3 approachPoint(vec3 p,float born){
 float t=1.-smoothstep(111.,159.,born);
 return p+95.*t*t*(p-survey);
}
vec3 anchored(vec3 asset){return asset+anchor;}
uniform vec2 resolution;
vec3 lift(vec2 px, float d){return vec3((px-vec2(640,352))*(d/1152.),d);}
#ifdef SUIT_INSPECTOR
uniform mat3 orbitBasis;
uniform float magnification;
vec3 turnCamera(vec3 v){return orbitBasis*v;}
#else
vec3 turnCamera(vec3 v){
 vec2 a=vec2(cos(yaw),sin(yaw)),b=vec2(cos(pitch),sin(pitch));
 v.xz=mat2(a.x,-a.y,a.y,a.x)*v.xz;
 v.yz=mat2(b.x,b.y,-b.y,b.x)*v.yz;
 return v;
}
#endif
vec3 cameraPoint(vec3 p){
 return turnCamera(p-focus)+vec3(0.,0.,distanceToTarget);
}
vec4 project(vec3 point){
 vec3 p=cameraPoint(point);
 float aspect=resolution.x/resolution.y;
 float lens=1152./352.*min(1.,.55*aspect);
 // Outside of the fitted cinema frame, a portrait crop favors the performer.
 lens*=mix(1.,1.48,1.-smoothstep(.54,1.16,aspect));
 #ifdef SUIT_INSPECTOR
 lens*=magnification;
 #endif
 // Preserve the contact range and the fog depth decode through 26 m.
 // Reserve the remaining depth interval for the kilometre-scale relief.
 float z=p.z>26.?p.z*(1.000007-.049782/p.z):p.z*1.0004-.06;
 return vec4(p.xy*vec2(lens/aspect,-lens),z,p.z);
}
`
const fragment=`
// The hot face subtends a finite solid angle at close range.
float incidentImpact(float distanceSquared){
 return impactLight.x/(impactLight.y+distanceSquared);
}
// Contact shadows and reflected light follow the same two bodies as the mesh.
vec3 runoffLight(vec3 base,vec3 p,vec3 n,vec3 reflection,float textureWeight){
 for(int i=0;i<2;i++){
   vec4 load=lavaLoads[i];
   if(load.w<=0.)continue;
   vec3 delta=load.xyz-p;
   float d=length(delta);
   float radius=i==0?.073:.039;
   float gap=max(0.,d-radius);
   vec3 direction=delta/max(.001,d);
   float bounce=max(0.,dot(n,direction));
   float shine=pow(max(0.,dot(reflection,direction)),8.);
   float contact=exp(-gap*2.4/radius);
   base*=1.-.37*contact*smoothstep(0.,.12,load.w);
   // Diffuse return from the hot fold lights the lee side of
   // nearby clinker, even where its normal is at grazing incidence.
   float glow=load.w*exp(-8.6*gap)*(.44*bounce+.29*shine+.16);
   base+=vec3(.83,.21,.041)*glow*textureWeight;
 }
 return base;
}
int view(){return pass==3?(gl_FragCoord.x<split*resolution.x?1:0):pass;}
`
export function runtime(gl,field,inspector=false){
 const prefix=inspector?common.replace('#version 300 es','#version 300 es\n#define SUIT_INSPECTOR'):common
 const parallel=gl.getExtension('KHR_parallel_shader_compile')
 const locations=new Map()
 // Queue locations until all shader links have been submitted. Asking
 // the driver for a uniform too early can serialize unrelated programs.
 const pending=[], programs=new Set()
 function verify(p){
   if(!programs.has(p))return
   if(!gl.getProgramParameter(p,gl.LINK_STATUS))
     throw new Error(gl.getProgramInfoLog(p)+' '+gl.getAttachedShaders(p).map(v=>gl.getShaderInfoLog(v)).join(' '))
   programs.delete(p)
 }
 function discard(p){
   firstUses.delete(p)
   programs.delete(p)
   gl.deleteProgram(p)
 }
 function afterLinks(resolve){pending.push(resolve)}
 // Programs can finish linking well before the last one does. Some
 // backends also specialize the pixel outputs and vertex layout on
 // first use. Trigger that work while the other links are in flight.
 const firstUses=new Map()
 function firstUse(p,vao=null,volume=false){
   if(parallel&&!inspector)firstUses.set(p,{vao,volume})
 }
 function prepare(p,{vao,volume}){
   const previous=gl.getParameter(gl.CURRENT_PROGRAM)
   const array=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
   const viewport=gl.getParameter(gl.VIEWPORT)
   const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
   const active=gl.getParameter(gl.ACTIVE_TEXTURE)
   gl.activeTexture(gl.TEXTURE0)
   const tex=gl.getParameter(gl.TEXTURE_BINDING_2D)
   gl.activeTexture(gl.TEXTURE1)
   const lut=gl.getParameter(gl.TEXTURE_BINDING_3D)
   const buffer=gl.createFramebuffer()
   const textures=[]
   try{
     if(!buffer)return
     gl.bindTexture(gl.TEXTURE_3D,field)
     gl.activeTexture(gl.TEXTURE0)
     gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,buffer)
     const slots=volume?[gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]:[gl.COLOR_ATTACHMENT0]
     // The last texture supplies the default sampler2D on unit 0. It
     // cannot be attached to the draw target (a feedback loop).
     for(const slot of [...slots,null]){
       const texture=gl.createTexture()
       if(!texture)return
       textures.push(texture)
       gl.bindTexture(gl.TEXTURE_2D,texture)
       gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1,1)
       if(slot!==null)gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,slot,gl.TEXTURE_2D,texture,0)
     }
     gl.drawBuffers(slots)
     if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return
     gl.useProgram(p)
     gl.bindVertexArray(vao)
     gl.uniform2f(gl.getUniformLocation(p,'resolution'),1,1)
     gl.uniform1f(gl.getUniformLocation(p,'distanceToTarget'),4)
     if(volume)for(const name of ['field','localAir','valleyAir','erosion']){
       gl.uniform1i(gl.getUniformLocation(p,name),1)
     }
     // The viewport lies outside the single texel, so no fragments run.
     gl.viewport(1,1,1,1)
     gl.drawArrays(gl.TRIANGLES,0,3)
   }finally{
     gl.useProgram(previous)
     gl.bindVertexArray(array)
     gl.viewport(...viewport)
     gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,target)
     gl.activeTexture(gl.TEXTURE0)
     gl.bindTexture(gl.TEXTURE_2D,tex)
     gl.activeTexture(gl.TEXTURE1)
     gl.bindTexture(gl.TEXTURE_3D,lut)
     gl.activeTexture(active)
     gl.deleteFramebuffer(buffer)
     for(const texture of textures)gl.deleteTexture(texture)
   }
 }
 async function prepareReady(){
   for(const [p,layout] of firstUses){
     if(!gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR))continue
     firstUses.delete(p)
     if(!gl.isTexture(field))throw Error('Context changed during Ashfall startup')
     verify(p)
     prepare(p,layout)
     // Even an isTexture check can wait for an earlier draw in the
     // command stream. Yield until that work has passed the driver.
     const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
     if(!fence)continue
     try{
       gl.flush()
       // A driver that never signals this optional fence must not
       // strand the shot. Normal rendering still orders the commands.
       const deadline=performance.now()+1500
       do{
         await new Promise(requestAnimationFrame)
         if(gl.isContextLost())throw Error('Lost Ashfall context')
       }while(performance.now()<deadline&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
     }finally{
       gl.deleteSync(fence)
     }
   }
 }

 async function finishLinks(){
   // LINK_STATUS blocks the main thread on several mobile drivers. Poll
   // completion without blocking playback or input while the GPU links.
   if(parallel){
     gl.flush()
     for(const p of programs){
       while(!gl.isContextLost()&&!gl.getProgramParameter(p,parallel.COMPLETION_STATUS_KHR)){
         if(firstUses.size)await prepareReady()
         await new Promise(requestAnimationFrame)
       }
     }
   }
   if(gl.isContextLost())throw Error('Lost Ashfall context')
   if(firstUses.size)await prepareReady()
   firstUses.clear()
   for(const p of programs)verify(p)
   for(const resolve of pending)resolve()
   pending.length=0
 }
 function program(vertex,fs){
   const p=gl.createProgram()
   for(const [stage,body] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment+fs]]){
     const shader=gl.createShader(stage)
     gl.shaderSource(shader,prefix+body)
     gl.compileShader(shader)
     gl.attachShader(p,shader)
     gl.deleteShader(shader)
   }
   gl.linkProgram(p)
   programs.add(p)
   return p
 }
 let lightFrame, loads
 function bind(p,s){
   let u=locations.get(p)
   if(!u){
     verify(p)
     u=Object.fromEntries(['frame','energy','wind','flow','tapAge','yaw','pitch','pivot','split','pass','resolution','focus','anchor','boots','distanceToTarget','inspect'].map(k=>[k,gl.getUniformLocation(p,k)]))
     u.solePressure=gl.getUniformLocation(p,'solePressure')
     u.coneRadiance=gl.getUniformLocation(p,'coneRadiance')
     u.fractureHeat=gl.getUniformLocation(p,'fractureHeat')
     u.impactLight=gl.getUniformLocation(p,'impactLight')
     u.lavaLoads=gl.getUniformLocation(p,'lavaLoads[0]')
     if(inspector){
       u.orbitBasis=gl.getUniformLocation(p,'orbitBasis')
       u.magnification=gl.getUniformLocation(p,'magnification')
     }
     locations.set(p,u)
   }
   gl.useProgram(p)
   if(u.lavaLoads!==null){
     if(lightFrame!==s.frame){
       loads=runoffLights(s.frame)
       lightFrame=s.frame
     }
     gl.uniform4fv(u.lavaLoads,loads)
   }
   gl.uniform2f(u.resolution,gl.drawingBufferWidth,gl.drawingBufferHeight)
   if(inspector){
     gl.uniformMatrix3fv(u.orbitBasis,false,s.orbitBasis)
     gl.uniform1f(u.magnification,s.magnification)
   }
   gl.uniform1i(u.pass,s.pass)
   gl.uniform3fv(u.focus,s.focus)
   gl.uniform3fv(u.anchor,s.anchor)
   gl.uniform4fv(u.boots,s.boots)
   if(s.response){
     if(u.solePressure!==null)gl.uniform4fv(u.solePressure,s.response.soles)
     if(u.coneRadiance!==null)gl.uniform1f(u.coneRadiance,s.response.eruption)
     if(u.fractureHeat!==null)gl.uniform1f(u.fractureHeat,s.response.heat)
     if(u.impactLight!==null)gl.uniform2fv(u.impactLight,s.response.impactLight)
   }
   gl.uniform1f(u.distanceToTarget,s.distance)
   gl.uniform1f(u.inspect,s.inspect)
   for(const k of ['frame','energy','wind','flow','tapAge','yaw','pitch','pivot','split'])
     if(u[k]!==null)gl.uniform1f(u[k],s[k])
 }
 async function texture(url,check,signal){
   const response=await fetch(new URL(url,import.meta.url),{signal})
   if(!response.ok)throw Error('Missing surface '+url)
   const image=await createImageBitmap(await response.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
   let map
   try{
     check?.()
     map=gl.createTexture()
     gl.bindTexture(gl.TEXTURE_2D,map)
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
   }finally{image.close()}
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.generateMipmap(gl.TEXTURE_2D)
   gl.bindTexture(gl.TEXTURE_2D,null)
   return map
 }
 function begin(s){
   gl.bindFramebuffer(gl.FRAMEBUFFER,s?.surface||null)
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
 return {gl,program,bind,texture,begin,afterLinks,finishLinks,firstUse,discard}
}
