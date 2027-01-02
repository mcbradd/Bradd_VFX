import {burner, coalHeat, rimHeat, spark} from '../../../studies/principles/fire.mjs'

export function measure() {
 const flame = burner(2.4, 1, 0)
 const wind = burner(2.4, 1, 2)
 const gas = burner(2.4, 1, 1)
 const smolder = burner(2.4, 1, 3)
 const a = spark(flame, 0, .8)
 const b = spark(wind, 0, .8)
 const samples = Array.from({length: 96}, (_, i) => spark(flame, i, 0))
 const embers = Array.from({length: 110}, (_, i) => {
  const radius = .409 * Math.sqrt(i / 110)
  return coalHeat(smolder, Math.cos(i * 2.4) * radius, Math.sin(i * 2.4) * radius)
 })
 const pulses = Array.from({length: 360}, (_, i) => burner(i / 20, 1, 0))
 const range = key => Math.max(...pulses.map(s => s[key])) - Math.min(...pulses.map(s => s[key]))
 const replay = (time, mode) => spark(burner(time, 1, mode), 17, .45)
 const difference = (p, q) => Math.max(...Object.keys(p).map(key => Math.abs(p[key] - q[key])))
 const start = replay(0, 2)
 const reference = replay(2.4, 2)
 replay(13, 3)
 replay(1, 0)
 return {
  lighting: {
   flame_to_smolder_ratio: flame.key / smolder.key,
   bounce_fraction: flame.bounce / flame.key,
   rim_variation_ratio: range('stored') / range('pulse'),
   gas_blue_to_red: (gas.color & 255) / (gas.color >> 16)
  },
  effects: {
   wind_displacement_m: b.x - a.x,
   max_birth_radius_m: Math.max(...samples.map(s => Math.hypot(s.x, s.z))),
   gas_spark_size: spark(gas, 2, .3).size,
   loop_error: difference(start, replay(18, 2)),
   seek_error: difference(reference, replay(2.4, 2))
  },
  detail: {
   coal_variation: Math.max(...embers) - Math.min(...embers),
   gas_coal_glow: coalHeat(gas, .1, .2),
   rim_falloff: 1 - rimHeat(flame, .12) / rimHeat(flame, 0)
  }
 }
}
