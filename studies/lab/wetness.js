import {sprayCoverage} from '../principles/water.mjs?v=49517878646060'
import {T,V} from './common.js'

// One ring holds the last ten seconds of actual water levels, four 12 Hz
// samples per RGBA layer. The extra layer straddles the end of a group.
// A seek reconstructs only missing samples from the deterministic tide.
const layers=31, cells=128*128
const width=192, depth=32, spacing=8/width, floorY=-.25
const wrap=(x,n)=>(x%n+n)%n

// Bin the rendered shore triangles once. A short swept droplet only needs
// the bins along its flight, including vertical faces and overhangs.
export function shoreline(){
 const n=48,bins=Array.from({length:n*n},()=>[])
 const grid=x=>Math.floor((x+4)*n/8)
 function region(a,b){
  return [Math.max(0,grid(Math.min(a,b))),Math.min(n-1,grid(Math.max(a,b)))]
 }
 function add(geometry,matrix){
  const {position}=geometry.attributes
  const point=i=>V().fromBufferAttribute(position,i).applyMatrix4(matrix)
  const vertices=Array.from({length:position.count},(_,i)=>point(i))
  const ids=geometry.index.array
  for(let j=0;j<ids.length;j+=3){
   const a=vertices[ids[j]],b=vertices[ids[j+1]],c=vertices[ids[j+2]]
   const low=Math.min(a.y,b.y,c.y),high=Math.max(a.y,b.y,c.y)
   if(high<floorY||low>floorY+depth*spacing)continue
   const [left,right]=region(Math.min(a.x,b.x,c.x),Math.max(a.x,b.x,c.x))
   const [top,bottom]=region(Math.min(a.z,b.z,c.z),Math.max(a.z,b.z,c.z))
   const face={a,b,c,low,high}
   for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++)bins[z*n+x].push(face)
  }
 }
 const ray=new T.Ray(),p=V()
 // Use the same inclusive footprint as strike. An empty set of bins
 // cannot contain a contact at any elevation, gain or camera position.
 function covered(x0,z0,x1,z1){
  const left=Math.max(0,grid(Math.min(x0,x1))),right=Math.min(n-1,grid(Math.max(x0,x1)))
  const top=Math.max(0,grid(Math.min(z0,z1))),bottom=Math.min(n-1,grid(Math.max(z0,z1)))
  for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++){
   if(bins[z*n+x].length)return true
  }
  return false
 }
 function strike(start,end){
  const left=Math.max(0,grid(Math.min(start.x,end.x))),right=Math.min(n-1,grid(Math.max(start.x,end.x)))
  const top=Math.max(0,grid(Math.min(start.z,end.z))),bottom=Math.min(n-1,grid(Math.max(start.z,end.z)))
  const low=Math.min(start.y,end.y),high=Math.max(start.y,end.y)
  ray.origin.copy(start);ray.direction.subVectors(end,start)
  let closest=ray.direction.lengthSq(),hit=null
  ray.direction.normalize()
  for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++){
   for(const {a,b,c,low:y0,high:y1} of bins[z*n+x]){
    if(low>y1||high<y0||!ray.intersectTriangle(a,b,c,true,p))continue
    const d=start.distanceToSquared(p)
    if(d<=closest){closest=d;hit=p.clone()}
   }
  }
  return hit
 }
 return {add,strike,covered}
}

// Store coverage in 3D so spray striking a ledge cannot paint an entire
// vertical column wet. Red is pore water, green is short-lived surface film.
function splashes(){
 const data=new Uint8Array(width*width*depth*2)
 const map=new T.Data3DTexture(data,width,width,depth)
 map.format=T.RGFormat
 map.magFilter=map.minFilter=T.LinearFilter
 function stamp({p,r,amount,time},now){
  const age=now-time
  if(age<0||age>=10)return
  const [pore,coat]=sprayCoverage(age,amount)
  const wet=255*pore,film=255*coat
  const cx=(p.x+4)/spacing-.5,cz=(p.z+4)/spacing-.5,cy=(p.y-floorY)/spacing-.5
  const radius=r/spacing,inv=1/(radius*radius)
  // A short tail follows gravity. Keep its extent within the local face.
  const tail=Math.min(radius,age*5)
  for(let y=Math.max(0,Math.ceil(cy-radius-tail));y<=Math.min(depth-1,cy+radius);y++){
   const dy=(y-cy)/(y<cy?1+tail/radius:1)
   for(let z=Math.max(0,Math.ceil(cz-radius));z<=Math.min(width-1,cz+radius);z++){
    const d2=(z-cz)**2+dy*dy
    for(let x=Math.max(0,Math.ceil(cx-radius));x<=Math.min(width-1,cx+radius);x++){
     const k=2*(x+width*(z+width*y))
     const mask=Math.min(1,1.65*(1-(d2+(x-cx)**2)*inv))
     if(mask<=0)continue
     data[k]=Math.max(data[k],wet*mask)
     data[k+1]=Math.max(data[k+1],film*mask)
    }
   }
  }
 }
 return {map,draw(frames,now){
  data.fill(0)
  for(const frame of frames)for(const hit of frame.hits)stamp(hit,now)
  map.needsUpdate=true
 }}
}

