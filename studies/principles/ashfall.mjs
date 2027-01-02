// All lengths are in lab metres. Time is the absolute 24 fps exposure.
function smooth(start, end, value) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

function sole(y, radius) {
  // The tracked feet use positive Y down. A raised sole stops displacing ash.
  const load = 1 - smooth(.001, .024, -y)
  return [load, radius + .011 * load]
}

function coneLight(frame, release, peak, rate) {
  const rise = smooth(release, release + 5, frame)
  return rise * Math.exp(-rate * Math.abs(frame - peak))
}

export function ashfallResponse(frame, leftY, rightY, energy = .65) {
  // Both sides of the light transport share the vent's source intensity.
  const ventLight = .54 + .72 * Math.min(1, Math.max(0, energy))
  const strength = .46 + .56 * ventLight
  const eruption = strength * (
    coneLight(frame, 111, 127, .071) + coneLight(frame, 331, 344, .085)
  )
  const age = frame - 181
  const heat = age < 0 ? 0 : Math.exp(-.18 * age) * (1 - smooth(19, 23, age))
  return {
    soles: [...sole(leftY, .142), ...sole(rightY, .154)],
    ventLight,
    eruption,
    heat,
    // Use the same finite area for every receiver. Units are squared metres.
    impactLight: [heat * ventLight, .29]
  }
}
