// All times are seconds within the rainy cut. Distances use the film's world coordinates.
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const gravity = 9.81
const sprayDuration = .2

export function barkDetail(x, z) {
  // A fixed grain pattern in log space keeps the damp patches stable in orbit.
  const grain = .5 + .5 * Math.sin(6.8 * x + 3.7 * z + .8 * Math.sin(z * 13))
  return { radius: .075 + .052 * grain, retention: .43 + .24 * grain }
}

export function rainImpact(time, index, strength, surface) {
  const detail = barkDetail(surface.x, surface.z)
  const amount = Math.max(0, Math.min(2, strength))
  const period = 1.12 + .23 * (index % 3)
  const phase = (time + index * .379 + .11) % period
  const age = phase < 0 ? phase + period : phase
  const flight = .43
  const remaining = period - age
  const falling = remaining <= flight
  const offset = falling ? remaining : 0
  const speed = 3.8 + .25 * (index % 4)
  const height = speed * offset - .5 * gravity * offset * offset
  const wetness = Math.min(1, amount) * Math.exp(-age / detail.retention)
  const spray = amount * (1 - smooth(age / sprayDuration))
  const bounce = Math.max(0, age * (sprayDuration - age)) * gravity * .5
  return {
    x: surface.x + .048 * height,
    y: surface.y + height,
    z: surface.z,
    falling, wetness, spray, bounce, age,
    radius: detail.radius * (.56 + .44 * smooth(age / .24))
  }
}

export function barkLight(wetness, facing) {
  return .30 * wetness * smooth((facing - .18) / .72)
}

// The approaching berry draws the two feelers forward. Rotate about each
// existing attachment point, so the neck and its sockets stay registered.
export function followFruit(frame, root, tip, fruit) {
  const look = smooth((frame - 165) / 43) * (1 - smooth((frame - 220) / 17))
  const axis = tip.map((v, i) => v - root[i])
  const length = Math.hypot(...axis)
  const aim = fruit.map((v, i) => v - root[i])
  const distance = Math.hypot(...aim)
  const bend = .22 * look / Math.max(.001, distance)
  const direction = axis.map((v, i) => v + aim[i] * bend * length)
  const scale = length / Math.hypot(...direction)
  const end = direction.map((v, i) => root[i] + v * scale)
  const center = end.map((v, i) => (v + root[i]) * .5)
  return { end, center, look }
}
