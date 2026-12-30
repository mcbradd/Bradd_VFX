import {fitEquipment} from '../studies/realtime/scenes/salt/performance.js'
import {fitHead} from '../studies/realtime/scenes/salt/head-fit.js'
import * as T from '../studies/realtime/vendor/three.module.js'
import {helmet} from '../studies/realtime/scenes/salt/helmet.js'
import {rimY,up,down,aperture,centerX,visorDepth} from '../studies/realtime/scenes/salt/helmet-shell.js'
import {readFile} from 'node:fs/promises'
const scene=new T.Scene(),head=new T.Group()
scene.add(head)
const known=new Set()
const stage={T,groups:{head},register(mesh,material){known.add(mesh);head.add(mesh)}}
const model=helmet(stage)
model.update({pass:'final',light:0})
const file=await readFile('studies/realtime/data/salt-circuit/station/pilot/head.glb')
const size=file.readUInt32LE(12)
const desc=JSON.parse(file.subarray(20,20+size))
const a=desc.accessors[desc.meshes[0].primitives[0].attributes.POSITION],v=desc.bufferViews[a.bufferView]
const data=new Float32Array(file.buffer,file.byteOffset+size+28+(v.byteOffset||0)+(a.byteOffset||0),a.count*3)
const skull=new T.Group()
const attr=new T.BufferAttribute(data,3)
fitHead(T,attr)
fitEquipment(T,skull,model)
model.visor.updateMatrix()
model.shell.updateMatrix()
if(!model.shell.matrix.equals(model.visor.matrix))throw Error("Shell and visor mounts differ")
skull.updateMatrix()
const fit=model.visor.matrix.clone().invert().multiply(skull.matrix)
const expected=new T.Matrix4().makeTranslation(centerX-.010,0,0)
if(fit.elements.some((v,i)=>Math.abs(v-expected.elements[i])>1e-8))
  throw Error('Head must share the shell orientation, scale and eye midline')
if(!model.visor.scale.equals(new T.Vector3(1,1,1)))throw Error('Scaled shell')
attr.applyMatrix4(fit)
const temp=new T.Vector3()
let min=1,violations=0,limited=0
for(let i=0;i<data.length;i+=3){
  const [x,y,z]=data.subarray(i,i+3)
  const q=(y-rimY)/(y>=rimY?up:down),u=(x-centerX)/aperture(q)
  const r2=u*u+q*q
  if(r2>1)continue
  const depth=visorDepth(u,q)
  const gap=depth-z
  if(gap<min){min=gap;temp.set(x,y,z)}
  if(gap<0)violations++
  if(gap<.018)limited++
}
console.log('Analytic visor clearance',min,temp.toArray(),violations,limited)
// Project the actual fitted triangles, including the curved, uneven rim.
// The neck opening is intentional. Only sample the skull above the collar.
function clearance(g,axis,sign){
  const pos=g.attributes.position
  const u=(axis+1)%3,v=(axis+2)%3
  const cells=new Map()
  const cellSize=.01
  const tri=new T.Triangle()
  const points=[tri.a,tri.b,tri.c]
  function load(i){
    for(let j=0;j<3;j++)points[j].fromBufferAttribute(pos,g.index.getX(i+j))
  }
  for(let i=0;i<g.index.count;i+=3){
    load(i)
    const xs=points.map(p=>p.getComponent(u)),ys=points.map(p=>p.getComponent(v))
    for(let x=Math.floor(Math.min(...xs)/cellSize);x<=Math.floor(Math.max(...xs)/cellSize);x++){
      for(let y=Math.floor(Math.min(...ys)/cellSize);y<=Math.floor(Math.max(...ys)/cellSize);y++){
        const key=x+100*y
        if(!cells.has(key))cells.set(key,[])
        cells.get(key).push(i)
      }
    }
  }
  const ray=new T.Ray(),hit=new T.Vector3()
  ray.direction.set(0,0,0).setComponent(axis,sign)
  let gap=Infinity,samples=0,missing=0
  for(let i=0;i<attr.count;i++){
    ray.origin.fromBufferAttribute(attr,i)
    if(axis!==2||sign<0){
      if(ray.origin.y<.025)continue
    }else{
      const {x,y}=ray.origin
      const q=(y-rimY)/(y>=rimY?up:down)
      if(((x-centerX)/aperture(q))**2+q*q>1)continue
    }
    const depth=ray.origin.getComponent(axis)
    ray.origin.setComponent(axis,-sign)
    const key=Math.floor(ray.origin.getComponent(u)/cellSize)+100*Math.floor(ray.origin.getComponent(v)/cellSize)
    let outer=-Infinity
    for(const j of cells.get(key)||[]){
      load(j)
      if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,hit)){
        outer=Math.max(outer,sign*hit.getComponent(axis))
      }
    }
    if(!Number.isFinite(outer)){missing++;continue}
    samples++
    gap=Math.min(gap,outer-sign*depth)
  }
  if(!samples||!Number.isFinite(gap))throw Error('No projected clearance samples')
  console.log('Projected clearance',axis,sign,gap,samples,missing)
  if(missing)throw Error('Skull is outside the assembled envelope')
  return gap
}
const housing=model.shell.getObjectByName('Formed enamel shell')
const lens=model.visor.getObjectByName('Clear pressure visor')
// The nose extends above the lower skirt and into the visor cavity.
// The skirt alone is an open surface. Test both pieces on every axis,
// including the ring just inside the polygonal approximation of the seal.
const envelope=new T.BufferGeometry()
// Include the flexible seal where the high back of the helmet ends above the neck.
const g=housing.geometry,b=lens.geometry,r=model.shell.getObjectByName('Pressure seal').geometry
envelope.setAttribute('position',new T.Float32BufferAttribute([
  ...g.attributes.position.array,...b.attributes.position.array,...r.attributes.position.array],3))
