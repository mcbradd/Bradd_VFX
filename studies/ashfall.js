import {beginMeshes} from './ashfall/mesh-jobs.js?v=64414'
import {stageSpace} from './ashfall/stage-space.js?v=64501'
import {runtime} from './ashfall/runtime.js?v=6408'
import {createPerformer} from './ashfall/performer.js?v=64501'
import {createValley} from './ashfall/valley.js?v=64502'
import {createHatch} from './ashfall/hatch.js?v=64501'
import {createVent} from './ashfall/vent.js?v=64501'
import {createMeteor} from './ashfall/meteor.js?v=64502'

export async function createAshfall(gl,field){
 const api=runtime(gl,field)
 // The loader observes context loss locally. Check the field once at the join.
 const tracking=fetch(new URL('./ashfall/pose.json?v=1',import.meta.url)).then(r=>r.json())
 const meshes=beginMeshes(gl,field)
 const [valley,vent,performer,hatch,meteor]=await Promise.all([
   createValley(api,field),createVent(api),createPerformer(api,tracking),createHatch(api,meshes),createMeteor(api)
 ]).finally(meshes.stop)
 const poses=await tracking
 if(!gl.isTexture(field))throw Error('Context changed while loading Ashfall')
 const resolve=createResolve(api,field)
 api.finishLinks()
 return function render(t,x,y,pass,energy,controls){
   const {shot=-1,pitch=0,yaw=0,amount=.65,steering=.5,split=.5,tap}=controls
   // A free-view launch retimes the entire take. The cone can be outside
   // the opening close-up. Let the recoil and final bow finish in sync.
   const manual=shot<0&&tap&&tap.time<=t
   const tick=manual?Math.floor((t-tap.time)*24+1e-6):0
   const frame=shot>=0?Math.min(360,Math.floor(shot*24+1e-6)):
     manual?(111+tick)%361:Math.floor(t*24+1e-6)%361
   const tapAge=manual&&tick<103?tick/24:100
   const dolly=Math.max(0,Math.min(1,(frame-36)/86))
   const pivot=1.59+2.32*dolly*dolly*(3-2*dolly)
   const s={frame,pass,energy,tapAge,flow:amount,wind:steering,split,pivot,
     yaw:yaw+(shot<0?x*.031:0),pitch:Math.min(1.12,Math.max(-.86,pitch+(shot<0?y*.022:0)))}
   stageSpace(s,poses[frame])
   api.begin(s)
   valley(s)
   vent(s)
   performer(s)
   hatch(s,true,performer)
   meteor(s)
   hatch.spray(s)
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE0)
   gl.disable(gl.DEPTH_TEST)
   resolve(s)
 }
}

