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
float meters(float d){return lens.x/(lens.y-d);}
vec3 positionAt(vec2 uv,float d){
 vec4 p=invProjection*vec4(uv*2.-1.,d*2.-1.,1.);
 return p.xyz/p.w;
}
float contact(vec3 p){
 vec3 n=cross(dFdx(p),dFdy(p));
 n*=inversesqrt(max(1.e-18,dot(n,n)));
 float occ=0.,reach=clamp(-p.z*.075,.038,.31);
 float turn=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;
 vec2 dir=vec2(cos(turn),sin(turn));
 for(int i=0;i<10;++i){
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  vec2 uv=uv0+dir*px*(1.6+float(i)*.0023/px.y);
  vec3 delta=positionAt(uv,texture2D(zMap,uv).r)-p;
  float d=length(delta);
  occ+=max(0.,dot(n,delta)/max(d,.00001)-.10)*(1.-smoothstep(.0,reach,d));
 }
 return max(.38,1.-occ*.23);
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
 vec3 toFire=vec3(0.,1.58,2.63)-worldFromView[3].xyz;
 float along=dot(toFire,ray);
 if(along<.06||along>length(point))return vec2(0.);
 vec3 q=(ray*along-toFire)*vec3(2.8,1.4,2.8);
 float column=1.-smoothstep(.08,1.65,dot(q,q));
 float f=shotTime*14.;
 vec2 bend=vec2(sin(11.*q.y-f+2.1*sin(9.*q.z+6.*q.x-f*.7)),cos(13.*q.x+19.*q.z-1.4*f));
 vec2 delta=bend*column*heat*vec2(.0021,.0027)/max(1.,along*.48);
 return meters(texture2D(zMap,uv0+delta).r)>along*.76?delta:vec2(0.);
}
void main(){
 float surface=texture2D(zMap,uv0).x;
 vec3 p=positionAt(uv0,surface);
 vec3 lit=texture2D(plate,uv0+refraction(p)).rgb*contact(p);
 float d;
 vec4 vapor=gatherGas(surface,d);
 vec3 rgb=lit*(1.-vapor.a)+vapor.rgb;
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
uniform float limit,clock,exposure;
float luma(vec3 rgb){return dot(rgb,vec3(.2126,.7152,.0722));}
vec3 aperture(vec4 centre,float foreground,vec2 motion){
 float r=(2.*centre.a-1.)*limit;
 float extent=max(abs(r),foreground);
 if(extent<.61&&length(motion/px)<.78)return centre.rgb;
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
  if(extent<.61)farWeight=1.;
  front+=vec4(s.rgb,1.)*nearWeight;
  back+=vec4(s.rgb,1.)*farWeight;
  area+=nearWeight*min(4.,extent*extent/max(1.,sampleRadius*sampleRadius));
 }
 vec3 blurred=mix(back.rgb/back.a,front.rgb/max(front.a,.001),smoothstep(.06,.90,area/float(TAPS)));
 return mix(centre.rgb,blurred,smoothstep(.46,1.55,max(extent,length(motion/px))));
}
vec3 printResponse(vec3 c){
 // Toe, shoulder and gentle highlight desaturation in linear light.
 c=max(c,vec3(0.));
 vec3 y=c*(1.35*c+.28)/(c*(1.35*c+1.01)+.44);
 return mix(y,vec3(luma(y)),.055+.09*smoothstep(2.,12.,luma(c)));
}
void main(){
 vec4 centre=texture2D(source,uv0);
 vec4 ndc=vec4(uv0*2.-1.,texture2D(zMap,uv0).r*2.-1.,1.);
 vec4 a=shutterOpen*ndc,b=shutterClose*ndc;
 vec2 velocity=.5*(a.xy/a.w-b.xy/b.w);
 velocity*=min(1.,.008/max(.00001,length(velocity)));
 vec4 g1=texture2D(h1,uv0),g2=texture2D(h2,uv0),g3=texture2D(h3,uv0);
 vec4 g4=texture2D(h4,uv0),g5=texture2D(h5,uv0);
 float foreground=max(0.,max(g2.a,max(g3.a,g4.a))*2.-1.)*limit;
 vec3 c=aperture(centre,foreground,velocity);
 // Scatter light over two scales. Hold the white core of each source,
 // with a broader, warmer halo in the shadows around it.
 vec3 wide=texture2D(h6,uv0).rgb;
 vec3 glow=g1.rgb*.20+g2.rgb*.19+g3.rgb*.20+g4.rgb*.17+g5.rgb*.14+wide*.10;
 c=mix(c,glow,.14)+max(g4.rgb+g5.rgb-.10,0.)*vec3(.040,.019,.010);
 vec3 veil=max(wide-.075,0.);
 c+=veil*vec3(.076,.044,.022)/(1.+luma(veil));
 c=max(c-vec3(.0035,.0036,.0037),0.);
 vec2 off=uv0-.5;
 // Mild cos^4 lens shading with corner compensation.
 float falloff=1./pow(1.+.32*dot(off,off),2.);
 c*=mix(vec3(.93,1.,1.085),vec3(1.03,1.,.946),smoothstep(.014,.24,luma(c)));
 vec3 rgb=printResponse(c*falloff*exposure);
 rgb+=vec3(.0006,.00084,.00116)*(1.-smoothstep(.0,.10,luma(rgb)));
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
 const plate=pass(expose,{plate:null,zMap:null,gas:null,gasDepth:null,px:pixel,lens:new T.Vector4(),invProjection:null,worldFromView:null,gasPixels:new T.Vector2(),shotTime:0,heat:0})
 const blur=pass(diffuse,{source:null,stepUV:new T.Vector2()})
 const final=pass(resolve,{source:null,zMap:null,px:pixel,h1:null,h2:null,h3:null,h4:null,h5:null,h6:null,shutterOpen:null,shutterClose:null,limit:0,clock:0,exposure:1})
 let opaque,negative,pyramid
 const size=new T.Vector2()
 return function render(renderer,camera,mode,state,focus,motion,inspecting){
  const {t:time,heat,blast,pulse}=state
  if(mode===1||mode===2){renderer.render(scene,camera);return}
  const capture=renderer.userData?.capture
  if(!opaque){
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
   final.defines={TAPS:capture?40:coarse?14:22}
  }
  renderer.getDrawingBufferSize(size)
  const {x:w,y:h}=size
  pixel.set(1/w,1/h)
  opaque.setSize(w,h);negative.setSize(w,h)
  renderer.setRenderTarget(opaque);renderer.render(scene,camera)
  const gas=mist.render(renderer,camera,opaque,capture?1.45:1)
  function draw(material,target){
   plane.material=material
   renderer.setRenderTarget(target);renderer.render(screen,cam)
  }
  // Large-format gate and thin lens in metres. CoC diameter at the
  // image plane is f² / (N (S-f)) * abs(S/z - 1).
  const gate=.065,f=gate/(2*camera.aspect*Math.tan(camera.fov*Math.PI/360))
  const N=inspecting?16:4.48-2.94*T.MathUtils.smoothstep(time,1.9,3.94)+.53*T.MathUtils.smoothstep(time,6.9,8.8)
  const limit=Math.max(4,w*.0105)
  const {near,far}=camera
  const u=plate.uniforms
  u.plate.value=opaque.texture;u.zMap.value=opaque.depthTexture
  u.gas.value=gas;u.gasDepth.value=gas.depthTexture
  u.invProjection.value=camera.projectionMatrixInverse
  u.worldFromView.value=camera.matrixWorld
  u.gasPixels.value.set(gas.image.width,gas.image.height)
  u.shotTime.value=time;u.heat.value=mode===0?heat*(1-T.MathUtils.smoothstep(blast,0,.18)):0
  u.lens.value.set(near*far/(far-near),far/(far-near),focus,f*f*w/(2*N*(focus-f)*gate*limit))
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
  v.source.value=negative.texture;v.shutterOpen.value=motion[0];v.shutterClose.value=motion[1]
  v.zMap.value=opaque.depthTexture;v.limit.value=limit;v.clock.value=Math.floor(time*24)
  // Meter the opening against enamel. Hold the flash, then let exposure
  // close down and recover more slowly than the incandescent gas cools.
  v.exposure.value=.72+.29*T.MathUtils.smoothstep(time,.24,2.45)
  const iris=T.MathUtils.smoothstep(blast,.25,.425)*(1-T.MathUtils.smoothstep(blast,.46,1.13))
  v.exposure.value+=.125*pulse+.061*pulse*state.low-.235*iris
  draw(final,null)
 }
}
