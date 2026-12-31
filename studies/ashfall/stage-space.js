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
  const a=step(40,71,-.75,-.82,-.405,-.49)
  const b=step(24,54,-.63,-1.26,-.332,-.85)
  const l=f<74?a:step(74,100,-.405,-.49,-.43,.025)
  const r=f<55?b:step(55,86,-.332,-.85,-.03,-.025)
  const reach=smooth(24,101,f)
  return {l,r,root:[mix(-.666,-.23,reach),-1.02,mix(-1.07,0,reach)]}
}
// Lens track for the window installation and the walk back. Offsets
// are metres in the lab frame, then yaw and pitch in radians. The last
// key rejoins the trajectory before the first eruption.
const approachKeys=[
  [0,.114,-.008,-.034,-.016,.001],[14,.084,-.012,-.025,-.016,.001],
  [23,.067,-.002,-.023,-.011,0],[34,.088,.014,-.063,.009,-.003],
  [50,.148,-.007,0,.019,.002],[67,.173,-.02,.081,.011,.009],
  [83,.237,-.009,.164,-.007,.02],[91,.208,-.004,.209,-.013,.016],
  [101,.096,-.001,.07,-.003,.01],[108,0,0,0,0,0]]
function approachOffset(f){
  const i=Math.max(1,approachKeys.findIndex(row=>row[0]>=f))
  const a=approachKeys[i-1],b=approachKeys[i],dt=b[0]-a[0]
  const u=(f-a[0])/dt
  const pre=approachKeys[Math.max(0,i-2)]
  const post=approachKeys[Math.min(i+1,approachKeys.length-1)]
  return [1,2,3,4,5].map(k=>{
    const v0=(b[k]-pre[k])/(b[0]-pre[0])
    const v1=post===b?0:(post[k]-a[k])/(post[0]-a[0])
    return mix(a[k],b[k],u*u*(3-2*u))+dt*u*(1-u)*((1-u)*v0-u*v1)
  })
}
// Fine truck, boom and dolly in millimetres. The forward move
// during the arc follows the sightline to the incoming clast, keeping
// its bearing stable as the camera approaches the window.
const lensTravel=[
  [0,-11,8,0],[9,-12,2,0],[21,-10,-9,0],[29,-2,-10,0],
  [39,18,0,0],[48,10,-6,0],[58,6,0,0],[68,-10,30,-6],
  [77,-36,40,-14],[85,-27,40,1],[94,2,32,7],[102,25,28,-9],
  [108,4,15,-18],[111,-25,13,-65],[116,-53,26,-129],[121,-59,39,-143],
  [130,-13,18,-49],[135,-25,35,-86],[141,-61,96,-218],[148,-72,146,-305],
  [154,-75,208,-358],[160,-55,232,-392],[165,-23,189,-412],[170,13,118,-336],
  [174,25,47,-182],[178,0,1,0],[183,11,0,19],[188,9,5,9],
  [197,-2,3,0],[211,-2,2,0],[224,0,0,0],[256,0,0,0],
  [314,0,0,0],[344,0,0,0],[360,0,0,0]]
