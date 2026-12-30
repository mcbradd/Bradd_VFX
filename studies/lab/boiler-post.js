import {T,scene,shader} from './common.js'

const vertex=`
varying vec2 uv0;
void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`

// Settle subpixel steam against the opaque surface before computing defocus.
// Alpha holds a signed radius for the next pass (near is positive).
const expose=`
varying vec2 uv0;
uniform sampler2D plate,zMap,gas,gasDepth;
uniform vec2 px;
uniform vec4 lens;
uniform mat4 invProjection,worldFromView;
uniform vec2 gasPixels;
uniform float shotTime,heat;
uniform vec2 radiance;
uniform vec3 fireCentre;
float meters(float d){return lens.x/(lens.y-d);}
vec3 positionAt(vec2 uv,float d){
 vec4 p=invProjection*vec4(uv*2.-1.,d*2.-1.,1.);
 return p.xyz/p.w;
}
float contact(vec3 p,out vec3 n){
 n=cross(dFdx(p),dFdy(p));
 n*=inversesqrt(max(1.e-18,dot(n,n)));
 float occ=0.,reach=clamp(-p.z*.075,.038,.31);
 float turn=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;
 vec2 dir=vec2(cos(turn),sin(turn));
 for(int i=0;i<AO_TAPS;++i){
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  vec2 uv=uv0+dir*px*(1.6+float(i)*(.023/float(AO_TAPS))/px.y);
  vec3 delta=positionAt(uv,texture2D(zMap,uv).r)-p;
  float d=length(delta);
  occ+=max(0.,dot(n,delta)/max(d,.00001)-.10)*(1.-smoothstep(.0,reach,d));
 }
 return max(.38,1.-occ*(2.3/float(AO_TAPS)));
}
// Reject a low-resolution gas sample that would put a distant plume
// in front of the edge of a near fitting. Keep its depth moment with it.
vec4 gatherGas(float surface,out float d){
 vec2 g=uv0*gasPixels-.5,frac=fract(g);
 vec4 vapor=vec4(0.);
 float weight=0.,moment=0.;
 float z=meters(surface);
 for(int i=0;i<4;i++){
  vec2 side=vec2(i%2,i/2);
  vec2 tap=(floor(g)+side+.5)/gasPixels;
  vec2 w=mix(1.-frac,frac,side);
  float gd=texture2D(gasDepth,tap).x;
  vec4 v=texture2D(gas,tap);
  float visibility=1.-smoothstep(.004,.02,(meters(gd)-z)/z);
  float k=w.x*w.y;
  vapor+=v*(k*visibility);
  weight+=k*v.a*visibility;
  moment+=k*v.a*visibility*gd;
 }
 d=mix(surface,moment/max(weight,.00001),smoothstep(.12,.87,vapor.a));
 return vapor;
}
// Distort light only behind a short column of hot gas above the grate.
// The path length and projected scale both change with the eye.
vec2 refraction(vec3 point){
 if(heat<.01)return vec2(0.);
 vec3 ray=mat3(worldFromView)*normalize(point);
 vec3 toFire=fireCentre+vec3(0.,.46,.16)-worldFromView[3].xyz;
 float along=dot(toFire,ray);
 if(along<.06||along>length(point))return vec2(0.);
 vec3 q=(ray*along-toFire)*vec3(2.8,1.4,2.8);
 float column=1.-smoothstep(.08,1.65,dot(q,q));
 float f=shotTime*14.;
 vec2 bend=vec2(sin(11.*q.y-f+2.1*sin(9.*q.z+6.*q.x-f*.7)),cos(13.*q.x+19.*q.z-1.4*f));
 vec2 delta=bend*column*heat*vec2(.0021,.0027)/max(1.,along*.48);
 return meters(texture2D(zMap,uv0+delta).r)>along*.76?delta:vec2(0.);
}
// Integrate softened inverse square falloff up to the visible surface.
// Keep the light attached to the rising fire, including in orbit view.
float spill(vec3 source,float radius,vec3 ray,float limit,vec3 n,out float haze){
 vec3 s=source-worldFromView[3].xyz;
 float x=dot(ray,s);
 vec3 offset=s-x*ray;
 float h=inversesqrt(dot(offset,offset)+radius*radius);
 haze=(atan((limit-x)*h)+atan(x*h))*h*smoothstep(0.,radius,x);
 vec3 toLight=s-limit*ray;
 float r=inversesqrt(dot(toLight,toLight)+radius*radius);
 return r*r*max(0.,(dot(n,toLight)+radius)*r);
}
void main(){
 float surface=texture2D(zMap,uv0).x;
 vec3 p=positionAt(uv0,surface);
 vec3 normal;
 vec3 lit=texture2D(plate,uv0+refraction(p)).rgb*contact(p,normal);
 float d;
 vec4 vapor=gatherGas(surface,d);
 vec3 rgb=lit*(1.-vapor.a)+vapor.rgb;
 if(radiance.x>0.){
  vec3 ray=mat3(worldFromView)*normalize(p);
  vec3 n=mat3(worldFromView)*normal;
  float path=length(p),frontFog,backFog;
  float front=spill(vec3(-.9268,1.2+4.0*radiance.y,3.445),0.87,ray,path,n,frontFog);
  spill(vec3(3.309,2.3856+4.0*radiance.y,-1.057),1.3784,ray,path,n,backFog);
  vec3 sheen=sqrt(max(lit,vec3(.001)));
  vec3 bounce=1.021*front*sheen;
  float fog=.0287*frontFog+.1297*backFog;
  float clear=1.-vapor.a;
  rgb+=radiance.x*vec3(1.,.468,.053)*(bounce+fog)*clear;
 }
 float coc=lens.w*(lens.z/meters(d)-1.);
 gl_FragColor=vec4(min(rgb,vec3(80.)),clamp(.5+.5*coc,0.,1.));
}`

