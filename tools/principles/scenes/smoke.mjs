import {floorImpact, floorWake, slideDistance, valveFilm, valveReturn} from '../../../studies/principles/smoke.mjs'

// The first low shard takes this path in the eruption take.
const origin = {x: 1.337, y: .988, z: 1.682}
const velocity = {x: 4.474, y: 1.738, z: 5.333}
const impact = floorImpact(origin, velocity, .012)
const second = floorImpact({x: 1.088, y: 1.123, z: 2.159}, {x: 1.241, y: 2.084, z: 3.821}, .044, .33 * .065)

export function measure() {
 const sample = (age, options = {}) => floorWake(impact, {
  blast: impact.time + age, variant: 0, gain: 1, pulse: .31, ...options
 })
 const crest = sample(.2)
 const lit = sample(.06)
 const travel = slideDistance(.25) * Math.hypot(velocity.x, velocity.z)
 const initial = sample(.11)
 sample(.45)
 sample(-.3)
 const replay = sample(.11)
 return {
  water: {
   radius_after_200ms_m: crest.radius,
   residual_energy_after_450ms: sample(.45).energy,
   precontact_energy: sample(-.001).energy,
   valve_film_at_6s: valveFilm(6, 1, 0),
   valve_film_at_13s: valveFilm(13, 1, 0),
   valve_film_before_open: valveFilm(1.52, 1, 0)
  },
  contact: {
   landing_height_error_m: Math.abs(impact.height),
   landing_time_s: impact.time,
   second_landing_s: second.time,
   skid_travel_m: travel
  },
  lighting: {
   lit_return: lit.light,
   steam_return: valveReturn(valveFilm(6, 1, 0), 1),
   cold_valve_return: valveReturn(valveFilm(6, 1, 1), 0),
   unlit_return: sample(.06, {pulse: 0}).light,
   screened_fraction: sample(.06, {pulse: .1}).light / lit.light
  },
  effects: {
   repeat_error: Math.max(...Object.keys(initial).map(key => Math.abs(initial[key] - replay[key]))),
   isolated_energy: Math.max(sample(.2, {variant: 1}).energy, sample(.2, {variant: 2}).energy),
   zero_gain_energy: sample(.1, {gain: 0}).energy,
   dry_firebox_film: valveFilm(6, 1, 2)
  },
  detail: {crest_width_m: crest.width, trailing_strength: crest.trailing}
 }
}
