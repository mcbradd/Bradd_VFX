// Quay coordinates are in the boat's world units. Every motion is sampled
// from the presentation clock so an orbit or a backward seek cannot alter it.
export const deckHeight = .582
export const plankPitch = .134
export function plankWidth(index) {
  return .13 + .0027 * Math.sin(index * 2.37 + .41)
}

export function lanternPositions(shot) {
  return [
    shot === 2 ? [-.977, 1.672, .476] : [-.958, 1.655, .493],
    [.97, 1.65, .50], [-1.075, 1.73, -1.433], [1.076, 1.73, -1.433]
  ]
}

// A short gust passes the awning during the night call. The common fuel
// response drives the shaded glass, light sources, wet wood and water.
export function lanternOutput(shot, time) {
  const gust = Math.exp(-((time - 2.3) ** 2) / .34)
  const flicker = .42 * Math.sin(4.9 * time) + .24 * Math.sin(8.2 * time + .6)
  return 1 + (shot === 1 ? .13 : .06) * (flicker - .76 * gust)
}

export function swimmingFish(shot, time) {
  const day = shot === 0
  const p = time / 5
  const x = day ? -1.49 - .37 * Math.sin(p * Math.PI) : -1.59 - .09 * Math.sin(time * 1.7)
  const z = day ? .77 + 1.23 * p : 1.13 + .17 * Math.sin(time)
  const dx = day ? -.37 * Math.PI / 5 * Math.cos(p * Math.PI) : -.153 * Math.cos(time * 1.7)
  const dz = day ? 1.23 / 5 : .17 * Math.cos(time)
  const yaw = Math.atan2(dx, dz) + .14 * Math.sin(time * 4)
  const scale = day ? 1.18 : 1
  const width = .12 + .52 * Math.hypot(dx, dz)
  // The center of the tail fin is 0.239 units behind the fish pivot.
  return {x, z, yaw, scale, width, tailX:x - .239 * scale * Math.sin(yaw),
    tailZ:z - .239 * scale * Math.cos(yaw)}
}

export function rainState(time, period, offset, length) {
  const phase = (time / period + offset) % 1
  const age = phase * period
  const height = (1 - phase) * 3.6
  const halfLength = length * .5 / Math.hypot(.18, 1, .16)
  const travel = height + halfLength
  const spray = age < .25 ? Math.max(0, age * 1.45 - 5.8 * age * age) : 0
  const decay = Math.max(0, Math.min(1, (.25 - age) / .075))
  return {age, spray, ring:(.014 + .275 * age) * decay,
    x:.18 * travel, y:travel, z:.16 * travel}
}

function interpolate(keys, frame) {
  if (frame <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) {
    const [end, next] = keys[i]
    if (frame > end) continue
    const [start, value] = keys[i - 1]
    const t = (frame - start) / (end - start)
    return value + (next - value) * t * t * (3 - 2 * t)
  }
  return keys.at(-1)[1]
}

const progress = [[0,0],[20,.02],[39,.48],[62,1],[79,1]]
const turns = [[0,-1.34],[14,-1.43],[27,-2.6],[39,-3.17],[55,-2.33],[79,-2.28]]
const settling = [[0,.04],[13,.28],[27,.90],[40,1],[79,1]]

export function kittenPose(frame) {
  const p = interpolate(progress, frame)
  const sit = interpolate(settling, frame)
  const yaw = interpolate(turns, frame)
  return {x:.05 + .07 * p, z:1.31 - .40 * p, yaw, sit}
}

function footAnchor(frame, x, z) {
  const pose = kittenPose(frame)
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw)
  const localZ = z + pose.sit * (z < 0 ? .044 : -.018)
  return {x:pose.x + x * c + localZ * s, z:pose.z - x * s + localZ * c}
}

export function kittenStep(frame, x, z) {
  // Two diagonal pairs alternate six-frame holds and six-frame transfers.
  // Sample an absolute world anchor at the middle of each planted interval.
  const stagger = x * z < 0 ? 6 : 0
  const start = 12 * Math.floor((frame - stagger) / 12) + stagger
  const first = footAnchor(Math.max(0, start + 3), x, z)
  const u = Math.max(0, (frame - start - 6) / 6)
  const blend = u * u * (3 - 2 * u)
  const next = footAnchor(start + 15, x, z)
  const worldX = first.x + (next.x - first.x) * blend
  const worldZ = first.z + (next.z - first.z) * blend
  const lift = .021 * Math.sin(Math.PI * u) * Math.min(1, Math.hypot(
    next.x - first.x, next.z - first.z) / .035)
  const pose = kittenPose(frame)
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw)
  const dx = worldX - pose.x, dz = worldZ - pose.z
  return {x:dx * c - dz * s, z:dx * s + dz * c, lift, planted:u === 0}
}
