// Everything on the set is in metres. The hatch and the actor share the
// same floor transform. Positive Y points down, the film lens along +Z.
export const mix=(a,b,t)=>a+(b-a)*t
export function smooth(a,b,x){
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
export function blocking(f){
  // The near foot steps away first, then the trailing boot catches up.
  const step=(a,b,x0,z0,x,z)=>{
    const k=smooth(a,b,f)
    return [mix(x0,x,k),-.074*Math.sin(Math.PI*k),mix(z0,z,k)]
  }
  const a=step(40,71,-.75,-.82,-.24,-.49)
  const b=step(24,54,-.63,-1.26,-.17,-.85)
  const l=f<74?a:step(74,100,-.24,-.49,-.20,.025)
  const r=f<55?b:step(55,86,-.17,-.85,.20,-.025)
  const reach=smooth(24,101,f)
  return {l,r,root:[mix(-.666,0,reach),-1.02,mix(-1.07,0,reach)]}
}
export function stageSpace(s,p){
  const {root,l,r}=blocking(s.frame)
  s.boots=[l[0],l[2],r[0],r[2]]
  const d=Math.min(4.54,Math.max(1.55,178/p[6]))
  s.anchor=[(p[9]-640)*d/1152-root[0],(p[10]-352)*d/1152-root[1],d-root[2]]
  s.yaw=Math.atan2(Math.sin(s.yaw),Math.cos(s.yaw))
  const yaw=s.yaw
  const tilt=Math.max(-.207,Math.min(1.18,s.pitch))
  const k=smooth(.024,.48,Math.hypot(yaw,s.pitch))
  // Only the camera can move between the shot and the orbit.
  s.inspect=1
  const target=[root[0]-.035,-1.105,root[2]]
  const focus=s.anchor.map((v,i)=>mix(i===2?s.pivot:0,target[i]+v,k))
  const distance=mix(s.pivot,4.12,k)
  // The lab's pressure wall intersects a leftward orbit. Use the
  // elevation to its roof on the camera ray as a continuous lower bound.
  // At the end of the wall ease back towards the operator's pitch.
  const dx=Math.sin(yaw),dz=-Math.cos(yaw)
  const x=focus[0]-s.anchor[0]+1.28, z=focus[2]-s.anchor[2]+.94
  const u=.31*x+.951*z, v=.951*x-.31*z
  const dv=.951*dx-.31*dz
  const a=-yaw
  const approach=.5*(Math.hypot(.14,dv)-dv)
  const roof=Math.atan2(1.76*approach,Math.max(.33,v-.16))
  const leave=mix(2.76,2.05,smooth(.12,1.1,u))
  const rise=smooth(.12,.47,a)*(1-smooth(leave-.25,Math.min(3.13,leave+.52),a))
  const pitch=mix(tilt,Math.max(tilt,roof),rise)
  s.pitch=pitch
  s.focus=focus
  s.distance=distance
  return s
}
