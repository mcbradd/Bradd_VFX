import {T,fx,shader,rand} from './common.js'

function strip(count){
 const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const seeds=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 g.setAttribute('seed',seeds)
 g.instanceCount=count
 return g
}

// Furnace coals belong on the original plate. Ejected steel may pass
// in front of the smoke, so deposit it into the resolved gas layer.
export function cinders(gas){
 const geometry=strip(68)
 // Preserve the shared shot seed after the original 3200 particles.
 const coal=geometry.attributes.seed
 for(let i=0;i<3200;i++){
  const x=rand(),y=rand(),z=rand(),w=rand()
  if(i<68)coal.setXYZW(i,x,y,z,w)
 }
 const mat=shader(`
 attribute vec4 seed;
 varying vec2 shape;
 varying vec3 light;
 uniform float heat,clock,puff;
 const vec3 source=vec3(0.,1.03,2.22);
 vec3 ember(float dt){
  return source+vec3((seed.x-.5)*(.62+.31*dt)+.06*sin(dt*9.+seed.w*8.),
                    dt*dt*(.56+seed.y)*(1.-.55*puff),dt*(.43+.31*seed.x+.93*puff*seed.w));
 }
 void main(){
  float dt=fract(clock*.97+seed.z);
  vec4 head=viewMatrix*vec4(ember(dt),1.),tail=viewMatrix*vec4(ember(dt-.018),1.);
  vec2 tangent=normalize((head.xy-tail.xy)+vec2(.000001));
  vec4 p=mix(tail,head,uv.x);
  float width=(.0014+.0027*seed.w)*.94;
  p.xy+=width*(tangent*position.x+vec2(-tangent.y,tangent.x)*position.y);
  gl_Position=projectionMatrix*p;
  shape=uv;
  light=vec3(3.3,.74,.083)*(1.+seed.w*seed.w*2.)*(heat*(1.-dt*dt));
 }`,`
 varying vec2 shape;
 varying vec3 light;
 void main(){
  float falloff=(1.-abs(shape.y*2.-1.))*smoothstep(0.,.94,shape.x);
  gl_FragColor=vec4(light*falloff,1.);
 }`,{heat:0,clock:0,puff:0},
 {side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 mat.forceSinglePass=true
 const trails=new T.Mesh(geometry,mat)
 trails.frustumCulled=false
 fx.add(trails)

 const count=16384,steel=strip(count)
 const data=steel.attributes.seed.array
 let s=432
 for(let i=0;i<data.length;i++){
  s=(Math.imul(s,1664525)+1013904223)>>>0
  data[i]=s/4294967296
 }
 const sparks=shader(`
 attribute vec4 seed;
 varying vec2 shape;
 varying vec3 light;
 uniform mat4 cameraClip;
 uniform vec2 pixels;
 uniform float focal,age,gain;

 // Linear drag parallel to the deck. Vertical speed under gravity gives
 // the impact time directly. The normal bounce dissipates at the floor.
 vec3 path(float t,vec2 axis,float y,float vy,float hit,float rebound,float low){
  float b=max(0.,t-hit);
  float h=t<hit?y+t*(vy-4.905*t):max(0.,b*(rebound-4.905*b));
  float drag=exp(-3.55*t);
  float range=mix(4.62+1.95*seed.y,4.86+1.41*seed.y,low);
  float travel=range*(1.-drag-(.46-.21*low)*max(0.,exp(-3.55*hit)-drag));
  vec2 q=vec2(.08,1.42+.4*seed.w)+axis*(vec2(.42,0.)+travel);
  return vec3(.87*q.x+.493*q.y,.009+h,.87*q.y-.493*q.x);
 }
 void main(){
  shape=uv;
  light=vec3(0.);
  gl_Position=vec4(2.,2.,2.,1.);
  // A lower sheet shears off the saddle and skitters along the deck.
  float low=gl_InstanceID<12288?0.:1.;
  float t=age-.063-(.322+.089*low)*seed.z;
  if(t<=0.)return;
  float y=1.17-.59*low+.34*(seed.z-.5),vy=(seed.w-.30)*(4.28-2.14*low);
  float impact=sqrt(vy*vy+19.62*y);
  float hit=(vy+impact)/9.81;
  float fade=smoothstep(0.,.048,t)*(1.-smoothstep(.06+.11*low,.34+.16*low,t-hit))*(1.-smoothstep(.50,.94,t));
  if(fade<=0.)return;
  float angle=(seed.x-.5)*1.23;
  angle=mix(angle,.059+.067*sign(angle)+.37*angle,low);
  vec2 axis=vec2(sin(angle),cos(angle));
  float rebound=(.17+.14*seed.x+.063*low)*impact;
  vec4 a=cameraClip*vec4(path(max(0.,t-.019),axis,y,vy,hit,rebound,low),1.);
  vec4 b=cameraClip*vec4(path(t,axis,y,vy,hit,rebound,low),1.);
  if(min(a.w,b.w)<.13)return;
  // Project the tangent after the perspective divide, including the
  // radial component of a streak flying almost straight at the lens.
  vec2 tangent=normalize((b.xy/b.w-a.xy/a.w)*pixels+vec2(.00001));
  vec4 p=mix(a,b,uv.x);
  float grain=fract(seed.y*31.931+seed.x*15.053);
  float width=(.00124+.00151*grain)*focal/p.w;
  float footprint=max(width,1.54);
  p.xy+=(tangent*position.x+vec2(-tangent.y,tangent.x)*position.y)*footprint*2.*p.w/pixels;
  gl_Position=p;
  float strike=1.-smoothstep(.02,.17,abs(t-hit));
  float power=mix(.038+.31*grain*grain,.12+.68*grain*grain,low);
  float flux=power*(1.+strike*(.43+.27*low))*fade*gain*width/footprint;
  light=mix(vec3(1.,.47,.17),vec3(1.,.23,.04),smoothstep(.21,.69,t))*flux;
 }`,`
 varying vec2 shape;
 varying vec3 light;
 uniform sampler2D surface;
 uniform vec2 pixels;
 void main(){
  if(gl_FragCoord.z>=texture2D(surface,gl_FragCoord.xy/pixels).r)discard;
  float falloff=(1.-abs(2.*shape.y-1.))*(.16+.84*smoothstep(0.,.94,shape.x));
  gl_FragColor=vec4(light*falloff,0.);
 }`,{cameraClip:new T.Matrix4(),pixels:new T.Vector2(),focal:1,age:-1,gain:0,surface:null},
 {side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor})
 sparks.forceSinglePass=true
 const shower=new T.Mesh(steel,sparks)
 shower.frustumCulled=false
 shower.renderOrder=1
 gas.add(shower)
 let destination=null
 // The pre-release steam target shares this scene. Never draw steel
 // into it or sample either render attachment of the active target.
 shower.onBeforeRender=renderer=>{
  steel.instanceCount=renderer.getRenderTarget()===destination?count:0
 }
 const u=sparks.uniforms
 function update(clock,gain,age,heat,puff){
  mat.uniforms.puff.value=puff
  mat.uniforms.clock.value=clock
  mat.uniforms.heat.value=heat
  trails.visible=gain>0&&age<=0&&heat>0
  shower.visible=gain>0&&age>.12
  u.age.value=age
  u.gain.value=gain*T.MathUtils.smoothstep(age,.12,.36)
 }
 update.view=(camera,depth,target)=>{
  destination=target
  u.cameraClip.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  u.pixels.value.set(target.width,target.height)
  u.focal.value=camera.projectionMatrix.elements[5]*target.height*.5
  u.surface.value=depth
 }
 return update
}
