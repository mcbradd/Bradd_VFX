import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

// Run from any directory. All checks read the published bytes and the
// animation, independently of the solver's in-memory diagnostics.
const asset = name => new URL('../../../studies/ashfall/' + name, import.meta.url)
const scene = JSON.parse(execFileSync(process.execPath, [
  fileURLToPath(new URL('boundaries.mjs', import.meta.url))
], {maxBuffer: 4 * 1024 * 1024}))
const {frames, names, normal, lab, panePoint} = scene
const index = name => names.indexOf(name)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const delta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const shifted = (p, dir, amount) => [0, 1, 2].map(i => p[i] + dir[i] * amount)
const magnitude = v => Math.hypot(v[0], v[1], v[2])
const mean = xs => xs.reduce((sum, x) => sum + x, 0) / xs.length
const round = x => Number(x.toFixed(4))
const up = [0, -1, 0]
const across = [.31, 0, .951]
const fps = 24
const motion = (f, id) => delta(frames[f][id], frames[f - 1][id]).map(x => x * fps)

// Differentiate the encoded velocities, without the solver's ghost cells.
// The local grid averages 2x2x2 fine cells after taking curl. Its stored
// spin therefore need not equal the curl of the coarser velocity field.
function derivatives(field, first, nx, ny, nz, step) {
  const dx = 4, dy = dx * nx, dz = dy * ny
  let divergence = 0, discrepancy = 0, peakError = 0, cells = 0
  for (let z = 1; z < nz - 1; z++) {
    for (let y = 1; y < ny - 1; y++) {
      for (let x = 1; x < nx - 1; x++) {
        const k = first + z * dz + y * dy + x * dx
        const diff = (stride, axis) => (field[k + stride + axis] - field[k - stride + axis]) / (2 * step)
        const div = diff(dx, 0) + diff(dy, 1) + diff(dz, 2)
        const curl = Math.hypot(diff(dy, 2) - diff(dz, 1),
          diff(dz, 0) - diff(dx, 2), diff(dx, 1) - diff(dy, 0))
        const error = Math.abs(curl - field[k + 3])
        divergence += div * div
        discrepancy += error
        peakError = Math.max(peakError, error)
        cells++
      }
    }
  }
  return {divergenceRms: Math.sqrt(divergence / cells), curlDifference: discrepancy / cells, peakError}
}