envelope.setIndex([...g.index.array,...Array.from(b.index.array,i=>i+g.attributes.position.count),
  ...Array.from(r.index.array,i=>i+g.attributes.position.count+b.attributes.position.count)])
const lensGap=clearance(envelope,2,1)
const shellGaps=[[0,-1],[0,1],[1,1],[2,-1]].map(([axis,sign])=>clearance(envelope,axis,sign))
// Every vertex of the formed parts and hardpoints must have its
// reflected partner to within one micrometre in the assembly frame.
function symmetry(mesh){
  const q=mesh.geometry.attributes.position
  const cells=new Map()
  const key=(x,y,z)=>(Math.round(y*10000)*10000+Math.round(z*10000))*10000+Math.round(x*10000)
  const pts=Array.from({length:q.count},(_,i)=>new T.Vector3().fromBufferAttribute(q,i).applyMatrix4(mesh.matrix))
  for(const v of pts){
    const k=key(v.x,v.y,v.z)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push(v)
  }
  let worst=0
  for(const v of pts){
    const r=new T.Vector3(2*centerX-v.x,v.y,v.z)
    function nearest(x){
      for(const u of cells.get(key(x,r.y,r.z))||[])if(u.distanceTo(r)<1e-6)return u.distanceTo(r)
    }
    const d=nearest(r.x)??nearest(r.x+.0001)??nearest(r.x-.0001)
    if(d===undefined)throw Error('Off-axis '+mesh.name+' at '+v.toArray())
    worst=Math.max(worst,d)
  }
  console.log('Mirrored',mesh.name,pts.length,'maximum deviation (m)',worst)
}
let faces=0,invalid=0,degenerate=0
for(const group of [model.shell,model.visor]){
  group.traverse(mesh=>{
    if(!mesh.isMesh)return
    mesh.updateMatrix()
    symmetry(mesh)
    if(!known.has(mesh))throw Error('unregistered')
    const g=mesh.geometry,q=g.attributes.position,tri=new T.Triangle(),index=g.index
    for(let i=0;i<(index?.count||q.count);i+=3){
      for(const [k,p] of [[0,tri.a],[1,tri.b],[2,tri.c]])p.fromBufferAttribute(q,index?index.getX(i+k):i+k)
      const area=tri.getArea()
      faces++
      if(!Number.isFinite(area))invalid++
      if(area<1e-13)degenerate++
    }
  })
}
console.log('Meshes',known.size,'triangles',faces,'invalid',invalid,'degenerate',degenerate)
for(const pass of ['final','clay','ids','mesh','effects']){
  model.update({pass,light:.45})
  if(model.visor.visible!==['final','effects'].includes(pass))throw Error('visor pass')
  console.log('pass',pass,'visor visible',model.visor.visible)
}
if(faces>80000)throw Error('Check equipment tessellation')
if(lensGap<.018||shellGaps.some(gap=>gap<=0)||violations||limited||invalid||degenerate||!faces||min===1)throw Error('Helmet validation failed')
