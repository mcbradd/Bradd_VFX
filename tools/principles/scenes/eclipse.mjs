import {readFileSync} from 'node:fs'
import {eclipseArc, eclipseState} from '../../../studies/principles/eclipse.mjs'

export function measure() {
  // Detect detached shader paths even when the standalone model still passes.
  const renderer = readFileSync(new URL('../../../studies/eclipse.js', import.meta.url), 'utf8')
  for (const call of [
    '${eclipseGas}',
    'flare=eclipseState(age,',
    'gl.uniform4fv(uniforms.flareState,flare)',
    'float knot=flareField(a,r,fieldData.x);',
    'gas*=1.+.3*flareState.z*knot;',
    'flareState.w*scattered',
    'c+=emission*light'
  ]) {
    if (!renderer.includes(call)) throw Error(`eclipse renderer missing ${call}`)
  }
  const launch = 2.8
  const before = eclipseState(-0.1, launch)
  const start = eclipseState(0, launch)
  const middle = eclipseState(1.1, launch)
  const end = eclipseState(2.3, launch)
  const firstStep = eclipseState(0.1, launch)[1] - start[1]
  const lastStep = end[1] - eclipseState(2.05, launch)[1]
  const replay = eclipseState(1.1, launch)
  return {
    lighting: {
      halo_fraction: start[3] / start[2],
      peak_emission: start[2],
      inactive_light: Math.max(before[2], before[3], end[3])
    },
    effects: {
      radial_travel: start[0] - end[0],
      inner_speed_ratio: lastStep / firstStep,
      recovery: end[2],
      seek_error: Math.max(...replay.map((value, i) => Math.abs(value - middle[i])))
    },
    detail: {
      wake_asymmetry: eclipseArc(-0.55) - eclipseArc(0.55),
      seam_error: Math.max(...[-0.55, 0, 0.55].map(angle =>
        Math.abs(eclipseArc(angle) - eclipseArc(angle + 2 * Math.PI))))
    }
  }
}
