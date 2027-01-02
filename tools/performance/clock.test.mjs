import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {T,scene,fx,world} from '../../studies/lab/common.js'

const lab=new URL('../../studies/lab/',import.meta.url)
const original=execFileSync('git',['show','74e6c74:studies/lab/clock.js'],{encoding:'utf8'})
const reference=await import('data:text/javascript;base64,'+Buffer.from(
 original.replace(/from '([.][^']+)'/g,(_,path)=>"from '"+new URL(path,lab).href+"'")
).toString('base64'))
const current=await import(new URL('clock.js',lab))

const inputs=[[0,1,0],[.39,1,1],[8,.75,2],[17.98,1,3],[.1,1,0,18.1]]
function capture(demo){
 const frames=[]
 for(const input of inputs){
  demo.update(...input)
  scene.updateMatrixWorld(true)
  const meshes=[]
  scene.traverse(o=>{
   if(!o.isMesh)return
   for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
    // The renderer stores instance matrices in Float32 before applying the parent.
    const local=o.matrix.clone()
    if(o.isInstancedMesh)o.getMatrixAt(i,local)
    local.elements=local.elements.map(Math.fround)
    const matrix=o.parent.matrixWorld.clone().multiply(local)
    meshes.push({
     matrix:matrix.elements,geometry:o.geometry.type,color:o.material.color.getHex(),
     cast:o.castShadow,receive:o.receiveShadow
    })
   }
  })
  frames.push(meshes.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))))
 }
 return frames
}
function gears(){
 return fx.children.map(o=>o.children[0].children[0].geometry)
}
const expected=capture(reference.escapement())
const originals=gears()
world.clear()
fx.clear()
const actual=capture(current.escapement())
assert.deepEqual(actual,expected)
const dial=world.children[0]
assert.deepEqual(dial.children.filter(o=>o.isInstancedMesh).map(o=>o.count),[48,12])
const profiles=gears()
assert.equal(new Set(profiles).size,4)
for(const [i,profile] of profiles.entries()){
 for(const [key,attribute] of Object.entries(profile.attributes)){
  assert.deepEqual(attribute.array,originals[i].attributes[key].array)
 }
}
console.log('Deadbeat matched all mesh transforms across five samples, 60 marks and five gear profiles.')
