// Undertow | path integration, glare, focus and the single display conversion.
import * as T from '../realtime/vendor/three.module.js'
import { waterGLSL } from './water-light.js?v=27010128'
const vertexShader=`
varying vec2 st;
void main(){
  st=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`
const head=`
varying vec2 st;
uniform sampler2D uBase, uDepth, uSource;
uniform vec2 uSize, uNearFar;
uniform mat4 uInverse;
uniform vec3 uEye;
uniform float uEnergy, uIsolate;
float viewZ(float z) {
  return uNearFar.x*uNearFar.y/(uNearFar.y-z*(uNearFar.y-uNearFar.x));
}
float distanceAt(vec2 uv) {return viewZ(textureLod(uDepth,uv,0.).r);}
vec3 worldAt(vec2 uv,float z) {
  vec4 p=uInverse*vec4(uv*2.-1.,z*2.-1.,1.);
  return p.xyz/p.w;
}
`
const integrate="#define VOLUME_SHADOWS 1\n"+waterGLSL+head+`
uniform float uShafts,uFocus,uFlash,uInterception;
uniform mat4 uSunVP;
uniform sampler2D uSunZ,uSunOpacity;
float throughSea(vec3 point){
  vec3 s=(uSunVP*vec4(point,1.)).xyz*.5+.5;
  float edge=max(abs(s.x-.5),abs(s.y-.5));
  if(edge>.496)return 1.;
  float shadow=0.;
  vec2 o=vec2(.00039,.00073);
  for(int i=0;i<4;i++){
    vec2 p=s.xy+o;
    float diff=s.z-textureLod(uSunZ,p,0.).r;
    shadow+=textureLod(uSunOpacity,p,0.).r*smoothstep(.0002,.003,diff);
    o=mat2(-.54,1.1,-1.1,-.54)*o;
  }
  return 1.-.224*uInterception*shadow*(1.-smoothstep(.41,.496,edge));
}
uniform vec3 uTap;
uniform vec3 uSwimmer;
void main(){
  float depth=texture2D(uDepth,st).r;
  gl_FragDepth=depth;
  vec3 p=worldAt(st,depth);
  vec3 D=p-uEye;
  float path=length(D);
  vec3 ray=D/path;
  float z=viewZ(depth);
  vec3 surface=texture2D(uBase,st).rgb;
  // Small contacts. Ignore clear water and large depth discontinuities.
  if(depth<.99999){
    vec2 delta=vec2(.35,1.1)*max(1.,uSize.y/590.)/uSize;
    float shadow=0.;
    for(int i=0;i<8;i++){
      float s=(z-distanceAt(st+delta))/z;
      shadow+=smoothstep(.001,.011,s)*(1.-smoothstep(.026,.11,s));
      delta=mat2(-.54,1.067,-1.067,-.54)*delta;
    }
    surface*=1.-.050*shadow;
  }
  float d=min(185.,path);
  vec3 mist=seaScatter(uEye,ray,d);
  vec3 light=surface*seaTransmission(d);
  if(depth>.99999)light=vec3(0.);
  float fx=clamp(uEnergy/.65,0.,1.8);
  vec3 rgb=light+mist*uShafts*mix(.46,1.,fx);
  if(uIsolate>.5)rgb=(depth<.99999 && p.y<33.?light:light*.06)+mist*uShafts*.34;
  if(uFlash>.001){
    float age=uTap.z;
    vec2 r=(st-uTap.xy)*vec2(uSize.x/uSize.y,1.);
    vec3 loc=uEye+ray*min(35.,path);
    float v=seaDensity(loc+vec3(0.,age*1.4,0.));
    float radius=length(r)+.14*(v-.5);
    float lobe=(radius-age*.65)/(.057+.25*age);
    float envelope=exp(-lobe*lobe)*(.04+v*v*.26);
    rgb+=vec3(.21,1.,.92)*uFlash*envelope*(.6+.4*min(2.,seaCaustic(loc)));
  }
  gl_FragColor=vec4(rgb,1.);
}`
const down=head+`
uniform vec2 stepUV;
uniform float bright;
void main(){
  vec2 s=stepUV*.72;
  vec3 c=texture2D(uSource,st).rgb*4.;
  c+=texture2D(uSource,st+s).rgb;
  c+=texture2D(uSource,st-s).rgb;
  c+=texture2D(uSource,st+vec2(s.x,-s.y)).rgb;
  c+=texture2D(uSource,st+vec2(-s.x,s.y)).rgb;
  c*=.125;
  float peak=max(max(c.r,c.g),c.b);
  gl_FragColor=vec4(c*mix(1.,smoothstep(.10,.66,peak),bright),1.);
}`
const up=head+`
uniform vec2 stepUV;
uniform float uSpread;
void main(){
  vec2 s=stepUV*.83;
  vec3 c=texture2D(uSource,st).rgb*2.;
  c+=texture2D(uSource,st+s).rgb;
  c+=texture2D(uSource,st-s).rgb;
  c+=texture2D(uSource,st+vec2(s.x,-s.y)).rgb;
  c+=texture2D(uSource,st+vec2(-s.x,s.y)).rgb;
  gl_FragColor=vec4(c*(uSpread/6.),1.);
}`
const composite=head+`
uniform sampler2D uGlare,uStudy;
uniform float uSplit,uMode,uBloom,uFocus;
float luma(vec3 rgb){return dot(rgb,vec3(.2126,.7152,.0722));}
vec3 display(vec3 x){
  x=max(x,0.);
  // Keep the deep water at its authored density and ease the pearl highlights
  // toward white. This knee is continuous in both response and slope.
  vec3 hi=max(x-.31,0.);
  vec3 v=min(x,vec3(.31))+hi/(1.+hi/.69);
  v=mix(v,vec3(luma(v)),.095*smoothstep(.48,.91,luma(v)));
  return mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));
}
vec3 optical(vec2 uv){
  vec3 c=texture2D(uSource,uv).rgb;
  vec2 p=1./uSize;
  float z=distanceAt(uv);
  // Depth-sensitive antialiasing and a very short defocus on nearby blades.
  float radius=.53+uFocus*(1.-smoothstep(.3,3.8,z))*uSize.y/410.;
  vec2 a=vec2(p.x,0.)*radius,b=vec2(0.,p.y)*radius;
  vec3 x0=texture2D(uSource,uv-a).rgb,x1=texture2D(uSource,uv+a).rgb;
  vec3 y0=texture2D(uSource,uv-b).rgb,y1=texture2D(uSource,uv+b).rgb;
  vec3 avg=(x0+x1+y0+y1)*.25;
  float delta=max(abs(luma(x1-x0)),abs(luma(y1-y0)));
  c=mix(c,avg,max(1.-smoothstep(.52,3.8,z),.52*smoothstep(.018,.18,delta)));
  vec3 g=texture2D(uGlare,uv).rgb;
  float e=clamp(uEnergy/.65,0.,1.8);
  // Let blue-green emitters carry a broader halo than the sun shafts.
  float seaGlow=smoothstep(.018,.45,min(g.g,g.b)-g.r*1.32);
  c+=g*(.116+.64*seaGlow)*e*uBloom;
  float r=dot(uv-.5,uv-.5);
  // Roll into the focused light without lifting the broad penumbra.
  float mid=smoothstep(.024,.15,luma(c));
  vec3 v=c*(.91+.18*mid)*vec3(.96,1.,1.04);
  return v*(1.07-.52*r);
}
void main(){
  bool plain=uMode==1. || uMode==4. || (uMode==3.&&st.x<uSplit);
  vec3 rgb=plain?texture2D(uStudy,st).rgb:optical(st);
  vec3 outColor=display(rgb);
  if(uMode==3.)outColor=mix(outColor,vec3(.90,.99,.98),1.-smoothstep(.58,1.38,abs(uSplit-st.x)*uSize.x));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  gl_FragColor=vec4(outColor+(grain-.5)*(.97/255.),1.);
}`
export function createOptics(renderer,shared){
  const gl=renderer.getContext()
  const type=gl.getExtension('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  const make=(depth=true)=>new T.WebGLRenderTarget(2,2,{type,depthBuffer:depth,stencilBuffer:false})
  const base=make(),volume=make(),study=make(),bloom=Array.from({length:7},()=>make(false))
  // Resolve subpixel strands and the diver's braids before scattering.
  // Choose a sample count supported by both depth and radiance.
  const fmt=type===T.HalfFloatType?gl.RGBA16F:gl.RGBA8
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES)
  base.samples=Array.from(samples).find(n=>n<=4&&n>1)||0
  base.depthTexture=new T.DepthTexture(2,2,T.UnsignedIntType)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const lens=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const uv=new T.Vector2(), Quad=(fragmentShader,props={})=>{
    const surface=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader,fragmentShader,
      uniforms:shared,depthWrite:false,depthTest:false,...props}))
    surface.frustumCulled=false
    return surface
  }
  Object.assign(shared,{
    uBase:{value:base.texture},uDepth:{value:base.depthTexture},uStudy:{value:study.texture},
    uSource:{value:null},uGlare:{value:bloom[0].texture},stepUV:{value:uv},bright:{value:0},uSpread:{value:.76}
  })
  const path=Quad(integrate,{depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth})
  const filter=Quad(down),spread=Quad(up,{transparent:true,blending:T.AdditiveBlending})
  const final=Quad(composite)
  let w=0,h=0,levels=5,outerGain=1
  function size(width,height){
    if(w===width&&h===height)return
    w=width;h=height
    // Keep the wide halo near the same angular size on a phone and at 4K.
    const span=Math.min(bloom.length,Math.max(4,Math.log2(h/12)))
    levels=Math.ceil(span)
    outerGain=span-levels+1
    shared.uSize.value.set(w,h)
    base.setSize(w,h);volume.setSize(w,h)
    for(let i=0;i<levels;i++)bloom[i].setSize(Math.max(2,w>>(1+i)),Math.max(2,h>>(1+i)))
  }
  function target(rt,clear=true){
    renderer.setRenderTarget(rt)
    if(!rt)renderer.setViewport(0,0,w,h)
    if(clear)renderer.clear()
  }
  function step(source,dest,quad,clear=true){
    shared.uSource.value=source.texture
    uv.set(1/source.width,1/source.height)
    target(dest,clear)
    renderer.render(quad,lens)
  }
  return {size,base,volume,study,target,
    diagnostic(){ study.setSize(w,h);target(study) },
    scatter(){
      step(base,volume,path)
    },
    finish(plain,capture=null){
      if(!plain&&shared.uBloom.value>0){
        for(let i=0;i<levels;i++){
          shared.bright.value=i===0?1:0
          step(i?bloom[i-1]:volume,bloom[i],filter)
        }
        for(let i=levels-1;i;i--){
          shared.uSpread.value=.76*(i===levels-1?outerGain:1)
          step(bloom[i],bloom[i-1],spread,false)
        }
      }
      step(plain?study:volume,capture,final)
    }}
}
