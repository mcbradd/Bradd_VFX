import {T,fx,shader,rand} from './common.js'

// The streaks are short segments of the actual ballistic paths. Their
// endpoints share a shutter interval, including through the floor rebound.
export function cinders(){
 const count=3200
 const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const seed=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 for(let i=0;i<count;i++)seed.setXYZW(i,rand(),rand(),rand(),rand())
 geometry.setAttribute('seed',seed)
 geometry.instanceCount=count
 const mat=shader(`
 attribute vec4 seed;
 varying vec2 shape;
 varying vec3 light;
 uniform float age,heat,clock,gain,puff;
 const vec3 source=vec3(0.,1.03,2.22);
 vec3 fragment(float dt,vec3 velocity){
  vec3 p=vec3(1.1,.38+seed.y*.56,1.37)+velocity*((1.-exp(-2.75*dt))/2.75);
  p.y-=4.905*dt*dt;
  if(p.y<0.)p.y=.154*abs(p.y)*exp(-dt*2.);
  return p;
 }
 vec3 ember(float dt){
  return source+vec3((seed.x-.5)*(.62+.31*dt)+.06*sin(dt*9.+seed.w*8.),
                    dt*dt*(.56+seed.y)*(1.-.55*puff),dt*(.43+.31*seed.x+.93*puff*seed.w));
 }
 void main(){
  bool coal=gl_InstanceID<68;
  float dt=coal?fract(clock*.97+seed.z):age-.045-.31*seed.z;
  float a=(seed.x-.5)*2.93+.47;
  vec3 velocity=vec3(sin(a),.13*seed.z+.23*seed.w*seed.w-.035,cos(a))*(12.+13.*seed.y);
  vec3 to=coal?ember(dt):fragment(max(dt,0.),velocity);
  vec3 from=coal?ember(dt-.018):fragment(max(dt-.017,0.),velocity);
  vec4 head=viewMatrix*vec4(to,1.),tail=viewMatrix*vec4(from,1.);
  vec2 tangent=normalize((head.xy-tail.xy)+vec2(.000001));
  vec4 p=mix(tail,head,uv.x);
  float width=(.0014+.0027*seed.w)*(coal?.94:.78);
  p.xy+=width*(tangent*position.x+vec2(-tangent.y,tangent.x)*position.y);
  gl_Position=projectionMatrix*p;
  shape=uv;
  float fade=coal?heat*(1.-dt*dt):gain*smoothstep(.0,.04,dt)*(1.-smoothstep(.23,.71,dt));
  light=vec3(3.3,.74,.083)*(1.+seed.w*seed.w*2.)*fade*(coal?1.:.43);
 }`,`
 varying vec2 shape;
 varying vec3 light;
 void main(){
  float falloff=(1.-abs(shape.y*2.-1.))*smoothstep(0.,.94,shape.x);
  gl_FragColor=vec4(light*falloff,1.);
 }`,{age:-1,heat:0,clock:0,gain:1,puff:0},
 {side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 mat.forceSinglePass=true
 const trails=new T.Mesh(geometry,mat)
 trails.frustumCulled=false
 fx.add(trails)
 return (clock,gain,age,heat,puff)=>{
  mat.uniforms.puff.value=puff
  geometry.instanceCount=age>0?count:68
  trails.visible=gain>0&&(age>0||heat>0)
  mat.uniforms.age.value=age
  mat.uniforms.clock.value=clock
  mat.uniforms.gain.value=gain
  mat.uniforms.heat.value=age>0?0:heat
 }
}