function decode(file, dimensions, bounds) {
  const bytes = readFileSync(file)
  const [nx, ny, nz, count] = [0, 4, 8, 12].map(i => bytes.readUInt32LE(i))
  const [x, y, z, step] = [16, 20, 24, 28].map(i => bytes.readFloatLE(i))
  assert.deepEqual([nx, ny, nz, count], dimensions)
  const interval = (frames.length - 1) / (count - 1)
  assert.ok([x, y, z, step].every((v, i) => Math.abs(v - bounds[i]) < 1e-6))
  const frameSize = nx * ny * nz * 4
  assert.equal(bytes.length, 32 + frameSize * count)
  const field = new Float32Array(frameSize * count)
  const stats = []
  let clipped = 0
  for (let t = 0; t < count; t++) {
    const first = t * frameSize
    let speed = 0, curl = 0, peak = 0, windX = 0
    for (let k = first; k < first + frameSize; k += 4) {
      for (let axis = 0; axis < 3; axis++) {
        const value = bytes[32 + k + axis]
        assert.notEqual(value, 0, 'Invalid reserved velocity byte')
        if (value === 1 || value === 255) clipped++
        const v = (value - 128) / 127
        field[k + axis] = 6 * v * Math.abs(v)
      }
      field[k + 3] = bytes[35 + k] * 12 / 255
      const s = Math.hypot(field[k], field[k + 1], field[k + 2])
      windX += field[k]
      speed += s
      peak = Math.max(peak, s)
      curl += field[k + 3]
    }
    const cells = nx * ny * nz
    assert.ok(speed > 0 && curl > 0, 'Empty field at frame ' + t * interval)
    const gradient = derivatives(field, first, nx, ny, nz, step)
    stats.push({frame: interval * t, speed: speed / cells, peak, curl: curl / cells,
      windX: windX / cells, ...gradient})
  }
  const avg = key => round(mean(stats.map(row => row[key])))
  const summary = {
    frames: count, dimensions: [nx, ny, nz], step: round(step),
    speed: avg('speed'), peak: round(Math.max(...stats.map(row => row.peak))),
    curl: avg('curl'), windX: avg('windX'), clippedFraction: clipped / (field.length * .75),
    divergenceRms: avg('divergenceRms'), curlDifference: avg('curlDifference'),
    peakCurlDifference: round(Math.max(...stats.map(row => row.peakError)))
  }
  assert.ok(summary.windX < 0, 'East wind must have negative X velocity')
  const origin = [x, y, z]
  const size = [nx, ny, nz]
  function inside(p) {
    return p.every((v, axis) => v >= origin[axis] + step / 2 &&
      v <= origin[axis] + (size[axis] - .5) * step)
  }

  // Match the renderer: a trilinear lookup in RGBA8 precedes decoding.
  // Time interpolation happens in physical units, across two bricks.
  // The cache has one sample per interval, X varying fastest.
  function at(p, frame) {
    assert.ok(frame >= 0 && frame < frames.length)
    const grid = p.map((v, axis) => Math.max(0, Math.min(size[axis] - 1,
      (v - origin[axis]) / step - .5)))
    const t = frame / interval
    const base = grid.map(Math.floor)
    const frac = grid.map((v, axis) => v - base[axis])
    const strides = [4, nx * 4, nx * ny * 4]
    const start = 32 + dot(base, strides)
    const result = [0, 0, 0, 0]
    for (const key of [Math.floor(t), Math.floor(t) + 1]) {
      const weightT = 1 - Math.abs(t - key)
      if (!weightT) continue
      const encoded = [0, 0, 0, 0]
      for (let corner = 0; corner < 8; corner++) {
        let offset = start + key * frameSize, weight = 1
        for (let axis = 0; axis < 3; axis++) {
          if (corner & (1 << axis)) {
            offset += strides[axis]
            weight *= frac[axis]
          } else weight *= 1 - frac[axis]
        }
        if (!weight) continue
        for (let c = 0; c < 4; c++) encoded[c] += weight * bytes[offset + c]
      }
      for (let c = 0; c < 3; c++) {
        const v = (encoded[c] - 128) / 127
        result[c] += weightT * 6 * v * Math.abs(v)
      }
      result[3] += weightT * encoded[3] * 12 / 255
    }
    return result
  }
  // A texel centre and exact frame must reproduce the encoded sample.
  for (let t = 0; t < count; t++) {
    const ijk = [t % nx, t % ny, t % nz]
    const p = origin.map((o, i) => o + step * (ijk[i] + .5))
    const offset = t * frameSize + 4 * (ijk[0] + nx * (ijk[1] + ny * ijk[2]))
    const v = at(p, t * interval)
    for (let c = 0; c < 4; c++) assert.ok(Math.abs(v[c] - field[offset + c]) < 1e-6)
  }
  return {at, inside, summary, stats, step, origin, size, interval}
}

function seekTest(field) {
  let seed = 1729
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const samples = Array.from({length: 256}, () => ({
    p: field.origin.map((o, i) => o + field.step * (.5 + random() * (field.size[i] - 1))),
    frame: random() * (frames.length - 1)
  }))
  const values = samples.map(({p, frame}) => field.at(p, frame))
  for (let i = samples.length - 1; i >= 0; i--) {
    const {p, frame} = samples[i]
    assert.deepEqual(field.at(p, frame), values[i])
    const start = field.interval * Math.floor(frame / field.interval)
    const a = field.at(p, start), b = field.at(p, start + field.interval)
    for (let c = 0; c < 4; c++) {
      assert.ok(Math.abs(values[i][c] - (a[c] + (b[c] - a[c]) * (frame - start) / field.interval)) < 1e-10)
    }
  }
  return samples.length
}

