import assert from 'node:assert/strict'
import {PerspectiveCamera, Vector3, Quaternion, REVISION} from '../studies/realtime/vendor/three.module.js'

const camera = new PerspectiveCamera(45, 16 / 9, 0.1, 100)
camera.position.set(0, 0, 6)
camera.updateMatrixWorld()
const origin = new Vector3()
const axis = new Vector3(0, 1, 0)
const pose = frame => {
  const angle = frame * Math.PI / 48
  const rotation = new Quaternion().setFromAxisAngle(axis, angle)
  const point = new Vector3(1, 0, 0).applyQuaternion(rotation)
  const projected = point.clone().project(camera)
  return [point.distanceTo(origin), projected.x, projected.y]
}
const samples = Array.from({length: 96}, (_, frame) => pose(frame))
assert(samples.every(([length]) => Math.abs(length - 1) < 1e-12))
const center = pose(24)
const start = pose(0)
console.log('02 · Three.js r' + REVISION, 'projected half-width', start[1].toFixed(4),
  'edge-on', center[1].toFixed(4))
for (const frame of [90, 12, 70, 12, 0, 95]) assert.deepEqual(pose(frame), samples[frame])
console.log('30 · direct seeking reproduced all 6 samples')
const duration = 1.1
const step = 1 / 60
const total = Math.round(duration / step)
const times = Array.from({length: total + 1}, (_, i) => i * step)
const ease = t => t * t * (3 - 2 * t)
const path = times.map(t => ease(t / duration))
const delta = path.slice(1).map((v, i) => v - path[i])
console.log('14 · eased camera first, middle, last step',
  ...[delta[0], delta[total / 2], delta.at(-1)].map(x => x.toFixed(5)))
