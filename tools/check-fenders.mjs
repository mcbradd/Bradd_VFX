import * as T from '../studies/realtime/vendor/three.module.js'
import {fenders} from '../studies/realtime/scenes/salt/rally/fenders.js'
import {finishes} from '../studies/realtime/scenes/salt/rally/workshop.js'
import {readFileSync} from 'node:fs'
const axes=JSON.parse(readFileSync(new URL('../studies/realtime/data/salt-circuit/rally/camera.json',import.meta.url)))
const L=axes.base[6],W=axes.base[7]-.164
const body=new T.Group()
fenders(T,body,finishes(T))
const tris=[]
body.traverse(obj=>{
  if(!obj.geometry)return
  const a=obj.geometry.attributes.position
  for(let i=0;i<a.count;i+=3){
    const points=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(a,i+k))
    tris.push(points)
  }
})
for(const side of [-1,1])for(const front of [true,false]){
  let min=Infinity,coord
  const radius=front?.643:.677
  const origin=new T.Vector3(side*W,radius+(front?.013:.025),L*(front?1:-1))
  const axles=front?[-.055,0,.055]:[0]
  for(const steer of axles){
    const transform=new T.Matrix4().makeRotationY(-steer)
    for(const tri of tris){
      const [a,b,c]=tri.map(p=>p.clone().sub(origin).applyMatrix4(transform))
      if(Math.min(Math.abs(a.z),Math.abs(b.z),Math.abs(c.z))>1.4)continue
      const size=Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))
      const steps=Math.max(2,Math.ceil(size/.005))
      for(let i=0;i<=steps;i++)for(let j=0;j<=steps-i;j++){
        const u=i/steps,v=j/steps
        const x=a.x*(1-u-v)+b.x*u+c.x*v
        const y=a.y*(1-u-v)+b.y*u+c.y*v-.028
        const z=a.z*(1-u-v)+b.z*u+c.z*v
        const radial=Math.hypot(y,z)-radius
        const axial=Math.abs(x)-.225
        const clearance=Math.hypot(Math.max(0,radial),Math.max(0,axial))
        if(clearance<min){
          min=clearance
          coord=[x,y,z]
        }
      }
    }
  }
  console.log(front?'front':'rear',side,'clearance',min.toFixed(4),'sample',coord.map(x=>x.toFixed(4)))
}
