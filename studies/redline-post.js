// Redline has no frame-to-frame history. Even on a seek, every exposure is
// integrated from fresh renders of this instant's shutter interval.
const vertex=`#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,1.,1.);
}`
const fragment=`#version 300 es
precision highp float;
uniform sampler2D image,background,highlights;
uniform int accumulate;
// Aperture, diffuse glow and directional spread are independent responses.
uniform vec3 optics;
uniform bool compactLens,singleShutter;
in vec2 uv;
layout(location=0) out vec4 pixel;
layout(location=1) out vec4 lights;
float luma(vec3 c){return dot(c,vec3(.282,.592,.126));}
vec3 tap(vec2 p){return textureLod(image,p,0.).rgb;}
uniform highp sampler2D carDepth;
uniform mat3 basisNow,basisA,basisB;
uniform vec3 originNow,originA,originB;
uniform vec4 filmNow,filmA,filmB,rotation;
uniform vec2 steering,steerDelta;
uniform vec3 hubSize,bodyNow,bodyA,bodyB;
uniform float rearHalfTrack;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 sprung(vec3 p,vec3 pose){
 p.yz=turn(-pose.x)*p.yz;
 p.xy=turn(pose.y)*p.xy;
 p.y+=hubSize.y+pose.z;
 return p;
}
vec3 wheelPoint(vec3 hub,vec3 p,float phase,float angle){
 p.yz=turn(phase)*p.yz;
 p.zx=turn(angle)*p.zx;
 return hub+p;
}
vec2 locate(vec3 p,vec3 eye,mat3 view,vec4 film){
 vec3 q=(p-eye)*view;
 return film.xy-film.zw*q.xy/q.z;
}
float depth(vec2 p){return textureLod(carDepth,p,0.).r;}
vec3 integrate(vec3 c){
 vec2 size=vec2(textureSize(image,0));
 float d=depth(uv);
 if(d==1.){
   // Extend nearby surface motion a few pixels past the silhouette so
   // edges can sweep through the background during a stratum.
   vec2 x=vec2(5./size.x,0.),y=vec2(0.,3./size.y);
   d=min(min(depth(uv-x),depth(uv+x)),min(depth(uv-y),depth(uv+y)));
   if(d==1.)return c;
 }
 // Invert the production projection, including its near plane, then move
 // the visible point between the two ends of the shutter stratum.
 vec3 ray=basisNow*vec3((uv-filmNow.xy)/filmNow.zw,-1.);
 vec3 p=originNow+ray*(.06/(1.000125-d));
 // Approximate each wheel by its steered cylinder. Add the tangential
 // velocity from its measured phase change, independent of chassis travel.
 vec3 hub=vec3(sign(p.x),1.,sign(p.z))*hubSize;
 int wheel=(p.z<0.?2:0)+(p.x<0.?1:0);
 if(wheel>=2)hub.x=sign(p.x)*rearHalfTrack;
 float a=wheel<2?steering[wheel]:0.;
 vec3 v=p-hub;
 v.zx=turn(-a)*v.zx;
 vec3 start,end;
 if(abs(v.x)<(wheel<2?.166:.184)&&length(v.yz)<hubSize.y+.001){
   float change=wheel<2?.5*steerDelta[wheel]:0.;
   // Within the bridge and jaw volume only steering moves the fixed hardware.
   float depth=(wheel<2?.157:.1745)-v.x*sign(hub.x);
   float radius=length(v.yz);
   float arc=abs(atan(v.z,v.y)+1.45);
   bool fixedHub=arc<.60&&radius>.178&&radius<.283&&depth>.035&&depth<.176
              &&(depth<.095||depth>.125||radius>.256);
   float spin=fixedHub?0.:.5*rotation[wheel];
   start=wheelPoint(hub,v,-spin,a-change);
   end=wheelPoint(hub,v,spin,a+change);
 }else{
   // Remove the instantaneous sprung pose before evaluating the two
   // endpoints. Pitch and roll move the light guides against the wheels.
   p.y-=hubSize.y+bodyNow.z;
   p.xy=turn(-bodyNow.y)*p.xy;
   p.yz=turn(bodyNow.x)*p.yz;
   start=sprung(p,bodyA);
   end=sprung(p,bodyB);
 }
 vec2 drift=locate(end,originB,basisB,filmB)-locate(start,originA,basisA,filmA);
 float pixels=length(drift*size);
 if(pixels<1.)return c;
 // Bound the single-exposure sweep at silhouettes on mobile. A large
 // displacement does not imply more scene draws or a longer shutter.
 if(singleShutter)drift*=min(1.,16./pixels);
 float taps=clamp(ceil(pixels*.5),1.,singleShutter?6.:9.);
 vec2 stepUV=drift/(taps*2.+1.);
 vec3 sum=c;
 for(float i=1.;i<=9.;i++){
   if(i>taps)break;
   sum+=tap(uv+stepUV*i)+tap(uv-stepUV*i);
 }
 return sum/(taps*2.+1.);
}
vec3 glow(float level){
 vec3 s=textureLod(image,uv,level).rgb;
 float hi=max(s.r,max(s.g,s.b));
 return smoothstep(.31,.91,hi)*s*s;
}
// Focus follows the footprint in axle space. Projecting the pavement
// here keeps the focus zone stable through banks, orbits and seeks.
float blurRadius(){
 if(depth(uv)<1.)return 0.;
 vec3 ray=basisNow*vec3((uv-filmNow.xy)/filmNow.zw,-1.);
 float focus=length(originNow-vec3(0.,.55,0.));
 float plane=originNow.y/max(.00001,-ray.y);
 vec2 ground=originNow.xz+ray.xz*plane;
 float outside=length(max(abs(ground)-vec2(1.55,2.94),vec2(0.)));
 float falloff=smoothstep(.32,5.7,outside);
 float defocus=abs(1.-focus/plane);
 float scale=min(float(textureSize(image,0).x)*.55,float(textureSize(image,0).y));
 return scale*falloff*(.007+.015*min(1.,1.45*defocus));
}
// Mips carry premultiplied background radiance and aperture coverage.
// Normalizing the disc avoids pulling paint across the roof and wing.
vec3 defocus(vec3 sharp,float radius,vec2 texel){
 if(radius<.45)return sharp;
 float level=max(0.,log2(radius*.46));
 vec4 sum=textureLod(background,uv,level);
 vec2 axis=vec2(1.,0.);
 int taps=compactLens?7:12;
 for(int i=0;i<12;i++){
   if(i>=taps)break;
   float r=sqrt((float(i)+.75)/float(taps));
   sum+=textureLod(background,uv+texel*radius*r*axis*vec2(1.04,.96),level);
   axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
 }
 vec3 soft=pow(max(sum.rgb/max(.01,sum.a),vec3(0.)),vec3(1./1.52));
 return mix(sharp,soft,smoothstep(.45,1.55,radius)*smoothstep(.05,.7,sum.a));
}
// Extract before filtering. Keep saturated red running lights in the
// source as well as the white headlamps, without flaring red midtones.
vec3 emitter(vec3 v){
 float peak=max(v.r,max(v.g,v.b));
 float white=min(v.r,min(v.g,v.b));
 float intensity=.30*smoothstep(.85,.988,peak)+.70*smoothstep(.69,.966,white);
 return v*v*intensity;
}
// Concentrate taps around the emitter. Widen the footprint with the
// spacing between taps so small LEDs do not become a row of dots.
vec3 streak(vec2 axis,float reach,int taps){
 vec3 sum=vec3(0.);
 float stepSize=1./float(taps);
 for(int i=0;i<14;i++){
   if(i>=taps)break;
   float t=(float(i)+.5)*stepSize;
   float f=t*(.36+.64*t);
   vec2 delta=axis*(reach*f);
   float lod=clamp(log2(reach*stepSize*(.32+1.14*t)),.35,4.5);
   sum+=(textureLod(highlights,uv+delta,lod).rgb+textureLod(highlights,uv-delta,lod).rgb)*(1.-smoothstep(.01,1.,f));
 }
 return sum*stepSize;
}
void main(){
 lights=vec4(0.);
 vec3 c=tap(uv);
 if(accumulate==3){
   float visible=step(1.,depth(uv));
   pixel=vec4(pow(c,vec3(1.52))*visible,visible);
   lights=vec4(emitter(c),1.);
   return;
 }
 if(accumulate!=0){pixel=vec4(accumulate==2?integrate(c):c,1.);return;}
 // Along-edge filtering preserves the narrow running lights. A mild
 // cross filter also suppresses isolated sub-pixel droplet scintillation.
 vec2 texel=1./vec2(textureSize(image,0));
 vec2 x=vec2(texel.x,0.),y=vec2(0.,texel.y);
 vec3 a=tap(uv-x),b=tap(uv+x),d=tap(uv-y),e=tap(uv+y);
 vec2 slope=vec2(luma(b-a),luma(e-d));
 vec2 tangent=vec2(-slope.y,slope.x)/max(length(slope),.0001);
 vec2 shift=tangent*texel*.74;
 vec3 along=.5*(tap(uv+shift)+tap(uv-shift));
 vec3 crossMean=.25*(a+b+d+e);
 c=mix(c,along,.61*smoothstep(.055,.36,length(slope)));
 c=mix(c,crossMean,.18);
 if(singleShutter)c=integrate(c);
 // Low-frequency light is drawn only from the current exposure. The
 // wider lobe catches wet highlights without whitening the black floor.
 vec3 bloom=.133*glow(1.45)+.142*glow(2.65)+.065*glow(4.15);
 float radius=blurRadius()*optics.x;
 c=defocus(c,radius,texel);
 float reach=min(.114/texel.x,.235/texel.y);
 vec3 flare=1.58*streak(texel*vec2(.843,.538),reach,compactLens?8:14)
           +.57*streak(texel*vec2(-.538,.843),reach*.58,compactLens?5:9);
 // A narrower horizontal reflection through the lens coating.
 flare+=vec3(.58,.74,.91)*streak(texel*vec2(1.,0.),reach*1.26,compactLens?7:12);
 flare=flare/(1.+2.25*flare);
 c+=(optics.y*bloom*mix(1.,.43,smoothstep(1.,6.,radius))+optics.z*flare)*(1.-c);
 vec2 filmPos=uv*2.-1.;
 c*=1.-.067*smoothstep(.29,1.88,dot(filmPos,filmPos));
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 c+=grain*.006*smoothstep(.005,.17,luma(c));
 pixel=vec4(c,1.);
}`

