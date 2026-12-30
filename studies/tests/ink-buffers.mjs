import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../realtime/vendor/three.core.js'
import {landscape} from '../realtime/scenes/ink/landscape.js'
import {Carving} from '../realtime/scenes/ink/carving.js?v=3'

const {branches,sedges,roof}=JSON.parse(await readFile(new URL('../realtime/data/still-water/measurements.json',import.meta.url)))
const geometry=Carving.prototype.geometry
Carving.prototype.geometry=function(T) {
  for(const values of [this.kinds,this.rgb])assert(values.every(v=>Number.isInteger(v)&&v>=0&&v<=255))
  return geometry.call(this,T)
}
const land=landscape(T,branches,sedges,roof,new T.MeshBasicMaterial())
let vertices=0,indices=0
for(const mesh of land.children) {
  const g=mesh.geometry
  assert.equal(mesh.boundingSphere,land.children[0].boundingSphere)
  assert(g.index.array instanceof Uint16Array)
  assert(g.index.array.every(i=>i<g.attributes.position.count&&i<65535))
  assert(g.attributes.color.array instanceof Uint8Array && g.attributes.color.normalized)
  assert(g.attributes.kind.array instanceof Uint8Array && !g.attributes.kind.normalized)
  vertices+=g.attributes.position.count
  indices+=g.index.count
}
assert.equal(vertices,653400)
assert.equal(indices,3556656)
console.log(land.children.length,'batches,',vertices,'vertices,',indices/3,'triangles')
