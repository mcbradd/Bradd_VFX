const TAU = 2 * Math.PI
const duration = 15
const start = [.48, .28, .073]
const length = Math.hypot(...start)
const cross = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a]
const unit = v => v.map(n => n / Math.hypot(...v))
const across = unit([-.28, .48, 0])
const forward = unit(cross(start, across))
// The authored components are rounded. Keep the satellite at a fixed radius.
const tangent = unit(across.map((x,i) => .66144*x + .75*forward[i])).map(n => n*length)

export const orbit = {start, tangent}
const gaussian = (time, center, width) => Math.exp(-(((time-center)/width)**2))
function pulse(age, delay, width) {
  const onset = Math.min(1, Math.max(0, (age-delay)/.12))
  return onset*onset*(3-2*onset)*gaussian(age, delay+.14, width)
}

// A single shutter sample drives the satellite, the projection through the
// stained glass, the flare and the later response of already airborne sparks.
export function orreryState(seconds, steering, age) {
  const time = ((seconds % duration) + duration) % duration
  const phase = TAU * time / duration
  const angle = phase - .8 * Math.sin(.5 * phase)**2
  const center = start.map((x,i) => x*Math.cos(angle) + tangent[i]*Math.sin(angle))
  const slope = [.57 + .046*Math.sin(phase) + .35*(steering-.5), -.37 + .042*Math.cos(phase)]
  const flare = Math.max(gaussian(time, 7.5, .69), pulse(age, 0, .66))
  const sparks = Math.max(gaussian(time, 7.71, .53), pulse(age, .21, .57))
  // The crest travels outwards. Fade the pressure front before the next
  // cycle and keep the crest fixed at its outer limit during the decay.
  const elapsed = age >= .14 && age < 1.14 ? age-.14 : time-7.5
  const travel = Math.max(0, Math.min(1, elapsed))
  const front = .035 + .49 * travel
  const strength = Math.sin(Math.PI * travel) ** 2 * Math.exp(-1.8 * travel)
  return {center, slope, flare, sparks, wave: [front, strength]}
}

// The annulus beneath the raised scale is polished by repeated handling.
// The samples are fixed to the lathe's local radius, including during orbit.
export const dialWear = Float32Array.from({length: 32}, (_, index) => {
  const radius = .85 + .16 * index / 31
  const track = Math.min(Math.abs(radius-.879), Math.abs(radius-.959))
  return .095 * Math.exp(-((track/.018)**2))
})
