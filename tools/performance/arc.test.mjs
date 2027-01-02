import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {dischargeAt,terminal,stations,lightOffsets} from '../../studies/principles/arc.mjs'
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
    frames.push({phase,k,g,vertices,tint:mesh.material.uniforms.tint.value.toArray(),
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
const close=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-6)
let relocated=0, altered=0
for(const [index,frame] of actual.entries()){
 const old=expected[index]
 const {vertices,phase,k,g}=frame
 assert.equal(vertices.length,old.vertices.length)
 assert.deepEqual(frame.tint,old.tint)
 // Keep the original channel topology, placement, width, growth and color.
 // The intensity attribute carries the new traveling wave.
 for(let i=0;i<vertices.length;i+=10){
  for(let j=0;j<9;j++)assert.equal(vertices[i+j],old.vertices[i+j])
  assert.ok(vertices[i+9]>=0&&Number.isFinite(vertices[i+9]))
  if(vertices[i+9]!==old.vertices[i+9])altered++
 }
 const response=dischargeAt(phase/(k===1?1:5),g,k)
 for(let i=0;i<32;i++){
  close(vertices[i*60+9],response.power*(1+.55*response.pulse(i/32)))
 }
 assert.equal(frame.lights.length,3)
 frame.lights.forEach(([intensity,x,y,z],i)=>{
  const segment=Math.round(stations[i]*32)
  const offset=segment===32?31*60+10:segment*60
  close(x,vertices[offset])
  close(y,vertices[offset+1])
  close(z,vertices[offset+2]+lightOffsets[i])
  close(intensity,response.lights[i])
  if(intensity!==old.lights[i][0])relocated++
 })
 assert.equal(frame.contacts.length,2)
 frame.contacts.forEach(([opacity,scale],i)=>{
  close(opacity,response.contacts[i])
  close(scale,.68*Math.sqrt(opacity))
 })
 const tips=[vertices[0],vertices[31*60+10]]
 tips.forEach((x,i)=>{
  const depth=terminal.radius-Math.abs(Math.abs(x)-terminal.center)
  assert.ok(depth>=0&&depth<.008)
  assert.equal(Math.sign(x),i===0?-1:1)
 })
}
assert.ok(altered>0&&relocated>0)
assert.equal(actual.length,108)
assert.equal(Math.max(...actual.map(f=>f.vertices.length)),304*6*10)
console.log('Breakdown matched channel geometry and tint across 108 updates. Pulse, electrode contact and light positions passed.')
