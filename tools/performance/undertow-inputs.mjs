import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../../studies/realtime/vendor/three.module.js'
import {createUndertow} from '../../studies/undertow.js'
import {createCreature} from '../../studies/undertow/creature.js'
import {createDiver} from '../../studies/undertow/diver.js'
import {createHabitat} from '../../studies/undertow/habitat.js'
import {stagePose,frameCamera} from '../../studies/undertow/direction.js'
import {createWaterFields} from '../../studies/undertow/water-fields.js'
import {loadDiverGrain} from '../../studies/undertow/diver-maps.js'
import {loadEffectsHistory} from '../../studies/undertow/fx-main.js'

const requests=[]
let closed=0
globalThis.createImageBitmap=async blob=>{
  const [width,height]=JSON.parse(await blob.text())
  return {width,height,close(){closed++}}
}
const sizes={'pearl':[2304,768],'cutis':[2304,768],'lace':[2304,1024],'iris':[576,576]}
globalThis.fetch=async url=>{
  const name=url.pathname.split('/').pop()
  requests.push(name)
  if(name==='diver-grain.bin')return new Response(null,{status:503})
  if(name.endsWith('.webp'))return new Response(JSON.stringify(sizes[name.slice(6,-5)]))
  return new Response(await readFile(url))
}
const pending=createUndertow(null)
assert.deepEqual(requests.sort(),[
  'diver-grain.bin','fx-history.bin','nacre-cutis.webp','nacre-iris.webp',
  'nacre-lace.webp','nacre-pearl.webp','water-flux.bin'
])
await assert.rejects(pending,/Diver surface data HTTP 503/)
assert.equal(closed,4)
globalThis.fetch=async url=>new Response(await readFile(url))
const [sea,grain,history]=await Promise.all([createWaterFields(),loadDiverGrain(),loadEffectsHistory()])
assert.equal(grain.length,384*384*4)
assert.equal(history.length,360)
const cast={creature:createCreature(),diver:createDiver(),habitat:createHabitat()}
const scene=new T.Scene()
scene.add(cast.creature.root,cast.diver.root,cast.habitat.root,sea.root)
scene.matrixWorldAutoUpdate=false
const camera=new T.PerspectiveCamera()
const light=new T.OrthographicCamera(-46,46,46,-46,.05,205)
light.position.set(0,92,-60)
light.lookAt(0,0,-60)
light.updateMatrixWorld()
let comparisons=0
for(const f of [0,72,144,268,359,0,123.25]){
  stagePose(cast,f,.3,-.1)
  sea.pose(f)
  frameCamera(camera,f,16/9,{yaw:.8,pitch:-.3})
  scene.updateMatrixWorld()
  for(const view of [light,camera]){
    cast.habitat.cull(view)
    const matrices=new Map()
    scene.traverse(o=>matrices.set(o,o.matrixWorld.elements.slice()))
    scene.updateMatrixWorld()
    for(const [object,expected] of matrices){
      assert.deepEqual(object.matrixWorld.elements,expected)
      comparisons++
    }
  }
}
sea.dispose()
console.log('Seven requests, failure cleanup, real field validation and '+comparisons+' matrix comparisons passed')
