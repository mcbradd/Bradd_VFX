import {V,pi,tau} from './common.js'

const up=V(0,1,0),offset=V()
const tread=[]
for(let i=0;i<3;i++){
 const x=Math.cos(i*tau/3),z=Math.sin(i*tau/3)
 for(const r of [.125,.22,.31])for(const w of [-.055,0,.055]){
  tread.push(V(x*r-z*w,0,z*r+x*w))
 }
}

// Probe in the same tilted and yawed local frame as the visible tread pads.
function sole(leg,pose,height){
 const rotation=leg.foot.quaternion.setFromUnitVectors(up,pose.normal)
 leg.foot.rotateY(pi/2-leg.angle+pose.yaw)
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
const smooth=t=>t*t*(3-2*t)
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
const probes=[[0,0],[.19,0],[-.19,0],[0,.19],[0,-.19],
              [.14,.14],[-.14,.14],[.14,-.14],[-.14,-.14]]

function patch(height,x,z){
 const y=height(x,z),r=.21
 const l=height(x-r,z),h=height(x+r,z),a=height(x,z-r),b=height(x,z+r)
 const dx=(h-l)/(2*r),dz=(b-a)/(2*r)
 return {x,y,z,dx,dz,slope:Math.hypot(dx,dz),
  uneven:Math.abs(l+h-2*y)+Math.abs(a+b-2*y)}
}

function plant(height,x,z,hip,stride,clearance,grip){
 let best,score=Infinity
 const base=height(0,z-hip.z)
 for(const [u,v] of probes){
  const p=patch(height,x+u,z+v)
  const length=Math.hypot(p.x-hip.x,base+clearance-.27-p.y,
    Math.abs(hip.offset+v)+stride*stance/2)
  const scale=.18/Math.hypot(1,p.slope)
  const ax=p.x-hip.x-p.dx*scale,az=Math.abs(hip.offset+v-p.dz*scale)
  const near=Math.hypot(ax,Math.max(0,az-stride*stance/2))
  const far=Math.hypot(ax,az+stride*stance/2)
  const strokePenalty=18*(Math.max(0,1.57-near)+Math.max(0,far-2.4))
  const cost=strokePenalty+Math.hypot(u,v)+.32*p.slope+1.3*p.uneven+
    .48*Math.max(0,p.slope-grip)+4*Math.max(0,length-2.4)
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

export function support(legs,poses,body,terrain,travel,cycle,stride,period,mode,settings){
 const frame=z=>terrain.route?.(z)??{x:0,z,c:1,s:0,yaw:0}
 const here=frame(travel)
 function sample(f,x,z){
  return terrain(f.x+f.c*x+f.s*z,f.z+f.c*z-f.s*x)
 }
 const height=(x,z)=>sample(here,x,z)
 const {grip=.65,mass=840,bias=0}=settings
 const radius=[2.50,2.49,2.49,2.64][mode]
 const lift=[.28,.34,.16,.22][mode]
 const clearance=[1.25,1.23,.88,1.22][mode]
 const weight=mass*1.62
 const phase=cycle%1
 const transfer=smooth(Math.min(1,(phase%.5)/(stance-.5)))
 const even=phase<.5?transfer:1-transfer
 const motion=cycle*Math.PI*2
 let shift=.021*Math.cos(motion)-bias*.08
 let comX=shift+bias,comZ=.09
 for(let i=0;i<6;i++){
  const {direction,mount}=legs[i],pose=poses[i]
  const t=(phase+(i%2)*.5)%1
  const reach=radius*((i===1||i===4)?1.04:1)
  const x=direction.x*reach
  const z=direction.z*reach
  const hip={x:mount.x,z,offset:z-mount.z}
  // The target is chosen in its own mid-stance frame, then transformed
  // into today's chassis axes. A turn never drags a planted tread.
  function anchor(mid){
   const f=frame(mid)
   const p=plant((u,v)=>sample(f,u,v),x,z,hip,stride,clearance,grip)
   const dx=f.x-here.x+f.c*p.x+f.s*p.z
   const dz=mid-travel+f.c*p.z-f.s*p.x
   const c=here.c*f.c+here.s*f.s,s=here.c*f.s-here.s*f.c
   return {x:here.c*dx-here.s*dz,z:here.s*dx+here.c*dz,
     dx:c*p.dx+s*p.dz,dz:c*p.dz-s*p.dx,y:p.y,slope:p.slope}
  }
  const mid=travel+stride*(stance/2-t)
  const p=anchor(mid)
  // A vertical reaction needs shear/normal = tan(slope). Integrate the
  // excess downhill acceleration from touchdown, bounded by ankle travel.
  const excess=Math.max(0,p.slope-grip)
  const slip=Math.min(.14,.5*1.62*excess/(1+p.slope*p.slope)*(period*Math.min(t,stance))**2)
  const scale=slip/Math.max(.0001,p.slope)
  let px=p.x-p.dx*scale,pz=p.z-p.dz*scale
  const swing=clamp((t-stance)/(1-stance),0,1)
  const arc=Math.sin(Math.PI*swing)**2
  let y=height(px,pz)
  if(swing>0){
   const q=anchor(mid+stride)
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
  pose.foot.set(px,y,pz)
  pose.yaw=frame(mid).yaw-here.yaw+(frame(mid+stride).yaw-frame(mid).yaw)*smooth(swing)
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
 shift=comX-bias
 reactions(poses,0,comX,comZ,weight*even)
 reactions(poses,1,comX,comZ,weight*(1-even))
 let base=0,slopeX=0,slopeZ=0,peak=0,sliding=0
 for(const p of poses){
  const share=p.load/weight
  // Series compliance lowers the loaded side. Fit tilt from the contact
  // heights, not the noisy surface normals under individual shoes.
  const y=p.foot.y-p.load/6900
  base+=share*y
  slopeX+=share*(p.foot.x-comX)*y
  slopeZ+=share*(p.foot.z-comZ)*y
  peak=Math.max(peak,p.load)
  if(p.sliding && p.load>0)sliding++
 }
 body.position.set(shift,base+clearance+.065-.028*Math.cos(2*motion),0)
 body.rotation.set(clamp(-slopeZ*.22,-.19,.19)+.009*Math.sin(2*motion),
    .009*Math.sin(motion),clamp(slopeX*.22,-.19,.19)+.016*Math.cos(motion),'YXZ')
 return {peak,sliding,comX,comZ,poses,here}
}
