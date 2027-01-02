import {T,V,put} from './common.js'
import {tread} from './surveyor-support.js?v=119429677193995'

// All positions are in the same yaw-local frame as the solved walker.
export function buildRigView(walk,body){
 const root=put(new T.Group())
 root.name='Surveyor / IK rig'
 root.visible=false
 const blue=0x80deff,pink=0xff97df,gold=0xffd269,mint=0x7bffd0
 const up=V(0,1,0),axis=V(),end=V(),matrix=new T.Matrix4()
 const ball=new T.SphereGeometry(.068,12,8)
 const rod=new T.CylinderGeometry(.012,.012,1,6)
 const ring=new T.TorusGeometry(.305,.012,6,44).rotateX(Math.PI/2)
 const diamond=new T.OctahedronGeometry(.07)
 const box=new T.BoxGeometry(.19,.19,.19)
 const link=new T.OctahedronGeometry(1)
 const pos=link.attributes.position
 for(let j=0;j<pos.count;j++){
  const y=pos.getY(j)
  pos.setXYZ(j,pos.getX(j)*.103,y===0?.17:y>0?1:0,pos.getZ(j)*.103)
 }
 link.computeVertexNormals()
 function shape(g,color,parent=root){
  return put(new T.Mesh(g,new T.MeshBasicMaterial({color,toneMapped:false})),0,0,0,parent)
 }
 function outline(g,color,parent=root){
  return put(new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color,toneMapped:false})),0,0,0,parent)
 }
 const colors=[]
 for(let i=0;i<pos.count;i++){
  const shade=.65+.35*link.attributes.normal.getX(i)
  colors.push(shade,shade,shade)
 }
 link.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 function bone(){
  const b=shape(link,0x1677ae)
  b.material.vertexColors=true
  outline(link,blue,b)
  return b
 }
 function span(o,a,b){
  axis.subVectors(b,a)
  o.position.copy(a)
  if(o.geometry===rod)o.position.lerp(b,.5)
  o.scale.y=axis.length()
  o.quaternion.setFromUnitVectors(up,axis.normalize())
 }
 function guide(color){
  const line=put(new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),
   new T.LineDashedMaterial({color,dashSize:.055,gapSize:.04,toneMapped:false})),0,0,0,root)
  const distance=new T.Float32BufferAttribute([0,0],1)
  line.geometry.setAttribute('lineDistance',distance)
  line.frustumCulled=false
  return (a,b)=>{
   const p=line.geometry.attributes.position
   p.setXYZ(0,a.x,a.y,a.z)
   p.setXYZ(1,b.x,b.y,b.z)
   p.needsUpdate=true
   distance.setX(1,a.distanceTo(b))
   distance.needsUpdate=true
  }
 }
 const mass=shape(ball,0xffffff)
 mass.scale.setScalar(1.35)
 const control=shape(ring,blue)
 control.scale.setScalar(2)
 const legs=walk.joints.map(([hip,knee,ankle],i)=>{
  const drive=walk.drives[i],cylinder=shape(rod,0xc6a2ff)
  const pinA=shape(ball,0xc6a2ff),pinB=shape(ball,0xc6a2ff)
  pinA.scale.setScalar(.56)
  pinB.scale.setScalar(.56)
  const upper=bone(),lower=bone(),mount=shape(rod,blue)
  const a=shape(ball,blue),b=shape(ball,blue),c=shape(ball,gold)
  const handle=outline(box,gold),pole=shape(diamond,pink)
  const reach=guide(gold),bend=guide(pink),landing=guide(gold)
  const sole=shape(ring,mint),normal=shape(rod,mint),load=shape(rod,0xffffff)
  const target=shape(ring,gold)
  target.scale.setScalar(.74)
  const pins=put(new T.InstancedMesh(new T.SphereGeometry(.017,6,4),sole.material,tread.length),0,0,0,sole)
  tread.forEach((p,j)=>pins.setMatrixAt(j,matrix.makeTranslation(p.x,0,p.z)))
  return p=>{
   span(cylinder,drive.start,drive.end)
   pinA.position.copy(drive.start)
   pinB.position.copy(drive.end)
   a.position.copy(hip)
   b.position.copy(knee)
   c.position.copy(ankle)
   span(mount,control.position,hip)
   span(upper,hip,knee)
   span(lower,knee,ankle)
   handle.position.copy(ankle)
   handle.quaternion.copy(p.orientation)
   pole.position.copy(knee).addScaledVector(p.pole,.34)
   reach(hip,ankle)
   bend(knee,pole.position)
   sole.position.copy(p.foot).addScaledVector(p.normal,.025)
   sole.quaternion.copy(p.orientation)
   sole.material.color.set(p.sliding?0xff8274:p.load?mint:gold)
   normal.material.color.copy(sole.material.color)
   span(normal,p.foot,end.copy(p.foot).addScaledVector(p.normal,.39))
   load.visible=p.load>0
   if(load.visible)span(load,p.foot,end.copy(p.foot).addScaledVector(up,p.load/850))
   const q=p.target
   target.visible=p.swing>0||p.slip>0
   target.position.set(q.x,q.y+.045,q.z)
   target.quaternion.setFromUnitVectors(up,end.set(-q.dx,1,-q.dz).normalize())
   landing(sole.position,target.visible?target.position:sole.position)
  }
 })
 root.update=()=>{
  const {comX,comZ,poses}=walk.state
  mass.position.set(comX,body.position.y,comZ)
  control.position.copy(body.position)
  control.position.y-=.092
  legs.forEach((update,i)=>update(poses[i]))
 }
 return root
}