function travel(f){
  const i=Math.max(1,lensTravel.findIndex(row=>row[0]>=f))
  const a=lensTravel[i-1], b=lensTravel[i], span=b[0]-a[0]
  const pre=lensTravel[Math.max(0,i-2)], post=lensTravel[Math.min(i+1,lensTravel.length-1)]
  const t=(f-a[0])/span
  return [1,2,3].map(k=>{
    const u=(b[k]-pre[k])/(b[0]-pre[0])
    const v=(post[k]-a[k])/(post[0]-a[0])
    return .001*(mix(a[k],b[k],t*t*(3-2*t))+span*t*(1-t)*((1-t)*u-t*v))
  })
}
export function stageSpace(s,p){
  const {root,l,r}=blocking(s.frame)
  s.boots=[l[0],l[2],r[0],r[2]]
  const near=1-smooth(32,103,s.frame)
  const d=Math.min(4.54,Math.max(1.55,178/p[6]))+.088*near
  s.anchor=[(p[9]-640)*d/1152-root[0],(p[10]-352)*d/1152-root[1]+.048*near,d-root[2]]
  // Pan and boom corrections in the shared lab frame, in metres.
  const cue=[[0,-.015,.002],[20,-.022,0],[34,-.054,0],[57,-.033,.009],[68,.004,.019],[77,.016,-.024],
    [90,-.004,-.054],[106,-.004,-.097],[133,-.012,-.067],[157,.027,-.088],
    [181,.085,.037]]
  const j=Math.max(1,cue.findIndex(c=>c[0]>=Math.min(181,s.frame)))
  const a0=cue[j-1],a1=cue[j],swing=smooth(a0[0],a1[0],s.frame)
  for(let i=0;i<2;i++)s.anchor[i]+=mix(a0[i+1],a1[i+1],swing)
  // Ease back with the retreating boots. The boom follows the vent
  // until the descending rock pulls the operator back into the shot.
  s.anchor[2]+=.234*smooth(38,77,s.frame)*(1-smooth(91,110,s.frame))
  s.anchor[1]-=.147*smooth(124,150,s.frame)*(1-smooth(164,180,s.frame))
  // Settle on the broken lab window after the strike. Following the hips
  // past the end of the dolly made the stationary wall rise on the bow.
  if(s.frame>181){
    const settle=[
      [181,.274,1.946,3.633],[188,.304,1.905,3.773],[195,.308,1.862,3.809],
      [208,.311,1.832,3.814],[225,.2885,1.84,3.817],[240,.274,1.846,3.817],
      [260,.266,1.8505,3.818],[280,.260,1.855,3.818],[300,.254,1.858,3.819],
      [320,.25,1.856,3.818],[347,.251,1.850,3.818],[360,.252,1.850,3.818]]
    const k=settle.findIndex(row=>row[0]>=s.frame)
    const a=settle[k-1],b=settle[k]
    const u=(s.frame-a[0])/(b[0]-a[0])
    const pre=settle[Math.max(0,k-2)],post=settle[Math.min(k+1,settle.length-1)]
    for(let i=1;i<4;i++){
      const v0=(b[i]-pre[i])/(b[0]-pre[0])
      const v1=(post[i]-a[i])/(post[0]-a[0])
      s.anchor[i-1]=mix(a[i],b[i],u*u*(3-2*u))+(b[0]-a[0])*u*(1-u)*((1-u)*v0-u*v1)
    }
  }
  const correction=s.frame<108?approachOffset(s.frame):null
  if(correction)for(let i=0;i<3;i++)s.anchor[i]+=correction[i]
  // Truck along the window reveal and turn back toward the far jamb.
  // Keep a single lens and rigid architecture from the hold into the orbit.
  const seat=1-smooth(16,59,s.frame)
  // Keep the bracing hand framed through the hold, then start the
  // lateral move with the far hand as it comes away from the glass.
  const release=smooth(11,20,s.frame)
  s.anchor[0]+=mix(.041,.023,release)*seat
  s.anchor[1]+=mix(.013,.016,release)*seat
  s.anchor[2]-=.025*seat
  const move=travel(s.frame)
  for(let i=0;i<3;i++)s.anchor[i]+=move[i]
  // Hold the impact until the basalt separates. Ease back for the
  // skid, then lift the framing as the astronaut checks the damage.
  const landing=smooth(186,203,s.frame)*(1-smooth(219,235,s.frame))
  s.anchor[1]-=.99*landing
  s.anchor[2]+=.79*landing
  const hold=smooth(170,181,s.frame)*(1-smooth(185,193,s.frame))
  s.anchor[0]+=.009*hold-.018*landing
  s.anchor[1]+=.014*hold
  s.anchor[2]+=.038*hold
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
  // Tilt up around the operator as the projectile climbs. Resume the
  // normal turntable bounds as soon as the viewer moves off the shot.
  const f=s.frame
  const lift=.024*smooth(60,111,f)+.162*smooth(113,150,f)-.089*smooth(155,194,f)
  s.pitch=Math.max(-.207,pitch-lift*(1-smooth(0,.52,Math.hypot(yaw,tilt))))
  // The river banks rise behind the operator. Ease the lowest orbit up
  // as the lens crosses the valley, leaving the tracked camera untouched.
  s.pitch-=(.014*hold+.012*landing)*(1-k)
  const bank=smooth(1.28,1.98,Math.abs(yaw))
  s.pitch=Math.max(s.pitch,mix(-.207,-.015,bank))
  if(correction){
    s.yaw+=(1-k)*(correction[3]+mix(.158,.140,release)*seat)
    s.pitch+=(1-k)*(correction[4]-mix(.024,.012,release)*seat)
  }
  s.focus=focus
  s.distance=distance
  return s
}
