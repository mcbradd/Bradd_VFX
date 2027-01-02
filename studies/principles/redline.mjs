// The pressure field and airborne droplets sample the same moving tread.
// A spinning wheel can throw water even when the chassis is stationary.
export const filmLifetime = .85
export const filmClock = 16
export const shoulderScale = [1.6, 1.25]
export const treadWidth = [.149, .165]
export const patchDepth = .112

export function filmActivity({load, tread, scrub}) {
  const speed = Math.hypot(tread, .72 * scrub)
  return Math.max(0, load) / (Math.max(0, load) + 850) * speed / (speed + 2.6)
}

export function contactMark(pose, tire, wheel, rig) {
  const front = wheel < 2
  const lateral = (wheel % 2 ? -1 : 1) * (front ? rig.halfTrack : rig.rearHalfTrack)
  const length = front ? rig.halfBase : -rig.halfBase
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw)
  const angle = pose.yaw + (front ? pose.wheelSteer[wheel] : 0)
  const activity = filmActivity(tire)
  return [
    pose.car[0] + c * lateral + s * length,
    pose.car[2] - s * lateral + c * length,
    Math.cos(angle), -Math.sin(angle),
    pose.shotTime, activity
  ]
}

// Encode the end of a local recovery interval in the second channel. MAX
// merging preserves the longest remaining impulse at overlapping contacts.
export function recoveryClock(time, activity, support) {
  return activity > 0 && support > 0
    ? (time + filmLifetime * activity * support) / filmClock
    : 0
}

const smooth = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x-a)/(b-a)))
  return u*u*(3-2*u)
}
export function filmStamp(mark, lateral, longitudinal) {
  const x2 = lateral*lateral, z2 = longitudinal*longitudinal
  const pressure = 1-smooth(.34, 1, x2*x2+z2*z2)
  const support = 1-smooth(.72, 1.55, x2+z2)
  return [pressure, recoveryClock(mark[4], mark[5], support)]
}

export function surfaceReturn([pressure, recovery], time, amount, grain) {
  const active = Math.min(1, Math.max(0, (recovery*filmClock-time)/filmLifetime))
  const film = active * Math.min(1, Math.max(0, amount))
  const crest = 4*pressure*(1-pressure)
  return 1 + film*(.85*crest*(1+.65*grain)-.32*pressure)
}

export function sprayGain(activity, amount) {
  return 1 + .30*activity*Math.min(1, Math.max(0, amount))
}

// Distances in the stamp are expressed in tread half-widths and patch
// half-lengths. The core clears mud and the outer band stores wet recovery.
export const stampGLSL = `
vec2 wetStamp(vec2 treadPoint, vec2 contactState){
 // Preserve the rounded rectangular pressure footprint under the tread.
 vec2 d=treadPoint*treadPoint;
 float pressure=1.-smoothstep(.34,1.,dot(d,d));
 float support=1.-smoothstep(.72,1.55,d.x+d.y);
 float recovery=contactState.y>0.&&support>0.
   ?(contactState.x+${filmLifetime}*contactState.y*support)/${filmClock}.:0.;
 return vec2(pressure,recovery);
}
`

export const filmGLSL = `
vec2 tireSurface(vec2 stamped,float timeNow,float rain,float grain){
 float remaining=clamp((stamped.g*${filmClock}.-timeNow)/${filmLifetime},0.,1.);
 float film=remaining*clamp(rain,0.,1.);
 float crest=4.*stamped.r*(1.-stamped.r);
 float gain=1.+film*(.85*crest*(1.+.65*grain)-.32*stamped.r);
 return vec2(gain,film*crest);
}
`

export const sprayGLSL = `
float sprayGain(float activity,float rain){
 return 1.+.30*activity*clamp(rain,0.,1.);
}
`
