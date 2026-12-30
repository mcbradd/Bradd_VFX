import {T,V,world,fx,tau} from './common.js'

const gravity=9.81
const up=V(0,1,0)
const limit=384

// Seeds belong to the event, so seeking never consumes the scene's random stream.
function randomStream(seed){
 let state=Math.floor(seed*4294967296)
 return ()=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return state/4294967296
 }
}

function stone(a,b,{seed,r}){
 const random=randomStream(seed)
 const model=(random()<.5?a:b).clone()
 const bounds=new T.Box3().setFromObject(model)
 const size=bounds.getSize(V())
 model.position.sub(bounds.getCenter(V()))
 const pivot=new T.Group()
 pivot.add(model)
 const scale=2*r/Math.max(size.x,size.y,size.z)
 pivot.scale.set(scale*(.85+random()*.45),scale*(1+random()*.46),scale)
 const axis=V(random()-.5,random()-.5,random()-.5).normalize()
 const spin=4+random()*8
 const orientation=new T.Quaternion().setFromEuler(new T.Euler(random()*tau,random()*tau,random()*tau))
 const rest=orientation.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,spin*.13))
 // Evaluate the lowest mesh vertex at entry and rest only, outside the frame loop.
 function support(rotation){
  pivot.quaternion.copy(rotation)
  pivot.updateMatrixWorld(true)
  let bottom=Infinity
  model.traverse(o=>{
   if(!o.isMesh)return
   const p=o.geometry.attributes.position
   const m=o.matrixWorld.elements
   for(let i=0;i<p.count;i++){
    bottom=Math.min(bottom,m[1]*p.getX(i)+m[5]*p.getY(i)+m[9]*p.getZ(i)+m[13])
   }
  })
  return -bottom
 }
 const contact=support(orientation),settled=support(rest)
 const angle=seed*tau, speed=.42+.77*seed
 const dx=speed*Math.cos(angle),dz=speed*Math.sin(angle)
 const fall=8.4+random()*2.6
 const parcels=[]
 // A torn crown with clustered lobes, satellite drops and a delayed central jet.
 const lobes=5+Math.floor(random()*5)
 for(let i=0;i<lobes;i++){
  const heading=angle+tau*(i+random()*.65)/lobes
  const strength=.46+.42*random()+.16*Math.cos(heading-angle)
  for(let j=0;j<18;j++){
   const direction=heading+(random()-.5)*.54
   const velocity=fall*strength*(.36+.32*random())
   const spread=velocity*(.27+.45*random())
   parcels.push({
    lag:.012+random()*.1, x:Math.cos(direction)*r*.65,z:Math.sin(direction)*r*.65,
    vx:Math.cos(direction)*spread+dx*.53, vz:Math.sin(direction)*spread+dz*.53,
    vy:velocity*(.56+.32*random()), size:r*(.012+.057*random()**3)
   })
  }
 }
 for(let i=0;i<18;i++){
  parcels.push({
   lag:.11+random()*.12,x:0,z:0,vx:dx*.38+random()-.5,vz:dz*.38+random()-.5,
   vy:fall*(.18+.24*random()),size:r*(.016+.052*random()**2)
  })
 }
 return {pivot,axis,orientation,spin,contact,settled,dx,dz,fall,parcels}
}

export function entry(a,b){
 const rocks=new Map()
 const spray=new T.InstancedMesh(new T.SphereGeometry(1,6,4),
  new T.MeshPhysicalMaterial({color:0xd3eff3,roughness:.15,clearcoat:1,transparent:true,opacity:.93,depthWrite:false}),limit)
 spray.instanceMatrix.setUsage(T.DynamicDrawUsage)
 spray.frustumCulled=false
 fx.add(spray)
 const dummy=new T.Object3D(),velocity=V(),rotation=new T.Quaternion()
 return function update(t,events,gain){
  for(const rock of rocks.values())rock.pivot.visible=false
  let count=0
  for(const {x,z,y=0,age,r,seed} of events){
   if(age < -1.15)continue
   if(!rocks.has(seed)){
    const rock=stone(a,b,{seed,r})
    rocks.set(seed,rock)
    world.add(rock.pivot)
   }
   const {pivot,axis,orientation,spin,contact,settled,dx,dz,fall,parcels}=rocks.get(seed)
   pivot.visible=age>=-fall/gravity
   if(!pivot.visible)continue
   // Free fall above the surface. Drag quickly damps translation and spin below it.
   const travel=age<0?age:.13*(1-Math.exp(-age/.13))
   const height=age<0?y+contact-fall*age-.5*gravity*age*age:
    Math.max(-.8+settled,y+contact-fall*age/(1+3.1*age))
   pivot.position.set(x+dx*travel,height,z+dz*travel)
   pivot.quaternion.copy(orientation).multiply(rotation.setFromAxisAngle(axis,spin*travel))
   if(age<=0||age>1.15)continue
   const energy=Math.sqrt(gain)
   for(const drop of parcels){
    const u=age-drop.lag
    const height=u*(drop.vy*energy-.5*gravity*u)
    if(u<=0||height<=0||count>=limit)continue
    dummy.position.set(x+drop.x+drop.vx*u,y+height,z+drop.z+drop.vz*u)
    velocity.set(drop.vx,drop.vy*energy-gravity*u,drop.vz)
    const size=1.65*drop.size*Math.min(1,height/.025)
    dummy.scale.set(size,size*(1+.38*velocity.length()),size)
    dummy.quaternion.setFromUnitVectors(up,velocity.normalize())
    dummy.updateMatrix()
    spray.setMatrixAt(count++,dummy.matrix)
   }
  }
  spray.visible=count>0
  spray.count=count
  spray.instanceMatrix.needsUpdate=true
 }
}
