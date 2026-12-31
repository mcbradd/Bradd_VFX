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
  [23,.067,-.002,-.023,-.011,0],[29,.085,.006,-.068,.006,-.004],
  [34,.096,.011,-.068,.019,-.005],[41,.11,.004,-.044,.035,-.005],
  [50,.15,-.008,.007,.047,-.004],[57,.167,-.013,.046,.042,-.001],
  [67,.178,-.015,.098,.026,.007],[74,.199,.001,.134,.012,.017],
  [83,.23,.027,.199,-.003,.028],[91,.208,.029,.221,-.006,.028],
  [101,.1,.017,.058,-.001,.021],[108,0,0,0,0,0]]
// Pick up the rising clast, then track its descent into the glass.
// As above, lab metres followed by yaw and pitch in radians.
const flightKeys=[
  [111,0,0,0,0,0],[116,-.003,.002,0,-.003,-.001],[122,-.004,.005,0,-.006,-.004],
  [129,-.006,-.003,0,-.009,.008],[134,-.006,-.007,0,-.008,.007],[140,-.004,-.008,0,-.004,.014],
  [146,-.003,-.006,0,-.005,.006],[152,-.01,-.004,-.014,-.012,-.001],[156,-.017,0,-.022,-.012,-.01],
  [161,-.014,.001,-.021,.001,.003],[166,-.049,.022,-.028,0,-.005],[170,-.08,.009,-.035,0,-.002],
  [173,-.105,.028,-.043,0,0],[175,-.117,.065,-.06,0,0],[178,-.102,.142,-.068,0,0],
  [180,-.064,.147,-.038,0,0],[183,-.051,.141,-.018,0,0],[187,-.028,.085,-.005,0,0],
  [192,0,0,0,0,0]]
function lensOffset(f,keys){
  const i=Math.max(1,keys.findIndex(row=>row[0]>=f))
  const a=keys[i-1],b=keys[i],dt=b[0]-a[0]
  const u=(f-a[0])/dt
  const pre=keys[Math.max(0,i-2)]
  const post=keys[Math.min(i+1,keys.length-1)]
  return [1,2,3,4,5].map(k=>{
    const v0=pre===a&&a[0]>0?0:(b[k]-pre[k])/(b[0]-pre[0])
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
  [77,-36,40,-14],[85,-27,40,1],[94,2,32,7],[102,33,35,-23],
  [108,17,26,-51],[111,-17,27,-105],[116,-52,38,-166],[121,-57,43,-157],
  [130,-5,21,-66],[135,-9,25,-119],[141,-59,94,-238],[148,-79,140,-331],
  [154,-93,203,-385],[160,-84,228,-433],[165,-69,196,-463],[170,-56,135,-381],
  [174,-52,94,-170],[178,-43,58,7],[183,14,31,19],[188,5,5,-17],
  [197,-6,3,-21],[211,-2,2,0],[224,0,0,0],[256,0,0,0],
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
  const correction=s.frame<108?lensOffset(s.frame,approachKeys):null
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
  // Start backing away after the basalt separates. Return to the
  // broken pane as the astronaut turns to inspect the damage.
  const landing=smooth(188,205,s.frame)*(1-smooth(228,243,s.frame))
  const hold=smooth(170,181,s.frame)*(1-smooth(185,193,s.frame))
  s.anchor[0]+=.009*hold
  s.anchor[1]+=.014*hold
  s.anchor[2]+=.038*hold
  s.yaw=Math.atan2(Math.sin(s.yaw),Math.cos(s.yaw))
  const yaw=s.yaw
  const tilt=Math.max(-.207,Math.min(1.18,s.pitch))
  const k=smooth(.024,.48,Math.hypot(yaw,s.pitch))
  // Only the camera can move between the shot and the orbit.
  const aim=s.frame>111&&s.frame<192?lensOffset(s.frame,flightKeys):null
  if(aim)for(let i=0;i<3;i++)s.anchor[i]+=(1-k)*aim[i]
  s.inspect=1
  const target=[root[0]-.035,-1.105,root[2]]
  const focus=s.anchor.map((v,i)=>mix(i===2?s.pivot:0,target[i]+v,k))
  focus[1]+=landing*smooth(.04,.24,Math.abs(yaw))*(1-smooth(.3,.65,Math.abs(yaw)))*mix(.14,.34,1-smooth(-.35,-.12,yaw))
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
  const lift=.024*smooth(60,111,f)+.163*smooth(113,150,f)-.086*smooth(155,194,f)
    +.008*smooth(151,174,f)-.009*smooth(175,189,f)
  s.pitch=Math.max(-.207,pitch-lift*(1-smooth(0,.52,Math.hypot(yaw,tilt))))
  // The river banks rise behind the operator. Ease the lowest orbit up
  // as the lens crosses the valley, leaving the tracked camera untouched.
  s.pitch-=.024*hold*(1-k)
  const bank=smooth(1.28,1.98,Math.abs(yaw))
  // Looking up at the sill from the far side of the pools would
  // otherwise drag the orbit eye below the basalt at low pitch.
  s.pitch=Math.max(s.pitch,mix(-.207+.055*landing,-.015,bank))
  if(correction){
    s.yaw+=(1-k)*(correction[3]+mix(.158,.140,release)*seat)
    s.pitch+=(1-k)*(correction[4]-mix(.024,.012,release)*seat)
  }
  if(aim){
    s.yaw+=(1-k)*aim[3]
    s.pitch+=(1-k)*aim[4]
  }
  // Pan gently back to the far seal as the dust clears.
  s.yaw-=.003*smooth(222,249,s.frame)*(1-k)
  s.focus=focus
  s.distance=distance
  if(landing>0){
    // Lower the eye as the camera pulls back to include both
    // touchdowns below the glass, with a slow sideways drift while
    // the smaller mass hangs on. Both ramps end at zero speed.
    const t=landing*(1-k)
    const drift=smooth(197,234,f)-.5
    const turn=0.021,angle=0.168
    const range=4.12,depth=range*Math.cos(angle)
    // Express the desired eye in the same lab coordinates as the
    // lab window, then blend out the move as the viewer takes control.
    const eyeX=0.14-.044*drift,height=1.52-.076*drift
    const back=5.05+.109*drift
    s.anchor[0]=mix(s.anchor[0],focus[0]+Math.sin(turn)*depth-eyeX,t)
    s.anchor[1]=mix(s.anchor[1],focus[1]-Math.sin(angle)*range+height,t)
    s.anchor[2]=mix(s.anchor[2],focus[2]-depth+back,t)
    s.distance=mix(distance,range,t)
    s.yaw+=turn*t
    s.pitch+=t*(angle+lift)
  }
  return s
}
