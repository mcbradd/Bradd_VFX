import {fitEquipment} from '../studies/realtime/scenes/salt/performance.js'
import {fitHead} from '../studies/realtime/scenes/salt/head-fit.js'
import * as T from '../studies/realtime/vendor/three.module.js'
import {helmet} from '../studies/realtime/scenes/salt/helmet.js'
import {rimY,up,down,width,centerX,cut} from '../studies/realtime/scenes/salt/helmet-shell.js'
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
attr.applyMatrix4(model.visor.matrix.clone().invert().multiply(skull.matrix))
const temp=new T.Vector3()
let min=1,violations=0,limited=0
for(let i=0;i<data.length;i+=3){
  const [x,y,z]=data.subarray(i,i+3)
  const u=(x-centerX)/width,q=(y-rimY)/(y>=rimY?up:down)
  let r2=u*u+q*q
  if(r2>1)continue
  const depth=cut(u,q)[2]+.052*Math.sqrt(1-r2)
  const gap=depth-z
  if(gap<min){min=gap;temp.set(x,y,z)}
  if(gap<0)violations++
  if(gap<.018)limited++
}
console.log('Analytic visor clearance',min,temp.toArray(),violations,limited)
// Project the actual fitted triangles, including the curved, uneven rim.
// The neck opening is intentional. Only sample the skull above the collar.
function clearance(mesh,axis,sign){
  const {geometry:g}=mesh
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
      if(((x-centerX)/width)**2+((y-rimY)/(y>=rimY?up:down))**2>1)continue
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
  return gap
}
const housing=model.shell.getObjectByName('Formed enamel shell')
const lens=model.visor.getObjectByName('Clear pressure visor')
const lensGap=clearance(lens,2,1)
const shellGaps=[[0,-1],[0,1],[1,1],[2,-1]].map(([axis,sign])=>clearance(housing,axis,sign))
let faces=0,invalid=0,degenerate=0
for(const group of [model.shell,model.visor]){
  group.traverse(mesh=>{
    if(!mesh.isMesh)return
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
if(lensGap<.018||shellGaps.some(gap=>gap<=0)||violations||limited||invalid||degenerate||!faces||min===1)throw Error('Helmet validation failed')
