import {T,V,scene,fx,shader,finish,rand,tau} from './common.js'

const {sin,cos,exp,sqrt}=Math
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
export function atmosphere(atlas){
 const list=[],seeds=Array.from({length:600},rand)
 let cursor
 function puff(x,y,z,r,opacity,color,rot,stretch=1){
  const index=cursor++%8
  if(opacity<.002)return
  list.push({x,y,z,r,opacity,color,rot,stretch,index})
 }
 const buffer=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 for(const name of ['centerSize','tint','params'])buffer.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(600*4),4))
 const opaque=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 opaque.texture.generateMipmaps=true;opaque.texture.minFilter=T.LinearMipmapLinearFilter
 const haze=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const m=shader(`
 attribute vec4 centerSize,tint,params;
 varying vec4 color;
 varying vec2 st;
 varying float distanceZ,radius;
 void main(){
  vec4 p=modelViewMatrix*vec4(centerSize.xyz,1.);
  distanceZ=-p.z;radius=centerSize.w;
  vec2 u=position.xy*vec2(params.z,1.)*radius*2.;
  p.xy+=mat2(cos(params.x),sin(params.x),-sin(params.x),cos(params.x))*u;
  gl_Position=projectionMatrix*p;
  st=(vec2(mod(params.y,4.),floor(params.y/4.))+.01+.98*uv)/vec2(4.,2.);
  color=tint;
 }`,`
 uniform sampler2D atlas,depth;
 uniform vec2 size;
 varying vec4 color;
 varying vec2 st;
 varying float distanceZ,radius;
 void main(){
  vec2 a=texture2D(atlas,st).rg;
  if(a.x<.003)discard;
  float z=texture2D(depth,gl_FragCoord.xy/size).r;
  float dz=6./(120.-119.95*z)-distanceZ;
  float soft=smoothstep(-.42*radius,.58*radius,dz);
  float alpha=(1.-exp(-a.x*color.a))*soft*smoothstep(.05,.45,distanceZ);
  gl_FragColor=vec4(color.rgb*(.46+.94*a.y)*alpha,alpha);
 }`,{atlas,depth:opaque.depthTexture,size:new T.Vector2()},{transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false})
 const particles=new T.Mesh(buffer,m);particles.frustumCulled=false
 const clouds=new T.Scene();clouds.add(particles)
 const post=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const composite=shader(`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,`
 varying vec2 st;uniform sampler2D colorTex,depth,smog;
 uniform vec2 pixel;uniform float focus;
 void main(){
  float z=6./(120.-119.95*texture2D(depth,st).r);
  float blur=min(6.,abs(1./z-1./focus)*9.);
  vec3 c=texture2D(colorTex,st).rgb;
  float occ=0.;
  vec3 glow=max(textureLod(colorTex,st,4.).rgb-.64,0.)*.27+max(textureLod(colorTex,st,5.).rgb-.45,0.)*.22;
  for(int i=0;i<12;i++){
   float a=float(i)*2.4;
   vec2 offset=vec2(cos(a),sin(a))*pixel*sqrt((float(i)+.5)/12.);
   c+=texture2D(colorTex,st+offset*blur).rgb;
   float gap=z-6./(120.-119.95*texture2D(depth,st+offset*min(22.,84./z)).r);
   occ+=smoothstep(.012,.11,gap)*(1.-smoothstep(.13,.54,gap));

  }
  vec4 f=texture2D(smog,st);
  c=(c/13.*(1.-occ*.049)+glow)*(1.-f.a)+f.rgb;
  c*=1.14-.74*dot(st-.5,st-.5);
  gl_FragColor=vec4(c,1.);`+finish,{colorTex:opaque.texture,depth:opaque.depthTexture,smog:haze.texture,pixel:new T.Vector2(),focus:1})
 post.add(new T.Mesh(new T.PlaneGeometry(2,2),composite))
 const state={focus:1,update(t,gain,variant,blast,heat){
  list.length=cursor=0
  const steam=variant>=2?0:gain*(1-smooth(7.5,9.5,t))
  const pressure=steam*smooth(1.73,2.4,t)
  for(let j=0;j<2;j++){
   const power=j?steam*smooth(4.5,5.3,t):pressure
   for(let i=0;i<95;i++){
    const u=(i/95+t*(j?.91:1.35))%1
    const d=u*3.55,r=.039+.39*u
    const a=seeds[i]*tau+u*3
    const dx=r*.35*sin(a),dy=r*.34*cos(a)+u*u*.35
    puff(-.37*(1-j)+dx,j?3.42+d:2.27+dy,j?.73+dy:2.76+d,r,
     power*(1-u)**2*.77,[.91,.98,1.04],a)
   }
  }
  for(let i=0;i<86;i++){
   const u=(i/86+t*.34)%1,a=seeds[i+90]*tau+u*2
   const r=.18+.67*u
   const reach=1.51+.91*sin(3.2*t-u*4)
   const v=smooth(3.6,4.6,t)*heat*(1-u)**1.4
   const hot=exp(-u*6)
   puff(r*.64*sin(a),1.13+3.28*u*u+.41*r*cos(a),2.56+reach*sqrt(u)+u*.51,
    r,v*1.02,[.037+hot*.87,.034+hot*.27,.031+hot*.049],a)
  }
  for(let i=0;i<50;i++){
   const u=(i/50+t*1.9)%1,a=seeds[i+300]*tau
   puff(.43*sin(a)*(1-.54*u),.86+.61*u+.09*sin(i),2.51+.52*u,
    .19+.13*u,heat*1.2*(1-u),[8,2.6-2.3*u,.32-.31*u],a)
  }
  if(blast>0)for(let i=0;i<172;i++){
   const a=blast-.23*seeds[i+172]
   if(a<=0){cursor++;continue}
   const side=i%2?1:-1,k=1-exp(-a*4),q=seeds[i]*tau
   const fire=exp(-a*(2.6+seeds[i+300]*5))
   const r=(.53+seeds[i+81]*.98)*sqrt(k)
   puff(.39+side*(.72+k*(1.85+1.25*sin(q))),.45+1.8*seeds[i+226]+a*a*1.43,
    .7+k*(2.8*cos(q)+1.2)+a,r,gain*.88,
    [.17+fire*10,.15+fire*3.1,.11+fire*.51],q*.32+side*a*.64)
  }
 },
 render(renderer,camera,mode){
  if(mode===1||mode===2){renderer.render(scene,camera);return}
  const size=renderer.getDrawingBufferSize(m.uniforms.size.value)
  if(renderer.extensions.has('EXT_color_buffer_float')){
   opaque.texture.type=haze.texture.type=T.HalfFloatType
  }
  opaque.setSize(size.x,size.y);haze.setSize(size.x,size.y)
  renderer.setRenderTarget(opaque);renderer.render(scene,camera)
  const e=camera.matrixWorldInverse.elements
  for(const p of list)p.zView=e[2]*p.x+e[6]*p.y+e[10]*p.z
  list.sort((a,b)=>a.zView-b.zView)
  list.forEach((p,i)=>{
   buffer.attributes.centerSize.setXYZW(i,p.x,p.y,p.z,p.r)
   buffer.attributes.tint.setXYZW(i,...p.color,p.opacity)
   buffer.attributes.params.setXYZW(i,p.rot,p.index,p.stretch,0)
  })
  buffer.instanceCount=list.length
  for(const a of Object.values(buffer.attributes))if(a.isInstancedBufferAttribute)a.needsUpdate=true
  renderer.setClearAlpha(0);renderer.setRenderTarget(haze);renderer.render(clouds,camera);renderer.setClearAlpha(1)
  renderer.setRenderTarget(null)
  composite.uniforms.pixel.value.set(1/size.x,1/size.y)
  composite.uniforms.focus.value=state.focus
  renderer.render(post,ortho)
 }}
 return state
}
