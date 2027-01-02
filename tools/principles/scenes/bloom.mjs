import {bloomState, dewResponse} from '../../../studies/principles/bloom.mjs'

export function measure() {
  const samples = Array.from({length: 301}, (_, i) => dewResponse(i / 100))
  const peak = Math.max(...samples)
  const early = bloomState(.5, .15)
  const late = bloomState(.5, .65)
  const first = bloomState(0, .16)
  const opposite = bloomState(.5, .16)
  bloomState(.75, 1.7)
  const repeat = bloomState(0, .16)
  const unitError = state => Math.abs(Math.hypot(...state.light) - 1)
  return {
    water: {
      peak_slope: peak,
      rest_slope: Math.abs(samples.at(-1)),
      film_travel: late.film[0] - early.film[0],
      film_rest: bloomState(.5, 3).film[1]
    },
    lighting: {
      key_span: Math.hypot(...first.light.map((x, i) => x - opposite.light[i])),
      unit_error: Math.max(unitError(first), unitError(opposite))
    },
    effects: {
      onset: Math.abs(dewResponse(-.01)) + Math.abs(samples[0]),
      time_to_peak: samples.indexOf(peak) / 100,
      seek_error: Math.abs(first.recoil - repeat.recoil)
    },
    detail: {
      phase_span: Math.max(...first.ribs) - Math.min(...first.ribs),
      phase_drift: Math.max(...first.ribs.map((x, i) => Math.abs(x - opposite.ribs[i])))
    }
  }
}