// Each level diffuses light and carries a conservative near-radius estimate.
const diffuse=`
varying vec2 uv0;
uniform sampler2D source;
uniform vec2 stepUV;
void main(){
 vec4 a=texture2D(source,uv0+stepUV);
 vec4 b=texture2D(source,uv0-stepUV);
 vec4 c=texture2D(source,uv0+stepUV*vec2(-1,1));
 vec4 d=texture2D(source,uv0+stepUV*vec2(1,-1));
 gl_FragColor=vec4((a.rgb+b.rgb+c.rgb+d.rgb)*.25,max(max(a.a,b.a),max(c.a,d.a)));
}`

const resolve=`
varying vec2 uv0;
uniform sampler2D source,zMap,h1,h2,h3,h4,h5,h6;
uniform mat4 shutterOpen,shutterClose;
uniform vec2 px;
uniform float limit,clock,exposure,flare,blast,rush,north;
uniform vec4 bounds[4],sweep[4];
uniform bool crossings;
// The uncovered part of a chip pixel still receives light from the gas.
// Estimate both radiance and occlusion over the same shutter interval.
// A depth test at the middle instant alone leaves a hard printed outline.
vec4 chipShutter(float depth,vec3 here){
 if(crossings)for(int i=0;i<4;++i){
  vec4 b=bounds[i],v=sweep[i];
  vec2 local=(uv0-b.xy)/px;
  if(b.z<=0.||dot(local,local)>b.z*b.z||depth<v.z)continue;
  float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  vec2 dir=vec2(cos(6.283*seed),sin(6.283*seed));
  vec4 sum=vec4(0.);
  vec3 covered=vec3(0.);
  for(int j=0;j<CHIP_TAPS;j++){
   float time=(float(j)+seed)/float(CHIP_TAPS)-.5;
   dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
   float disk=sqrt(fract(float(j)*.41421+seed));
   vec2 st=uv0+v.xy*time+px*dir*(b.w*disk);
   float z=textureLod(zMap,st,0.).x;
   float hit=step(v.z,z)*step(z,v.w);
   // Keep the visible background at its own pixel. Only reconstruct
   // hidden gas from neighbouring taps when the centre is on the chip.
   vec3 rgb=textureLod(source,st,0.).rgb;
   covered+=rgb*hit;
   sum+=vec4(mix(here,rgb,max(hit,step(depth,v.w)*step(v.z,z))),hit);
  }
  if(sum.a>0.){
   // The print shoulder compresses the bright gas much more than the
   // dark fragments. Compensate partial coverage before the shoulder,
   // leaving the fully exposed and fully covered endpoints unchanged.
   vec3 iron=covered/sum.a;
   vec4 exposed=sum/float(CHIP_TAPS);
   float a=exposed.a;
   float hold=a*(1.73-.73*a);
   return mix(exposed,vec4(iron,1.),hold);
  }
 }
 return vec4(0.);
}
float luma(vec3 rgb){return dot(rgb,vec3(.2126,.7152,.0722));}
vec3 aperture(vec4 centre,float foreground,vec2 motion){
 float r=(2.*centre.a-1.)*limit;
 float extent=max(abs(r),foreground);
 float travel=length(motion/px);
 if(extent<.61&&travel<.78)return centre.rgb;
 // A narrow CoC only needs a shutter integration. Do not gather an
 // entire near/far bokeh disk on a nearly sharp tracking shot.
 if(extent<.61){
  vec3 sum=centre.rgb;
  for(int i=1;i<=3;++i){
   vec2 stepUV=motion*(float(i)/7.);
   sum+=textureLod(source,uv0+stepUV,0.).rgb+textureLod(source,uv0-stepUV,0.).rgb;
  }
  return mix(centre.rgb,sum/7.,smoothstep(.46,1.55,travel));
 }
 float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec2 dir=vec2(cos(6.283*seed),sin(6.283*seed));
 vec4 back=vec4(centre.rgb,1.),front=vec4(0.);
 float area=0.;
 for(int i=0;i<TAPS;++i){
  float q=(float(i)+.35)/float(TAPS);
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  float radius=sqrt(q)*extent;
  vec2 delta=dir*radius;
  vec2 st=uv0+px*delta+motion*(fract(float(i)*.32+seed)-.5);
  vec4 s=textureLod(source,st,0.);
  float sampleRadius=(s.a*2.-1.)*limit;
  float overlaps=1.-smoothstep(abs(sampleRadius)-.6,abs(sampleRadius)+.65,radius);
  float nearWeight=smoothstep(.45,1.45,sampleRadius)*overlaps;
  // Near-field scatter as gather. Exclude sharp silhouettes from far bokeh.
  float farWeight=(1.-smoothstep(.25,1.,sampleRadius))*
    max(overlaps,1.-smoothstep(abs(r)-.6,abs(r)+.65,radius));
  front+=vec4(s.rgb,1.)*nearWeight;
  back+=vec4(s.rgb,1.)*farWeight;
  area+=nearWeight*min(4.,extent*extent/max(1.,sampleRadius*sampleRadius));
 }
 vec3 blurred=mix(back.rgb/back.a,front.rgb/max(front.a,.001),smoothstep(.06,.90,area/float(TAPS)));
 return mix(centre.rgb,blurred,smoothstep(.46,1.55,max(extent,travel)));
}
vec3 printResponse(vec3 c){
 // Toe, shoulder and gentle highlight desaturation in linear light.
 c=max(c,vec3(0.));
 vec3 y=c*(1.35*c+.2538)/(c*(1.35*c+.989)+.44);
 return mix(y,vec3(luma(y)),.0645+.09*smoothstep(2.,12.,luma(c)));
}
void main(){
 vec4 centre=texture2D(source,uv0);
 vec4 ndc=vec4(uv0*2.-1.,texture2D(zMap,uv0).r*2.-1.,1.);
 vec4 a=shutterOpen*ndc,b=shutterClose*ndc;
 vec2 velocity=.5*(a.xy/a.w-b.xy/b.w);
 velocity*=min(1.,.008/max(.00001,length(velocity)));
 vec4 chip=chipShutter(ndc.z*.5+.5,centre.rgb);
 float core=chip.a;
 vec4 g1=texture2D(h1,uv0),g2=texture2D(h2,uv0),g3=texture2D(h3,uv0);
 vec4 g4=texture2D(h4,uv0),g5=texture2D(h5,uv0);
 float foreground=max(0.,max(g2.a,max(g3.a,g4.a))*2.-1.)*limit;
 vec3 c=core>0.?chip.rgb:aperture(centre,foreground,velocity);
 // Scatter light over two scales. Hold the white core of each source,
 // with a broader, warmer halo in the shadows around it.
 vec3 wide=texture2D(h6,uv0).rgb;
 vec3 glow=g1.rgb*.20+g2.rgb*.19+g3.rgb*.20+g4.rgb*.17+g5.rgb*.14+wide*.10;
 // Scatter the highlights. Soft-knee rolloff keeps hot smoke from
 // turning the entire room yellow while retaining a warm rim at the grate.
 vec3 key=max(g3.rgb*.26+g4.rgb*.41+g5.rgb*.33-.2023,0.);
 vec3 scatter=key/(1.+.19*luma(key));
 vec3 exposed=c;
 c=mix(c,glow,.303+.113*rush)+scatter*vec3(.139,.117,.039);
 c+=flare*vec3(.142,.065,.017)*min(wide,vec3(3.));
 vec3 veil=max(wide-.075,0.);
 c+=veil*vec3(.097,.046,.022)/(1.+luma(veil));
 c=mix(c,exposed,.91*core);
 c=max(c-vec3(.0053,.00535,.0054),0.);
 vec2 off=uv0-.5;
 // Mild cos^4 lens shading with corner compensation.
 float falloff=1./pow(1.+(.3376+0.7616*flare-.24*rush)*dot(off,off),2.);
 // Cool light off the overhead windows becomes evident in shadow
 // as the camera clears the gauge partition and the furnace door.
 c+=north*vec3(0.0014,0.0044,0.0047)*(1.-smoothstep(.014,.116,luma(c)));
 c*=mix(vec3(.988,1.,.924),vec3(.9537,.99,.874),smoothstep(.014,.24,luma(c)));
 // The exposure rolls off green before red in the warm, luminous
 // gases. Preserve neutral soot by keying on the source chroma.
 float warm=smoothstep(.06,.62,c.r-c.b);
 c*=mix(vec3(1.),vec3(1.12,.949,.845),warm);
 vec3 rgb=printResponse(c*falloff*exposure);
 // Compress the yellow shoulder toward warm ivory, leaving a margin
 // below clipping. Bypass this response on the inspection passes.
 float hot=smoothstep(.28,.89,rgb.g)*warm;
 rgb.b=mix(rgb.b,rgb.g*.704,hot*.47);
 rgb.g*=1.-.053*hot;
 rgb.r+=.084*warm*(1.-rgb.r);
 rgb.b*=1.-.17*warm*(1.-hot);
 rgb.r+=.041*warm*blast*(1.-hot)*(1.-rgb.r);
 rgb*=1.-.051*smoothstep(.66,1.,luma(rgb))*blast;
 // Let luminous gas reach white, while the veil remains amber.
 rgb+=rush*warm*(vec3(.171,.053,.031)*rgb*(1.-rgb)+vec3(.077,.060,.048)*hot*hot);
 rgb+=rush*vec3(.093,.003,.002)*(1.-rgb.r)*warm;
 rgb+=vec3(.000095,.00016,.00024)*(1.-smoothstep(.0,.10,luma(rgb)));
 gl_FragColor=vec4(rgb,1.);
 #include <colorspace_fragment>
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy+clock,vec2(.06711,.00584))))-.5;
 gl_FragColor.rgb+=grain*.009;
}`