// Resolve subpixel highlights in the final view only. Each exposure
// reads its own colour buffer, never the preceding frame or camera.
function createResolve(api,field){
 const {gl,program,bind}=api
 const p=program(`
void main(){
 vec2 a=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(a*2.-1.,0.,1.);
}`,`
uniform sampler2D image;
uniform sampler3D air;
out vec4 pixel;
float luma(vec3 c){return dot(c,vec3(.36,.54,.10));}
void main(){
 vec2 stepUV=1./resolution, uv=gl_FragCoord.xy*stepUV;
 vec3 center=texture(image,uv).rgb;
 if(view()!=0 || (pass==3 && gl_FragCoord.x<split*resolution.x+2.5)){pixel=vec4(center,1.);return;}
 vec2 halfPixel=stepUV*mix(.49,.81,smoothstep(310.,704.,resolution.y));
 vec3 a=texture(image,uv-halfPixel).rgb;
 vec3 b=texture(image,uv+vec2(halfPixel.x,-halfPixel.y)).rgb;
 vec3 c=texture(image,uv+vec2(-halfPixel.x,halfPixel.y)).rgb;
 vec3 d=texture(image,uv+halfPixel).rgb;
 vec4 l=vec4(luma(a),luma(b),luma(c),luma(d));
 float mid=luma(center);
 float lo=min(mid,min(min(l.x,l.y),min(l.z,l.w)));
 float hi=max(mid,max(max(l.x,l.y),max(l.z,l.w)));
 float edge=smoothstep(.019,.132,hi-lo);
 vec3 soft=.25*(a+b+c+d);
 vec3 outColor=mix(center,soft,.112+.424*edge);
 if(edge>0.){
   vec2 axis=vec2((l.x+l.y)-(l.z+l.w),(l.y+l.w)-(l.x+l.z));
   axis*=stepUV*1.21*inversesqrt(.0004+dot(axis,axis));
   vec3 along=.5*(texture(image,uv+axis).rgb+texture(image,uv-axis).rgb);
   float keep=1.-smoothstep(.02,.1,max(lo-luma(along),luma(along)-hi));
   outColor=mix(outColor,along,.36*edge*keep);
 }
 // Scatter light locally from the brightest sources without a
 // history buffer. Keep fine engraving between the edges.
 vec2 reach=vec2(2.4,1.28)*stepUV;
 vec3 spill=.25*(texture(image,uv+reach).rgb+texture(image,uv-reach).rgb+
    texture(image,uv+vec2(1.28,-2.4)*stepUV).rgb+texture(image,uv-vec2(1.28,-2.4)*stepUV).rgb);
 float glare=smoothstep(.49,.92,spill.r)*smoothstep(.236,.54,spill.g);
 outColor=mix(outColor,spill,.102*edge-.029);
 outColor+=vec3(.111,.044,.012)*glare*(1.-outColor);
 // Rising air bends the image a few pixels above hot surfaces.
 // Use the current exposure to locate the heat so the effect
 // follows the channels, ejecta and reflected light during orbit.
 vec2 scale=stepUV*(resolution.y/704.);
 vec3 below=texture(image,uv-vec2(0.,9.)*scale).rgb;
 float heat=smoothstep(.16,.49,below.r-below.b)*smoothstep(.25,.65,below.r);
 float glow=smoothstep(.08,.39,spill.r-spill.b)*smoothstep(.15,.55,spill.r);
 float strength=max(heat,.72*glow)*(.56+.44*energy);
 // Two differently scaled currents deform the moving boundary.
 // All motion is sampled at the shot time, including after a seek.
 vec3 drift=vec3(uv*vec2(62.,31.),5.)+frame*vec3(.018*wind,-.14,.026);
 float curl=texture(air,drift/64.).r-.5;
 float ripple=texture(air,(drift*2.6+vec3(13.*curl,0.,8.))/64.).r-.5;
 vec2 bend=vec2(4.8*curl+2.8*ripple,2.1*ripple-1.3*curl);
 float fade=pass==3?smoothstep(2.5,6.,gl_FragCoord.x-split*resolution.x):1.;
 vec3 refracted=texture(image,uv+scale*bend*strength*fade).rgb;
 float hotEdge=smoothstep(.055,.39,center.r-center.b);
 float mixAir=fade*strength*(.33+.48*hotEdge);
 outColor=mix(outColor,refracted,mixAir);
 // Soot passing over the hot air picks up warm light from below.
 float smoke=smoothstep(.02,.38,curl+.27*ripple);
 outColor+=vec3(.117,.055,.026)*smoke*heat*(1.-glare)*fade;
 // Expose the shaded lab side as the lens moves out of the
 // close-up. Keep the bright core and black point anchored.
 float level=luma(outColor);
 float close=1.-smoothstep(7.,100.,frame);
 float shadows=smoothstep(.01,.078,level)*(1.-smoothstep(.10,.295,level));
 float shoulder=smoothstep(.18,.43,level)*(1.-smoothstep(.45,.78,level));
 outColor+=shadows*(vec3(.013,.007,.001)+close*vec3(.015,.005,.001));
 outColor-=shoulder*vec3(.041,.025,.012);
 outColor+=vec3(.022,.01,.002)*close*smoothstep(.17,.29,level)*(1.-smoothstep(.51,.76,level));
 pixel=vec4(outColor,1.);
}`)
 // The gallery requests an opaque canvas. Use RGB8 so this copy
 // never needs an alpha channel from the default framebuffer.
 let air
 api.afterLinks(()=>{air=gl.getUniformLocation(p,'air')})
 const map=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,map)
 for(const k of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR)
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
 gl.bindTexture(gl.TEXTURE_2D,null)
 let w=0,h=0
 return s=>{
   if((s.pass!==0&&s.pass!==3)||!gl.drawingBufferWidth||!gl.drawingBufferHeight)return
   bind(p,s)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.uniform1i(air,2)
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,map)
   if(w!==gl.drawingBufferWidth||h!==gl.drawingBufferHeight){
     w=gl.drawingBufferWidth
     h=gl.drawingBufferHeight
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,null)
   }
   gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.bindTexture(gl.TEXTURE_2D,null)
 }
}