function solid(p, frame) {
  if (p[1] >= 0) return true
  const q = delta(p, [-1.28, 0, -.94])
  const inRange = (value, key) => value >= lab[key][0] && value <= lab[key][1]
  if (inRange(dot(q, across), 'u') && inRange(dot(q, normal), 'v') && inRange(p[1], 'y')) return true
  return frames[frame].some(sphere => sphere[3] > 0 && magnitude(delta(p, sphere)) < sphere[3])
}

// Compare the same positions during motion and at quiet times on either
// side. Weight the projection by the actual body speed, not by frame count.
function coupling(field, name) {
  const id = index(name)
  const active = [], quiet = [], speed = []
  for (let f = 1; f < frames.length; f++) {
    const v = motion(f, id)
    if (magnitude(v) < .2) continue
    const p = frames[f][id].slice(0, 3)
    const controls = [f - fps, f + fps].filter(t => t >= 1 && t < frames.length && !solid(p, t))
    if (!field.inside(p) || !controls.length) continue
    speed.push(dot(v, v))
    active.push(dot(v, field.at(p, f)))
    quiet.push(mean(controls.map(t => dot(v, field.at(p, t)))))
  }
  assert.ok(speed.length > 0, 'Missing movement for ' + name)
  return {samples: speed.length, moving: round(mean(active) / mean(speed)),
    quiet: round(mean(quiet) / mean(speed))}
}

// Compare the incident wind with flow immediately outside the windward
// wall. The tangential component is measured independently of the normal.
function wall(field) {
  const near = [], far = [], tangent = []
  for (let f = 0; f < frames.length; f += field.interval) {
    for (let u = -.9; u <= .45; u += .22) {
      for (let y = -2.2; y <= -.3; y += .3) {
        const base = shifted([-1.28, y, -.94], across, u)
        const a = shifted(base, normal, lab.v[1] + .5 * field.step)
        const b = shifted(base, normal, lab.v[1] + 3 * field.step)
        if (solid(a, f) || solid(b, f) || !field.inside(b)) continue
        const va = field.at(a, f), vb = field.at(b, f)
        near.push(Math.abs(dot(va, normal)))
        far.push(Math.abs(dot(vb, normal)))
        tangent.push(Math.hypot(dot(va, across), va[1]))
      }
    }
  }
  return {samples: near.length, nearNormal: round(mean(near)),
    farNormal: round(mean(far)), nearTangent: round(mean(tangent))}
}

// The boot landing is inferred directly from its path. Find a downward
// movement ending in contact with the ground and compare upward drift
// at the same location before, during and after the footfall.
function footfalls(field, name) {
  const id = index(name)
  const result = []
  for (let f = 2; f < frames.length - fps; f++) {
    const boot = frames[f][id]
    if (boot[1] + boot[3] < -.045 || motion(f, id)[1] <= .12) continue
    if (result.length && f - result.at(-1).frame <= 10) continue
    const probes = Array.from({length: 12}, (_, i) => {
      const angle = i * Math.PI / 6
      const direction = [Math.cos(angle), 0, Math.sin(angle)]
      const center = [boot[0], -field.step, boot[2]]
      return {direction, point: shifted(center, direction, field.step)}
    }).filter(({point}) => !solid(point, f) && field.inside(point))
    assert.ok(probes.length > 0, 'No air around boot')
    function flow(t) {
      const air = probes.map(({direction, point}) => {
        const v = field.at(point, t)
        return [dot(v, up), dot(v, direction), v[3]]
      })
      return [0, 1, 2].map(i => round(mean(air.map(v => v[i]))))
    }
    // Each triplet is upward speed, radial speed and curl magnitude.
    // Compare against the apex of this descent. A fixed half-second
    // look-back can sample the previous footfall on the same side.
    let apex = f
    while (apex > 1 && motion(apex, id)[1] > 0) apex--
    assert.ok(apex < f && boot[1] > frames[apex][id][1], 'Missing boot descent')
    result.push({frame: f, apex, before: flow(apex), during: flow(f),
      after: flow(f + 2), settled: flow(f + fps)})
  }
  return result
}

