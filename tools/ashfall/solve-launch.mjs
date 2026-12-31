// node tools/ashfall/solve-launch.mjs [--check]
// Solve without importing flight-world.js: its contact guard rejects a stale
// launch. Copy the printed vector into that module, then run with --check.
import assert from 'node:assert/strict'

// Lab metres, seconds, positive Y down. Target the sphere centre, one
// radius out from the fracture on the rigid glazing.
const origin = [5.9119, -2.9279, 10.5634]
const pane = [-1.28 - .176 * .31, -1.597, -.94 - .176 * .951]
const normal = [.951, 0, -.31].map(x => x / Math.hypot(.951, .31))
const drag = .04, gravity = 2.7, radius = .163
const impact = pane.map((x, i) => x + radius * normal[i])
const delta = (a, b) => a.map((x, i) => x - b[i])
const distance = (a, b) => Math.hypot(...delta(a, b))
const [dx, dy, dz] = delta(impact, origin)
const range = Math.hypot(dx, dz)
const xyz = (horizontal, vertical) => [horizontal * dx / range, vertical, horizontal * dz / range]
const fps = 24, frames = 181 - 111, duration = frames / fps
const steps = frames * 6

// Gravity and isotropic quadratic drag keep the entire flight in the
// vertical plane through the endpoints. Integrate [range, drop, u, v].
function rate([, , u, v]) {
  const k = drag * Math.hypot(u, v)
  return [u, v, -k * u, gravity - k * v]
}
function advance(state, dt) {
  const stage = (k, h) => rate(state.map((x, i) => x + k[i] * h))
  const a = rate(state), b = stage(a, dt / 2), c = stage(b, dt / 2), d = stage(c, dt)
  return state.map((x, i) => x + dt / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]))
}
function miss(u, v) {
  let s = [0, 0, u, v]
  for (let i = 0; i < steps; i++) s = advance(s, duration / steps)
  return [s[0] - range, s[1] - dy]
}

// Newton shooting from the vacuum trajectory. Central differences give
// the two columns of the endpoint Jacobian in seconds.
function solve() {
  let u = range / duration, v = dy / duration - gravity * duration / 2
  const h = 1e-5
  for (let i = 0; i < 12; i++) {
    const [x, y] = miss(u, v)
    if (Math.hypot(x, y) < 1e-13) return xyz(u, v)
    const [a, c] = delta(miss(u + h, v), miss(u - h, v)).map(n => n / (2 * h))
    const [b, d] = delta(miss(u, v + h), miss(u, v - h)).map(n => n / (2 * h))
    const det = a * d - b * c
    assert.ok(Math.abs(det) > 1e-12, 'Singular launch Jacobian')
    u -= (d * x - b * y) / det
    v -= (a * y - c * x) / det
  }
  throw Error('Launch failed to converge')
}

assert.ok(process.argv.length === 2 || (process.argv.length === 3 && process.argv[2] === '--check'),
  'Usage: node tools/ashfall/solve-launch.mjs [--check]')
const launch = solve().map(n => Number(n.toFixed(11)))
console.log('const launch = [' + launch.join(',') + '];')
const u0 = Math.hypot(launch[0], launch[2]), v0 = launch[1]
const missM = Math.hypot(...miss(u0, v0))
assert.ok(missM < 1e-10, 'Rounded launch misses the pane')

// Integrate at four times the bake rate, including three interior samples
// per Hermite span. Check the incoming endpoint before the rebound branch.
const runtime = process.argv[2] === '--check' ? await import('../../studies/ashfall/flight-world.js') : null
const count = 4 * steps, zero = [0, 0, 0]
let s = [0, 0, u0, v0], maxErrorM = 0
if (runtime) {
  assert.equal(runtime.drag, drag)
  assert.equal(runtime.gravity, gravity)
  assert.equal(runtime.radius, radius)
  assert.ok(distance(runtime.impactPoint, impact) < 1e-12, 'Impact target changed')
}
for (let i = 0; i < count; i++) {
  if (runtime) {
    const frame = 111 + frames * i / count
    const expected = xyz(s[0], s[1]).map((x, j) => x + origin[j])
    const error = distance(runtime.flightPoint(zero, frame), expected)
    assert.ok(error < 1e-8, 'Flight mismatch at frame ' + frame + ': ' + error + ' m')
    maxErrorM = Math.max(maxErrorM, error)
  }
  s = advance(s, duration / count)
}
const refinedMissM = Math.hypot(s[0] - range, s[1] - dy)
assert.ok(refinedMissM < 1e-8, 'Refined trajectory misses the pane')
if (runtime) assert.ok(distance(runtime.flightPoint(zero, 181), impact) < 1e-10, 'Rebound discontinuity')

// Independent velocity check. For q = v/u, dq/dt = g/u and
// d(1/u²)/dq = 2*drag/g * sqrt(1+q²). No time stepping in this identity.
const integral = q => q * Math.hypot(1, q) + Math.asinh(q)
const invariant = (u, v) => 1 / (u * u) - drag / gravity * integral(v / u)
const invariantError = Math.abs(invariant(u0, v0) - invariant(s[2], s[3]))
assert.ok(invariantError < 1e-11, 'Velocity violates the quadratic drag integral')
const incoming = xyz(s[2], s[3])
const normalSpeed = incoming.reduce((sum, x, i) => sum + x * normal[i], 0)
assert.ok(normalSpeed < 0, 'Rock must approach the outer face')
const tangent = delta(incoming, normal.map(x => x * normalSpeed))
console.log({
  launchSpeedMps: Math.hypot(...launch), impactSpeedMps: Math.hypot(...incoming),
  incomingMps: incoming, normalMps: normalSpeed, paneTangentMps: tangent,
  missM, refinedMissM, invariantError,
  ...(runtime && {preImpactSamples: count, maxErrorM})
})
