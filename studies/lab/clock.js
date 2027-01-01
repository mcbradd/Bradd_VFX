import {T,V,tau,pi,world,fx,put,mat,mesh,box,ring,scene} from './common.js'
import {group,round,circle,bead} from './workshop.js?v=27010101'
const {cos,sin,sqrt,atan,tan}=Math
const moduleSize=.03
const pressure=pi/9

// Involute spur gears. The two flanks meet the pitch circle just shy of
// a quarter pitch from the tooth center, leaving a little running clearance.
function wheelShape(n,spokes){
 const pitch=n*moduleSize/2,base=pitch*cos(pressure)
 const root=pitch-1.25*moduleSize,tip=pitch+moduleSize
 const halfWidth=r=>{
  const u=sqrt(Math.max(0,(r/base)**2-1))
  return .24*tau/n+tan(pressure)-pressure-u+atan(u)
 }
 const shape=new T.Shape()
 const start=Math.max(root,base)
 circle(n,(a,i)=>{
  const point=(r,angle)=>shape.lineTo(r*cos(a+angle),r*sin(a+angle))
  const flare=halfWidth(start)+.048/n
  if(!i)shape.moveTo(root*cos(flare),-root*sin(flare))
  else point(root,-flare)
  for(const side of [-1,1]){
   for(let j=0;j<=5;j++){
    const r=start+(tip-start)*(side<0?j:5-j)/5
    point(r,side*halfWidth(r))
   }
   if(side<0)point(tip,0)
  }
  point(root,flare)
  point(root,pi/n)
 })
 shape.closePath()
 const outer=root-.048,inner=.112
 const half=pi/spokes
 circle(spokes,a=>{
  const cut=new T.Path()
  const angle=r=>half-Math.asin(.023/r)
  const point=(r,d)=>[r*cos(a+d),r*sin(a+d)]
  const lo=angle(inner),hi=angle(outer)
  cut.moveTo(...point(inner,-lo+.12))
  cut.absarc(0,0,inner,a-lo+.12,a+lo-.12,false)
  cut.quadraticCurveTo(...point(inner,lo),...point(inner+.014,angle(inner+.014)))
  cut.lineTo(...point(outer-.014,angle(outer-.014)))
  cut.quadraticCurveTo(...point(outer,hi),...point(outer,hi-.014/outer))
  cut.absarc(0,0,outer,a+hi-.014/outer,a-hi+.014/outer,true)
  cut.quadraticCurveTo(...point(outer,-hi),...point(outer-.014,-angle(outer-.014)))
  cut.lineTo(...point(inner+.014,-angle(inner+.014)))
  cut.quadraticCurveTo(...point(inner,-lo),...point(inner,-lo+.12))
  shape.holes.push(cut)
 })
 return shape
}

function relief(shape,depth,edge){
 return new T.ExtrudeGeometry(shape,{depth,bevelSize:edge,bevelThickness:edge,bevelSegments:2,curveSegments:12})
}

