import {T,V,tau,shader,finish} from './common.js'
import {landing,response,transfer,markCount,sunlight,dustLighting,treadSurface} from '../principles/walker.mjs?v=16381571050607'

// Use the transformed normal for settling and local coordinates for the
// grain. Moving parts carry the powder with them as they articulate.
function coat(root,amount){
 const seen=new Set()
 root.traverse(({material:m})=>{
  if(!m?.isMeshStandardMaterial||m.isMeshPhysicalMaterial||m.alphaTest||seen.has(m))return
  seen.add(m)
  m.customProgramCacheKey=()=> 'regolith'+amount
  m.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 grainPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n grainPos=position;')
   s.fragmentShader='varying vec3 grainPos;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 g=fract(floor(grainPos*310.)*.1031);
    g+=dot(g,g.yzx+33.33);
    float grit=fract((g.x+g.y)*g.z);
    float powder=${amount}*smoothstep(.34,.96,inverseTransformDirection(normal,viewMatrix).y)*(.35+grit);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.33,.27),powder);
    metalnessFactor*=1.-powder;
    roughnessFactor=mix(roughnessFactor,.96,powder);
   `)
  }
 })
}

const lifetime=2.3,hz=30,grains=10,puffs=16
// Cache short fixed-step trajectories per strike. Resolve rebounds against
// the same triangular height field as the tread, then roll under tangential gravity.
function toss(height,x,z,a,random){
 const r=.007+.024*random()**2,speed=.19+.48*random()
 let vx=Math.cos(a)*speed,vz=Math.sin(a)*speed,vy=.17+.46*random()
 let y=height(x,z)+r,spin=0
 const path=[]
 for(let n=0;n<=hz*lifetime+1;n++){
  path.push({x,y,z,spin})
  x+=vx/hz;z+=vz/hz
  vy-=1.62/hz;y+=vy/hz
  const h=height(x,z)
  if(y<=h+r){
   y=h+r
   const dx=(height(x+.05,z)-height(x-.05,z))*10
   const dz=(height(x,z+.05)-height(x,z-.05))*10
   const impulse=Math.max(0,(vx*dx+vz*dz-vy)/(1+dx*dx+dz*dz))
   const bounce=impulse>.16?1.29:1
   vx=(vx-dx*impulse*bounce)*.94
   vz=(vz-dz*impulse*bounce)*.94
   vy+=impulse*bounce
  }
  spin+=Math.hypot(vx,vz)/(hz*r)
 }
 return {r,a,path}
}

function clouds(count,sun){
 const geo=new T.PlaneGeometry()
 geo.setAttribute('mist',new T.InstancedBufferAttribute(new Float32Array(count*2),2))
 const m=shader(`
 attribute vec2 mist;
 varying vec2 st,flow;
 varying vec3 dustCenter;
 void main(){
  st=uv-.5;flow=mist;
  dustCenter=(modelMatrix*instanceMatrix[3]).xyz;
  vec4 p=modelViewMatrix*instanceMatrix[3];
  p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
  gl_Position=projectionMatrix*p;
 }`,`
 varying vec2 st,flow;
 varying vec3 dustCenter;
 uniform vec3 sunDirection;
 float hash(vec2 p){
  vec3 g=fract(p.xyx*.1031);
  g+=dot(g,g.yzx+33.33);
  return fract((g.x+g.y)*g.z);
 }
 float noise(vec2 p){
  vec2 f=fract(p),i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 void main(){
  float a=flow.y+4.*dot(st,st);
  vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*st;
  float density=.25+noise(q*5.+flow.y)+.48*noise(q*14.);
  float alpha=flow.x*density*(1.-smoothstep(.08,.5,length(st)));
  ${dustLighting}
  gl_FragColor=vec4(vec3(.63,.54,.43)*(.96+st.y*.4)*scatter,alpha);`+finish,
 {sunDirection:sun.clone().normalize()},{transparent:true,depthWrite:false})
 return new T.InstancedMesh(geo,m,count)
}

// Shade the existing ground mesh so the prints follow the triangulated
// surface across strip boundaries, with no extra geometry or depth bias.
function treadMarks(sand){
 const marks=Array.from({length:markCount},()=>new T.Vector4(0,0,0,0))
 if(!sand)return marks
 const powder=sand.onBeforeCompile
 sand.customProgramCacheKey=()=> 'regolith-tread'
 sand.onBeforeCompile=shader=>{
  powder(shader)
  shader.uniforms.treadMarks={value:marks}
  shader.vertexShader='varying vec2 treadPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n treadPoint=(modelMatrix*vec4(transformed,1.)).xz;')
  shader.fragmentShader='varying vec2 treadPoint;\nuniform vec4 treadMarks['+markCount+'];\n'+
    shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n'+treadSurface)
 }
 return marks
}

export function lunarSurface(rig,floor,height,walk,settings,sand,sun=V(...sunlight)){
 coat(rig,.145)
 coat(floor,.042)
 const marks=treadMarks(sand)
 const group=new T.Group(),matrix=new T.Matrix4(),cache=new Map()
 const chips=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({
  color:0x817365,roughness:1,flatShading:true}),24*grains)
 const haze=clouds(24*puffs,sun),mist=haze.geometry.attributes.mist
 chips.castShadow=chips.receiveShadow=true
 chips.frustumCulled=haze.frustumCulled=false
 group.add(chips,haze)
 floor.add(group)
 function impact(cycle,gait){
  // The incoming tripod carries zero weight on the exact touchdown tick.
  // Evaluate the settled load from the landing plan, independent of when
  // playback first visits the impact. The anchor belongs to the same step.
  const arrival=gait.atCycle(cycle)
  const settled=cycle+transfer
  const sample={...arrival,travel:arrival.travel+arrival.stride*transfer}
  const plan={...gait,atCycle:c=>c===settled?sample:gait.atCycle(c)}
  const {poses,here}=walk.contact(settled,plan,height,settings)
  let seed=(cycle*2+713)*1297+settings.seed
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const hits=[]
  for(let i=Math.abs(cycle*2%2);i<6;i+=2){
   const hit=landing(here,poses[i])
   const {x,z}=hit
   const stones=Array.from({length:grains},()=>{
    const a=random()*tau
    return toss(height,x+.21*Math.cos(a),z+.21*Math.sin(a),a,random)
   })
   hits.push({i,...hit,stones})
  }
  return hits
 }
 let previous=''
 const scale=V(),foot=V()
 group.update=(gait,here)=>{
  const {time,travel}=gait
  const key=['seed','relief','roughness','rocks','craters','frequency','elevation','grip','mass','bias'].map(k=>settings[k]).join()
  if(key!==previous)cache.clear()
  previous=key
  let k=0,n=0,mark=0
  group.position.z=-travel
  const last=Math.floor(gait.cycle*2)/2
  for(const c of cache.keys())if(c>last||c<last-3)cache.delete(c)
  for(let c=last;c>=last-3;c-=.5){
   const step=gait.atCycle(c),age=Math.max(0,time-step.time)
   if(age>=lifetime)break
   if(cache.get(c)?.step!==step)cache.set(c,{step,hits:impact(c,gait)})
   const t=age*hz,index=Math.floor(t),u=t-index
   for(const {i,x,z,stones,yaw,load,slip} of cache.get(c).hits){
    const effect=response(load,slip,age)
    if(effect.compression>0&&mark<markCount){
     marks[mark++].set(x-here.x,z-travel,yaw,effect.compression)
    }
    for(const {path,r,a} of stones){
     const p=path[index],q=path[index+1]
     const size=r*effect.grain*(1-T.MathUtils.smoothstep(age,1.85,lifetime))
     matrix.makeRotationY(-a).multiply(roll.makeRotationZ(-T.MathUtils.lerp(p.spin,q.spin,u)))
     matrix.scale(scale.set(size*1.27,size,size*.81))
     matrix.setPosition(p.x+(q.x-p.x)*u,p.y+(q.y-p.y)*u,p.z+(q.z-p.z)*u)
     chips.setMatrixAt(k++,matrix)
    }
    const f=age/1.73
    if(f>=1)continue
    // The lifting ankle pulls a curling wake through its own expanding ring.
    foot.copy(walk.joints[i][2]).applyQuaternion(rig.quaternion)
    const dx=here.x+foot.x-x,dz=travel+foot.z-z
    const lift=Math.max(0,foot.y-height(x,z)-.18)
    const wake=Math.min(1,3*lift+Math.hypot(dx,dz)) * Math.exp(-1.4*(dx*dx+dz*dz))
    for(let j=0;j<puffs;j++){
     const phase=j*2.4+i,swirl=Math.sin(phase*8+age*5)
     const a=phase+.28*swirl*f+wake*.86
     const radius=.18+(.32+.17*Math.sin(phase*3))*Math.sqrt(f)
     const px=x+radius*Math.cos(a)+dx*wake*.58,pz=z+radius*Math.sin(a)+dz*wake*.58
     const y=height(px,pz)+.026+Math.sin(f*Math.PI)*(.12+.055*swirl+lift*wake*.51)
     const w=.21+.49*f+.09*Math.sin(phase)
     matrix.makeScale(w,w*(.5+.24*f+wake*.3),1).setPosition(px,y,pz)
     haze.setMatrixAt(n,matrix)
     mist.setXY(n++,effect.opacity,phase+age*.63)
    }
   }
  }
  while(mark<markCount)marks[mark++].w=0
  chips.count=k;haze.count=n
  chips.instanceMatrix.needsUpdate=haze.instanceMatrix.needsUpdate=mist.needsUpdate=true
 }
 const roll=new T.Matrix4()
 return group
}
