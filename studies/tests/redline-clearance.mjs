import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Use the actual indexed mesh, including every small finish and return.
// No alternative low resolution collision proxy is maintained by this test.
const file=await readFile(new URL('../redline-car.js',import.meta.url),'utf8')
const motion=await readFile(new URL('../redline-motion.js',import.meta.url))
const {redlineMotion,carToWorld,redlineRig}=await import('data:text/javascript;base64,'+motion.toString('base64'))
const {radius:rollingRadius,halfBase,halfTrack,rearHalfTrack}=redlineRig
const packed=await readFile(new URL('../rosso.mesh',import.meta.url))
const compressed=await readFile(new URL('../rosso.bfx',import.meta.url))
const requests=[]
const fetch=async url=>{
  const path=url.pathname.split('/').pop()
  requests.push(path)
  return new Response(path==='rosso.bfx'?compressed:packed)
}

// A data URL has no directory for the car's relative dynamics import.
const linked=file.replace(/['"]\.\/redline-motion\.js[^'"]*['"]/,JSON.stringify('data:text/javascript;base64,'+motion.toString('base64')))
const source=Buffer.from(linked.replaceAll('import.meta.url',JSON.stringify(import.meta.url))+'\nexport {assemble,stride,loadGeometry}').toString('base64')
const {prepareCar,assemble,stride,loadGeometry}=await import('data:text/javascript;base64,'+source)
const original=globalThis.fetch
try{
  globalThis.fetch=fetch
  assert.deepEqual(Buffer.from(await loadGeometry()),packed,'Decoded Rosso geometry differs')
  assert.deepEqual(requests,['rosso.bfx'],'Expected compressed geometry without raw fallback')
  requests.length=0
  await Promise.all([prepareCar(),prepareCar()])
  assert.deepEqual(requests,['rosso.bfx'],'Duplicate car preparation')
}finally{globalThis.fetch=original}
const {vertices:v,indices}=assemble()
const {abs,sin,cos,PI,max,hypot}=Math
assert(v.every(Number.isFinite)&&indices.every(i=>i*stride<v.length),'Corrupt render mesh')

// Above the sloping engine cover and forward of the wing, both the
// side profile and the thickness should narrow toward the dorsal tip.
const fin=[]
for(let i=0;i<v.length;i+=stride)
  if(v[i+7]===3&&abs(v[i])<.07&&v[i+2]>-1.84&&v[i+1]>1.01)fin.push(i)
const tip=fin.filter(i=>v[i+1]>1.16)
assert(tip.length,'Missing dorsal tip')
for(const [axis,minimum] of [[0,.04],[2,.5]]){
  const span=ids=>max(...ids.map(i=>v[i+axis]))-Math.min(...ids.map(i=>v[i+axis]))
  assert(span(fin)>minimum&&span(tip)<.5*span(fin),'Dorsal fin lost its taper')
}

// Each plane supports the measured spinning tire. Test each steering
// position separately since a convex hull of the entire steering sweep
// fills empty space behind the turned wheel.
function envelope(id){
  const sign=id%2?-1:1,front=id<16,track=front?halfTrack:rearHalfTrack
  const profile=new Map()
  for(let i=0;i<v.length;i+=stride)if(v[i+7]===id){
    const x=v[i]*sign-track,r=hypot(v[i+1]-rollingRadius,v[i+2]-(front?halfBase:-halfBase))
    profile.set(x,max(profile.get(x)||0,r))
  }
  assert(profile.size>=10,'Missing wheel '+id)
  const points=[...profile]
  assert(abs(max(...profile.values())-rollingRadius)<.0001,'Tire radius changed on wheel '+id)
  const planes=[]
  function add(x,y,z){
    let h=0
    for(const [dx,r] of points)h=max(h,dx*x+hypot(y,z)*r)
    // Cover submillimetre packing error at the tire shoulder.
    planes.push([x,y,z,h+.0002])
  }
  for(const k of [1,-1]){add(k,0,0);add(0,k,0);add(0,0,k)}
  for(const t of [0,-1,1,-2,2,-3,3,-4,4,-5,5]){
    const a=t*PI/12
    for(let j=0;j<36;j++){
      const b=j*PI/18
      add(sin(a),cos(a)*cos(b),cos(a)*sin(b))
    }
  }
  return planes
}

