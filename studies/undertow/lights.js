// Two measured light spaces. The sun map stores the first occluder's optical
// weight as well as depth. The torch uses the physical lens position and aim.
import * as T from '../realtime/vendor/three.module.js'
export const vertexBase=`
varying vec3 vWorld, vGeometric;
varying vec2 vUv;
`
export const position=`
  vec4 localPos=vec4(position,1.);
  vec3 localNormal=normal;
  #ifdef USE_INSTANCING
    localPos=instanceMatrix*localPos;
    mat3 basis=mat3(instanceMatrix);
    localNormal=basis*(localNormal/max(vec3(.00000001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]))));
  #endif
  vec4 world=modelMatrix*localPos;
  vWorld=world.xyz;
  vGeometric=normalize((vec4(normalMatrix*localNormal,0.)*viewMatrix).xyz);
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*world;
`
export const shadows=`
uniform mat4 uSunVP,uTorchVP;
uniform sampler2D uSunZ,uSunOpacity,uTorchZ;
uniform vec3 uLamp,uAxis;
uniform float uLampGain;
float lampVisibility(vec3 p) {
  vec4 q=uTorchVP*vec4(p,1.);
  vec3 uv=q.xyz/q.w*.5+.5;
  if(q.w<.06||uv.z>=1.||max(abs(uv.x-.5),abs(uv.y-.5))>.499)return 0.;
  float s=0.;
  for(int i=0;i<4;i++){
    vec2 h=vec2(i%2,i/2)-.5;
    s+=step(uv.z-.000024-.0012/q.w,textureLod(uTorchZ,uv.xy+h/512.,0.).r);
  }
  return s*.25;
}
float shadowSun(vec3 p,vec3 n){
  vec3 uv=(uSunVP*vec4(p+n*.046,1.)).xyz*.5+.5;
  float r=max(abs(uv.x-.5),abs(uv.y-.5));
  if(r>=.498||uv.z>=1.||uv.z<=0.)return 1.;
  float density=0.;
  vec2 offset=vec2(.00021,-.00014);
  for(int i=0;i<7;i++){
    vec2 t=uv.xy+offset;
    float v=uv.z-textureLod(uSunZ,t,0.).r;
    float w=textureLod(uSunOpacity,t,0.).r;
    density+=w*smoothstep(.00016,.00066,v);
    offset=mat2(-.962,.912,-.912,-.962)*offset;
  }
  return 1.-density*(1.-smoothstep(.432,.496,r))/7.;
}
float spotAt(vec3 p){
  vec3 d=p-uLamp;
  float reach=dot(d,uAxis);
  if(reach<.025||reach>68.)return 0.;
  float eccentricity=length(d-uAxis*reach)/(.016+.128*reach);
  if(eccentricity>1.25)return 0.;
  // Concentrate the lamp in a tighter spot. The broader penumbra still
  // breaks on ridges and shadowed folds, while the beam attenuates in water.
  float r2=eccentricity*eccentricity;
  float beam=.54*exp(-2.95*r2)+1.86*exp(-23.*r2);
  return beam*lampVisibility(p)*uLampGain*exp(-reach*.034)*151./(6.+reach*reach);
}`
function target(n){
  const t=new T.WebGLRenderTarget(n,n,{format:T.RedFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  t.depthTexture=new T.DepthTexture(n,n,T.UnsignedIntType)
  return t
}
const blocker=weight=>new T.ShaderMaterial({side:T.DoubleSide,
  uniforms:{density:{value:weight}},
  vertexShader:vertexBase+'void main(){'+position+'}',
  fragmentShader:'uniform float density;void main(){gl_FragColor=vec4(density);}'})
export function createLights(renderer,shared,cull){
  const sun=new T.OrthographicCamera(-46,46,46,-46,.05,205)
  const torch=new T.PerspectiveCamera(19.5,1,.035,68)
  const mask=target(1536),cone=target(512)
  const opaque=blocker(1),fin=blocker(.48),leaf=blocker(.72)
  const sunVP=new T.Matrix4(),torchVP=new T.Matrix4(),aim=new T.Vector3()
  Object.assign(shared,{
    uSunZ:{value:mask.depthTexture},uSunOpacity:{value:mask.texture},uSunVP:{value:sunVP},
    uTorchZ:{value:cone.depthTexture},uTorchVP:{value:torchVP}
  })
  function draw(view,sm,mat,scene){
    view.updateMatrixWorld()
    mat.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse)
    cull?.(view)
    renderer.setRenderTarget(sm)
    renderer.clear()
    renderer.render(scene,view)
  }
  return {
    blocker(o){return o.name.startsWith('C6')||o.name.startsWith('C7')?fin:o.name.startsWith('H1')?leaf:opaque},
    render(scene,center){
      sun.position.copy(center).addScaledVector(shared.uSeaSun.value,92)
      sun.lookAt(center)
      draw(sun,mask,sunVP,scene)
      torch.position.copy(shared.uLamp.value)
      torch.lookAt(aim.copy(torch.position).add(shared.uAxis.value))
      draw(torch,cone,torchVP,scene)
    }}
}