// Keep the shutter partition complete while switching sample budgets.
// New strata open from zero width. Their centres move with both edges
// and their contribution to the running mean is their share of time.
function transition(from,to,t,grid){
 const count=Math.max(from,to)
 const samples=Array.from({length:count},()=>({span:0,x:0,y:0}))
 for(const n of [from,to]){
   for(let i=0;i<n;i++){
     const s=samples[Math.floor((i+.5)*count/n)]
     s.span+=(n===from?1-t:t)/n
     if(grid&&n===from){
       s.x=grid[i][0]*(1-t)
       s.y=grid[i][1]*(1-t)
     }
   }
 }
 // Keep the weighted optical centre fixed even as a sample disappears.
 let x=0,y=0,end=0
 for(const s of samples){x+=s.span*s.x;y+=s.span*s.y}
 for(const s of samples){
   s.x-=x
   s.y-=y
   s.mid=end+s.span*.5-.5
   end+=s.span
   s.alpha=s.span/end
 }
 return samples
}

export function createExposure(gl,batch,pose,rig={halfTrack:.982,radius:.348,halfBase:1.64}){
 const {p:pipeline,u}=batch.add(vertex,fragment)
 const source=gl.createTexture(),sum=gl.createTexture(),buffer=gl.createFramebuffer()
 const background=gl.createTexture(),maskBuffer=gl.createFramebuffer()
 const extension=gl.getExtension('WEBGL_debug_renderer_info')
 const renderer=extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):''
 // The existing canvas budget already scales resolution. Reserve additional
 // scene draws for discrete GPUs on non-touch layouts. Other devices retain
 // all materials, depth-tested smoke, antialiasing and highlight diffusion.
 const multi=!matchMedia('(pointer:coarse)').matches&&/GeForce RTX|Radeon RX|Apple M[2-9]/i.test(renderer)
 // Balanced positions in pixel units keep the optical center fixed. Resolve
 // narrow headlamps, rolled seams and wheel spokes even on still frames.
 const grid4=[[.375,.125],[-.125,.375],[-.375,-.125],[.125,-.375]]
 const grid2=[[.25,.25],[-.25,-.25]]
 let width=0,height=0,highlights=source
 function allocate(tex,mask=false){
   gl.bindTexture(gl.TEXTURE_2D,tex)
   // The shared canvas is opaque. Copying that RGB framebuffer into an
   // RGBA destination would be an invalid format combination on ANGLE.
   gl.texImage2D(gl.TEXTURE_2D,0,mask?gl.RGBA8:gl.RGB8,width,height,0,mask?gl.RGBA:gl.RGB,gl.UNSIGNED_BYTE,null)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,5)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 }
 // Camera basis and eye in axle coordinates. Use the same lens fit as
 // the directed shot and follow orbit offsets throughout the exposure.
 function camera(m,origin,basis,film,controls){
   const {cos,sin}=Math
   let x=m.camera[0]-m.car[0],z=m.camera[2]-m.car[2],y=m.camera[1]
   let {pan,tilt,bank}=m
   const aspect=width/height
   const wide=Math.max(0,Math.min(1,(aspect-.84)/.48))
   const tall=1-wide*wide*(3-2*wide)
   const scale=1+tall*(Math.min(.65,aspect)-1)
   const center=m.directed===false?[.5,.5+.16*tall]:m.center
   let lens=m.lens*Math.min(height*scale,width*352/800)
   const {yaw:dx=0,pitch:dy=0}=controls
   if(dx||dy){
     // Match arm(), angles(), basis() and lens() in redline-motion.
     const ease=(a,b,v)=>{
       const t=Math.max(0,Math.min(1,(v-a)/(b-a)))
       return t*t*(3-2*t)
     }
     const offset=Math.hypot(dx,dy),distance=Math.hypot(x,y-.55,z)
     const az=Math.atan2(x,z),el=Math.atan2(y-.55,Math.hypot(x,z))
     const a=az+dx,b=Math.max(Math.asin(-.43/distance),Math.min(1.45,el-dy))
     const keep=1-ease(.01,.73,offset)
     pan=a+(pan-az)*keep
     tilt=b+(tilt-el)*keep
     bank*=keep
     x=distance*sin(a)*cos(b)
     z=distance*cos(a)*cos(b)
     y=.55+distance*sin(b)
     const d=Math.abs(cos(a-m.yaw))*2.55+Math.abs(sin(a-m.yaw))*1.14
     const h=Math.max(0,sin(b)),extent=h*d
     const below=(extent+.55*cos(b))/(distance-cos(b)*d+.55*h)
     const above=(extent+.71*cos(b))/(distance+cos(b)*d-.63*h)
     const limit=.91*height*Math.min(center[1]/below,(1-center[1])/above)
     lens*=1-.18*ease(.06,.79,offset)
     lens+=Math.min(0,limit-lens)*ease(.01,.26,offset)
   }
   const c=cos(m.yaw),s=sin(m.yaw)
   gl.uniform3f(origin,c*x-s*z,y,s*x+c*z)
   const cp=cos(pan-m.yaw),sp=sin(pan-m.yaw)
   const ct=cos(tilt),st=sin(tilt),cb=cos(bank),sb=sin(bank)
   gl.uniformMatrix3fv(basis,false,[
     cb*cp-sb*st*sp,sb*ct,-cb*sp-sb*st*cp,
     -sb*cp-cb*st*sp,cb*ct,sb*sp-cb*st*cp,
     ct*sp,st,ct*cp
   ])
   gl.uniform4f(film,center[0]+(m.sampleX||0),center[1]+(m.sampleY||0),lens/width,lens/height)
 }
 return (time,draw,controls)=>{
   gl.activeTexture(gl.TEXTURE0)
   if(width!==gl.drawingBufferWidth||height!==gl.drawingBufferHeight){
     width=gl.drawingBufferWidth
     height=gl.drawingBufferHeight
     allocate(background,true)
     gl.bindFramebuffer(gl.FRAMEBUFFER,maskBuffer)
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,background,0)
     // The temporary shutter sample expires before the lens pass. Its
     // RGB channels can then hold the highlight pyramid. The shader never
     // reads highlight alpha. Keep a separate target on incompatible MRTs.
     allocate(source)
     if(highlights!==source)allocate(highlights,true)
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,highlights,0)
     gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
     if(highlights===source&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
       highlights=gl.createTexture()
       allocate(highlights,true)
       gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,highlights,0)
     }
     gl.bindFramebuffer(gl.FRAMEBUFFER,null)
     allocate(sum)
     gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
     gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sum,0)
     gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   }
   const f=time*24
   const edge=f<180?Math.min(f-121,171-f):Math.min(f-244,331-f)
   const fast=multi&&edge>0
   // Keep the shutter budget tied to the full-size frame. Lowering the
   // drawing buffer resolution must never buy more exposure samples.
   const pixels=(controls.quality?.width??width)*(controls.quality?.height??height)
   const grid=multi&&pixels<1700000?(pixels<480000?grid4:grid2):null
   const budget=grid===grid4?11:grid?7:3
   const ease=x=>x*x*(3-2*x)
   const close=ease(Math.max(0,Math.min(1,Math.min(f-277,322-f)/3)))
   // A single scene draw still has a finite shutter. Reproject its
   // visible car samples during the lens resolve, with a shorter span.
   const shutter=Math.max(0,Math.min(1,edge/9))*(multi?(1-close)/76+close/48:1/112)
   // Collapse the subpixel grid over two frames as time samples separate.
   // Reach full coverage before the close pass and retain it throughout.
   let plan
   if(fast&&grid&&edge<2)plan=transition(grid.length,3,ease(edge/2),grid)
   else if(fast&&budget>3&&close>0&&close<1)plan=transition(3,budget,close)
   const count=plan?.length||(fast?(close===1?budget:3):grid?.length||1)
   // A single exposure goes straight into the resolve texture. In either
   // path the mask reads sum and writes to a different texture.
   const sample=count===1?sum:source
   gl.bindTexture(gl.TEXTURE_2D,sample)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   const moving=shutter>0
   let a=moving?pose(time-shutter/2):null
   let lastPose
   for(let i=0;i<count;i++){
     const s=plan?.[i]
     const at=time+(s?s.mid:(i+.5)/count-.5)*shutter
     const m=s?draw(at,s.x/width,s.y/height):
       !fast&&grid?draw(at,grid[i][0]/width,grid[i][1]/height):draw(at,0,0)
     gl.activeTexture(gl.TEXTURE0)
     gl.bindTexture(gl.TEXTURE_2D,sample)
     gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,width,height)
     gl.bindVertexArray(null)
     gl.useProgram(pipeline)
     lastPose=m
     if(moving){
       const b=pose(at+(s?shutter*s.span*.5:shutter/(2*count)))
       camera(a,u.originA,u.basisA,u.filmA,controls)
       camera(m,u.originNow,u.basisNow,u.filmNow,controls)
       camera(b,u.originB,u.basisB,u.filmB,controls)
       gl.uniform4fv(u.rotation,b.wheelSpin.map((spin,j)=>spin-a.wheelSpin[j]))
       gl.uniform2fv(u.steering,m.wheelSteer)
       gl.uniform2fv(u.steerDelta,b.wheelSteer.map((angle,j)=>angle-a.wheelSteer[j]))
       gl.uniform3f(u.hubSize,rig.halfTrack,rig.radius,rig.halfBase)
       gl.uniform1f(u.rearHalfTrack,rig.rearHalfTrack??rig.halfTrack)
       gl.uniform3fv(u.bodyNow,m.suspension||[0,0,0])
       gl.uniform3fv(u.bodyA,a.suspension||[0,0,0])
       gl.uniform3fv(u.bodyB,b.suspension||[0,0,0])
       gl.activeTexture(gl.TEXTURE4)
       gl.bindTexture(gl.TEXTURE_2D,m.opaqueDepth)
       gl.uniform1i(u.carDepth,4)
       gl.activeTexture(gl.TEXTURE0)
       a=b
     }
     if(count===1)break
     gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
     gl.uniform1i(u.accumulate,moving?2:1)
     if(i){
       gl.enable(gl.BLEND)
       gl.blendColor(0,0,0,s?s.alpha:1/(i+1))
       gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA)
     }
     gl.drawArrays(gl.TRIANGLES,0,3)
     if(moving){
       gl.activeTexture(gl.TEXTURE4)
       gl.bindTexture(gl.TEXTURE_2D,null)
       gl.activeTexture(gl.TEXTURE0)
     }
     gl.disable(gl.BLEND)
     gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   }
   if(count>1){
     gl.blendColor(0,0,0,0)
     gl.blendFunc(gl.ONE,gl.ZERO)
     gl.bindTexture(gl.TEXTURE_2D,sum)
   }
   gl.generateMipmap(gl.TEXTURE_2D)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.activeTexture(gl.TEXTURE4)
   gl.bindTexture(gl.TEXTURE_2D,lastPose.opaqueDepth)
   gl.uniform1i(u.carDepth,4)
   if(!moving)camera(lastPose,u.originNow,u.basisNow,u.filmNow,controls)
   // Isolate the background once per exposure, after shutter integration.
   gl.activeTexture(gl.TEXTURE3)
   gl.bindTexture(gl.TEXTURE_2D,null)
   gl.uniform1i(u.background,3)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_2D,null)
   gl.uniform1i(u.highlights,2)
   gl.bindFramebuffer(gl.FRAMEBUFFER,maskBuffer)
   // Ease toward a deeper focus zone in orbit. The body mask and
   // pavement footprint still protect the subject at every angle.
   const orbit=Math.hypot(controls.yaw||0,controls.pitch||0)
   const aperture=1-.48*ease(Math.min(1,orbit/.75))
   gl.uniform3f(u.optics,aperture,1.24,1.17)
   gl.uniform1i(u.compactLens,!multi)
   gl.uniform1i(u.singleShutter,moving&&count===1)
   gl.uniform1i(u.accumulate,3)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.bindTexture(gl.TEXTURE_2D,highlights)
   gl.generateMipmap(gl.TEXTURE_2D)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.activeTexture(gl.TEXTURE3)
   gl.bindTexture(gl.TEXTURE_2D,background)
   gl.generateMipmap(gl.TEXTURE_2D)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.uniform1i(u.accumulate,0)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.bindTexture(gl.TEXTURE_2D,null)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_2D,null)
   gl.activeTexture(gl.TEXTURE4)
   gl.bindTexture(gl.TEXTURE_2D,null)
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,null)
 }
}
