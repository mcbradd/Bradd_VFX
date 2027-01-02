import {scatterGLSL} from '../principles/undertow.mjs?v=4655207999041'
import {pressureVertex,pressureFragment,detailVertex,detailFragment} from './fx-optics.js?v=168112661566179'
import * as T from '../realtime/vendor/three.module.js'
import {waterGLSL} from './water-light.js?v=27010128'
import {shadows} from './lights.js?v=27010128'

const context=waterGLSL+shadows+scatterGLSL+`
uniform sampler2D uDepth,uOpaque;
uniform mat4 uInverse;
uniform vec2 uSize,uNearFar;
uniform vec3 uEye;
uniform float fxCloud; uniform float uEnergy,uIsolate,uBeam,uFlash;
vec3 fxPoint(vec2 uv,float d){
  vec4 p=uInverse*vec4(2.*uv-1.,2.*d-1.,1.);
  return p.xyz/p.w;
}
float fxGain(){return clamp(uEnergy/.65,0.,1.8);}
`
// Segment of a view ray inside the forward frustum of the recessed lens.
// Shift to the closest point before solving to retain millimetres at 45 m.
const beamFragment=context+`
void main(){
  vec2 uv=gl_FragCoord.xy/uSize;
  vec3 v=fxPoint(uv,texture2D(uDepth,uv).r)-uEye;
  float path=length(v); v/=path;
  vec3 p=uEye-uLamp;
  // At close focus hold back the broad shaft while retaining the luminous
  // throat of the lens. Both transitions use measured metres in the shot.
  float closeFocus=1.-smoothstep(6.10,6.51,length(p));
  float origin=-dot(v,p);
  p+=v*origin;
  float ov=dot(p,uAxis),b=dot(v,uAxis);
  vec3 q=p-uAxis*ov,side=v-uAxis*b;
  float rayStart=-origin+uNearFar.x,rayEnd=path-origin;
  float slope=abs(b)<.000001?.000001:b;
  vec2 limits=(vec2(.004,68.)-ov)/slope;
  float lo=max(rayStart,min(limits.x,limits.y)),hi=min(rayEnd,max(limits.x,limits.y));
  if(hi<=lo)discard;
  // The halo is weaker and wider than the collimated beam.
  float w=.067+.565*ov,j=.565*b;
  float A=dot(side,side)-j*j,B=dot(q,side)-w*j,C=dot(q,q)-w*w;
  float disc=B*B-A*C;
  if(disc<0.&&A>0.)discard;
  if(disc>=0.){
    float root=sqrt(disc);
    float l=(-B-root)/A,h=(-B+root)/A;
    if(abs(A)<.000001){
      if(B>0.)hi=min(hi,-.5*C/B);
      else lo=max(lo,-.5*C/B);
    }else if(A>0.){
      lo=max(lo,l);hi=min(hi,h);
    }else if(b>0.)lo=max(lo,l);
    else hi=min(hi,h);
  }
  if(hi<=lo)discard;
  float span=hi-lo;
  float lean=clamp(abs(b)*span/(.65+min(ov+b*lo,ov+b*hi)),0.,1.);
  float forward=.76+.31*b*b+.68*pow(max(-b,0.),5.);
  vec3 total=vec3(0.);
  const int count=18;
  for(int i=0;i<count;i++){
    float t=(float(i)+.5)/float(count);
    float u=mix(t,t*t*t,lean);
    float x=b<0.?hi-u*span:lo+u*span;
    float z=ov+b*x;
    vec3 a=q+side*x;
    float rad=.0172+.128*z;
    float r2=dot(a,a)/(rad*rad);
    vec3 point=uLamp+p+x*v;
    float activeLight=1.;
    if(z>.32){
      vec3 edgePoint=uLamp+uAxis*z+a*min(1.,.164*z/max(.0001,length(a)));
      activeLight=mix(1.,lampVisibility(edgePoint),smoothstep(.32,.58,z));
    }
    float body=.56*exp(-2.05*r2)+.44*exp(-10.*r2);
    float halo=exp(-.226*r2)*(1.-smoothstep(10.,18.,r2));
    float haze=exp(-z*mix(.47,1.96,fxCloud));
    // Keep the glass luminous, letting the volume feather out into the water.
    float irradiance=haze*((body*.74+halo*.43)*4.45/((z+.49)*(z+.49))+body*.59/((z+.093)*(z+.093)));
    irradiance*=1.+closeFocus*(.62*exp(-3.9*r2-32.*z)-.20*smoothstep(.065,.34,z));
    float grain=(.54+.83*seaDensity(point))*shoulderScatter(point);
    // The lamp illuminates newly suspended silt just outside its throat.
    // Weight the broad penumbra where entrained matter crosses the cone.
    if(fxSilt.w>0.){
      float turbulent=seaDensity((point-fxSilt.xyz)*4.);
      float spill=fxSilt.w*smoothstep(.11,.48,z)*(1.-smoothstep(1.,2.9,z));
      float skirt=exp(-.09*r2)*(1.-smoothstep(18.,36.,r2));
      irradiance+=.49*spill*skirt*(.17+.86*turbulent)/(1.+z*z);
    }
    float weight=span*mix(1.,3.*t*t,lean)/float(count);
    vec3 beer=seaTransmission(origin+x)*exp(-z*vec3(.065,.049,.042));
    total+=weight*beer*(irradiance*activeLight*grain);
  }
  gl_FragColor=vec4(total*forward*uBeam*uLampGain*fxGain()*vec3(.91,1.,1.04),1.);
}
`
function beam(root,uniforms){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const m=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:beamFragment
  }))
  m.name='F1.torchCone.scatter'
  m.frustumCulled=false;m.renderOrder=-30;root.add(m)
  return m
}
export function lightEffects(fx,shared,{only:filter='all'}={}){
  const variable={value:0},time={value:0}
  const uniforms={...shared,fxCloud:variable,fxFrame:time,fxSilt:{value:fx.water.silt}}
  const lamp=beam(fx.root,uniforms),bound=new Map(),mats=new Map()
  const roles={spray:'PRESSURE',wake:'RETURN_EDDY',aeration:'FOAM',fragments:'CHIP',
    charcoal:'SHARD',pale:'SHARD',amber:'SHARD',caps:'BELL',rafts:'BELL',pear:'BELL',buds:'BELL',beads:'DROP',
    drift:'DRIFT',snow:'SNOW',shear:'SHEAR',cloud:'SILT',front:'FRONT'}
  const sequence=['RETURN_EDDY','PRESSURE','FOAM','DRIFT','CHIP','SHARD','SNOW','SHEAR','SILT','FRONT','BELL','DROP']
  for(const [key,role] of Object.entries(roles)){
    const {mesh}=fx.fields[key]
    const volume=role==='PRESSURE'||role==='RETURN_EDDY'||role==='SILT'
    if(!mats.has(role))mats.set(role,new T.ShaderMaterial({
      uniforms,defines:{[role]:1},transparent:true,premultipliedAlpha:true,depthWrite:false,
      depthTest:!volume,side:volume?T.BackSide:T.FrontSide,
      vertexShader:volume?pressureVertex:detailVertex,
      fragmentShader:context+(volume?pressureFragment:detailFragment)
    }))
    bound.set(mesh,mesh.material)
    mesh.material=mats.get(role)
    mesh.renderOrder=-20+sequence.indexOf(role)
  }
  // Entrained water scatters around the major bubbles during the pressure
  // front. Share the exact same instance streams, without a second bake.
  const support=new T.SphereGeometry(1,8,5)
  const froth=new T.ShaderMaterial({uniforms,defines:{EXHALE:1},transparent:true,premultipliedAlpha:true,
    depthWrite:false,depthTest:false,side:T.BackSide,vertexShader:pressureVertex,fragmentShader:context+pressureFragment})
  const trails=['caps','rafts','pear'].map(k=>{
    const source=fx.fields[k].mesh
    const m=new T.InstancedMesh(support,froth,1)
    m.instanceMatrix=source.instanceMatrix
    m.name=source.name+'.scatter'
    m.frustumCulled=false;m.renderOrder=-14.5
    fx.root.add(m)
    return [source,m]
  })
  function only(id='all'){
    filter=id
    const includes=k=>id==='all'||id.includes(k)
    for(const x of fx.root.children)x.visible=(x===lamp||bound.has(x)||x.material===froth)&&
      (includes(x.name.slice(0,2))&&(!id.includes('.')||x.name.startsWith(id)))
  }
  only(filter)
  return {only,pose(f){
    time.value=f
    for(const [src,m] of trails)m.count=src.count
    variable.value=T.MathUtils.smoothstep(f,42,95)*(1-T.MathUtils.smoothstep(f,275,340))
    fx.lamp.projection.visible=false
  },dispose(){
    lamp.removeFromParent();lamp.geometry.dispose();lamp.material.dispose()
    for(const [x,material] of bound){x.material=material;x.visible=true}
    for(const m of mats.values())m.dispose()
    for(const [,m] of trails)m.removeFromParent()
    support.dispose();froth.dispose()
  }}
}
