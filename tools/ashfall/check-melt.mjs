// Inspect the actual geometry submitted to the dynamic buffers. Run
// node tools/ashfall/check-melt.mjs from the Pages checkout.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createMeltMesh} from '../../studies/ashfall/melt.js'
import {deposits,lab} from '../../studies/ashfall/runoff.js'
import {gravity,radius} from '../../studies/ashfall/flight-world.js'
import {landingY,terrainY} from './apron.mjs'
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
let maxVertices=0,peak=0,maxFloorError=0
for(let f=0;f<=360;f++){
  const mesh=draw(f)
  const {vertices:v,indices:t}=mesh
  const n=v.length/7
  assert.equal(n>0,f>=181)
  // Soft ring sections and flat-shaded rock triangles now share
  // one indexed draw. Check their actual layout independently.
  assert.ok(Number.isInteger(n)&&n<=15360&&t.length<=15360*6,'Buffer size at '+f)
  let solid=0
  const counts=[0,0]
  for(let i=3;i<v.length;i+=7){
    if(v[i]<0)solid++
    else if(f>=211){
      const phase=v[i+3]
      if(phase>=15&&phase<=17)counts[0]++
      else if(phase>=21&&phase<=23)counts[1]++
      else assert.fail('Unexpected soft material at '+f+' with phase '+phase)
    }
  }
  if(f>=211)assert.deepEqual(counts,[408,408],'Deposit vertices at '+f)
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
assert.equal(deposits.length,2)
const [large,small]=deposits
assert.ok(large.mass>small.mass&&small.mass>0)
assert.ok(large.start-large.birth<small.start-small.birth,'Slide durations')
assert.ok(large.impact<small.impact)
const retained=({heat,impact})=>heat(impact+24)/heat(impact)
assert.ok(retained(small)<retained(large),'Smaller pool should quench faster')
for(const [i,d] of deposits.entries()){
  const {birth,start,impact,r,span,at,track,heat}=d
  assert.ok([birth,start,impact,r,span,d.mass].every(Number.isFinite))
  assert.ok(r>.02&&r<radius&&Math.abs(d.mass-(r/large.r)**3)<1e-9)
  assert.ok(birth>=181&&start>birth&&span>0&&Math.abs(impact-start-24*span)<1e-8)
  assert.ok(Math.abs(impact-[208,223][i])<1,'Landing frame')
  const launch=at(0)
  assert.ok(launch[2]>.03&&launch[1]>.53)
  for(const frame of [start,impact]){
    const point=track(frame)
    for(const offset of [-1e-5,1e-5]){
      assert.ok(Math.hypot(...sub(track(frame+offset),point))<1e-5,'Track discontinuity')
    }
  }
  for(let k=0;k<=50;k++){
    const age=span*k/50
    const point=track(start+24*age)
    assert.ok(Math.hypot(...sub(point,at(age)))<1e-8)
    assert.ok(Math.abs(point[1]-launch[1]-d.vy*age-.5*gravity*age**2)<1e-9,'Airborne gravity')
    if(k<50)assert.ok(point[1]<d.floor-r)
  }
  const [u,y,v]=track(impact)
  assert.ok(Math.abs(y+r-d.floor)<1e-8,'Landing mismatch')
  const [x,h,z]=lab(u,y,v)
  const gap=Math.abs(landingY(x,z,r)-h)
  assert.ok(gap<.0001,'Missed apron '+gap+' m at '+x+','+z)
  maxFloorError=Math.max(gap,maxFloorError)
  for(let f=181;f<=360;f++){
    assert.ok(track(f).every(Number.isFinite)&&heat(f)>=0&&heat(f)<2)
    if(f>impact)assert.ok(heat(f)<heat(f-1))
  }
}
console.log({maxVertices,hardVertices,maxAreaFraction,peak,reverseSamples:signatures.length,
  landings:deposits.map(d=>d.impact),maxFloorError})
