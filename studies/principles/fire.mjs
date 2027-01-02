// The grate, flame and embers share an 18-second clock. The thermal
// response is a low-pass approximation to the much faster gas pulse.
export function burner(time, gain, kind) {
 const phase = time * Math.PI / 9
 const pulse = 1 + .13 * Math.sin(phase * 19) + .082 * Math.sin(phase * 31)
 const stored = 1 + .065 * Math.sin(phase * 19 - .74) + .023 * Math.sin(phase * 31 - 1.08)
 const gas = kind === 1
 const smolder = kind === 3
 const wind = kind === 2 ? .78 : 0
 const key = gain * pulse * (smolder ? 1.8 : gas ? 12 : 24)
 const bounce = gain * (pulse * .72 + stored * .28) * (smolder ? .56 : gas ? 1.55 : 3.05)
 const color = gas ? 0x448fff : 0xff9034
 const rim = gain * stored * (gas ? .022 : smolder ? .16 : .085)
 return {phase, pulse, stored, key, bounce, color, rim, gas, smolder, wind, gain}
}

// The angular field is stable on the metal. The rim conducts heat down
// the outside of the shell, fading across the first few centimetres.
export function rimHeat(state, distance) {
 return state.rim * Math.exp(-Math.max(0, distance) * 15)
}

export function coalHeat(state, x, z) {
 if (state.gas) return 0
 const heat = .54 + .18 * Math.sin(23 * x + 11 * z) + .17 * Math.cos(18 * z - 4 * x)
 const ash = .62 + .38 * Math.sin(16 * x - 28 * z + 1.7)
 const draft = 1 + state.wind * x * .9
 const glow = .8 + .2 * Math.sin(state.phase * 5 + 24 * z + 11 * x)
 return state.gain * state.stored * heat * ash * draft * glow * (state.smolder ? 2.1 : .54)
}

// Evaluate a spark's age directly. It leaves the coal bed, accelerates
// with the plume, then dims as it cools. The gas jet has no solid fuel.
export function spark(state, index, age) {
 const {phase, wind, smolder, gain, gas, pulse} = state
 const angle = index * 2.4 + age * .72
 const radius = .265 + .14 * Math.cos(index * 2.65) + age * .19
 const height = age * (1.04 + .39 * Math.sin(index * 11.82) + .19 * gain) *
   (smolder ? .19 : 1) * (.75 + .25 * pulse)
 const y = height / (pulse * Math.sqrt(Math.max(.01, gain)))
 const drift = .09 * Math.sin(phase * 14 - y * 4) + wind * (1 + .154 * Math.sin(phase * 9 - y * 3))
 const side = .08 * Math.cos(phase * 11 - y * 3)
 const size = gas ? 0 : (1 - age) * (.003 + .004 * Math.sin(index * 2.48) ** 2) *
   gain * Math.min(1, age * 27) * Math.sqrt(pulse)
 return {
  x: Math.cos(angle) * radius + drift * height,
  z: Math.sin(angle) * radius + side * height,
  height, size, tilt: -Math.atan(drift)
 }
}
