const TAU = 2 * Math.PI

// The impulse follows the petal deflection. Damping keeps the contact line
// fixed while the liquid's surface normal swings past its resting angle.
export function dewResponse(age) {
  const t = Math.max(0, age)
  return .32 * Math.sin(7.6 * t) * Math.exp(-2.45 * t)
}

export function bloomLight(steering) {
  const angle = TAU * steering - 2
  const scale = 1 / Math.hypot(1, .61)
  return [Math.cos(angle) * scale, Math.sin(angle) * scale, .61 * scale]
}

// Bind the fine striae to the golden-angle index of the flower, and vary
// their alignment within one petal so each vein passes under the same cap.
export function petalPhase(index) {
  return 1.43 * Math.sin(index * 2.39996323)
}

const ribs = Float32Array.from({length: 56}, (_, index) => petalPhase(index))

export function bloomState(steering, age) {
  const travel = Math.min(1, Math.max(0, age / .9))
  return {
    film: [.13 + .85 * travel, Math.sin(Math.PI * travel)**2],
    light: bloomLight(steering),
    recoil: dewResponse(age),
    ribs
  }
}
