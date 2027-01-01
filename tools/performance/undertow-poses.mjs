// CPU test of actual geometry, transforms and fallback after buffer transfer.
import assert from 'node:assert/strict'
import {poseBuffer} from '../../studies/undertow/pose-stream.js'
import {createCreature} from '../../studies/undertow/creature.js'
import {createHabitat} from '../../studies/undertow/habitat.js'
for(const [kind,make] of [['creature',createCreature],['habitat',createHabitat]]){
 const source=make(),target=make(),control=make()
 const encode=poseBuffer(source,kind),decode=poseBuffer(target,kind)
 assert.equal(encode.bytes,decode.bytes)
 const flat=actor=>{const parts=[];actor.root.traverse(o=>parts.push(o));return parts}
 const actual=flat(target),expected=flat(control)
 const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
 let buffer,tests=0
 function check(frame){
   target.root.updateMatrixWorld()
   control.root.updateMatrixWorld()
   for(const name in control.anchors)assert.deepEqual(target.anchors[name],control.anchors[name],name+' '+frame)
   const seen=new Set()
   for(let i=0;i<actual.length;i++){
     const x=actual[i],y=expected[i]
     assert.deepEqual(x.matrixWorld.elements,y.matrixWorld.elements,x.name+' '+frame)
     if(!y.geometry||seen.has(y.geometry))continue
     seen.add(y.geometry)
     for(const name in y.geometry.attributes){
       const a=x.geometry.attributes[name].array,b=y.geometry.attributes[name].array
       assert(bytes(a).equals(bytes(b)),[x.name,frame,name].join(' '))
     }
   }
   tests++
 }
 for(const f of [0,1,2,3,4,5,53,63,72,143,144,167,208,259,268,291,331,359,0,17,62,6]){
   source.pose(f)
   control.pose(f)
   const tx=encode.write(buffer)
   buffer=decode.swap(structuredClone(tx,{transfer:[tx]}))
   check(f)
   if(f%3===0){
     buffer=decode.swap()
     // A fractional inspection sample and a return to a cached local pose.
     for(const t of [123.25,0,123.25]){
       target.pose(t)
       control.pose(t)
       check(t)
     }
   }
 }
 console.log(kind,tests,'exact poses, bytes per exposure',encode.bytes)
}
