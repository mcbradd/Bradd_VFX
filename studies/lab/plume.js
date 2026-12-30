import {T,V,rand,scene,world,fx,put,mesh,mat,box,cyl,ring,rod,key,model,prop,environment,surface,shader,finish} from './common.js'

// A tiled 3D lattice keeps all octaves continuous as the camera orbits.
function lattice(){
 const n=64, data=new Uint8Array(n**3)
 for(let i=0;i<data.length;i++)data[i]=rand()*256
 const tex=new T.Data3DTexture(data,n,n,n)
 tex.format=T.RedFormat;tex.minFilter=tex.magFilter=T.LinearFilter
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;tex.needsUpdate=true
 return tex
}
const vertex=`
varying vec3 wp;
void main(){wp=position+modelMatrix[3].xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`
const fragment=`
precision highp sampler3D;
uniform sampler3D grid;
uniform float clock,gain,kind;
varying vec3 wp;
float noise(vec3 p){return texture(grid,p/64.).r;}
float fb(vec3 p){
 float n=noise(p)*.53;
 p=p.yzx*2.07+8.4;n+=noise(p)*.27;
 p=p.zxy*2.14-4.1;n+=noise(p)*.13;
 return n+noise(p*2.25)*.07;
}
float field(vec3 p){
 float h=p.y;
 float t=clock;
 #ifdef FIRE
 float speed=kind==1.?3.6:2.;
 vec3 q=p*vec3(6.2,2.8,6.2)-vec3(.24,t*speed,.13);
 float warp=fb(q*.59+vec3(0.,-t*.55,0.))-.5;
 p.x+=.24*warp*h+.1*h*sin(4.*h-t*3.);
 if(kind==2.)p.x-=h*.64;
 float rad=length(p.xz);
 float w=.48-.19*h;
 if(kind==1.)w=.23-.065*h;
 if(kind==3.)w=.47-.46*h;
 float body=fb(q+warp*4.);
 float tongues=sin(10.*p.x+warp*6.)*sin(p.z*11.-warp*5.);
 body+=.12*tongues;
 return (w-rad-(h*.11)/gain+(body-.46)*(.66+.37*h)+warp*.21)*smoothstep(0.,.095,h);
 #else
 if(kind==3.){
   // Circular vortex cores expand as each pressure pulse entrains air.
   float period=1.18;
   float rise=t*.82;
   float cy=rise+floor((h-rise)/period+.5)*period;
   float age=max(0.,cy);
   float rad=.105+.23*age;
   vec2 drift=vec2(.15*sin(age*2.),.073*cos(age*4.))*age;
   vec3 q=vec3(p.xz-drift,h-cy);
   float flow=fb(p*4.6-vec3(.17*t,rise*4.6,0.))-.5;
   float tube=length(vec2(length(q.xy)-rad,q.z*.79));
   float d=.088+.042*age-tube+flow*(.078+.19*age);
   return max(.0,d*2.85)*smoothstep(.0,.09,h);
 }
 float gust=kind==2.?.48:.115;
 p.x-=gust*h+.13*h*sin(t*1.3-h*2.1);
 p.z+=.095*h*cos(t*1.5-h*2.8);
 vec3 q=p*vec3(2.35,1.65,2.35)-vec3(0.,t*(kind==1.?1.85:.84),0.);
 vec3 curl=vec3(noise(q+14.),noise(q.yzx-3.),noise(q.zxy+6.))-.5;
 float n=fb(q*1.6+curl*(1.+h*1.35));
 float width=.125+h*(kind==1.?.105:kind==2.?.265:.39);
 float shell=width-length(p.xz+curl.xz*h*.32);
 float puff=kind==0.?.095*sin(h*5.-1.9*t):0.;
 return (shell+(n-.5)*(.24+1.32*h)+puff-.055*h)*smoothstep(0.,.07,h);
 #endif
}
void main(){
 vec3 rd=normalize(wp-cameraPosition),ro=cameraPosition-vec3(0.,.89,0.);
 vec3 low=(vec3(-1.75,0.,-1.75)-ro)/rd,high=(vec3(1.75,3.55,1.75)-ro)/rd;
 vec3 a=min(low,high),b=max(low,high);
 float start=max(max(a.x,a.y),max(a.z,0.)),end=min(min(b.x,b.y),b.z);
 float stepSize=(end-start)/84.;
 float offset=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec4 sum=vec4(0.);
 for(int i=0;i<84;i++){
  vec3 p=ro+rd*(start+(float(i)+offset)*stepSize);
  float d=field(p);
  if(d<=0.)continue;
  float edge=(1.-smoothstep(2.05,3.5,p.y))*(1.-smoothstep(1.25,1.74,length(p.xz)));
  #ifdef FIRE
  float heat=clamp(d*1.77+.075-.18*p.y,0.,1.);
  vec3 light=mix(vec3(1.7,.042,.001),vec3(5.,.75,.013),smoothstep(.15,.7,heat));
  light=mix(light,vec3(8.,4.,.65),smoothstep(.64,1.,heat));
  if(kind==1.)light=mix(vec3(.013,.073,2.),vec3(.4,3.5,7.),heat);
  if(kind==3.)light*=vec3(.95,.35,.04);
  float alpha=1.-exp(-d*stepSize*29.*edge);
  #else
  float occlusion=max(0.,field(p+vec3(-.14,.16,-.065)))+.52*max(0.,field(p+vec3(-.35,.36,-.16)));
  float transmission=exp(-4.7*occlusion);
  vec3 light=mix(vec3(.062,.076,.095),vec3(1.1,.84,.6),transmission);
  if(kind==1.)light=light*1.15+vec3(.26,.35,.42);
  if(kind==0.)light*=vec3(.19,.18,.17);
  if(kind==3.)light=light*vec3(.64,.84,1.18)+vec3(.092,.135,.18);
  float alpha=1.-exp(-min(d,.22)*stepSize*gain*edge*(kind==0.?24.:kind==3.?21.:14.));
  #endif
  sum.rgb+=(1.-sum.a)*alpha*light;sum.a+=(1.-sum.a)*alpha;
  if(sum.a>.99)break;
 }
 if(sum.a<.003)discard;
 gl_FragColor=vec4(sum.rgb/sum.a,sum.a);
`+finish

