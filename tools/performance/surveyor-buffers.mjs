// node tools/performance/surveyor-buffers.mjs <reference-checkout> <candidate-checkout>
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const [reference,candidate]=process.argv.slice(2)
assert(reference&&candidate,'Pass both Pages checkout roots')

async function build(root){
 const base=pathToFileURL(resolve(root,'studies/lab')+'/')
 const module=name=>import(new URL(name,base))
 const {T}=await module('common.js')
 const {buildLegs}=await module('surveyor-legs.js')
 const {buildRigView}=await module('surveyor-rig.js?v=rig1')
 const parent=new T.Group(),body=new T.Group()
 const walk=buildLegs(parent,body)
 const rig=buildRigView(walk,body)
 // Exercise moving hoses and the diagnostic rig without a renderer.
 walk(2.4,0,()=>0)
 rig.update()
 const twins=new T.Group()
 for(const {barrel,sleeve,rod} of walk.drives){
  for(const stage of [barrel,sleeve,rod])twins.add(stage.clone())
 }
 const objects=[]
 for(const tree of [parent,rig,twins]){
  tree.updateMatrixWorld(true)
  tree.traverse(o=>{if(o.geometry)objects.push(o)})
 }
 return {objects,main:parent}
}

function bytes(array){
 return Buffer.from(array.buffer,array.byteOffset,array.byteLength)
}
function attribute(a,b,label){
 assert.equal(a.itemSize,b.itemSize,label)
 assert.equal(a.normalized,b.normalized,label)
 assert.equal(a.array.constructor,b.array.constructor,label)
 assert.deepEqual(bytes(a.array),bytes(b.array),label)
}
function count(g){
 return g.index?.count??g.attributes.position.count
}
function checkIndices(g){
 if(!g.index)return
 const indices=g.index.array
 assert.ok(indices instanceof Uint16Array||indices instanceof Uint32Array)
 const restart=indices instanceof Uint16Array?0xffff:0xffffffff
 for(const i of indices){
  assert.ok(i<restart,'Primitive restart index')
  assert.ok(i<g.attributes.position.count,'Index outside vertex buffer')
 }
}
// Mirror Three r188 WebGLGeometries.updateWireframeAttribute, including
// duplicate edges. Compare ordered endpoints in the original local space.
function wireframe(g){
 const p=g.attributes.position
 const indices=g.index?.array
 const edges=new Float32Array(count(g)*6)
 let offset=0
 for(let i=0;i<count(g);i+=3){
  const a=indices?indices[i]:i
  const b=indices?indices[i+1]:i+1
  const c=indices?indices[i+2]:i+2
  for(const j of [a,b,b,c,c,a]){
   edges[offset++]=p.getX(j)
   edges[offset++]=p.getY(j)
   edges[offset++]=p.getZ(j)
  }
 }
 return bytes(edges)
}
function storage(g){
 return Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
  +(g.index?.array.byteLength??0)
}
function checkGeometry(a,b,changed){
 checkIndices(a)
 checkIndices(b)
 assert.equal(count(a),count(b),'Primitive count')
 assert.deepEqual(a.groups,b.groups)
 assert.deepEqual(a.drawRange,b.drawRange)
 const expanded=changed?b.toNonIndexed():b
 assert.deepEqual(Object.keys(a.attributes),Object.keys(expanded.attributes))
 for(const key of Object.keys(a.attributes))attribute(a.attributes[key],expanded.attributes[key],key)
 if(changed){
  assert.equal(a.index,null)
  assert.ok(b.index.array instanceof Uint16Array)
  assert.ok(b.attributes.position.count<65535,'Wireframe restart threshold')
  assert.equal(count(a)%3,0)
  assert.deepEqual(wireframe(a),wireframe(b),'Wireframe endpoints')
 }else{
  assert.equal(!!a.index,!!b.index)
  if(a.index)attribute(a.index,b.index,'Unchanged index')
 }
 for(const g of [a,b]){
  g.computeBoundingBox()
  g.computeBoundingSphere()
 }
 assert.ok(a.boundingBox.equals(b.boundingBox),'Bounding box')
 assert.ok(a.boundingSphere.equals(b.boundingSphere),'Bounding sphere')
}

const before=await build(reference),after=await build(candidate)
assert.equal(before.objects.length,after.objects.length)
const rigid=new Set()
let drawables=0,triangles=0
before.main.traverse(o=>{
 if(o.isMesh&&o.geometry.attributes.color){
  rigid.add(o.geometry)
  drawables++
  triangles+=count(o.geometry)/3
 }
})
assert.equal(drawables,72)
assert.equal(triangles,160464)
assert.equal(rigid.size,11)
const pairs=new Map(),reverse=new Map()
for(const [i,o] of before.objects.entries()){
 const n=after.objects[i]
 assert.equal(o.type,n.type)
 assert.equal(o.name,n.name)
 assert.equal(o.parent.name,n.parent.name)
 assert.equal(o.material.type,n.material.type)
 assert.equal(o.castShadow,n.castShadow)
 assert.equal(o.receiveShadow,n.receiveShadow)
 assert.equal(o.visible,n.visible)
 assert.deepEqual(o.matrixWorld.elements,n.matrixWorld.elements)
 if(o.isInstancedMesh)attribute(o.instanceMatrix,n.instanceMatrix,'Tread pins')
 const a=o.geometry,b=n.geometry
 if(pairs.has(a)){
  assert.equal(pairs.get(a),b,'Geometry sharing lost')
  continue
 }
 assert.ok(!reverse.has(b),'Unrelated geometries merged')
 pairs.set(a,b)
 reverse.set(b,a)
 checkGeometry(a,b,rigid.has(a))
}
let oldBytes=0,newBytes=0,oldVertices=0,newVertices=0,indexEntries=0
for(const a of rigid){
 const b=pairs.get(a)
 oldBytes+=storage(a)
 newBytes+=storage(b)
 oldVertices+=a.attributes.position.count
 newVertices+=b.attributes.position.count
 indexEntries+=b.index.count
}
assert.ok(newBytes<oldBytes,'No rigid buffer reduction')
console.log({drawables,triangles,shared:rigid.size,unchangedGeometries:pairs.size-rigid.size,
 oldVertices,newVertices,indexEntries,oldBytes,newBytes,savedBytes:oldBytes-newBytes})