export function optics(mist){
 const screen=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const plane=new T.Mesh(new T.PlaneGeometry(2,2))
 plane.frustumCulled=false;screen.add(plane)
 const pixel=new T.Vector2()
 const pass=(source,params)=>shader(vertex,source,params,{blending:T.NoBlending,depthTest:false,depthWrite:false,toneMapped:false})
 const plate=pass(expose,{plate:null,zMap:null,gas:null,gasDepth:null,px:pixel,lens:new T.Vector4(),invProjection:null,worldFromView:null,gasPixels:new T.Vector2(),shotTime:0,heat:0,radiance:new T.Vector2(),fireCentre:null})
 const blur=pass(diffuse,{source:null,stepUV:new T.Vector2()})
 const bounds=[],sweep=[]
 for(let i=0;i<4;i++){bounds.push(new T.Vector4());sweep.push(new T.Vector4())}
 const open=new T.Vector3(),close=new T.Vector3(),centre=new T.Vector3()
 const final=pass(resolve,{source:null,bounds,sweep,crossings:false,zMap:null,px:pixel,h1:null,h2:null,h3:null,h4:null,h5:null,h6:null,shutterOpen:null,shutterClose:null,limit:0,clock:0,north:0,exposure:1,flare:0,blast:0,rush:0})
 let opaque,negative,pyramid
 const size=new T.Vector2()
 function prepare(renderer){
  if(!opaque){
   const capture=renderer.userData?.capture
   const gl=renderer.getContext()
   const hdr=renderer.extensions.has('EXT_color_buffer_float')
   const type=hdr?T.HalfFloatType:T.UnsignedByteType
   const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)
   // ANGLE's depth resolve at thin glass edges can vary by one code value.
   // Use supersampling in the player and reserve MSAA for capture.
   const coarse=matchMedia('(pointer:coarse)').matches
   opaque=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1),samples:capture&&samples.includes(4)?4:0})
   const target=()=>new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
   negative=target()
   pyramid=Array.from({length:6},target)
   plate.defines={AO_TAPS:capture?10:coarse?5:7}
   final.defines={TAPS:capture?40:coarse?14:20,CHIP_TAPS:capture?32:coarse?10:16}
  }
 }
 function warmOptics(renderer){
  prepare(renderer)
  const previous=renderer.getRenderTarget()
  try{
   // One temporary material array lets Three submit the two offscreen
   // programs together. Restore the display target for the resolve.
   plane.material=[plate,blur]
   const linear=renderer.compileAsync(screen,cam)
   renderer.setRenderTarget(null)
   plane.material=final
   return Promise.all([linear,renderer.compileAsync(screen,cam)])
  }finally{
   renderer.setRenderTarget(previous)
  }
 }
 return {render,warmOptics}
 function render(renderer,camera,mode,state,focus,motion,inspecting){
  const {t:time,heat,blast,pulse}=state
  if(mode===1||mode===2){renderer.render(scene,camera);return}
  if(!opaque)prepare(renderer)
  renderer.getDrawingBufferSize(size)
  const {x:w,y:h}=size
  pixel.set(1/w,1/h)
  opaque.setSize(w,h);negative.setSize(w,h)
  renderer.setRenderTarget(opaque);renderer.render(scene,camera)
  const gas=mist.render(renderer,camera,opaque,renderer.userData?.capture?1.45:1)
  function draw(material,target){
   plane.material=material
   renderer.setRenderTarget(target);renderer.render(screen,cam)
  }
  // Large-format gate and thin lens in metres. CoC diameter at the
  // image plane is f² / (N (S-f)) * abs(S/z - 1).
  const gate=.065,f=gate/(2*camera.aspect*Math.tan(camera.fov*Math.PI/360))
  // Open for the pull to the steam valve and stop down for the wide.
  const N=inspecting?16:2.25-1.39*T.MathUtils.smoothstep(time,1.5,3.58)
    +.56*T.MathUtils.smoothstep(time,8.25,10.94)
  const limit=Math.max(4,w*.0105)
  const {near,far}=camera
  const u=plate.uniforms
  u.plate.value=opaque.texture;u.zMap.value=opaque.depthTexture
  u.gas.value=gas;u.gasDepth.value=gas.depthTexture
  u.invProjection.value=camera.projectionMatrixInverse
  u.worldFromView.value=camera.matrixWorld
  u.gasPixels.value.set(gas.image.width,gas.image.height)
  u.fireCentre.value=state.fireCentre
  u.shotTime.value=time;u.heat.value=mode===0?heat*(1-T.MathUtils.smoothstep(blast,0,.18)):0
  u.lens.value.set(near*far/(far-near),far/(far-near),focus,f*f*w/(2*N*(focus-f)*gate*limit))
  const lift=T.MathUtils.smoothstep(blast,.03,.48)
  const rebound=T.MathUtils.smoothstep(blast,.31,.48)*(1-T.MathUtils.smoothstep(blast,.49,.69))
  const flashRise=T.MathUtils.smoothstep(blast,.003,.053)*(1-T.MathUtils.smoothstep(blast,.077,.176))
  const light=mode===0&&blast>0?state.gain*(pulse*(1.7819+1.6316*rebound)+0.03*flashRise):0
  // Both terms belong to this exposure, including the first draw after a seek.
  u.radiance.value.set(light,lift)
  draw(plate,negative)
  const v=final.uniforms
  let src=negative
  pyramid.forEach((dest,i)=>{
   dest.setSize(Math.ceil(src.width/2),Math.ceil(src.height/2))
   blur.uniforms.source.value=src.texture
   blur.uniforms.stepUV.value.set(.78/src.width,.78/src.height)
   draw(blur,dest)
   v['h'+(i+1)].value=dest.texture
   src=dest
  })
  // Evaluate actual flight at the two shutter times, independently of
  // playback history. Only the four crossings need a moving depth mask.
  v.crossings.value=blast>0&&!inspecting
  if(v.crossings.value){
   for(let i=0;i<4;i++){
    const track=state.crossings[i],r=track.radius
    const z=-centre.copy(track.centre).applyMatrix4(camera.matrixWorldInverse).z
    if(r<=0||z<near+2*r){bounds[i].z=0;continue}
    centre.applyMatrix4(camera.projectionMatrix)
    open.copy(track.a).project(camera).applyMatrix4(motion[0])
    close.copy(track.b).project(camera).applyMatrix4(motion[1])
    const dx=.5*(open.x-close.x),dy=.5*(open.y-close.y)
    const pixels=Math.hypot(dx*w,dy*h)
    const k=Math.min(1,w*.080/Math.max(.001,pixels))
    const radius=.5*h*camera.projectionMatrix.elements[5]*r/z
    // Thin-lens disk plus unresolved transverse spin. The dominant
    // chip moves about .15 radii RMS across the shutter perpendicular
    // to its path. A box shutter and uniform disk match at .15/sqrt(3).
    const coc=Math.abs(u.lens.value.w*limit*(focus/z-1))
    const disk=Math.min(limit,Math.hypot(coc,.09*radius))
    const extent=1.32*radius+.5*pixels*k+disk
    bounds[i].set(.5+.5*centre.x,.5+.5*centre.y,extent,disk)
    sweep[i].set(dx*k,dy*k,(far-near*far/(z-1.56*r))/(far-near),(far-near*far/(z+1.56*r))/(far-near))
   }
  }
  v.source.value=negative.texture;v.shutterOpen.value=motion[0];v.shutterClose.value=motion[1]
  v.zMap.value=opaque.depthTexture;v.limit.value=limit;v.clock.value=Math.floor(time*24)
  // Meter the opening against enamel. Hold the flash, then let exposure
  // close down and recover more slowly than the incandescent gas cools.
  const rise=(a,b)=>T.MathUtils.smoothstep(time,a,b)
  v.north.value=rise(3.6,6.14)*(1-rise(9.12,12.02))
  v.exposure.value=T.MathUtils.lerp(T.MathUtils.lerp(.3948,.71,rise(0,.43)),.81,rise(1.38,2.26))
  v.exposure.value+=.1431*rise(2.02,3.06)*(1.-rise(4.18,5.39))
  v.exposure.value-=.015*rise(4.52,6.02)*(1-rise(8.29,10.5))
  v.exposure.value+=.1197*rise(9.79,12.92)+.075*rise(13.83,13.946)
  v.blast.value=T.MathUtils.smoothstep(blast,0,.065)
  v.rush.value=state.variant===1?0:Math.min(state.gain,1)*T.MathUtils.smoothstep(blast,.004,.049)*(1-T.MathUtils.smoothstep(blast,.297,.484))
  v.flare.value=state.variant===1?0:state.gain*pulse
  const iris=T.MathUtils.smoothstep(blast,.25,.425)*(1-T.MathUtils.smoothstep(blast,.46,1.13))
  // A warm return from suspended dust lifts the midtones during
  // the main pulse. The darker outer curtain then screens it.
  const returnLight=rise(14.018,14.148)*(1-rise(14.203,14.40))
  v.exposure.value+=.086*pulse*returnLight
  v.exposure.value+=.2828*pulse+.058*pulse*state.low-.0539*iris
  draw(final,null)
 }
}
