import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { instrument } from '../../studies/orrery-instrument.js'

const uploads = []
const draws = []
let loseContext
const gl = {
  canvas: { addEventListener(name, fn) {
    assert.equal(name, 'webglcontextlost')
    loseContext = fn
  }},
  createVertexArray() { return {} },
  createBuffer() {},
  bindVertexArray() {},
  bindBuffer() {},
  bufferData(target, data) { uploads.push(data) },
  enableVertexAttribArray() {},
  vertexAttribPointer() {},
  enable() {},
  disable() {},
  depthFunc() {},
  drawElements(mode, count) { draws.push(['solid', count]) },
  drawArrays(mode, start, count) { draws.push(['wire', count]) }
}

const draw = pass => instrument[0].draw(gl, false, pass)
const hash = data => createHash('sha256').update(data).digest('hex')
draw(0)
draw(1)
assert.equal(uploads.length, 2)
const [vertices, indices] = uploads
assert.equal(hash(vertices), 'f6b0f39bde51bdccaf820275daa294fc15545a7f1fae8b10b813094fbdea616d')
assert.equal(hash(indices), '7406ddfdf52a6a52d988ea2e7daa03d95aecec0c69ea2bf997d6f46ccd51df5a')
// Check the new geometry independently of its binary snapshot.
const parts = new Set(), finishes = new Set()
assert.equal(vertices.length / 8, 202682)
assert.equal(indices.length / 3, 209912)
for (let i = 0; i < vertices.length; i += 8) {
  assert(Number.isFinite(vertices[i] + vertices[i+1] + vertices[i+2]))
  assert(Math.abs(Math.hypot(vertices[i+3], vertices[i+4], vertices[i+5]) - 1) < 1e-5)
  parts.add(vertices[i+6])
  finishes.add(vertices[i+7])
}
assert.equal(parts.size, 9)
assert.equal(finishes.size, 11)
for (const index of indices) assert(index < vertices.length / 8)
draw(4)
draw(4)
draw(2)
assert.equal(uploads.length, 3)
const wire = uploads[2]
assert.equal(wire.length, indices.length * 8)
for (let i = 0; i < indices.length; i++) {
  for (let j = 0; j < 8; j++) {
    assert.equal(wire[i * 8 + j], vertices[indices[i] * 8 + j])
  }
}
loseContext()
draw(0)
assert.equal(uploads.length, 5)
assert.deepEqual(uploads[3], vertices)
assert.deepEqual(uploads[4], indices)
assert.deepEqual(draws, ['solid', 'solid', 'wire', 'wire', 'solid', 'solid'].map(kind => [kind, indices.length]))
console.log('Orrery mesh hashes, wire expansion, cache and context recovery passed')
