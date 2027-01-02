// The tap travels in turns along the closed centreline. A pulse disperses
// before the antipode and earlier trail samples retain their own local time.
const speed = 0.265
const attenuationStart = 0.31
const attenuationEnd = 0.5
const trailWidth = 0.34
const strandGain = 0.18
const wakeGain = 0.21
const frequency = 23
const grainAverage = 0.2255859375

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function fluxState(age, origin) {
  const travel = speed * age
  const gain = age < 0 ? 0 : 1 - smoothstep(attenuationStart, attenuationEnd, travel)
  return [origin, age, travel, gain]
}

export function trailDelay(age, trail, hero, seed) {
  return age * (0.01 + trailWidth * trail) * (0.075 + hero * 1.18) *
    (0.43 + 0.94 * seed) / 0.544
}

export function fluxGain(age, origin, position, delay = 0) {
  const [, , travel, gain] = fluxState(age - delay, origin)
  const distance = Math.abs(position - origin - Math.round(position - origin))
  const ripple = (distance - travel) * 56
  const impact = gain * Math.exp(-ripple * ripple)
  const wake = gain * Math.exp(-Math.abs(ripple + 1.35) * 0.43) *
    (1 - smoothstep(-1, 0.5, ripple))
  return [impact, strandGain * impact, wakeGain * wake]
}

export function surfaceGrain(turn, angle, footprint) {
  const grain = frequency * angle + 1.24 * Math.sin(turn * 4) + 2 * Math.sin(angle * 3 + turn)
  const line = (0.5 + 0.5 * Math.cos(grain)) ** 6
  return line + (grainAverage - line) * smoothstep(0.5, 2.8, footprint)
}

export const fluxWave = `
uniform vec4 impulse;
vec2 travellingPulse(float distance, float delay) {
  float elapsed = impulse.y - delay;
  if (elapsed < 0.) return vec2(0.);
  float travel = impulse.z - delay * ${speed};
  float gain = delay == 0. ? impulse.w :
    1. - smoothstep(${attenuationStart}, ${attenuationEnd}, travel);
  float ripple = (distance - travel) * 56.;
  float impact = exp(-ripple * ripple);
  float wake = exp(-abs(ripple + 1.35) * .43) * (1. - smoothstep(-1., .5, ripple));
  return gain * vec2(impact, wake);
}
const float strandGain = ${strandGain};
const float wakeGain = ${wakeGain};
const float trailWidth = ${trailWidth};
`

export const fluxGlass = `
float glassGroove(float turn, float angle) {
  float grain = ${frequency.toFixed(1)} * angle + 1.24 * sin(turn * 4.) + 2. * sin(angle * 3. + turn);
  float line = pow(.5 + .5 * cos(grain), 6.);
  return mix(line, ${grainAverage}, smoothstep(.5, 2.8, fwidth(grain)));
}
`