// Measure slipstream relative to the same world locations in still air.
// Separate the return flow to either side from the core of the wake.
function wake(field) {
  const rock = index('rock')
  const along = [], controls = [], spin = [], quietSpin = [], sides = []
  for (let f = 112; f < 181; f++) {
    const center = frames[f][rock]
    const v = motion(f, rock)
    const dir = v.map(x => x / magnitude(v))
    const point = shifted(center, dir, -.5)
    if (!field.inside(point)) continue
    const before = field.at(point, f - fps)
    const after = field.at(point, f + fps)
    const now = field.at(point, f)
    const lateral = [dir[2], 0, -dir[0]]
    const pair = [-1, 1].map(sign => shifted(point, lateral, sign * 1.3))
    if (!pair.every(p => field.inside(p))) continue
    along.push(dot(now, dir))
    controls.push((dot(before, dir) + dot(after, dir)) / 2)
    spin.push(now[3])
    quietSpin.push((before[3] + after[3]) / 2)
    sides.push(mean(pair.map(p => dot(field.at(p, f), dir))))
  }
  assert.ok(along.length > 0, 'No flight samples in field')
  return {samples: along.length, along: round(mean(along)), offAxis: round(mean(sides)),
    control: round(mean(controls)), curl: round(mean(spin)), controlCurl: round(mean(quietSpin))}
}

function strike(field) {
  const point = shifted(panePoint, normal, .48)
  const drift = f => round(dot(field.at(point, f), normal))
  return {before: drift(176), at: drift(181), after: drift(182), settled: drift(205)}
}

const local = decode(asset('ash.bin'), [20, 15, 22, 181], [-2.25, -3.375, -3, .225])
const distant = decode(asset('weather.bin'), [24, 13, 30, 91], [-5.4, -7.8, -4.8, .6])
// The outer grid stores the direct centred curl. A half-step in the
// signed square-root code contributes at most 6/127 m/s on each face.
const curlTolerance = 2 * Math.sqrt(3) * 6 / (127 * distant.step) + 6 / 255
assert.ok(distant.summary.peakCurlDifference < curlTolerance, 'Distant spin disagrees with velocity')
const result = {
  local: local.summary,
  distant: distant.summary,
  reverseSeeks: [seekTest(local), seekTest(distant)],
  coupling: Object.fromEntries(['head', 'Lhand', 'Rhand'].map(name => [name, coupling(local, name)])),
  boots: {left: footfalls(local, 'Lboot'), right: footfalls(local, 'Rboot')},
  wall: wall(local),
  localWake: wake(local),
  distantWake: wake(distant),
  strike: strike(local)
}
for (const [name, response] of Object.entries(result.coupling)) {
  assert.ok(response.moving > response.quiet, name + ' motion has no measurable effect')
}
assert.ok(result.wall.nearNormal < result.wall.farNormal, 'Missing wall deflection')
for (const wake of [result.localWake, result.distantWake]) {
  assert.ok(wake.along > wake.control && wake.curl > wake.controlCurl, 'Missing slipstream')
}
assert.ok(result.strike.before < 0 && result.strike.after > 0, 'Expected an outward pulse at impact')
for (const side of Object.values(result.boots)) {
  assert.ok(side.length && side.every(step => step.during[2] > step.before[2]), 'Missing footfall response')
}
if (process.argv.includes('--frames')) result.frames = {local: local.stats, distant: distant.stats}
console.log(JSON.stringify(result, null, 2))
