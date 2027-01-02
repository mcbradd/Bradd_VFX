// The shoulder pass is measured in 24 Hz exposures. Evaluate the integral
// directly so a reverse seek returns the same parcel positions.
function ramp(t,duration){
  if(t<=0)return 0
  if(t>=duration)return t-.5*duration
  const u=t/duration
  return t*u*u*(1-.5*u)
}

export function impulse(f){
  return ramp(f-55.4,4.6)-ramp(f-64,12)
}

export function currentSpeed(f){
  return Math.max(0,impulse(f+.5)-impulse(f-.5))
}

// The free hand folds after the shoulder takes the load. The distal joints
// move farther than the knuckles, with a slight delay between fingers.
export function fingerLoad(f,digit){
  const load=currentSpeed(f-2.6-.36*digit)
  return .24*load
}

// Three smaller grains follow each parent parcel. The spread grows through
// the crest and unwinds as the water loses momentum. Keep identity stable.
export function sediment(station,index,f,speed){
  const phase=station.spin+index*2.399963
  const age=f-station.delay-55.4
  const spread=.044+.013*index+.011*Math.min(12,Math.max(0,age))
  const angle=phase+.13*age
  const radius=station.size*(.39+.09*index+.06*Math.sin(phase))*speed
  return {
    x:spread*Math.cos(angle),
    y:spread*Math.sin(angle),
    z:-spread*(.6+.25*index),
    radius
  }
}

// The same density profile controls the CPU measurement and the beam shader.
const falloff=.58
const scatter=.28
export function scatteringGain(density,distanceSquared){
  return 1+scatter*density*Math.exp(-falloff*distanceSquared)
}
export const scatterGLSL=`
uniform vec4 fxSilt;
float shoulderScatter(vec3 point){
  vec3 delta=point-fxSilt.xyz;
  return 1.+${scatter}*fxSilt.w*exp(-${falloff}*dot(delta,delta));
}
`
