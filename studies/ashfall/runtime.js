// The tracked camera looks along +Z. A fragment at source pixel (x,y) and
// depth d lies on the same ray in every department, including the glass.
const common = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
uniform float frame,energy,wind,flow,tapAge,yaw,pitch,pivot,split;
uniform int pass;
uniform vec2 resolution;
vec3 lift(vec2 px, float d){return vec3((px-vec2(640,352))*(d/1152.),d);}
vec3 turnCamera(vec3 v){
 vec2 a=vec2(cos(yaw),sin(yaw)),b=vec2(cos(pitch),sin(pitch));
 v.xz=mat2(a.x,-a.y,a.y,a.x)*v.xz;
 v.yz=mat2(b.x,b.y,-b.y,b.x)*v.yz;
 return v;
}
vec3 cameraPoint(vec3 p){
 vec3 center=vec3(0,0,pivot);
 return turnCamera(p-center)+center;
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
export function runtime(gl){
 const locations=new Map()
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
     u=Object.fromEntries(['frame','energy','wind','flow','tapAge','yaw','pitch','pivot','split','pass','resolution'].map(k=>[k,gl.getUniformLocation(p,k)]))
     locations.set(p,u)
   }
   gl.useProgram(p)
   gl.uniform2f(u.resolution,gl.drawingBufferWidth,gl.drawingBufferHeight)
   gl.uniform1i(u.pass,s.pass)
   for(const k of ['frame','energy','wind','flow','tapAge','yaw','pitch','pivot','split'])
     if(u[k]!==null)gl.uniform1f(u[k],s[k])
 }
 const compact=gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096||navigator.deviceMemory<=4||matchMedia('(pointer:coarse)').matches
 async function texture(url){
   const chart=/^(suit-|basalt|atmosphere)/.test(url)
   const mip=!chart&&!url.includes('.png')&&!url.startsWith('heat.')
   if((chart||url.startsWith('hatch-front.'))&&compact)url='compact/'+url.replace('?v=1','?v=2')
   const r=await fetch(new URL(url,import.meta.url))
   if(!r.ok)throw Error('Missing Ashfall texture '+url)
   const im=await createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'})
   const t=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,t)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
   im.close()
   for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR)
   if(mip)gl.generateMipmap(gl.TEXTURE_2D)
   gl.bindTexture(gl.TEXTURE_2D,null)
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
