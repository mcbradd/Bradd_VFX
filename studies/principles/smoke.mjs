// The seam shard and the impact on the wet floor share this ballistic path.
export function floorImpact(origin, velocity, delay, clearance = 0) {
 const g = 9.81
 const flight = (velocity.y + Math.sqrt(velocity.y ** 2 + 2 * g * (origin.y - clearance))) / g
 return {
  flight, time: delay + flight,
  x: origin.x + velocity.x * flight,
  z: origin.z + velocity.z * flight,
  height: origin.y + velocity.y * flight - .5 * g * flight ** 2 - clearance
 }
}

// The forward relief valve releases at 1.53 s. After shutoff, the
// remaining film evaporates from the warm, exposed slab.
export function valveFilm(t, gain, variant) {
 if (variant >= 2 || t <= 1.53) return 0
 const wetting = 1 - Math.exp(-1.14 * (t - 1.53))
 const drying = Math.exp(-.42 * Math.max(0, t - 7.244))
 return Math.min(1, gain) * wetting * drying
}

// Light reflected through the lower vapor depends on the amount of
// water on the slab and the hearth output at the current exposure.
export function valveReturn(film, heat) {
 return .15 * film * Math.min(1.4, heat)
}

export function slideDistance(elapsed) {
 return .88 * (1 - Math.exp(-3.2 * Math.max(0, elapsed))) / 3.2
}

// Compute the displacement from the release clock, including on reverse seeks.
export function floorWake(impact, {blast, gain, pulse, variant}) {
 const age = blast - impact.time
 const active = age > 0 && (variant === 0 || variant === 3)
 const energy = active ? Math.min(1, gain) * (1 - Math.exp(-age * 55)) * Math.exp(-age * 5.6) : 0
 const radius = 2.1 * Math.max(0, age)
 const width = .032 + .025 * Math.min(.5, Math.max(0, age))
 const trailing = .32
 const light = energy * pulse * .62
 return {x: impact.x, z: impact.z, radius, width, energy, trailing, light}
}
