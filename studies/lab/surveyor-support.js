import {V,pi,tau} from './common.js'

const up=V(0,1,0),offset=V()
export const tread=[]
for(let i=0;i<3;i++){
 const x=Math.cos(i*tau/3),z=Math.sin(i*tau/3)
 for(const r of [.125,.22,.31])for(const w of [-.055,0,.055]){
  tread.push(V(x*r-z*w,0,z*r+x*w))
 }
}

// Probe in the same tilted and yawed local frame as the visible tread pads.
function sole(leg,pose,height){
 const rotation=leg.foot.quaternion.setFromUnitVectors(up,pose.normal)
 pose.treadYaw=pi/2-leg.angle+pose.yaw
 leg.foot.rotateY(pose.treadYaw)
 let y=height(pose.foot.x,pose.foot.z)
 for(const point of tread){
  offset.copy(point).applyQuaternion(rotation)
  y=Math.max(y,height(pose.foot.x+offset.x,pose.foot.z+offset.z)-offset.y)
 }
 return y
}

// Quasi-static tripod controller. All distances in metres, reactions in N.
// Reconstruct contacts from phase so scrubbing doesn't depend on frame history.
const stance=.59
// A gait plan exists only while its clock retains that step. The saved
// patch is in the planned route's frame, never the moving chassis frame.
const selections=new WeakMap()
const smooth=t=>t*t*(3-2*t)
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
const probes=[[0,0],[.19,0],[-.19,0],[0,.19],[0,-.19],
              [.14,.14],[-.14,.14],[.14,-.14],[-.14,-.14]]
for(const r of [.39,.59,.78,1]){
 for(let i=0;i<24;i++)probes.push([r*Math.cos(i*tau/24),r*Math.sin(i*tau/24)])
}

function patch(height,x,z){
 const y=height(x,z),r=.21
 const l=height(x-r,z),h=height(x+r,z),a=height(x,z-r),b=height(x,z+r)
 const dx=(h-l)/(2*r),dz=(b-a)/(2*r)
 return {x,y,z,dx,dz,slope:Math.hypot(dx,dz),
  uneven:Math.abs(l+h-2*y)+Math.abs(a+b-2*y)}
}

function plant(height,x,z,hips,grip){
 let best,score=Infinity
 // Test both ends of support in the planned turn, with extra reach for
 // a change of speed or a rise out of crouch after the foot has landed.
 for(const [u,v] of probes){
  if(score<=Math.hypot(u,v))continue
  const p=patch(height,x+u,z+v)
  const scale=.18/Math.hypot(1,p.slope)
  let strokePenalty=0
  for(const hip of hips){
   const dx=p.x-hip.x-p.dx*scale,dz=p.z-hip.z-p.dz*scale
   const skid=p.slope>grip ? .14 : 0
   const far=Math.hypot(dx,dz,Math.max(0,hip.y-p.y-scale))+skid
   strokePenalty=Math.max(strokePenalty,45*Math.max(0,far-2.46,1.55-Math.hypot(dx,dz)))
  }
  const cost=strokePenalty+Math.hypot(u,v)+.32*p.slope+1.3*p.uneven+
    .48*Math.max(0,p.slope-grip)
  if(cost<score){best=p;score=cost}
 }
 return best
}

// Vertical force and both horizontal moments balance at the projected mass.
// During double support each triangle carries a complementary fraction.
function reactions(poses,start,x,z,load){
 const trio=[poses[start],poses[start+2],poses[start+4]]
 const [a,b,c]=trio.map(p=>p.foot)
 const area=(a.x-c.x)*(b.z-c.z)-(b.x-c.x)*(a.z-c.z)
 const u=((x-c.x)*(b.z-c.z)-(b.x-c.x)*(z-c.z))/area
 const v=((a.x-c.x)*(z-c.z)-(x-c.x)*(a.z-c.z))/area
 const shares=[u,v,1-u-v].map(w=>Math.max(0,w))
 const sum=shares.reduce((s,w)=>s+w)
 trio.forEach((p,i)=>p.load=load*shares[i]/sum)
}

