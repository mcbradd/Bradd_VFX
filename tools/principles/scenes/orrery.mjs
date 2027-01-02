import {dialWear, orbit, orreryState} from '../../../studies/principles/orrery.mjs'

const difference = (a, b) => Math.hypot(...a.map((v,i) => v-b[i]))
const {start, tangent} = orbit
const normal = [
  start[1]*tangent[2]-start[2]*tangent[1],
  start[2]*tangent[0]-start[0]*tangent[2],
  start[0]*tangent[1]-start[1]*tangent[0]
]
const radius = Math.hypot(...start)
const vector = state => [...state.center, ...state.slope, state.flare, state.sparks, state.wave[1]]

export function measure() {
  const samples = Array.from({length: 1501}, (_, i) => orreryState(i/100, .5, 10))
  const tap = Array.from({length: 101}, (_, i) => orreryState(2, .5, i/100))
  const peak = (sequence,key) => {
    const values = sequence.map(state => state[key])
    return values.indexOf(Math.max(...values))/100
  }
  const first = orreryState(3.4, .5, .24)
  const wear = dialWear.slice()
  orreryState(8.2, .75, .42)
  const edgeA = orreryState(11.25, 0, 10)
  const edgeB = orreryState(3.75, 1, 10)
  const pick = (point, depth) => point.map((v,i) => v - depth * first.slope[i])
  const rear = pick([.4,.8], 0)
  const front = pick([.4+first.slope[0]*1.7,.8+first.slope[1]*1.7], 1.7)
  return {
    contact: {
      radius_error: Math.max(...samples.map(({center}) => Math.abs(Math.hypot(...center) - radius))),
      plane_error: Math.max(...samples.map(({center}) => Math.abs(center.reduce((s,v,i) => s+v*normal[i],0))/Math.hypot(...normal)))
    },
    lighting: {sweep: edgeB.slope[0] - edgeA.slope[0], ray_error: difference(rear,front)},
    effects: {
      spark_lag: peak(samples,'sparks')-peak(samples,'flare'),
      tap_lag: peak(tap,'sparks')-peak(tap,'flare'),
      front_travel: tap[74].wave[0]-tap[24].wave[0],
      reversal: Math.max(0,...tap.slice(1).map((state,i) => tap[i].wave[0]-state.wave[0])),
      seam_error: difference(vector(samples[0]), vector(samples.at(-1))),
      seek_error: difference(vector(first), vector(orreryState(3.4, .5, .24)))
    },
    detail: {
      wear_span: Math.max(...wear)-Math.min(...wear),
      wear_drift: difference(wear, dialWear)
    }
  }
}