// Clip a chassis triangle against the swept volume. Checking only the
// three vertices would miss the old, very wide inner wheelhouse panel.
function overlaps(planes,poly){
  for(const [x,y,z,h] of planes){
    const side=p=>p[0]*x+p[1]*y+p[2]*z-h
    let prev=poly.at(-1),d=side(prev)
    const inside=[]
    for(const p of poly){
      const m=side(p)
      if((d>0)!==(m>0))inside.push(p.map((v,i)=>v+(prev[i]-v)*m/(m-d)))
      if(m<=0)inside.push(p)
      prev=p;d=m
    }
    if(!inside.length)return false
    poly=inside
  }
  return true
}

// Work in the hub frame. Transform body vertices with the actual
// suspension, then undo steering. The car's world transform cancels.
const poses=Array.from({length:15*120+1},(_,i)=>redlineMotion(i/120))
let roadGap=Infinity
for(let i=0;i<v.length;i+=stride){
  if(v[i+7]>=14||v[i+1]>.12)continue
  for(const m of poses){
    const y=carToWorld(m,[v[i],v[i+1],v[i+2]])[1]
    // The skirt follows the road in the production vertex shader.
    if(v[i+7]===10&&v[i+1]<.01){
      assert(abs(y-.008)<.02,'Exceeded skirt follower travel')
      continue
    }
    roadGap=Math.min(roadGap,y)
  }
}
assert(roadGap>.01,'Chassis touches pavement')
console.log('Minimum sprung ground clearance',roadGap)
for(let id=14;id<=17;id++){
  const sign=id%2?-1:1,front=id<16
  const x=sign*(front?halfTrack:rearHalfTrack),z=front?halfBase:-halfBase
  const planes=envelope(id)
  assert(overlaps(planes,[[-.12,-.28,-.5],[-.12,-.28,.5],[-.12,.45,0]]))
  const triangles=[]
  const points=new Map()
  for(let j=0;j<indices.length;j+=3){
    const ids=[indices[j],indices[j+1],indices[j+2]].map(i=>i*stride)
    if(v[ids[0]+7]>=14)continue
    // The tire fits in a .45 m sphere. Allow another .05 m for
    // the measured suspension motion, including the pitched nose.
    if([0,1,2].some(k=>[1,-1].some(s=>ids.every(i=>s*(v[i+k]-[x,rollingRadius,z][k])>.5))))continue
    const tri=ids.map(i=>{
      if(!points.has(i))points.set(i,[0,0,0])
      return points.get(i)
    })
    triangles.push({id:j/3,tri})
  }
  assert(triangles.length>0,'Missing coachwork')
  for(const m of poses){
    const [pitch,roll,heave]=m.suspension
    const c=cos(pitch),s=sin(pitch),r=cos(roll),t=sin(roll)
    const a=front?m.wheelSteer[id-14]:0,cs=cos(a),sn=sin(a)
    for(const [i,p] of points){
      const h=v[i+1]-rollingRadius,up=h*c+v[i+2]*s
      const dx=v[i]*r-up*t-x,dz=v[i+2]*c-h*s-z
      p[0]=sign*(dx*cs-dz*sn)
      p[1]=v[i+7]===10&&v[i+1]<.01?.008-rollingRadius:heave+v[i]*t+up*r
      p[2]=dx*sn+dz*cs
    }
    for(const {id:triangle,tri} of triangles){
      const [a,b,c]=tri
      let outside=false
      for(let k=0;k<6;k++){
        const [X,Y,Z,h]=planes[k]
        if(a[0]*X+a[1]*Y+a[2]*Z>h&&b[0]*X+b[1]*Y+b[2]*Z>h&&c[0]*X+c[1]*Y+c[2]*Z>h){
          outside=true
          break
        }
      }
      if(!outside)assert(!overlaps(planes,tri),'Wheel '+id+' intersects triangle '+triangle+' at '+m.shotTime+' s')
    }
  }
  console.log('Wheel',id,'clears',triangles.length,'nearby chassis triangles')
}