export function escapement(){
 const dial=group(world,0,1.8,0)
 const frame=mat(0x394454,.92,.37),enamel=new T.MeshPhysicalMaterial({color:0x112844,roughness:.46,specularIntensity:.64,envMapIntensity:.42})
 const brass=mat(0xe9b15c,1,.31),gold=mat(0xffdb88,1,.225)
 const silver=mat(0xcbd2d9,1,.27),blue=mat(0x435978,1,.27)
 const jewel=new T.MeshPhysicalMaterial({color:0x820c24,ior:1.76,roughness:.13}),ink=mat(0x10151d,0,.55)
 const copper=mat(0xf3a67f,1,.31)
 const light=put(new T.DirectionalLight(0xc8e4ff,1.42),-4,4,2,scene)
 light.target=put(new T.Object3D(),0,1.8,0,scene)
 put(new T.DirectionalLight(0xffdbaf,.85),2,1,-3,scene)

 // Stepped case, recessed dial and turned bezel.
 round(1.73,.29,frame,0,0,-.33,dial)
 round(1.64,.045,enamel,0,0,-.166,dial)
 for(const [radius,z,width,finish] of [[1.72,-.28,.025,brass],[1.72,-.16,.036,gold],[1.68,-.14,.018,brass],[1.5,-.14,.013,gold],[1.475,-.14,.008,ink]]){
  ring(radius,width,finish,0,0,z,dial)
 }
 const minutes=new T.InstancedMesh(new T.BoxGeometry(.01,.055,.016),silver,48)
 const hours=new T.InstancedMesh(new T.BoxGeometry(.035,.119,.016),gold,12)
 const mark=new T.Object3D()
 let minuteIndex=0
 circle(60,(a,i)=>{
  mark.position.set(1.59*sin(a),1.59*cos(a),-.135)
  mark.rotation.z=-a
  mark.updateMatrix()
  if(i%5)minutes.setMatrixAt(minuteIndex++,mark.matrix)
  else hours.setMatrixAt(i/5,mark.matrix)
 })
 for(const batch of [minutes,hours]){
  batch.castShadow=batch.receiveShadow=true
  batch.computeBoundingSphere()
  dial.add(batch)
 }
 function screw(parent,x,y,z,r,a){
  round(r,.028,silver,x,y,z,parent)
  const slot=box(1.7*r,.38*r,.004,ink,x,y,z+.015,parent)
  slot.rotation.z=a
 }
 for(const s of [-1,1]){
  const foot=group(dial,s*.92,-1.8,-.27)
  box(.59,.07,.79,frame,0,.035,0,foot)
  box(.5,.06,.68,brass,0,.1,0,foot)
  box(.32,.29,.47,frame,0,.27,0,foot)
  ring(.132,.015,brass,0,.28,.233,foot)
  screw(foot,0,.28,.24,.063,s*.65)
 }
 // The narrow counterbores read through the open spokes when the train turns.
 const train=[]
 const gears=new Map()
 function wheel(x,y,n,spokes,finish,phase,ratio){
  const pitch=n*moduleSize/2
  const assembly=group(fx,x,y+1.8,0)
  const rotor=group(assembly,0,0,0)
  const profile=n+':'+spokes
  if(!gears.has(profile))gears.set(profile,relief(wheelShape(n,spokes),.091,.0018))
  mesh(gears.get(profile),finish,0,0,-.0455,rotor)
  ring(pitch-.064,.008,finish,0,0,.046,rotor)
  ring(pitch-.081,.003,ink,0,0,.046,rotor)
  round(.11,.134,finish,0,0,0,rotor)
  round(.082,.155,ink,0,0,0,rotor)
  ring(.093,.008,gold,0,0,.067,rotor)
  round(.023,.009,ink,pitch-.063,0,.056,rotor)
  bead(.014,jewel,pitch-.063,0,.061,rotor)
  // One continuous arbor between a rear boss and the front jewel.
  round(.14,.018,ink,x,y,-.137,dial)
  ring(.126,.005,brass,x,y,-.126,dial)
  round(.103,.071,frame,x,y,-.11,dial)
  round(.088,.024,brass,x,y,-.076,dial)
  round(.067,.284,silver,0,0,.052,assembly)
  const radius=1.385/Math.hypot(x,y)
  const anchor=x<0&&y<0?[-.07,-1.37]:[radius*x,radius*y]
  const dx=anchor[0]-x,dy=anchor[1]-y
  const angle=Math.atan2(dy,dx),length=Math.hypot(dx,dy)
  const bridge=group(assembly,0,0,.164)
  bridge.rotation.z=angle
  const arm=new T.Shape()
  arm.moveTo(0,-.092)
  arm.bezierCurveTo(length*.35,-.055,length*.74,-.039,length,-.074)
  arm.absarc(length,0,.074,-pi/2,pi/2,false)
  arm.bezierCurveTo(length*.74,.039,length*.35,.055,0,.092)
  arm.absarc(0,0,.092,pi/2,pi*1.5,false)
  mesh(relief(arm,.055,.008),blue,0,0,-.0275,bridge)
  round(.076,.288,frame,length,0,-.174,bridge)
  round(.092,.026,brass,length,0,-.298,bridge)
  round(.089,.038,brass,length,0,-.062,bridge)
  round(.083,.014,silver,length,0,.032,bridge)
  ring(.059,.007,ink,length,0,.035,bridge)
  screw(bridge,length,0,.045,.046,-angle+.42)
  round(.103,.036,brass,0,0,.043,bridge)
  ring(.086,.008,gold,0,0,.061,bridge)
  round(.063,.022,ink,0,0,.066,bridge)
  bead(.047,jewel,0,0,.071,bridge)
  train.push({rotor,assembly,bridge,phase,ratio})
 }
 // Tooth centers face gaps at the line of centers. Every branch inherits
 // the same pitch travel with opposite sign across each external mesh.
 wheel(-.48,.16,48,6,brass,0,1)
 wheel(.6,.16,24,4,silver,pi/24,-2)
 wheel(.6,.79,18,3,brass,pi/18,48/18)
 wheel(.6,-.56,24,5,copper,0,2)
 wheel(-.48,-.92,24,4,silver,pi/24,-2)
 return {target:V(0,1.83,0),distance:5.66,angle:-.29,elev:.12,update(t,g,k,elapsed=t){
  const clock=k===1?Math.floor(elapsed*5)/5:elapsed
  const phase=clock*tau/18*g*(k===2?-1:1)
  train.forEach(({rotor,assembly,bridge,ratio,phase:offset},i)=>{
   rotor.rotation.z=offset+phase*ratio
   assembly.position.z=k===3?.34+i*.16:0
   bridge.position.z=k===3?.52:.164
  })
 }}
}
