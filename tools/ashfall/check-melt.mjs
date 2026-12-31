// Inspect the actual geometry submitted to the dynamic buffers. Run
// node tools/ashfall/check-melt.mjs from the Pages checkout.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createMeltMesh,drains,drops} from '../../studies/ashfall/melt.js'
import {gravity,panePoint,radius} from '../../studies/ashfall/flight-world.js'
import {terrainY} from './apron.mjs'
import {pieces,contacts} from '../../studies/ashfall/spall.js'
const fragments=pieces()
const hardVertices=fragments.reduce((n,p)=>n+3*p.tris.length,0)
assert.equal(fragments.length,10)
assert.equal(contacts.length,fragments.length)
for(const [x,y,z] of contacts)assert.ok(Math.abs(terrainY(x,z)-y)<.0001,'Splash off ground')

// A shard with most of the original silhouette reads as a second
// ball. Half the surface area bounds the orthographic projection
// of a closed solid in any direction, including during rotation.
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const disk=Math.PI*radius**2
const bounds=fragments.map(({tris})=>{
  let area=0
  for(const {corners:[a,b,c]} of tris)area+=Math.hypot(...cross(sub(b,a),sub(c,a)))/2
  return area/(2*disk)
})
const maxAreaFraction=Math.max(...bounds)
assert.ok(maxAreaFraction<.4,'Oversized outbound piece')
const draw=createMeltMesh()
const hash=({vertices,indices})=>createHash('sha256').update(vertices).update(indices).digest('hex')
const signatures=[]
let maxVertices=0,peak=0,first=Infinity,last=0,landings=0
for(let f=0;f<=360;f++){
  const mesh=draw(f)
  const {vertices:v,indices:t}=mesh
  const n=v.length/7
  assert.equal(n>0,f>=181)
  // Soft ring sections and flat-shaded rock triangles now share
  // one indexed draw. Check their actual layout independently.
  let solid=0
  for(let i=3;i<v.length;i+=7)if(v[i]<0)solid++
  assert.equal(solid,f>=181?hardVertices:0)
  assert.equal((n-solid)%8,0)
  assert.ok(t.length>0||!n)
  for(let i=0;i<t.length;i+=3){
    const hard=v[t[i]*7+3]<0
    assert.equal(v[t[i+1]*7+3]<0,hard)
    assert.equal(v[t[i+2]*7+3]<0,hard)
  }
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
console.log({maxVertices,hardVertices,maxAreaFraction,peak,reverseSamples:signatures.length,landings,first,last,maxFloorError})
