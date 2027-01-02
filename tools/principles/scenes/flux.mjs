import {readFileSync} from 'node:fs'
import {fluxGain, fluxState, surfaceGrain, trailDelay} from '../../../studies/principles/flux.mjs'

export function measure() {
  // Detect detached shader paths even when the standalone model still passes.
  const renderer = readFileSync(new URL('../../../studies/flux.js', import.meta.url), 'utf8')
  for (const call of [
    '${fluxWave}',
    '${fluxGlass}',
    'gl.uniform4fv(knot.impulse,fluxState(tap?time-strike:-1,origin));',
    'vec2 response=travellingPulse(dist,lag/.544);',
    'float illumination=impact+wakeGain*wake;',
    'float transmission=dust?1.-age:mesh?1.:strandGain;',
    'float groove=glassGroove(u,ribbon.x);'
  ]) {
    if (!renderer.includes(call)) throw Error(`flux renderer missing ${call}`)
  }
  const origin = 0.94
  const start = fluxGain(0, origin, origin)
  const travel = fluxState(1, origin)[2]
  const meeting = fluxGain(0.5 / travel, origin, origin - 0.5)
  const trail = trailDelay(0.8, 0.65, 0.9, 0.55)
  const arrival = 0.8 - trail
  const point = origin + fluxState(arrival, origin)[2]
  const earlier = fluxGain(0.8, origin, point, trail)
  const later = fluxGain(1.7, origin, point, trail)
  if (later[0] >= earlier[0]) throw Error("Pulse failed to leave the sampled strand")
  const replay = fluxGain(0.8, origin, point, trail)
  const samples = Array.from({length: 96}, (_, i) => i * Math.PI / 48)
  const fine = samples.map(angle => surfaceGrain(0.75, angle, 0.25))
  const coarse = samples.map(angle => surfaceGrain(0.75, angle, 3))
  const seam = samples.flatMap(angle => {
    const value = surfaceGrain(0.75, angle, 0.25)
    return [
      Math.abs(value - surfaceGrain(0.75 + 2 * Math.PI, angle, 0.25)),
      Math.abs(value - surfaceGrain(0.75, angle + 2 * Math.PI, 0.25))
    ]
  })
  // Use both directions of the closed path and the corresponding trail age.
  const mirrored = fluxGain(0.8, origin, 2 * origin - point, trail)
  const sampleTime = fluxState(0.8, origin)[2] - fluxState(arrival, origin)[2]
  return {
    lighting: {
      peak_gain: start[0],
      strand_gain: start[1],
      wake_gain: fluxGain(0.4, origin, origin + 0.4 * travel - 1.35 / 56)[2]
    },
    effects: {
      turns_per_second: travel,
      meeting_gain: Math.max(...meeting),
      trail_lag: sampleTime / travel,
      precontact_gain: Math.max(...fluxGain(0.2, origin, point, trail)),
      seek_error: Math.max(...replay.map((value, i) =>
        Math.max(Math.abs(value - earlier[i]), Math.abs(value - mirrored[i]))))
    },
    detail: {
      seam_error: Math.max(...seam),
      grain_range: Math.max(...fine) - Math.min(...fine),
      coarse_contrast: Math.max(...coarse) - Math.min(...coarse)
    }
  }
}
