import {readFileSync} from 'node:fs'
import {ground, contact, project, visibility, grain} from '../../../studies/principles/atelier-scout.mjs'

function vertices(name) {
  const file = readFileSync(new URL('../../../atelier/salt-circuit/media/' + name + '.glb', import.meta.url))
  const length = file.readUInt32LE(12)
  const doc = JSON.parse(file.subarray(20, 20 + length))
  const positions = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION]
  const view = doc.bufferViews[positions.bufferView]
  const start = 28 + length + (view.byteOffset || 0) + (positions.byteOffset || 0)
  return new Float32Array(file.buffer, file.byteOffset + start, positions.count * 3)
}

export function measure() {
  const key = {x: -1, y: 2, z: 3}
  let floorError = 0, support = 1, clearance = 0, offset = 0, error = 0
  let darkening = 1, keyResponse = Infinity
  let low = Infinity, high = -Infinity, repeat = 0
  for (const name of ['pixal', 'survey']) {
    const points = vertices(name)
    const receiver = ground(points, key)
    let min = Infinity
    for (let i = 1; i < points.length; i += 3) min = Math.min(min, points[i])
    floorError = Math.max(floorError, Math.abs(receiver.floor - min))
    support = Math.min(support, contact(min - receiver.floor))
    clearance = Math.max(clearance, contact(min + .06 - receiver.floor))
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i], y = points[i + 1] - receiver.floor, z = points[i + 2]
      const [px, pz] = project(x, z, y, key)
      error = Math.max(error, Math.abs((x - px) * key.y - y * key.x),
        Math.abs((z - pz) * key.y - y * key.z))
      if (y === 0) offset = Math.max(offset, Math.hypot(px - x, pz - z))
    }
    const opposite = ground(points, {x: 1, y: 2, z: -3})
    const foot = points.indexOf(min)
    const col = Math.round(receiver.size * (.5 + points[foot - 1] / receiver.span))
    const row = Math.round(receiver.size * (.5 - points[foot + 1] / receiver.span))
    const pixel = 4 * (row * receiver.size + col)
    darkening = Math.min(darkening, receiver.data[pixel + 3] / 255)
    let delta = 0
    for (let i = 3; i < opposite.data.length; i += 4) delta += Math.abs(opposite.data[i] - receiver.data[i])
    keyResponse = Math.min(keyResponse, delta / (receiver.size ** 2 * 255))
    const second = ground(points, key)
    for (let i = 0; i < receiver.data.length; i += 4) {
      const value = grain(i / 4 % receiver.size, Math.floor(i / 4 / receiver.size))
      low = Math.min(low, value)
      high = Math.max(high, value)
      repeat = Math.max(repeat, Math.abs(receiver.data[i + 3] - second.data[i + 3]))
    }
  }
  return {
    contact: {floor_error: floorError, contact_at_support: support, contact_clearance: clearance, support_opacity: darkening},
    lighting: {projection_error: error, support_offset: offset, key_response: keyResponse},
    effects: {wire_visibility: visibility(true, 1, -.3), underside_visibility: visibility(false, -.5, -.3),
      upper_visibility: visibility(false, .25, -.3)},
    detail: {grain_range: high - low, repeat_error: repeat}
  }
}