export function support(legs,poses,body,terrain,gait,settings){
 const {travel,cycle,lift,clearance}=gait
 const frame=z=>terrain.route?.(z)??{x:0,z,c:1,s:0,yaw:0}
 const here=frame(travel)
 function sample(f,x,z){
  return terrain(f.x+f.c*x+f.s*z,f.z+f.c*z-f.s*x)
 }
 function grade(travel){
  // A cubic B-spline through fixed world samples follows broad grades
  // without feeding tread impacts, grit or tripod transfers into the deck.
  const index=Math.floor(travel),u=travel-index
  const weights=[(1-u)**3,4-6*u*u+3*u**3,1+3*u+3*u*u-3*u**3,u**3]
  let base=0
  for(let j=0;j<4;j++){
   const f=frame(index+j-1)
   for(let x=-2;x<=2;x++)base+=weights[j]*sample(f,x*.52,0)/30
  }
  return base
 }
 const height=(x,z)=>sample(here,x,z)
 const {grip=.65,mass=840,bias=0}=settings
 const revision=terrain.footholdRevision?.()
 const weight=mass*1.62
 // Opening frames can reconstruct a landing before cycle zero.
 const phase=cycle-Math.floor(cycle)
 const transfer=smooth(Math.min(1,(phase%.5)/(stance-.5)))
 const even=phase<.5?transfer:1-transfer
 let comX=bias*.92,comZ=.09
 const plans=[0,.5].map(delay=>{
  const start=Math.floor(cycle+delay)-delay
  const plan=c=>{
   const step=gait.atCycle(c+stance-1)
   step.mid=step.travel+step.stride*(1-stance/2)
   step.ends=[-.38,.38].map(d=>({...frame(step.mid+d),base:grade(step.mid+d)}))
   return step
  }
  const t=cycle-start
  return {t,current:plan(start),next:t>stance?plan(start+1):null}
 })
 for(let i=0;i<6;i++){
  const {direction,mount}=legs[i],pose=poses[i]
  const {t,current,next}=plans[i%2]
  function anchor(step){
   const {mid,radius,ends}=step
   const reach=radius*((i===1||i===4)?1.04:1)
   const x=direction.x*reach,z=direction.z*reach
   const f=frame(mid)
   const hips=ends.map(end=>{
    const dx=end.x-f.x+end.c*mount.x+end.s*mount.z
    const dz=end.z-mid+end.c*mount.z-end.s*mount.x
    return {x:f.c*dx-f.s*dz,z:f.s*dx+f.c*dz,y:end.base+1.18}
   })
   let entries,cached
   if(revision!==undefined){
    let group=selections.get(step)
    if(!group||group.terrain!==terrain||group.revision!==revision||group.grip!==grip){
     group={terrain,revision,grip,entries:new WeakMap()}
     selections.set(step,group)
    }
    entries=group.entries
    cached=entries.get(mount)
   }
   let p
   if(cached&&cached.mid===mid&&cached.x===x&&cached.z===z&&
      cached.mountX===mount.x&&cached.mountZ===mount.z){
    p=cached.patch
   }else{
    p=plant((u,v)=>sample(f,u,v),x,z,hips,grip)
    entries?.set(mount,{mid,x,z,mountX:mount.x,mountZ:mount.z,patch:p})
   }
   const dx=f.x-here.x+f.c*p.x+f.s*p.z
   const dz=mid-travel+f.c*p.z-f.s*p.x
   const c=here.c*f.c+here.s*f.s,s=here.c*f.s-here.s*f.c
   return {x:here.c*dx-here.s*dz,z:here.s*dx+here.c*dz,
     dx:c*p.dx+s*p.dz,dz:c*p.dz-s*p.dx,y:p.y,slope:p.slope}
  }
  const p=anchor(current)
  // A vertical reaction needs shear/normal = tan(slope). Integrate the
  // excess downhill acceleration from touchdown, bounded by ankle travel.
  const excess=Math.max(0,p.slope-grip)
  const slip=Math.min(.14,.5*1.62*excess/(1+p.slope*p.slope)*(Math.min(t,stance)/current.rate)**2)
  const scale=slip/Math.max(.0001,p.slope)
  let px=p.x-p.dx*scale,pz=p.z-p.dz*scale
  const swing=clamp((t-stance)/(1-stance),0,1)
  pose.target=p
  pose.swing=swing
  const arc=Math.sin(Math.PI*swing)**2
  let y=height(px,pz)
  if(swing>0){
   const q=anchor(next)
   pose.target=q
   const ease=smooth(swing)
   let rise=lift
   for(let k=1;k<8;k++){
    const f=k/8
    const ridge=height(px+(q.x-px)*f,pz+(q.z-pz)*f)
    rise=Math.max(rise,ridge-(y+(q.y-y)*f)+.12)
   }
   px+=(q.x-px)*ease
   pz+=(q.z-pz)*ease
   y=Math.max(y+(q.y-y)*ease+rise*arc,height(px,pz)+lift*arc)
  }
  const surface=patch(terrain,here.x+here.c*px+here.s*pz,travel+here.c*pz-here.s*px)
  const dx=here.c*surface.dx-here.s*surface.dz
  const dz=here.s*surface.dx+here.c*surface.dz
  // Stop the ankle at its articulation limit on steep crater walls.
  const tilt=(1-arc)*Math.min(1,.6/Math.max(.001,surface.slope))
  pose.normal.set(-dx*tilt,1,-dz*tilt).normalize()
  // Round the free swing around the folded cylinder's inner limit.
  if(swing>0){
   const hx=px+.18*pose.normal.x-mount.x+bias*.08
   const hz=pz+.18*pose.normal.z-mount.z
   const r=Math.hypot(hx,hz)
   const extend=Math.max(0,1.48-r)/r
   px+=hx*extend
   pz+=hz*extend
  }
  pose.foot.set(px,y,pz)
  pose.yaw=frame(current.mid).yaw-here.yaw
  if(next)pose.yaw+=(frame(next.mid).yaw-frame(current.mid).yaw)*smooth(swing)
  pose.ground=sole(legs[i],pose,height)
  pose.foot.y=Math.max(y,pose.ground+lift*arc)
  pose.slip=slip
  pose.sliding=t<stance && excess>0
 }
 // Shift the chassis back inside each loaded triangle if a payload
 // would otherwise require a negative reaction at a foot.
 for(let start=0;start<2;start++){
  const share=start?1-even:even
  if(!share)continue
  const edges=[]
  for(let i=start;i<6;i+=2){
   const a=poses[i].foot,b=poses[(i+2)%6].foot
   if((a.z>comZ)!==(b.z>comZ))edges.push(a.x+(b.x-a.x)*(comZ-a.z)/(b.z-a.z))
  }
  if(edges.length===2)comX=clamp(comX,Math.min(...edges)+.005,Math.max(...edges)-.005)
 }
 reactions(poses,0,comX,comZ,weight*even)
 reactions(poses,1,comX,comZ,weight*(1-even))
 let peak=0,sliding=0
 for(const p of poses){
  peak=Math.max(peak,p.load)
  if(p.sliding && p.load>0)sliding++
 }
 const base=grade(travel)
 body.position.set(-bias*.08,base+clearance+.065-weight/(3*6900),0)
 body.rotation.set(0,0,0)
 return {peak,sliding,comX,comZ,poses,here,base}
}
