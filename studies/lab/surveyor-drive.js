import {manifold} from './surveyor-mounts.js'
import {T,V,mat,mesh,pi,tau} from './common.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'

// Distances from the knee pin. The force pair straddles the bending plane.
const crank=.72,lever=.82,track=.232
const barrelEnd=.636, tubeLength=.508, rodLength=.535
export function driveLength(reach,femur,tibia){
 const cosine=(femur*femur+tibia*tibia-reach*reach)/(2*femur*tibia)
 return Math.sqrt(crank*crank+lever*lever-2*crank*lever*cosine)
}
export function kneeCosine(length){
 return (crank*crank+lever*lever-length*length)/(2*crank*lever)
}

export function hydraulicKit(material){
 const iron=0x42444a,seal=0x171a20,steel=0x919499,brass=0xbe8648,paint=0xe6a240
 const chrome=mat(0xc0c5cc,.95,.22)
 const tool=material.clone()
 tool.roughness=.82
 // Bake both sides of each rigid stage into one local coordinate system.
 function stage(draw){
  const parts=[[],[]]
  function add(g,c,x=0,y=0,z=0){
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
   g.translate(x,y,z)
   const rgb=new T.Color(c??0xffffff),colors=new Float32Array(g.attributes.position.count*3)
   for(let j=0;j<colors.length;j+=3)rgb.toArray(colors,j)
   g.setAttribute('color',new T.BufferAttribute(colors,3))
   parts[c===null?1:0].push(g)
  }
  function turn(x0,x1,r,c,z,y=0,n=24,r1=r){
   add(new T.CylinderGeometry(r1,r,x1-x0,n).rotateZ(-pi/2),c,(x0+x1)/2,y,z)
  }
  function pin(x,y,z,r,d,c,n=20){
   add(new T.CylinderGeometry(r,r,d,n).rotateX(pi/2),c,x,y,z)
  }
  function eye(s,r){
   const z=s*track
   pin(0,0,z,r,.123,iron)
   pin(0,0,s*.159,r*.77,.08,steel)
   pin(0,0,s*.295,r*.87,.016,seal)
   pin(0,0,s*.307,r*.66,.011,steel)
   pin(0,0,s*.316,r*.49,.012,iron,10)
   pin(0,0,s*.325,r*.245,.01,seal,6)
   for(let j=0;j<4;j++){
    const a=(j+.5)*tau/4
    pin(Math.cos(a)*r*.73,Math.sin(a)*r*.73,s*.305,.005,.009,brass,6)
   }
  }
  for(const s of [-1,1])draw({s,z:s*track,add,turn,pin,eye})
  const group=new T.Group()
  parts.forEach((batch,i)=>{
   if(batch.length)mesh(mergeGeometries(batch),i?chrome:tool,0,0,0,group)
  })
  return group
 }
 const barrel=stage(({s,z,turn,pin,eye,add})=>{
  eye(s,.088)
  turn(.048,.114,.055,steel,z,0,16,.068)
  turn(.092,.143,.083,iron,z,0,12)
  turn(.141,.586,.071,iron,z)
  for(const x of [.142,.191,.522,.577]){
   turn(x,x+.016,.078,steel,z)
   turn(x+.016,x+.024,.075,seal,z)
  }
  turn(.167,.186,.074,brass,z)
  turn(.214,.497,.072,0x595d63,z)
  turn(.258,.318,.073,paint,z)
  for(let j=0;j<4;j++)turn(.268+j*.012,.272+j*.012,.0736,seal,z)
  turn(.569,.596,.084,iron,z,0,12)
  turn(.596,.61,.081,steel,z)
  turn(.61,.63,.072,brass,z)
  turn(.626,barrelEnd,.065,seal,z)
  // Pressure line, compression unions, and cross-drilled end blocks.
  for(const x of [.124,.556]){
   pin(x,0,z+s*.08,.025,.039,steel,6)
   pin(x,0,z+s*.103,.018,.017,brass,8)
   turn(x-.02,x+.02,.018,iron,z+s*.103,0,8)
   add(new T.BoxGeometry(.05,.051,.039),iron,x,0,z+s*.073)
  }
  turn(.14,.54,.009,steel,z+s*.103,0,10)
  for(const x of [.147,.512])turn(x,x+.026,.014,brass,z+s*.103,0,6)
  for(const y of [-.052,.052]){
   turn(.111,.594,.007,steel,z+s*.051,y,8)
   for(const x of [.105,.58])turn(x,x+.017,.011,seal,z+s*.051,y,6)
  }
 })
 const sleeve=stage(({z,turn})=>{
  turn(-tubeLength,-.034,.053,null,z)
  turn(-.053,-.04,.055,iron,z)
  turn(-.042,-.016,.062,steel,z,0,12)
  turn(-.017,-.008,.056,brass,z)
  turn(-.009,0,.048,seal,z)
 })
 const rod=stage(({s,z,turn,eye})=>{
  eye(s,.076)
  turn(-rodLength,-.072,.036,null,z)
  turn(-.115,-.089,.043,steel,z,0,12)
  turn(-.09,-.046,.052,iron,z,0,16,.047)
  turn(-.111,-.104,.044,brass,z)
 })
 // Bosses stay on the link, with the ram rotating about the through-pin.
 const mounts=stage(({s,pin,add})=>{
  pin(0,0,s*.147,.105,.043,iron)
  pin(0,0,s*.17,.087,.013,brass)
  for(const x of [-.097,.097]){
   add(new T.BoxGeometry(.07,.105,.029),iron,x,0,s*.148)
   for(const y of [-.032,.032])pin(x,y,s*.168,.014,.017,steel,6)
  }
 })
 return {barrel,sleeve,rod,mounts}
}

