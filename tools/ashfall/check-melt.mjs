// Inspect the actual geometry submitted to the dynamic buffers. Run
// node tools/ashfall/check-melt.mjs from the Pages checkout.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createMeltMesh,drains,drops} from '../../studies/ashfall/melt.js'
import {gravity,panePoint} from '../../studies/ashfall/flight-world.js'
import {terrainY} from './check-flight.mjs'

const draw=createMeltMesh()
const hash=({vertices,indices})=>createHash('sha256').update(vertices).update(indices).digest('hex')
const signatures=[]
let maxVertices=0,peak=0,first=Infinity,last=0,landings=0
for(let f=0;f<=360;f++){
  const mesh=draw(f)
  const {vertices:v,indices:t}=mesh
  const n=v.length/7
  assert.equal(n>0,f>=181)
  assert.equal(n%8,0)
  assert.equal(t.length%3,0)
  assert.ok(t.every(i=>i<n)&&v.every(Number.isFinite),'Invalid buffer at '+f)
  if(n>maxVertices){maxVertices=n;peak=f}
  signatures.push(hash(mesh))
}
for(let f=360;f>=0;f--)assert.equal(hash(draw(f)),signatures[f],'Seek at '+f)
assert.equal(drains.length,6)
let maxFloorError=0
assert.equal(drops.flat().length,18)
for(const [k,row] of drains.entries())for(const drop of drops[k]){
  const {start,r,span,at,floor}=drop
  const [u,y,v]=at(span)
  const launch=at(0)
  assert.ok(Math.abs(launch[0]-row[0])<1e-7 && launch[2]>.03 && launch[1]>.53)
  assert.ok(Math.abs(y+r-floor)<1e-8,'Landing mismatch')
  assert.ok(Math.abs(at(0)[1]+drop.vy*span+.5*gravity*span*span-y)<1e-9)
  for(let k=1;k<50;k++)assert.ok(at(span*k/50)[1]<y)
  const x=panePoint[0]+.31*u+.951*v,z=panePoint[2]+.951*u-.31*v
  const gap=Math.abs(terrainY(x,z)-panePoint[1]-floor)
  assert.ok(gap<r,'Missed apron '+gap+' m at '+x+','+z)
  maxFloorError=Math.max(gap,maxFloorError)
  const frame=start+span*24
  first=Math.min(frame,first)
  last=Math.max(frame,last)
  assert.ok(frame<360)
  landings++
}
console.log({maxVertices,peak,reverseSamples:signatures.length,landings,first,last,maxFloorError})