export function wetness(shore,flow,rollers,impact,spray,rain){
 const bytes=new Uint8Array(layers*cells*4)
 const levels=new T.DataArrayTexture(bytes,128,128,layers)
 levels.magFilter=levels.minFilter=T.LinearFilter
 const mist=splashes()
 let restoringHistory=false
 levels.onUpdate=()=>{restoringHistory=false}
 function resetUpload(){
  mist.map.needsUpdate=true
  restoringHistory=true
 }
 function flush(){
  // Three may allocate a fresh array and still upload only the queued
  // layers. Restore all history after any intervening ticks or diagnostics.
  if(restoringHistory){
   levels.clearLayerUpdates()
   levels.needsUpdate=true
  }
 }
 const history=Array.from({length:layers*4},()=>({hits:[]}))
 const offshore=new Float32Array(layers*2)
 const uniforms={
  historyMap:{value:levels},sprayMap:{value:mist.map},historyHead:{value:0},historyAge:{value:0},
  outerPhase:{value:offshore}
 }
 const from=V(),to=V()
 let lastTick,lastGain,lastMode
 function record(tick,g,k,state){
  const slot=wrap(tick,history.length),frame=history[slot]
  if(frame.tick===tick)return false
  const time=tick/12,{sea,level,events}=state(time)
  frame.tick=tick
  frame.hits.length=0
  const layer=slot>>2
  if((slot&3)===0){offshore[layer*2]=sea*Math.PI/9;offshore[layer*2+1]=level}
  flow.record(sea,level,events,bytes,layer*cells*4+(slot&3))
  levels.addLayerUpdate(layer)
  // Walk the same parcels as the visible spray. Sweep back to the last
  // substep with the current velocity and gravitational acceleration.
  for(let j=0;j<2;j++){
   const end=time-j/24
   const sample=j?state(end):{sea,level,events}
   function parcel(x,y,z,vx,vy,vz,r,age){
    const dt=Math.min(age,1/24)
    if(y<floorY||dt<=0)return
    to.set(x,y,z)
    from.set(x-dt*vx,y-dt*vy-4.905*dt*dt,z-dt*vz)
    const p=shore.strike(from,to)
    if(p)frame.hits.push({p,r:Math.min(.166,.053+6.2*r),amount:Math.min(1,.65+32*r),time:end})
   }
   spray(sample.sea,sample.level,parcel)
   impact.droplets(sample.events,g,parcel)
   rollers.update(sample.sea,end,sample.level,sample.events,parcel)
  }
  if(k===2)rain.contacts(time,sea,level,flow,frame.hits,shore)
  return true
 }
 function update(elapsed,g,k,state){
  const tick=Math.floor(elapsed*12)
  if(lastGain!==g||lastMode!==k){
   for(const frame of history)frame.tick=undefined
   lastTick=undefined
  }
  if(lastTick!==tick){
   let changed=false
   // A forward step retains the overlapping portion of the ring. A seek
   // backwards can reuse any slots that still hold the requested ticks.
   const oldest=tick-history.length+1
   const first=lastTick<tick?Math.max(oldest,lastTick+1):oldest
   for(let i=first;i<=tick;i++)if(record(i,g,k,state))changed=true
   if(changed)levels.needsUpdate=true
   mist.draw(history,tick/12)
   lastTick=tick;lastGain=g;lastMode=k
  }
  uniforms.historyHead.value=wrap(Math.floor(tick/4),layers)
  uniforms.historyAge.value=elapsed*12-Math.floor(tick/4)*4
 }
 return {uniforms,update,flush,resetUpload}
}

export const contactHistory=`
 uniform highp sampler2DArray historyMap;
 uniform highp sampler3D sprayMap;
 uniform float historyHead,historyAge;
 uniform vec2 outerPhase[${layers}];
 float highest(vec4 v){return max(max(v.x,v.y),max(v.z,v.w));}
 vec2 soak(vec3 p,float above,float pore,float grade,float outside){
  float dampLife=mix(5.8,10.,pore);
  float filmLife=mix(2.4,1.3,grade)*(.78+.22*pore);
  vec2 film=vec2(1.-smoothstep(-.005,.009,above));
  #ifdef USE_INSTANCING
   if(above>-.005 && p.y<1.32){
    vec2 uv=.5+p.xz*.1;
    for(int j=0;j<${layers};j++){
     vec4 age=(historyAge+float(j)*4.-vec4(0.,1.,2.,3.))/12.;
     if(age.w>=dampLife||film.y>.985)break;
     float layer=historyHead-float(j);
     if(layer<0.)layer+=${layers}.;
     vec4 levels=textureLod(historyMap,vec3(uv,layer),0.)*2.56-1.28;
     // Beyond the solver grid use the open-water components, never the
     // last row of the inlet stretched across a distant outcrop.
     if(outside>0.){
      vec2 clockGain=outerPhase[int(layer)];
      vec4 t=clockGain.x+vec4(0.,1.,2.,3.)*.029088821;
      vec4 swell=.069*sin(2.3*p.z-11.*t+.6*p.x)+.036*sin(3.4*p.z-15.*t-1.2*p.x);
      levels=mix(levels,swell*clockGain.y,outside)*(1.-smoothstep(6.,16.,length(p.xz)));
     }
     vec4 reached=smoothstep(vec4(p.y-.012),vec4(p.y+.012),levels)*step(vec4(0.),age);
     film=max(film,vec2(highest(reached*(1.-age/dampLife)),highest(reached*(1.-age/filmLife))));
    }
    vec3 st=vec3((p.xz+4.)/8.,(p.y - ${floorY.toFixed(2)})/${(depth*spacing).toFixed(6)});
    if(all(lessThan(abs(st-.5),vec3(.5)))){
     vec2 drops=textureLod(sprayMap,st,0.).rg;
     film=max(film,drops*(1.-fract(historyAge)/vec2(120.,28.8)));
    }
   }
  #endif
  return film;
 }
`
