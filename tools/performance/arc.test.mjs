import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {T,scene,fx,world} from '../../studies/lab/common.js'

const lab=new URL('../../studies/lab/',import.meta.url)
const original=execFileSync('git',['show','330b3d5:studies/lab/arc.js'],{encoding:'utf8'})
const reference=await import('data:text/javascript;base64,'+Buffer.from(
 original.replace(/from '([.][^']+)'/g,(_,path)=>"from '"+new URL(path,lab).href+"'")
).toString('base64'))
const current=await import(new URL('arc.js',lab))

function capture(demo){
 const mesh=fx.children.find(o=>o.isMesh)
 const geometry=mesh.geometry
 const data=geometry.attributes.position.data
 const frames=[]
 for(const k of [0,1,2,3]){
  for(const phase of [0,.01,.09,.22,.43,.99,1,89.99,90]){
   for(const g of [0,.5,1]){
    demo.update(phase/(k===1?1:5),g,k)
    const count=geometry.drawRange.count
    const vertices=new Float32Array(count*data.stride)
    for(let i=0;i<count;i++){
     const offset=(geometry.index?geometry.index.getX(i):i)*data.stride
     vertices.set(data.array.subarray(offset,offset+data.stride),i*data.stride)
    }
    if(geometry.index){
     assert.equal(data.usage,T.DynamicDrawUsage)
     assert.deepEqual(data.updateRanges,[{start:0,count:count/6*4*data.stride}])
     assert.ok(count<=geometry.index.count)
    }
    frames.push({vertices,tint:mesh.material.uniforms.tint.value.toArray(),
     lights:fx.children.filter(o=>o.isLight).map(o=>[o.intensity,...o.position.toArray()]),
     contacts:fx.children.filter(o=>o.isSprite).map(o=>[o.material.opacity,o.scale.x])})
   }
  }
 }
 return frames
}
const expected=capture(reference.arc())
world.clear()
fx.clear()
const actual=capture(current.arc())
assert.deepEqual(actual,expected)
assert.equal(Math.max(...actual.map(f=>f.vertices.length)),304*6*10)
console.log('Breakdown matched expanded triangles, tint, light and contact samples across 108 updates.')
