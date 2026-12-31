// Collision proxies in the film's unanchored metre space, with +Y down.
// Run with Node and redirect stdout to a file or read it from a subprocess.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {anchors, names as palette} from '../../../studies/ashfall/operator-buffer.js'
import {fabrication} from '../../../studies/ashfall/habitat.js'
import {flightPoint, flightRadius, panePoint, radius} from '../../../studies/ashfall/flight-world.js'
import {runoffLights} from '../../../studies/ashfall/runoff.js'

const count = 361
const stride = palette.length * 16
const raw = readFileSync(new URL('../../../studies/ashfall/take.bin', import.meta.url))
assert.equal(raw.byteLength, count * stride * 4, 'Expected one 4x4 matrix per bone per frame')
const take = new Float32Array(raw.buffer, raw.byteOffset, count * stride)
const normal = [.951, 0, -.31].map(value => value / Math.hypot(.951, .31))

function labBounds() {
  const mesh = fabrication()
  const bounds = {u: [Infinity, -Infinity], v: [Infinity, -Infinity], y: [Infinity, -Infinity]}
  function include(range, value) {
    range[0] = Math.min(range[0], value)
    range[1] = Math.max(range[1], value)
  }
  // The mesh stores [u, height, v, material, wear, shade]. The jack shoes
  // extend into the ground, where the floor already blocks the flow.
  for (let i = 0; i < mesh.length; i += 6) {
    include(bounds.u, mesh[i])
    include(bounds.v, mesh[i + 2])
    include(bounds.y, Math.min(0, -mesh[i + 1]))
  }
  return bounds
}

// As in performer.render.point(), transform the bind-space position by
// the full skin matrix. The translation column is not the joint position.
const spheres = []
function add(name, bone, point, size) {
  const anchor = anchors[bone]
  const index = anchor?.[0] ?? palette.indexOf('mixamorig:' + bone)
  assert.ok(index >= 0 && index < palette.length, bone)
  const rest = point ?? anchor.slice(1)
  assert.equal(rest.length, 3)
  spheres.push({name, offset: 16 * index, rest, size})
}

// Approximate the outer pressure suit with overlapping spheres. The
// helmet and vest use the lighting centres in performer.js. The pack
// protrudes behind the vest, along negative Z in the bind pose.
add('head', 'head', [0, -1.775, 0], .18)
add('chest', 'chest', [0, -1.385, 0], .19)
add('torso', 'Spine1', [0, -1.207, 0], .17)
add('pack', 'chest', [0, -1.44, -.183], .127)
add('pack2', 'chest', [0, -1.29, -.183], .127)
add('pelvis', 'hips', [0, -1.02, 0], .17)

for (const side of ['L', 'R']) {
  const sign = side === 'L' ? 1 : -1
  const limb = side === 'L' ? 'Left' : 'Right'
  const arm = side + 'upper'
  const fore = side + 'fore'
  const thigh = limb + 'UpLeg'
  const shin = limb + 'Leg'
  const foot = limb + 'Foot'

  add(arm, arm, null, .095)
  add(arm + '2', arm, [.239 * sign, -1.49, 0], .108)
  add(fore, fore, null, .09)
  add(fore + '2', fore, [.369 * sign, -1.133, -.038], .093)
  add(side + 'hand', side + 'hand', null, .075)
  add(side + 'hand2', side + 'middle2', null, .055)

  // Bind positions follow the pressure-suit leg stations in movement.py.
  add(side + 'thigh', thigh, [.124 * sign, -.916, .005], .13)
  add(side + 'thigh2', thigh, [.13 * sign, -.727, .012], .117)
  add(side + 'shin', shin, [.135 * sign, -.557, .018], .12)
  add(side + 'shin2', shin, [.14 * sign, -.386, .012], .102)
  add(side + 'shin3', shin, [.145 * sign, -.209, .005], .097)
  add(side + 'boot', foot, [.145 * sign, -.09, 0], .099)
  add(side + 'boot2', foot, [.145 * sign, -.071, .141], .081)
}

function sample(frame) {
  const result = spheres.map(({offset, rest: [x, y, z], size}) => {
    const k = frame * stride + offset
    const center = [0, 1, 2].map(i =>
      take[k + i] * x + take[k + i + 4] * y + take[k + i + 8] * z + take[k + i + 12])
    return [...center, size]
  })
  result.push([...flightPoint([0, 0, 0], frame), frame < 111 ? 0 : flightRadius(frame)])
  return result
}

const names = [...spheres.map(sphere => sphere.name), 'rock']
const frames = Array.from({length: count}, (_, frame) => sample(frame))
const lab = labBounds()
const runoff = Array.from({length: count}, (_, frame) => {
  const lights = runoffLights(frame)
  assert.equal(lights.length, 8)
  assert.ok(lights.every(Number.isFinite))
  return [lights.slice(0, 4), lights.slice(4, 8)]
})

// Unit and coordinate checks: a planted boot, a metre-scale operator,
// and a rock tangent to the real pane at impact, before any stage offset.
assert.equal(new Set(names).size, names.length)
assert.ok(frames.every(row => row.every(sphere => sphere.every(Number.isFinite))))
const boot = frames[0][names.indexOf('Lboot')]
assert.ok(Math.abs(boot[1] + boot[3]) < .02, 'Boot sole must meet the floor')
const crouch = frames[0][0][1], upright = frames[39][0][1]
assert.ok(crouch < -1.43 && crouch > -1.58 && upright > -2 && upright < -1.62 &&
  crouch - upright > .15, 'Expected a crouch and rise in +Y down metres')
assert.equal(frames[110].at(-1)[3], 0)
assert.equal(frames[111].at(-1)[3], radius)
const contact = frames[181].at(-1)
assert.equal(contact[3], radius)
assert.equal(frames[185].at(-1)[3], .098)
assert.equal(frames[203].at(-1)[3], .098)
assert.ok(Math.hypot(...panePoint.map((point, i) => contact[i] - point - radius * normal[i])) < 1e-7)
assert.ok(Math.abs(.951 * (panePoint[0] + 1.28) - .31 * (panePoint[2] + .94)) < 1e-6)

process.stdout.write(JSON.stringify({frames, names, lab, panePoint, normal, runoff}))
