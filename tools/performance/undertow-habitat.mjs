// node tools/performance/undertow-habitat.mjs <path to reference checkout> [--full]
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as T from '../../studies/realtime/vendor/three.module.js'
import { createHabitat } from '../../studies/undertow/habitat.js'
import { stagePose, frameCamera } from '../../studies/undertow/direction.js'

assert(process.argv[2], 'Expected reference checkout path')
const original = await import(pathToFileURL(resolve(process.argv[2], 'studies/undertow/habitat.js')))
const actors = [original.createHabitat(), createHabitat()]
const meshes = actors.map(habitat => {
  const unique = new Set()
  habitat.root.traverse(o => { if (o.isMesh) unique.add(o.geometry) })
  return Array.from(unique)
})
assert.equal(meshes[0].length, meshes[1].length)
function bytes(array) {
  return Buffer.from(array.buffer, array.byteOffset, array.byteLength)
}
const camera = new T.PerspectiveCamera()
const torch = new T.PerspectiveCamera(19.5, 1, .035, 68)
torch.position.set(.21, -1.5, -9)
torch.lookAt(1.57, -2.17, -16)
torch.updateMatrixWorld()
const light = new T.OrthographicCamera(-46, 46, 46, -46, .05, 205)
light.position.set(46, 92, -110)
light.lookAt(0, 0, -60)
light.updateMatrixWorld()
const samples = [0, 72, 185.7, 214, 268, 301.25, 359, 359.875, 360, 0, 17.5, 17.5]
const frames = process.argv.includes('--full') ? [...Array(360).keys(), ...samples] : samples
for (const f of frames) {
  for (const habitat of actors) stagePose({habitat}, f)
  for (const key in actors[0].anchors) {
    assert.deepEqual(actors[0].anchors[key].toArray(), actors[1].anchors[key].toArray())
  }
  for (let i = 0; i < meshes[0].length; i++) {
    const a = meshes[0][i], b = meshes[1][i]
    for (const attr of ['index', 'uv', 'position', 'normal']) {
      const x = attr === 'index' ? a.index : a.attributes[attr]
      const y = attr === 'index' ? b.index : b.attributes[attr]
      assert(bytes(x.array).equals(bytes(y.array)), `frame ${f} geometry ${i} ${attr}`)
    }
    if (a.boundingSphere) {
      assert.deepEqual(a.boundingSphere.center.toArray(), b.boundingSphere.center.toArray())
      assert.equal(a.boundingSphere.radius, b.boundingSphere.radius)
    }
  }
  if (!samples.includes(f)) continue
  frameCamera(camera, f, 16 / 9, { yaw: Math.sin(f), pitch: -.3 })
  for (const view of [light, torch, camera, null]) {
    const states = actors.map(h => {
      h.root.rotation.y = f === 301.25 ? .6 : 0
      h.cull(view)
      h.root.updateMatrixWorld()
      const state = []
      h.root.traverse(o => state.push(o.name, o.visible, ...o.matrixWorld.elements))
      return state
    })
    assert.deepEqual(...states)
  }
}
console.log(`${frames.length} poses, ${meshes[0].length} unique geometries. Buffers, anchors, transforms and visibility match.`)
const times = [[], []]
for (let i = 0; i < 96; i++) {
  for (const k of [i % 2, 1 - i % 2]) {
    const start = performance.now()
    actors[k].pose(i + .125)
    const ms = performance.now() - start
    if (i >= 32) times[k].push(ms)
  }
}
const [before, after] = times.map(t => t.sort((a, b) => a - b)[t.length / 2])
console.log(`Median pose ${before.toFixed(2)} → ${after.toFixed(2)} ms, ${(before / after).toFixed(2)}×`)
