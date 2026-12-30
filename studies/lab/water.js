import {T,V,rand,world,scene,fx,mesh,model,prop,environment,key,shader,finish,mat,box} from './common.js'
import {entry} from './entry.js'

async function tide(){
 const response=await fetch('reef.gz')
 if(!response.ok)throw Error('Missing tide cache')
 const payload=await response.blob()
 const signature=new Uint8Array(await payload.slice(0,2).arrayBuffer())
 const data=new Uint8Array(await (signature[0]!==31||signature[1]!==139?payload.arrayBuffer():
  new Response(payload.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
 const stride=128*128*2,frame=new Uint8Array(stride)
 const pulses=new Int8Array(data.buffer,216*stride)
 if(pulses.length!==125*stride/2)throw Error('Invalid tide cache')
 const packed=new Uint8Array(stride*2)
 const map=new T.DataTexture(packed,128,128,T.RGBAFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 function update(t,events){
  const f=t*12,i=Math.floor(f),a=i%216*stride,b=(i+1)%216*stride,w=f-i
  for(let j=0;j<stride;j++)frame[j]=Math.round(data[a+j]*(1-w)+data[b+j]*w)
  events.forEach(({age},index)=>{
   if(age<0||age>=2)return
   const phase=age*12,first=Math.floor(phase),weight=phase-first
   const n=stride/2,offset=n*(25*index+first)
   for(let j=0;j<n;j++){
    const dh=pulses[offset+j]*(1-weight)+pulses[offset+j+n]*weight
    frame[j*2]=T.MathUtils.clamp(Math.round(frame[j*2]+dh),0,255)
   }
  })
  // Curvature estimates the change of area of a refracted sun bundle.
  // Keep a six-sample run-up history so a paused seek is reproducible.
  for(let j=0;j<stride;j+=2){
   const h=frame[j],o=j*2
   packed[o]=h;packed[o+1]=frame[j+1]
   const curvature=j<256||j>=stride-256||j%256===0||j%256===254?0:
    4*h-frame[j+2]-frame[j-2]-frame[j+256]-frame[j-256]
   packed[o+2]=T.MathUtils.clamp(83-6*curvature,25,250)
   let high=h
   for(let k=1;k<=6;k++)high=Math.max(high,data[(216+i-3*k)%216*stride+j]-k*4)
   packed[o+3]=high
  }
  map.needsUpdate=true
 }
 function contact(t,x,z){
  const j=2*(Math.floor(64+x*12.8)+128*Math.floor(64+z*12.8))
  const f=t*12,i=Math.floor(f),w=f-i
  return (data[i*stride+j]*(1-w)+data[(i+1)*stride+j]*w-128)/450
 }
 return {map,update,contact}
}

// Replay crest launches from measured run-up, independent of playback rate.
function whitewater(bursts,mobile){
 const limit=mobile?160:340
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,3),
  mat(0xc5dee3,0,.13,{transparent:true,opacity:.72,depthWrite:false}),limit)
 const dummy=new T.Object3D()
 const seeds=Array.from({length:97},()=>[rand(),rand(),rand(),rand()])
 drops.frustumCulled=false;drops.instanceMatrix.setUsage(T.DynamicDrawUsage);fx.add(drops)
 return (t,g)=>{
  let count=0
  for(const [f,x,z,h,strength] of bursts){
   const age=(18+t-f/12)%18
   if(age>.68)continue
   const speed=Math.min(3.3,strength*.018*g)
   for(let j=0;j<Math.min(14,speed*7)&&count<limit;j++){
    const [a,b,c,d]=seeds[(f+j+Math.round(64+x*13))%97]
    const u=age-.102*a
    const vy=speed*(.38+b*.62)
    const height=u*(vy-4.905*u)
    if(u<=0||height<=0)continue
    const r=(.04+u*speed*.51)*c
    dummy.position.set(x+r*Math.sin(d*6.28),g*h/450+height,z+r*Math.cos(d*6.28))
    const size=(.003+.009*a*a)*Math.min(1,height*20)
    dummy.scale.set(size,size*(1+Math.abs(vy-9.81*u)*.56),size)
    dummy.updateMatrix();drops.setMatrixAt(count++,dummy.matrix)
   }
  }
  drops.count=count;drops.visible=count>0;drops.instanceMatrix.needsUpdate=true
 }
}

export async function build(renderer){
 const [,a,b,flow,reef]=await Promise.all([environment('coastal_rocks',.76,.78,1.7),model('rock_07'),model('rock_09'),tide(),fetch('reef.json').then(r=>r.json())])
 const sun=key(0xffe4be,3.1,[3.4,6,-7],7)
 scene.fog=new T.FogExp2(0xb7cee1,.038)
 const mobile=matchMedia('(pointer: coarse)').matches
 if(mobile)sun.shadow.mapSize.set(1024,1024)
 const level={value:1}
 for(const group of [a,b])group.traverse(o=>{
  if(!o.isMesh)return
  const material=o.material
  material.side=T.FrontSide
  material.onBeforeCompile=s=>{
   s.uniforms.tideMap={value:flow.map}
   s.uniforms.level=level
   s.vertexShader='varying vec3 rockP;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    rockP=(modelMatrix*vec4(transformed,1.)).xyz;`)
   s.fragmentShader='uniform sampler2D tideMap; uniform float level; varying vec3 rockP;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec4 shore=texture2D(tideMap,rockP.xz*.1+.5);
    float line=(shore.a*255.-128.)*level/450.;
    float damp=1.-smoothstep(.01,.23,rockP.y-max(line,shore.g*.1*min(level,1.))-.08*diffuseColor.g);
    diffuseColor.rgb*=mix(vec3(.93,.91,.84),vec3(.34,.44,.39),damp);
    roughnessFactor=mix(roughnessFactor,.18+.19*roughnessFactor,damp);
   `)
  }
 })
 box(36,.1,36,mat(0xb2a285),0,-.85,0)
 for(const [id,x,z,size,y,yaw] of reef.rocks){
  const rock=prop(id===7?a:b,size,x,y,z,yaw)
  if(id===9)rock.scale.y*=1.95
 }
 for(let i=0;i<12;i++)prop(i%2?a:b,4+rand()*6,(rand()-.5)*36,-1,-8-rand()*8,rand()*7)
 // Low-poly shingle, instanced to preserve close parallax without hundreds of draws.
 const count=mobile?1350:2450,dummy=new T.Object3D()
 const gravel=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mat(0xffffff),count)
 for(let i=0;i<count;i++){
  const size=.027+.119*rand()**3
  dummy.position.set((rand()-.5)*7,-.8+size*.29,(rand()-.5)*7)
  dummy.rotation.set(rand()*.6,rand()*6,rand()*.45)
  dummy.scale.set(size,size*.62,size*(.7+rand()*.7))
  dummy.updateMatrix();gravel.setMatrixAt(i,dummy.matrix)
  gravel.setColorAt(i,new T.Color().setHSL(.06+rand()*.07,.07+rand()*.22,.055+rand()**2*.51))
 }
 gravel.receiveShadow=true;world.add(gravel)
 const impact=entry(a,b),spray=whitewater(reef.spray,mobile)
 const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
 const rt=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)})
 const mirror=new T.WebGLRenderTarget(1,1,{type})
 const reflected=new T.PerspectiveCamera(),reflection=new T.Matrix4(),inv=new T.Matrix4()
 const waves=`
 uniform float clock,gain,kind,heading;
 uniform vec4 strike;
 uniform sampler2D tideMap;
 varying vec3 wp;
 varying vec4 clip;
 vec2 field(vec2 p){
  float t=clock*.34906585;
  vec2 data=texture2D(tideMap,p*.1+.5).rg;
  float blend=smoothstep(3.65,4.9,max(abs(p.x),abs(p.y)));
  float sea=.069*sin(2.3*p.y-11.*t+.6*p.x)+.036*sin(3.4*p.y-15.*t-1.2*p.x);
  float h=mix((data.r*255.-128.)/450.,sea,blend);
  float foam=data.g*(1.-blend);
  h+=.009*sin(dot(p,vec2(5.,9.))-17.*t+sin(p.x*4.-t*3.))+.005*sin(dot(p,vec2(-13.,7.))-23.*t);
  if(kind==3. && strike.z>=0. && strike.z<1.2){
   float age=strike.z;
   vec2 axis=vec2(cos(heading),sin(heading));
   vec2 q=p-strike.xy-axis*.16*age;
   float d=length(q)+.018*sin(q.x*13.+heading)*sin(q.y*17.);
   float lobe=dot(axis,q)/(.08+d);
   float theta=atan(q.y,q.x+.0001);
   float teeth=sin(7.*theta+heading)+.61*cos(11.*theta-2.*heading);
   float edge=d-strike.w-.27*age-.018*teeth;
   float energy=smoothstep(0.,.055,age)*exp(-5.9*age)*strike.w*(1.+.39*lobe);
   h+=energy*((1.55+.55*teeth)*exp(-185.*edge*edge)-1.48*cos(15.*age)*exp(-64.*d*d));
   foam+=energy*4.7*(1.+.38*teeth)*exp(-18.*edge*edge);
  }
  return vec2(h*gain,foam);
 }`
 const plane=new T.PlaneGeometry(10,10,mobile?174:244,mobile?174:244)
 plane.rotateX(-Math.PI/2)
 const pos=plane.attributes.position
 for(let i=0;i<pos.count;i++){
  const stretch=x=>x+Math.sign(x)*13*Math.max(0,Math.abs(x)-4)**3
  pos.setXYZ(i,stretch(pos.getX(i)),0,stretch(pos.getZ(i)))
 }
 const m=shader(waves+`
 void main(){
  wp=position;wp.y=field(wp.xz).x;
  gl_Position=clip=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,waves+`
 uniform sampler2D base,depthMap,mirrorMap;
 uniform mat4 reflection,inv,projectionMatrix;
 uniform vec3 lightDir;
 float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 vec2 rain(vec2 p){
  vec2 slope=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 cell=floor(p)+vec2(x,y);
   float time=clock*1.5+hash(cell);
   vec2 seed=cell+mod(floor(time),27.)*vec2(13.,79.);
   float age=fract(time);
   if(hash(seed+47.)<.21)continue;
   vec2 q=p-cell-vec2(hash(seed+31.),hash(seed+53.));
   float d=length(q),r=d-age*(.56+.37*hash(seed+62.));
   slope+=q/(.015+d)*cos(59.*r)*exp(-115.*r*r)*(1.-age)*smoothstep(0.,.06,age)*(.09+.38*hash(seed+3.));
  }
  return slope;
 }
 vec3 receiver(vec2 uv,float depth){
  vec4 hit=inv*vec4(uv*2.-1.,depth*2.-1.,1.);
  return hit.xyz/hit.w;
 }
 void main(){
  vec2 uv=clip.xy/clip.w*.5+.5,p=wp.xz;
  float t=clock*.34906585;
  vec2 e=vec2(.045,0.);
  vec2 slope=vec2(field(p-e.xy).x-field(p+e.xy).x,field(p-e.yx).x-field(p+e.yx).x)/.09;
  vec2 drift=p+vec2(.13*sin(t*3.),.16*cos(t*4.))+.14*slope;
  vec2 chop=vec2(noise(drift*9.),noise(drift*12.+32.))-.5;
  slope+=gain*(.156*chop+.079*(vec2(noise(drift*39.),noise(drift*43.))-.5));
  if(kind==2.)slope+=rain(3.6*p+.085*chop)*gain;
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 v=normalize(cameraPosition-wp),r=reflect(-v,n);
  float z=texture2D(depthMap,uv).r;
  vec3 first=receiver(uv,z);
  float gap=length(first-wp);
  vec3 ray=refract(-v,n,.7502);
  vec3 probe=wp+ray*min(1.5,gap*.57);
  vec4 projected=projectionMatrix*viewMatrix*vec4(probe,1.);
  vec2 st=mix(uv,projected.xy/projected.w*.5+.5,.57);
  if(any(greaterThan(abs(st-.5),vec2(.499)))||texture2D(depthMap,st).r<clip.z/clip.w*.5+.5)st=uv;
  vec3 hit=receiver(st,texture2D(depthMap,st).r);
  float d=min(length(hit-wp),3.);
  vec3 bed=texture2D(base,st).rgb;
  vec2 source=hit.xz+lightDir.xz*max(0.,-hit.y)*.91;
  float bundle=texture2D(tideMap,source*.1+.5).b*3.;
  vec2 ca=source*4.+chop*.22+vec2(sin(t*4.),cos(t*3.))*.46;
  float focus=abs(noise(ca+noise(ca*1.6))-.49);
  bed*=mix(1.,.52+bundle*(.39+1.38*exp(-focus*20.)),smoothstep(.03,.36,-hit.y)*smoothstep(.035,.22,bed.g));
  vec3 trans=exp(-vec3(1.36,.63,.59)*d);
  vec3 water=mix(vec3(.012,.086,.081),bed,trans);
  vec4 rc=reflection*vec4(wp,1.);
  vec2 ru=rc.xy/rc.w*.5+.5+(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xy*.24*min(1.,gap*2.);
  vec3 env=texture2D(mirrorMap,clamp(ru,.002,.998)).rgb;
  float fres=.0204+.9796*pow(1.-clamp(dot(n,v),0.,1.),5.);
  vec3 color=mix(water,env,fres);
  color+=vec3(9.,7.6,5.8)*pow(max(dot(r,lightDir),0.),380.)*min(1.,fres*12.);
  vec2 q=p+chop*.065+.042*slope+.08*vec2(sin(4.*t+p.y),cos(3.*t+p.x));
  float coverage=min(.84,field(p).y*(kind==1.?1.48:1.04))+.29*(1.-smoothstep(.01,.13,gap));
  float lace=noise(q*8.)*.42+noise(q*23.)*.34+noise(q*61.)*.24;
  float white=smoothstep(.83,1.26,coverage+lace*.99);
  color=mix(color,vec3(.76,.85,.86)*(.54+.59*noise(q*112.)),white);
  gl_FragColor=vec4(mix(color,vec3(.53,.65,.72),smoothstep(10.,24.,clip.w)),1.);
 `+finish,{clock:0,gain:1,kind:0,heading:0,strike:new T.Vector4(),tideMap:flow.map,
 base:rt.texture,depthMap:rt.depthTexture,mirrorMap:mirror.texture,reflection,inv,lightDir:sun.position.clone().normalize()})
 const water=mesh(plane,m,0,0,0,fx);water.castShadow=false
 const size=new T.Vector2(),clipPlane=[new T.Plane(V(0,1,0),.035)]
 let dynamic=false
 const previous=new T.Matrix4()
 return {target:V(0,.08,0),distance:4.7,angle:.12,elev:.38,
 update(t,g,k){
  level.value=g*(k===1?2.2:1.35)
  const events=k===3?reef.events.map(([at,x,z,r,seed])=>({x,z,r,seed,age:t-at,y:level.value*flow.contact(at,x,z)})):[]
  flow.update(t,events)
  impact(t,events,g)
  spray(t,level.value)
  const u=m.uniforms
  u.clock.value=t;u.gain.value=level.value;u.kind.value=k
  const event=events.filter(e=>e.age>=0).pop()
  u.strike.value.set(event?.x||0,event?.z||0,event?.age??-1,event?.r||0)
  u.heading.value=(event?.seed||0)*Math.PI*2
  dynamic=k===3
 },
 before(renderer,camera){
  renderer.getDrawingBufferSize(size)
  camera.updateMatrixWorld()
  inv.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  const changed=!previous.equals(inv)||rt.width!==size.x||rt.height!==size.y
  previous.copy(inv)
  rt.setSize(size.x,size.y)
  fx.visible=false
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=changed||dynamic||this.wasDynamic
  renderer.setRenderTarget(rt);renderer.render(scene,camera)
  if(changed||dynamic||this.wasDynamic){
   const scale=mobile?.36:.5
   mirror.setSize(Math.ceil(size.x*scale),Math.ceil(size.y*scale))
   reflected.copy(camera);reflected.position.y*=-1
   reflected.up.set(0,-1,0);reflected.lookAt(0,-this.target.y,0)
   reflected.updateMatrixWorld()
   reflection.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
   renderer.clippingPlanes=clipPlane
   // A stationary mirror uses mean wetness. Its distortion remains live.
   const savedLevel=level.value
   level.value=0
   renderer.setRenderTarget(mirror);renderer.render(scene,reflected)
   level.value=savedLevel
   renderer.clippingPlanes=[]
  }
  this.wasDynamic=dynamic
  renderer.setRenderTarget(null);fx.visible=true
 }}
}