export async function build(fire){
 const {sin,cos}=Math
 const [env,floor,steel,barrel,pipes]=await Promise.all([
  environment(fire?'burnt_warehouse':'industrial_workshop_foundry',fire?.14:.55,fire?.022:.29,fire?3.9:.88),
  surface('damaged_concrete_floor',6),surface('rusty_metal_02',1),model(fire?'barrel_03':'Barrel_02'),model('modular_industrial_pipes_01')])
 key(fire?0x91bbff:0xffdfac,fire?.65:2.5,[-5,6,-5])
 scene.backgroundBlurriness=.045
 scene.fog=new T.FogExp2(fire?0x191d2a:0x706558,.082)
 box(22,.1,22,floor,0,-.05,0)
 const iron=mat(0x242525,.82,.36),silver=mat(0x9e9484,.77,.32)
 for(let i=0;i<11;i++){
  const side=i%2?1:-1
  prop(barrel,.96+rand()*.17,side*(1.55+rand()*2),0,1-i*.55,rand()*6)
 }
 for(let i=0;i<9;i++){
  const p=pipes.children[i%pipes.children.length]
  prop(p,1.4+rand(),(i%2?1:-1)*(1.23+rand()*2),0,-.4-rand()*3,rand()*6)
 }
 for(let side of [-1,1]){
  for(let j=0;j<4;j++){
   const x=side*(3.35+.28*j)
   rod(V(x,.56,-4),V(x,6,-4),.115,steel)
   for(let i=0;i<3;i++)cyl(.163,.04,iron,x,.67+i*1.45,-4)
  }
  box(.34,7,.42,steel,side*3.43,3.5,-3.5)
 }
 for(let i=0;i<7;i++){
  const x=(i-3)*1.23
  if(i!==3 && i!==4){
   cyl(.095+rand()*.1,7,steel,x,3.5,-4)
   for(let j=0;j<6;j++)cyl(.21,.046,iron,x,j*1.25+.1,-4)
  }
 }
 for(let i=0;i<3;i++)rod(V(-12,1+i*.47,-4.35),V(12,1+i*.47,-4.35),.16,steel)
 const radius=fire?.52:.215
 cyl(radius,.86,steel,0,.43,0)
 for(let y of [.04,.18,.68,.85])cyl(radius+.034,.045,iron,0,y,0)
 cyl(radius-.02,.026,mat(0x090603),0,.87,0)
 for(let j=0;j<14;j++){
  let a=j*Math.PI/7
  cyl(.019,.055,silver,Math.sin(a)*(radius+.01),.86,Math.cos(a)*(radius+.01))
 }
 if(!fire){
  for(let s of [-1,1]){
   rod(V(0,.35,0),V(s*4,.35,0),.145,steel)
   for(let i=0;i<4;i++)cyl(.19,.07,iron,s*(.35+i*.48),.35,0).rotation.z=Math.PI/2
  }
  rod(V(.76,.39,0),V(.76,.79,0),.044,silver)
  const red=mat(0xb11908,.34,.43)
  ring(.205,.025,red,.76,.81,0).rotation.x=1.57
  for(let i=0;i<3;i++)rod(V(.76,.81,0),V(.76+.2*Math.sin(2.094*i),.81,.2*Math.cos(2.094*i)),.014,red)
 }
 // Sparks share the burner origin, upward draft and wind field.
 const sparkCount=96
 const sparks=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({color:0xffab42}),sparkCount)
 const fleck=new T.Object3D()
 sparks.frustumCulled=false
 if(fire)fx.add(sparks)
 const lamp=put(new T.PointLight(0xff570e,0,6),0,1.32,0,fx)
 const m=shader(vertex,fragment,{clock:0,kind:0,gain:1,grid:lattice()},{defines:fire?{FIRE:1}:{},transparent:true,depthWrite:false,side:T.BackSide})
 const plume=mesh(new T.BoxGeometry(3.5,3.55,3.5),m,0,2.665,0,fx)
 plume.castShadow=false;plume.receiveShadow=false
 return {target:V(0,fire?1.2:1.58,0),distance:fire?3.9:4.65,angle:fire?.51:-.42,elev:fire?.19:.12,
 update(t,g,k){
 m.uniforms.clock.value=t;m.uniforms.gain.value=g;m.uniforms.kind.value=k
 if(fire){
   sparks.visible=k!==1
   for(let i=0;i<sparkCount;i++){
    const u=(t*(.51+.21*sin(i*14.21))+i*.618034)%1
    const phase=i*2.4+u*.72
    const height=u*(1.44+.94*sin(i*11.82)+.35*g)*(k===3?.38:1)
    const radius=.265+.14*cos(i*2.65)+u*.23
    fleck.position.set(cos(phase)*radius+(k===2?.62:.09)*height,.9+height,sin(phase)*radius)
    const size=(1.-u)*.005*g
    fleck.scale.set(size,size*(2.2+3.*u),size)
    fleck.rotation.z=k===2?-.55:-.1
    fleck.updateMatrix();sparks.setMatrixAt(i,fleck.matrix)
   }
   sparks.instanceMatrix.needsUpdate=true
 }
 lamp.color.setHex(k===1?0x228aff:0xff4005)
 lamp.intensity=fire?g*(k===3?3:14)*(1+.11*Math.sin(21*t)+.17*Math.cos(t*9)):0
 }}
}
