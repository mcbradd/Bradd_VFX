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
assert.equal(hash(vertices), 'ee65b40942f552e8856f703c13396322dad555a471d4fc2e79a0d7eb053420ef')
assert.equal(hash(indices), 'e3aaaa0cc535b3b929e68d6a9799994bb6146e7e4e024e3cd3ee349a1b963265')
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
