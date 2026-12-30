import {T,V,rand,world,scene,fx,mesh,model,prop,environment,key,shader,finish,mat,box} from './common.js'

export async function build(renderer){
 const [sky,a,b]=await Promise.all([environment('coastal_rocks',1.0,.79,1.7),model('rock_07'),model('rock_09')])
 key(0xffe5bf,3.5,[6,9,-6],12)
 scene.fog=new T.FogExp2(0xb7cee1,.032)
 const sand=mat(0x877862)
 box(35,.1,35,sand,0,-.85,0)
 for(let i=0;i<120;i++){
  const x=(rand()-.5)*14,z=(rand()-.5)*10
  const scale=.11+rand()**3*1.05
  prop(i%2?a:b,scale,x,-.57-rand()*.22,z,rand()*7)
 }
 for(const [x,z,s,y] of [[-2,0,3,-.55],[2.5,-1.8,3.2,-.7],[-2.8,-4,5,-1.8],[3,1.6,2.6,-.7],[-1.55,2.1,1.75,-.55],[.28,-1.2,1.1,-.51],[-.7,-1.6,2.2,-.81]]){
  const r=prop(rand()>.45?a:b,s,x,y,z,rand()*5);r.scale.y*=1.07;r.rotation.z=.16*(rand()-.5)
 }
 for(let i=0;i<14;i++)prop(i%2?a:b,3+rand()*7,(rand()-.6)*42,-1,-10-rand()*9,rand()*7)
 const rt=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)})
 const waves=`
 uniform float clock,gain,kind;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 float wave(vec2 p){
   float t=clock;
   float w=.065*sin(p.y*3.-t*2.+sin(p.x*1.6))+.033*sin(dot(p,vec2(3.4,4.))-3.1*t)+.012*sin(p.x*8.-p.y*5.+t*4.);
   if(kind==1.) w*=1.9;
   if(kind==2.) w*=.16;
   if(kind==3.) {float d=length(p-vec2(.05,.35));float q=mod(t,1.85)-d*.51; w=.25*w+.17*sin(24.*q)*exp(-abs(q-.38)*2.8)/(.4+d);}
   return w*gain;
 }`
 const plane=new T.PlaneGeometry(34,34,280,280);plane.rotateX(-Math.PI/2)
 const m=shader(waves+`
 varying vec3 wp;varying vec4 clip;
 void main(){wp=position;wp.y=wave(wp.xz);gl_Position=clip=projectionMatrix*viewMatrix*vec4(wp,1.);}
 `,waves+`
 varying vec3 wp;varying vec4 clip;
 uniform sampler2D sky,base,depthMap;
 float linearZ(float z){return 6./(120.-119.95*z);}
 float random2(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(random2(i),random2(i+vec2(1,0)),f.x),mix(random2(i+vec2(0,1)),random2(i+1.),f.x),f.y);}
 float cells(vec2 p){
  vec2 i=floor(p),f=fract(p);float d=2.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
   vec2 q=vec2(x,y);vec2 r=q+.12+.76*vec2(random2(i+q),random2(i+q+7.))-f;
   d=min(d,dot(r,r));}
  return sqrt(d);
 }
 float rip(vec2 p){
  float t=clock;
  float h=wave(p)+gain*(.006*noise2(14.*p+t)+.002*noise2(p*36.-t*2.));
  if(kind==2.){
   for(int j=0;j<3;j++){
    vec2 q=p*2.4+float(j)*.47;float age=fract(random2(floor(q))+t*1.4);
    h+=.008*sin(65.*(length(fract(q)-.5)-age*.52))*exp(-25.*abs(length(fract(q)-.5)-age*.52))*(1.-age)*gain;
   }
  }
  return h;
 }
 void main(){
  vec2 uv=clip.xy/clip.w*.5+.5,p=wp.xz;
  float d=max(0.,linearZ(texture2D(depthMap,uv).r)-clip.w);
  vec2 e=vec2(.006,0);
  vec3 n=normalize(vec3(rip(p-e.xy)-rip(p+e.xy),.012,rip(p-e.yx)-rip(p+e.yx)));
  vec3 v=normalize(cameraPosition-wp),r=reflect(-v,n);
  vec2 st=uv+n.xz*.048*min(d,1.);
  if(linearZ(texture2D(depthMap,st).r)<clip.w)st=uv;
  vec3 bed=texture2D(base,st).rgb;
  vec3 env=texture2D(sky,vec2(fract(atan(r.z,r.x)*.159155+.77),asin(clamp(r.y,-1.,1.))*.31831+.5)).rgb;
  float fres=.034+.94*pow(1.-max(0.,dot(n,v)),4.);
  vec2 q=p+vec2(0.,-.12*clock)+.18*noise2(p*2.+clock*.3);
  float c=cells(q*4.+n.xz*.25);
  float caustic=smoothstep(.31,.65,c)*smoothstep(.15,.55,cells(q*3.4-clock*.08));
  bed*=.72+caustic*1.43;
  vec3 water=mix(vec3(.003,.082,.106),bed,exp(-vec3(2.9,1.16,.82)*d));
  vec3 color=mix(water,env,fres);
  if(kind==3.){
   float r=length(p-vec2(.05,.35));
   float ring=exp(-abs(r-1.73*mod(clock,1.85))*9.);
   color+=vec3(.62,.92,1.)*ring*noise2(p*48.)*gain;
  }
  color+=vec3(8.,6.,4.)*pow(max(dot(r,normalize(vec3(.6,.79,-.55))),0.),180.);
  float froth=1.-smoothstep(.0,kind==1.?1.08:.44,d+noise2(q*5.)*.35-.15);
  froth+=smoothstep(.166,.28,wp.y)*.63;
  float bubbles=cells(q*21.)*.7+cells(q*54.)*.3;
  float white=smoothstep(.76,1.1,froth*.86+bubbles*.81+noise2(q*27.)*.39);
  color=mix(color,vec3(.72,.84,.88)*(.66+.48*noise2(p*100.)),white);
  gl_FragColor=vec4(mix(color,vec3(.53,.65,.72),smoothstep(10.,24.,clip.w)),1.);
 `+finish,{clock:0,gain:1,kind:0,sky,base:rt.texture,depthMap:rt.depthTexture})
 const water=mesh(plane,m,0,0,0,fx);water.castShadow=false
 // Each parcel has its own launch speed and gravity. The shader above
 // uses the same event clock for the returning wave and the foam front.
 const count=540,dummy=new T.Object3D()
 const spray=new T.InstancedMesh(new T.SphereGeometry(1,6,4),
  new T.MeshPhysicalMaterial({color:0xc9fbff,roughness:.12,clearcoat:1,transparent:true,opacity:.78,depthWrite:false}),count)
 spray.frustumCulled=false;fx.add(spray)
 const parcels=Array.from({length:count},()=>[rand()*6.283,rand(),rand(),rand()])
 function impact(t,g,k){
   spray.visible=k===3
   if(!spray.visible)return
   const age=t%1.85
   for(let i=0;i<count;i++){
     const [a,v,s,lag]=parcels[i]
     const u=Math.max(0,age-lag*.29)
     const up=(1.6+v*3.3)*Math.sqrt(g)
     const height=u*(up-4.905*u)
     const r=.055+u*(2.2-v*1.47)+s*.09
     dummy.position.set(.05+r*Math.cos(a),height,.35+r*Math.sin(a))
     const size=height<=.008?0:(.004+.012*s*s)*(1+.44*(1-v))
     dummy.scale.set(size,size*(1.3+.68*Math.abs(up-9.81*u)),size)
     dummy.quaternion.setFromUnitVectors(V(0,1,0),V(Math.cos(a),up-9.81*u,Math.sin(a)).normalize())
     dummy.updateMatrix();spray.setMatrixAt(i,dummy.matrix)
   }
   spray.instanceMatrix.needsUpdate=true
 }
 return {target:V(0,.08,0),distance:4.7,angle:.12,elev:.33,
 update(t,g,k){impact(t,g,k);m.uniforms.clock.value=t;m.uniforms.gain.value=g;m.uniforms.kind.value=k},
 before(renderer,camera){
 const size=renderer.getDrawingBufferSize(new T.Vector2())
 rt.setSize(size.x,size.y);fx.visible=false;renderer.setRenderTarget(rt)
 renderer.render(scene,camera);renderer.setRenderTarget(null);fx.visible=true
 }}
}