export function attachDrives(kit,copy,upper,lower,femurLength,body,front){
 const barrel=copy(kit.barrel,'twin barrels'),sleeve=copy(kit.sleeve,'sliding tubes'),rod=copy(kit.rod,'piston rods')
 const a=kit.mounts.clone(),b=kit.mounts.clone()
 upper.add(a);lower.add(b)
 a.position.x=femurLength-crank;b.position.x=lever
 const start=V(),end=V(),axis=V(),normal=V(),basis=new T.Matrix4()
 // Paired compression fittings on the underside of the camera-facing ram.
 if(front){
  const brass=mat(0xc68b46,.76,.29),steel=mat(0x85878b,.8,.31)
  for(const x of [.37,.54]){
   mesh(new T.CylinderGeometry(.035,.035,.046,6),steel,x,-.084,front*track,barrel)
   mesh(new T.CylinderGeometry(.026,.026,.033,12),brass,x,-.118,front*track,barrel)
  }
 }
 const route=lines(barrel.parent,upper,barrel,body,front)
 const drive={barrel,sleeve,rod,start,end,track}
 drive.pose=(side,stroke)=>{
  start.copy(a.position).applyQuaternion(upper.quaternion).add(upper.position)
  end.copy(b.position).applyQuaternion(lower.quaternion).add(lower.position)
  axis.subVectors(end,start).normalize()
  normal.crossVectors(side,axis).normalize()
  barrel.position.copy(start)
  barrel.quaternion.setFromRotationMatrix(basis.makeBasis(axis,normal,side))
  sleeve.quaternion.copy(barrel.quaternion)
  rod.quaternion.copy(barrel.quaternion)
  // Equal travel on the two stages leaves the gland and thread shoulders rigid.
  const lip=(stroke+barrelEnd-.056)*.5
  sleeve.position.copy(start).addScaledVector(axis,lip)
  rod.position.copy(start).addScaledVector(axis,stroke)
  route(side)
  drive.stroke=stroke
  drive.exposed=Math.min(lip-.053-barrelEnd,stroke-.115-lip)
  drive.overlap=Math.min(tubeLength+barrelEnd-lip,rodLength+lip-stroke)
 }
 return drive
}

// Two flexible feed hoses per leg. Sweep circular sections in the moving hinge
// frame so the fittings stay registered when the knee pole rotates.
function lines(parent,upper,barrel,body,front){
 const path=new T.CubicBezierCurve3(V(),V(),V(),V())
 const geo=new T.BufferGeometry(),steps=18,sides=8
 const pos=new T.BufferAttribute(new Float32Array(2*(steps+1)*sides*3),3)
 const normal=new T.BufferAttribute(new Float32Array(pos.array.length),3)
 const indices=[]
 const ring=Array.from({length:sides},(_,i)=>[Math.cos(i*tau/sides),Math.sin(i*tau/sides)])
 for(let r=0;r<2;r++)for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){
  const base=(r*(steps+1)+i)*sides
  const a=base+j,b=base+(j+1)%sides
  indices.push(a,b,a+sides,b,b+sides,a+sides)
 }
 geo.setIndex(indices);geo.setAttribute('position',pos);geo.setAttribute('normal',normal)
 const tube=mesh(geo,mat(0x242327,.19,.58,{side:T.DoubleSide}),0,0,0,parent)
 tube.name=barrel.name.replace('twin barrels','hoses')
 tube.frustumCulled=false
 const down=V(),radius=front ? .018 : .013
 const p=V(),d=V(),x=V(),y=V(),next=V()
 return side=>{
  let k=0
  for(const s of [-1,1]){
   if(front){
    // Launch below the hip and bow forward, with a separate bend radius
    // per line. The other tangent follows the rotating barrel fitting.
    path.v0.set(front*(manifold.x+s*manifold.spacing),manifold.y,
     manifold.z+manifold.depth+manifold.nozzle).applyMatrix4(body.matrix)
    path.v1.copy(path.v0)
    path.v1.z+=.36
    path.v1.y-=s>0?.34:.21
    path.v3.set(s>0?.54:.37,-.131,front*track).applyQuaternion(barrel.quaternion).add(barrel.position)
    down.set(0,-1,0).applyQuaternion(barrel.quaternion)
    path.v2.copy(path.v3).addScaledVector(down,s>0?.39:.29)
    path.v2.x=front*Math.max(.415,front*path.v2.x)
   }else{
    path.v0.set(.025,-.088,s*.158).applyQuaternion(upper.quaternion).add(upper.position)
    path.v1.set(.05,-.34,s*.36).applyQuaternion(upper.quaternion).add(upper.position)
    path.v3.set(.124,0,s*(track+.103)).applyQuaternion(barrel.quaternion).add(barrel.position)
    path.v2.set(.045,-.14,s*(track+.14)).applyQuaternion(barrel.quaternion).add(barrel.position)
   }
   for(let i=0;i<=steps;i++){
    const t=i/steps
    path.getPoint(t,p)
    path.getPoint(Math.min(1,t+.001),next)
    path.getPoint(Math.max(0,t-.001),d)
    d.subVectors(next,d).normalize()
    x.crossVectors(side,d).normalize()
    y.crossVectors(d,x)
    for(const [u,v] of ring){
     const a=x.x*u+y.x*v,b=x.y*u+y.y*v,c=x.z*u+y.z*v
     normal.setXYZ(k,a,b,c)
     pos.setXYZ(k++,p.x+a*radius,p.y+b*radius,p.z+c*radius)
    }
   }
  }
  pos.needsUpdate=normal.needsUpdate=true
 }
}
