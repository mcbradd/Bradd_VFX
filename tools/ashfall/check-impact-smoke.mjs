import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {smokeTracks,smokeRings} from '../../studies/ashfall/impact-smoke.js'
import {flightPoint} from '../../studies/ashfall/flight-world.js'

const data=Uint8Array.from(readFileSync(new URL('../../studies/ashfall/ash.bin',import.meta.url))).buffer
const [x,y,z,n]=new Uint32Array(data,0,4)
const volume={data,x,y,z,n,corner:new Float32Array(data,16,4)}
const tracks=smokeTracks(volume)
const replay=smokeTracks(volume)
const still=data.slice(0)
new Uint8Array(still,32).fill(128)
const quiet=smokeTracks({...volume,data:still})
let bytes=0,parcels=0,maxStep=0,clearance=Infinity
for(const [kind,first,last,life] of [[1,181,203,26],[2,181,236,28],[3,203,294,28]]){
 bytes+=tracks[kind].xyz.byteLength
 assert.notDeepEqual(tracks[kind].xyz,quiet[kind].xyz)
 const history=[]
 for(let f=0;f<=360;f++){
   const rings=smokeRings(tracks,kind,f)
   history.push(structuredClone(rings))
   assert.equal(rings.length,Math.max(0,Math.min(f,last)-Math.max(first,f-life)+1))
   for(const [p,r,age] of rings){
     assert(p.every(Number.isFinite)&&r>0&&p[1]<0)
     const born=f-age
     assert(born>=first&&born<=last)
     const gap=.951*(p[0]+1.28)-.31*(p[2]+.94)
     clearance=Math.min(clearance,gap)
     assert(gap>.0849)
     if(!age&&kind===1){
       const origin=flightPoint([0,0,0],born)
       origin[1]-=.055
       assert(p.every((v,j)=>Math.abs(v-origin[j])<1e-6))
     }
     if(age){
       const q=history[f-1].find(a=>a[2]===age-1)[0]
       maxStep=Math.max(maxStep,Math.hypot(...q.map((v,j)=>v-p[j])))
     }
     parcels++
   }
   // The mesh fairing pass is allowed to modify its scratch positions.
   for(const [p] of rings)p.fill(NaN)
 }
 for(let f=360;f>=0;f--){
   assert.deepEqual(smokeRings(tracks,kind,f),history[f])
   assert.deepEqual(smokeRings(replay,kind,f),history[f])
 }
}
console.log({bytes,parcels,maxStep,clearance})
assert(bytes<100000&&maxStep<.26)
