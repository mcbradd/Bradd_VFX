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
fitHead(T,skull,1,attr)
skull.updateMatrix()
attr.applyMatrix4(skull.matrix)
const temp=new T.Vector3()
let min=1,violations=0,limited=0
for(let i=0;i<data.length;i+=3){
  const [x,y,z]=data.subarray(i,i+3)
  const u=(x-centerX)/width,q=(y-rimY)/(y>=rimY?up:down)
  let r2=u*u+q*q
  if(r2>1)continue
  const depth=cut(u,q)[2]+.089*Math.sqrt(1-r2)
  const gap=depth-z
  if(gap<min){min=gap;temp.set(x,y,z)}
  if(gap<0)violations++
  if(gap<.018)limited++
}
console.log('Analytic visor clearance',min,temp.toArray(),violations,limited)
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
if(violations||limited||invalid||degenerate||!faces||min===1)throw Error('Helmet validation failed')
