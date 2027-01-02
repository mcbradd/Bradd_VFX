import {T,V,rand,scene,world,fx,put,mesh,mat,box,cyl,ring,rod,key,model,prop,environment,prepareSurface,shader,finish} from './common.js'
import {burner,coalHeat,rimHeat,spark} from '../principles/fire.mjs?v=253340343403103'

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
uniform mat4 projectionMatrix;
uniform float clock,gain,kind;
uniform vec3 combustion; // pulse, stored heat and lateral draft
varying vec3 wp;
float noise(vec3 p){return texture(grid,p/64.).r;}
float fb(vec3 p){
 float n=noise(p)*.53;
 p=p.yzx*2.07+8.4;n+=noise(p)*.27;
 p=p.zxy*2.14-4.1;n+=noise(p)*.13;
 return n+noise(p*2.25)*.07;
}
#ifdef FIRE
float fireNoise(vec3 p){
 float n=noise(p)*.46;
 p=p.yzx*2.+8.4;n+=noise(p)*.25;
 p=p.zxy*2.-4.1;n+=noise(p)*.17;
 return n+noise(p*2.)*.12;
}
#endif
float field(vec3 p){
 float h=p.y;
 float t=clock;
 #ifdef FIRE
 // Advect from the grate. The tapered core sheds turbulent folds higher up.
 float phase=t*.34906585;
 float jet=kind==1.?1.:0.;
 float coal=kind==3.?1.:0.;
 float rise=combustion.x;
 float y=h/(rise*sqrt(gain));
 // Even the brightest possible noise cannot lift the tip above these bounds.
 if(gain>=.3 && gain<=1.7 && y>(jet>.5 || coal>.5 ? 1.3 : 1.9))return 0.;
 vec2 axis=vec2(.09*sin(phase*14.-y*4.)+combustion.z*(1.+.154*sin(phase*9.-y*3.)),.08*cos(phase*11.-y*3.));
 vec2 x=p.xz-axis*h;
 float r=length(x);
 // Bound all three edge functions after applying the wind displacement.
 if(gain>=.3 && gain<=1.7 && r>1.2)return 0.;
 vec3 q=vec3(x*vec2(5.7,6.3),h*3.9);
 q.z-=t*(jet>.5?256./18.:128./18.);
 float curl=fireNoise(q*.5+vec3(2.,4.,0.))-.5;
 float n=fireNoise(q+vec3(curl*3.,curl*2.,0.))-.5;
 float fold=noise(q*vec3(.84,.86,.5)+vec3(3.,-1.,0.))-.5;
 float tongue=sin(x.x*14.+curl*5.)*cos(x.y*13.-fold*3.);
 float width=.398-.236*y;
 float edge=width-r+n*(.74+.53*y)+curl*.42+.13*fold+.072*tongue;
 float tip=1.-smoothstep(.71,1.4,y-.69*n-.25*curl);
 if(jet>.5){
   // A premixed cone wraps the unburned gas, with a softer outer sheath.
   float core=.195-.32*y;
   float cone=abs(r-core)-.034;
   edge=max(-cone*2.4,.225-r-.14*y+n*.42+curl*.25);
   edge*=.24+.76*smoothstep(-.029,.03,r-core);
   tip=1.-smoothstep(.63,1.13,y+.27*n);
 }else if(coal>.5){
   // Thin smoke breaks away from the ember bed.
   float wisp=.11+.086*h;
   edge=wisp-length(x+vec2(.11*sin(y*4.-phase*9.),.09*cos(y*5.-phase*7.)))+.49*n+.19*curl;
   tip=1.-smoothstep(.34,1.28,y);
   return max(0.,edge)*tip*smoothstep(0.,.055,h);
 }
 return max(0.,edge)*tip*smoothstep(0.,.045,h);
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
 if(end<=start)discard;
 vec4 sum=vec4(0.);
 #ifdef FIRE
 vec3 origin=vec3(0.,.89,0.);
 float depth=end;
 #endif
 for(int i=0;i<84;i++){
  vec3 p=ro+rd*(start+(float(i)+offset)*stepSize);
  float d=field(p);
  if(d<=0.)continue;
  float edge=(1.-smoothstep(2.05,3.5,p.y))*(1.-smoothstep(1.25,1.74,length(p.xz)));
  #ifdef FIRE
  float heat=clamp(d*1.67+.12-.12*p.y,0.,1.);
  vec3 light=mix(vec3(.59,.032,.003),vec3(3.2,.51,.018),smoothstep(.04,.5,heat));
  light=mix(light,vec3(7.4,4.45,1.45),smoothstep(.53,.94,heat));
  if(kind==1.){
    float y=p.y/sqrt(gain);
    float ring=abs(length(p.xz)-(.195-.32*y));
    float blue=1.-smoothstep(.009,.04,ring);
    light=mix(vec3(.007,.068,.71),vec3(.09,.82,2.95),heat);
    light+=vec3(.16,1.62,2.74)*blue*(1.-smoothstep(.45,.7,y));
  }
  if(kind==3.){
    // Heat returning from the coal bed lights the underside of the smoke.
    float warm=combustion.y*exp(-4.4*p.y-2.4*dot(p.xz,p.xz));
    light=vec3(.12,.135,.158)+warm*vec3(.31,.046,.009);
  }else{
    // Small changes in the brighter core travel with the source pulse.
    light*=mix(1.,combustion.x,.22);
  }
  float alpha=1.-exp(-d*stepSize*(kind==3.?12.:51.)*edge);
  if(sum.a<.035)depth=start+(float(i)+offset)*stepSize;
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
 #ifdef FIRE
 vec4 clip=projectionMatrix*viewMatrix*vec4(ro+rd*depth+origin,1.);
 gl_FragDepth=.5+.5*clip.z/clip.w;
 #else
 gl_FragDepth=gl_FragCoord.z;
 #endif
 gl_FragColor=vec4(sum.rgb/sum.a,sum.a);
`+finish

export async function build(fire){
 const {sin,cos}=Math
 const concrete=prepareSurface('damaged_concrete_floor',6)
 const metal=prepareSurface('rusty_metal_02',1)
 const floor=concrete.material,steel=metal.material
 const assets=Promise.all([
  environment(fire?'burnt_warehouse':'industrial_workshop_foundry',fire?.124:.55,fire?.001:.29,fire?3.9:.88),
  concrete.ready,metal.ready,model(fire?'barrel_03':'Barrel_02'),fire?null:model('modular_industrial_pipes_01')])
 const sun=key(fire?0x91bbff:0xffdfac,fire?1.35:2.5,fire?[-4,5,-3]:[-5,6,-5])
 scene.backgroundBlurriness=.045
 scene.fog=new T.FogExp2(fire?0x151922:0x706558,fire?.085:.082)
 box(22,.1,22,floor,0,-.05,0)
 const iron=mat(0x393a3c,.87,.48),silver=mat(0xc1b8a7,1,.29)
 if(fire){
  // Keep the camera orbit inside the bay. Leave the hearth and wind path clear.
  const wall=mat(0x343944,0,.91)
  const glass=mat(0x364961,0,.29,{emissive:0x254264,emissiveIntensity:.48})
  const beam=mat(0x292e34,.56,.57)
  for(let side=0;side<4;side++){
   const bay=put(new T.Group())
   bay.rotation.y=side*Math.PI/2
   bay.add(box(22,9,.2,wall,0,4.5,-10.8))
   for(let i=-9;i<=9;i++){
    bay.add(box(.32,8,.12,beam,i*1.1,4,-10.6))
   }
   for(let i=-2;i<=2;i++){
    bay.add(box(.45,8,.5,steel,i*4.4,4,-10.34))
    bay.add(box(.62,.6,.66,iron,i*4.4,.3,-10.28))
   }
   for(let i=0;i<3;i++)bay.add(rod(V(-11,.6+i*.35,-9.96),V(11,.6+i*.35,-9.96),.12,steel))
   bay.add(box(22,.35,.5,beam,0,3.6,-10.15))
   for(let i=-2;i<2;i++){
    const x=i*4.4+2.2
    bay.add(box(3.9,2.3,.14,glass,x,5,-10.45))
    for(let j=-2;j<=2;j++)bay.add(box(.08,2.4,.2,beam,x+.9*j,5,-10.32))
    for(let j=0;j<3;j++)bay.add(box(3.95,.09,.19,beam,x,4+j,-10.32))
   }
  }
  const [,,,barrel]=await assets
  scene.background=new T.Color(0x10141c)
  for(const [x,z] of [[-3.25,-3.4],[-3.8,-2.5],[3.9,-3.3],[4.55,-2.99],[-4.4,2.9],[4.6,2.8]]){
   prop(barrel,1.1,x,0,z,rand()*6)
  }
  for(const x of [-3.8,3.8]){
   box(1.12,.16,.49,iron,x+.3,.08,-6)
   for(let j=0;j<3;j++){
    const a=x+.3*j
    rod(V(a,.025,-6),V(a,8,-6),.11,steel)
    cyl(.18,.11,iron,a,.055,-6)
    for(let i=0;i<4;i++)cyl(.16,.066,iron,a,.48+i*1.6,-6)
   }
  }
  put(new T.DirectionalLight(0x91b9ff,1.13),3,5,2,scene)
 }else{
 const [,,,barrel,pipes]=await assets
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
 }
 const radius=fire?.52:.215
 const shell=fire?steel.clone():steel
 const rim=fire?silver.clone():silver
 const shellHeat={value:0}
 if(fire){
  // The heated upper band follows the real shell height and the rust map.
  shell.onBeforeCompile=s=>{
   s.uniforms.shellHeat=shellHeat
   s.fragmentShader='uniform float shellHeat;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    float hotBand=exp(-15.*max(0.,.86-vMapUv.y*.86));
    float oxide=texture2D(roughnessMap,vRoughnessMapUv).g;
    totalEmissiveRadiance+=vec3(1.,.19,.025)*shellHeat*hotBand*(.42+.58*oxide);
   `)
  }
 }
 cyl(radius,.86,shell,0,.43,0)
 for(let y of [.04,.18,.68,.85])cyl(radius+.034,.045,iron,0,y,0)
 const bed=mat(0x090603)
 cyl(radius-.02,.026,bed,0,.87,0)
 for(let j=0;j<14;j++){
  let a=j*Math.PI/7
  cyl(.019,.055,silver,Math.sin(a)*(radius+.01),.86,Math.cos(a)*(radius+.01))
 }
 const coals=[]
 if(fire){
  ring(.505,.029,rim,0,.89,0).rotation.x=Math.PI/2
  ring(.45,.022,iron,0,.878,0).rotation.x=Math.PI/2
  const fuel=mat(0x100805,.05,.89,{emissive:0xff3004})
  const coal=new T.DodecahedronGeometry(1,0)
  for(let i=0;i<110;i++){
   const a=i*2.4,r=.409*Math.sqrt(i/110)
   const lump=mesh(coal,fuel.clone(),cos(a)*r,.886,sin(a)*r)
   coals.push(lump)
   lump.scale.set(.048+rand()*.025,.012+rand()*.022,.051+rand()*.026)
   lump.rotation.y=rand()*6
  }
  for(let j=0;j<4;j++){
   const a=j*Math.PI/2+.38
   const x=cos(a),z=sin(a)
   const foot=box(.26,.09,.16,iron,x*.54,.045,z*.54)
   foot.rotation.y=-a
   cyl(.035,.038,silver,x*.63,.109,z*.63)
   rod(V(x*.57,.09,z*.57),V(x*.525,.32,z*.525),.041,iron)
  }
  const vents=mat(0x120604)
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12
   const vent=box(.054,.105,.01,vents,.522*cos(a),.44,.522*sin(a))
   vent.rotation.y=Math.PI/2-a
  }
 }else{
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
 const sparks=new T.InstancedMesh(new T.SphereGeometry(1,5,4),new T.MeshBasicMaterial({color:0xff9327,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),sparkCount)
 const fleck=new T.Object3D()
 sparks.frustumCulled=false
 if(fire)fx.add(sparks)
 const lamp=put(new T.PointLight(0xff570e,0,6),0,1.32,0,fx)
 if(fire){
  lamp.castShadow=true
  lamp.shadow.mapSize.set(512,512)
  lamp.shadow.camera.near=.08;lamp.shadow.camera.far=6
  lamp.shadow.intensity=.48
  lamp.shadow.radius=6
  lamp.shadow.normalBias=.005;lamp.shadow.bias=-.0003
  lamp.shadow.autoUpdate=false
 }
 const bounce=fire?put(new T.PointLight(0xff812e,0,2.75),0,.47,0,fx):null
 const m=shader(vertex,fragment,{clock:0,kind:0,gain:1,grid:lattice(),combustion:V(1,1,0)},{defines:fire?{FIRE:1}:{},transparent:true,depthWrite:false,side:T.BackSide})
 const plume=mesh(new T.BoxGeometry(3.5,3.55,3.5),m,0,2.665,0,fx)
 plume.castShadow=false;plume.receiveShadow=false
 let previous=-1
 let cachedMap,target,filter,layers
 return {target:V(0,fire?1.13:1.58,0),distance:fire?4.56:4.65,angle:fire?.085:-.42,elev:fire?.26:.12,
 render(renderer,camera,mode){
  const shadow=sun.shadow,map=renderer.shadowMap
  const full=fire && mode===0 && map.enabled && !renderer.getScissorTest()
  // Three replaces the shadow manager when the WebGL context is restored.
  const reuse=full && cachedMap===map && target===shadow.map &&
   target.width===shadow.mapSize.x && target.height===shadow.mapSize.y &&
   filter===map.type && layers===camera.layers.mask && !map.needsUpdate
  cachedMap=null
  shadow.autoUpdate=!reuse
  renderer.render(scene,camera)
  if(full && shadow.map && !shadow.needsUpdate && !renderer.getContext().isContextLost()){
   cachedMap=map
   target=shadow.map
   filter=map.type
   layers=camera.layers.mask
  }
 },
 update(t,g,k){
 m.uniforms.clock.value=t;m.uniforms.gain.value=g;m.uniforms.kind.value=k
 if(fire){
   const state=burner(t,g,k)
   m.uniforms.combustion.value.set(state.pulse,state.stored,state.wind)
   if(previous!==k){
    lamp.position.set(k===2?.46:0,k===3?1.02:1.47,0)
    lamp.shadow.needsUpdate=true
    previous=k
   }
   lamp.color.setHex(state.color)
   lamp.intensity=state.key
   bounce.color.setHex(k===1?0x3263ff:0xff7e31)
   bounce.intensity=state.bounce
   rim.emissive.setHex(state.gas?0x3263ff:0xff4108)
   rim.emissiveIntensity=rimHeat(state,0)
   shellHeat.value=state.gas?0:rimHeat(state,0)
   bed.emissive.setHex(k===1?0x0034bf:0xff3705)
   bed.emissiveIntensity=g*state.stored*(k===3?1.15:.24)
   for(const lump of coals){
    lump.material.emissiveIntensity=coalHeat(state,lump.position.x,lump.position.z)
   }
   sparks.visible=k!==1
   if(!sparks.visible)return
   for(let i=0;i<sparkCount;i++){
    const u=(t*(7+i%7)/18+i*.618034)%1
    const {x,z,height,size,tilt}=spark(state,i,u)
    fleck.position.set(x,.9+height,z)
    fleck.scale.set(size,size*(2.2+3.*u),size)
    fleck.rotation.z=tilt
    fleck.updateMatrix();sparks.setMatrixAt(i,fleck.matrix)
   }
   sparks.instanceMatrix.needsUpdate=true
 }
 }}
}
