import {T,fx,shader,finish} from './common.js'

// Random arrivals on a periodic clock. Each strike drives both the incoming
// streak and a slope packet in a world-space patch, including across the seam.
export function shower(mobile,field,uniforms){
 const rain=new T.Scene(),camera=new T.Camera()
 const side=mobile?768:1280
 const target=()=>new T.WebGLRenderTarget(side,side,{depthBuffer:false})
 let buffer=target()
 const capacity=2600
 const events=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
 events.setUsage(T.DynamicDrawUsage)
 const impacts=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4)
 impacts.setUsage(T.DynamicDrawUsage)
 let bins
 function schedule(){
  if(bins)return
  let seed=31
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const births=[]
  for(let i=0;i<28600;i++){
   const x=(random()-.5)*10,z=(random()-.5)*10,t=random()*18
   const phase=t*Math.PI/9
   const rate=.76+.12*Math.sin(1.8*x+.73*z-6*phase)
    +.09*Math.cos(1.33*z-.81*x-5*phase)+.07*Math.sin(3.4*x-2.23*z+8*phase)
   if(random()<rate)births.push([t,x,z,.17+.83*random()**2])
  }
  births.sort((a,b)=>a[0]-b[0])
  bins=Array.from({length:90},()=>[])
  for(const drop of births)bins[Math.floor(drop[0]*5)].push(drop)
 }
 function plane(vertex,fragment,options){
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  g.setAttribute('eventData',events)
  const material=shader(vertex,fragment,{},options)
  material.uniforms=uniforms
  const obj=new T.Mesh(g,material)
  obj.frustumCulled=false
  return obj
 }
 const circles=plane(`
  attribute vec4 eventData;
  varying vec2 q;
  varying vec2 life;
  void main(){
   life=eventData.zw;
   q=position.xy*.48;
   gl_Position=vec4((eventData.xy+q)*.2,0.,1.);
  }`,`
  varying vec2 q,life;
  void main(){
   float age=life.x,weight=life.y;
   float d=length(q);
   float phase=d-age*(.21+.107*weight);
   float decay=smoothstep(0.,.037,age)*(1.-smoothstep(.03,.4+.28*weight,age));
   float packet=cos(phase*mix(198.,143.,weight))*exp(-mix(2400.,1550.,weight)*phase*phase);
   vec2 slope=.41*weight*decay*packet*q/(d+.004);
   gl_FragColor=vec4(max(slope,vec2(0.)),max(-slope,vec2(0.)));
  }`,{transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation})
 circles.geometry.setAttribute('eventData',impacts)
 rain.add(circles)
 const streaks=plane(field+`
  attribute vec4 eventData;
  varying float alpha;
  void main(){
   float age=eventData.z,b=eventData.w;
   vec2 xz=eventData.xy;
   float fall=max(0.,-age)*(5.+3.*b);
   vec3 point=vec3(xz.x-.12*fall,field(xz).x+fall,xz.y+.035*fall);
   vec4 view=viewMatrix*vec4(point,1.);
   float len=min(.14,fall*1.75);
   view.xy+=vec2(position.x*.006-position.y*len*.12,position.y*len);
   gl_Position=projectionMatrix*view;
   alpha=b*(1.-smoothstep(.5,2.,fall))*(1.-abs(position.y)*.4);
  }`,`
  varying float alpha;
  void main(){
   gl_FragColor=vec4(.79,.87,1.,.34*alpha);
  `+finish,{transparent:true,depthWrite:false})
 fx.add(streaks)
 const start=new T.Vector3(),end=new T.Vector3()
 function contacts(time,t,level,flow,hits,shore){
  schedule()
  const bin=Math.floor(t*5)
  for(let k=-1;k<=2;k++)for(const [at,x,z,b] of bins[(90+bin+k)%90]){
   const until=(at-t+18)%18
   if(until>.32&&until<18-1/12)continue
   const h=(until>.32?until-18:until)*(5+3*b)
   const prev=h+(5+3*b)/12
   const fall=Math.max(h,0)
   const x0=x-.12*prev,z0=z+.035*prev,x1=x-.12*fall,z1=z+.035*fall
   if(!shore.covered(x0,z0,x1,z1))continue
   const y=level*flow.contact(t,x,z)
   start.set(x0,y+prev,z0)
   end.set(x1,y+fall,z1)
   const p=shore.strike(start,end)
   if(p)hits.push({p,r:.043+.035*b,amount:.38+.46*b,time})
  }
 }
 return {get map(){return buffer.texture},contacts,resetTarget(){
  buffer=target()
  uniforms.rainMap.value=null
 },draw(renderer,t,enabled,renderSlopes=true){
  streaks.visible=enabled
  if(!enabled||!renderSlopes){
   if(uniforms.rainMap.value&&renderer.getRenderTarget()===null&&!renderer.getContext().isContextLost()){
    buffer.dispose()
    uniforms.rainMap.value=null
   }
   if(!enabled)return
  }
  schedule()
  let amount=0,falling=0
  // Falling drops contribute zero slope. Only rasterize the impacts.
  for(let pass=0;pass<2;pass++){
   const bin=Math.floor(t*5)
   for(let k=pass?-4:0;k<=(pass?0:2);k++)for(const [time,x,z,b] of bins[(90+bin+k)%90]){
    let age=t-time
    if(age>9)age-=18
    if(age< -9)age+=18
    if(age<-.37||age>.69||(age<0)!==(pass===0)||amount>=capacity)continue
    if(pass)impacts.setXYZW(amount-falling,x,z,age,b)
    else events.setXYZW(amount,x,z,age,b)
    amount++
   }
   if(!pass)falling=amount
  }
  streaks.geometry.instanceCount=falling
  circles.geometry.instanceCount=amount-falling
  for(const [attribute,count] of [[events,falling],[impacts,amount-falling]]){
   if(!count)continue
   attribute.clearUpdateRanges();attribute.addUpdateRange(0,count*4);attribute.needsUpdate=true
  }
  if(!renderSlopes)return
  uniforms.rainMap.value=buffer.texture
  const old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  renderer.setRenderTarget(buffer);renderer.setClearColor(0,0)
  renderer.render(rain,camera);renderer.setClearColor(old,alpha)
 }}
}
