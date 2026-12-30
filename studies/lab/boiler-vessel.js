import {T,V,tau,mesh,world,fx,rand} from './common.js'
import {pivot,turn,flange,shaft,stem,bar,rivet,nut,bead,extrude,pipe,wheel,batch,ease,geometry} from './boiler-metal.js?v=8'
const {PI,cos,sin}=Math
const up=g=>{g.rotation.x=-PI/2;return g}
const blackbody=()=>new T.MeshBasicMaterial({color:0x000000})

// A common arch defines the negative space in the tube sheet, door jamb,
// deep firebrick return and hinged door. Coordinates are in vessel space.
function arch(w,h,crown=.21,Path=T.Shape){
 const s=new Path()
 s.moveTo(-w,-h);s.lineTo(w,-h);s.lineTo(w,h-crown)
 s.quadraticCurveTo(0,h+crown,-w,h-crown);s.closePath()
 return s
}
function firebox(root,m,coals,glow){
 const opening=arch(.384,.306,.086,T.Path)

 // Extrude centered around the firebox. Offset the outer circle above the arch.
 const outer=new T.Shape();outer.absarc(0,.48,1.323,0,tau,false)
 outer.holes.push(opening)
 extrude(outer,.096,m.plate,0,-.48,2.03,root,.009)
 const door=pivot(0,-.48,0,root)
 door.scale.set(.85,.85,1)
 const collar=arch(.624,.69,.46)
 collar.holes.push(arch(.449,.356,.10,T.Path))
 extrude(collar,.116,m.cool,0,0,2.13,door,.014)
 const lip=arch(.498,.406,.116)
 lip.holes.push(arch(.441,.35,.099,T.Path))
 extrude(lip,.078,m.steel,0,0,2.248,door,.008)
 const throat=arch(.518,.446,.119)
 throat.holes.push(arch(.465,.373,.096,T.Path))
 extrude(throat,.84,m.iron,0,0,1.293,door,.003)
 extrude(arch(.489,.401,.097),.018,glow,0,0,1.276,door,.002)
 for(const x of [-.549,.549]){
  for(const y of [-.592,.387])nut(.029,m.steel,x,y,2.254,door)
  for(const y of [-.257,.201]){
   bar(.118,.09,.097,m.cool,x,y,2.278,door)
   stem(.041,.155,m.steel,x,y,2.345,door)
   for(const dy of [-.069,.069])stem(.046,.02,m.cool,x,y+dy,2.345,door)
  }
 }
 for(const x of [-.296,0,.296])nut(.028,m.steel,x,.613-.57*x*x,2.254,door)
 // With the hinge swung beyond a right angle the heat-scaled inside is visible.
 const hatch=pivot(-.548,0,2.353,door)
 hatch.rotation.y=-2.45
 extrude(arch(.514,.415,.12),.062,m.cool,.531,0,-.032,hatch,.012)
 extrude(arch(.467,.363,.107),.039,m.iron,.531,0,-.074,hatch,.008)
 extrude(arch(.411,.307,.101),.012,m.slag,.531,0,-.089,hatch,.007)
 for(const x of [.104,.97])for(const y of [-.319,.24])rivet(.018,m.steel,x,y,-.076,hatch).rotation.y=PI
 for(const y of [-.263,.2]){
  bar(.91,.055,.043,m.steel,.5,y,.044,hatch)
  bar(.18,.068,.049,m.steel,.068,y,-.007,hatch)
  for(let i=0;i<6;i++)nut(.016,m.caseMetal,.115+i*.151,y,.069,hatch)
 }
 pipe([[1.022,-.006,.028],[1.111,-.006,.028],[1.224,-.229,.028]],.017,m.steel,hatch)
 shaft(.044,.115,m.steel,1,-.008,0,hatch)
 // Embedded refractory and an irregular bed of coke, with gaps to the radiant floor.
 bar(.891,.012,.987,coals,0,-.329,1.765,door)
 const clinkers=new T.DodecahedronGeometry(1)
 for(let i=0;i<158;i++){
  const x=rand()*.804-.402,z=1.384+rand()*.813,r=.016+rand()**3*.07
  const o=mesh(clinkers,i%7?m.slag:coals,x,-.324+.28*r+(2.19-z)*.087,z,door)
  o.scale.set(r,.84*r,1.37*r);o.rotation.set(rand()*tau,rand(),rand())
 }
 for(let i=0;i<18;i++){
  const size=.031+rand()*.061,x=(i%9-4)*.087
  const o=mesh(clinkers,m.slag,x,-.267+rand()*.041+.018*cos(27*x),2.13+rand()*.116,door)
  o.scale.set(size,1.1*size,1.34*size);o.rotation.set(rand(),rand()*tau,rand())
 }
 for(let i=0;i<60;i++){
  const o=mesh(clinkers,m.slag,.176+rand()*.716,-.254+rand()**2*.187,-.095,hatch)
  o.scale.set(.008+rand()*.032,.017,.012);o.rotation.z=rand()*tau
 }
}

function valve(root,m,x,y,z,reach,r,yaw=0,elevation=0){
 const pivotValve=pivot(x,y,z,root)
 pivotValve.rotation.y=yaw;pivotValve.rotateX(elevation)
 const s=r*.46
 shaft(s,reach*.58,m.cool,0,0,reach*.29,pivotValve)
 for(const d of [0,.055,reach*.55]){
  flange(s*1.52,.038,m.steel,0,0,d,pivotValve)
  for(let i=0;i<6;i++)nut(.116*s,m.caseMetal,s*1.224*cos(i*PI/3),s*1.224*sin(i*PI/3),d+.038,pivotValve)
 }
 shaft(.25*s,reach*.49,m.steel,0,0,.75*reach,pivotValve)
 shaft(.62*s,.073,m.cool,0,0,reach*.66,pivotValve,8)
 wheel(r,m,0,0,reach,pivotValve,5)
}
function outlet(root,m,x,y,z,vertical,r,depth){
 const nozzle=pivot(x,y,z,root)
 if(vertical)up(nozzle)
 turn([[r,-depth],[r,-.043],[r*1.23,-.039],[r*1.23,-.009],[r*1.16,0],[r*.73,0],
  [r*.73,-.008],[r*.73,-depth],[.001,-depth]],m.steel,0,0,0,nozzle)
 const d=depth*.71
 for(const v of [-d-.049,-d])flange(r*1.62,.041,m.cool,0,0,v,nozzle,r*.92)
 for(let i=0;i<8;i++)nut(.124*r,m.steel,r*1.32*cos(i*PI/4),r*1.32*sin(i*PI/4),-d+.042,nozzle)
 shaft(.74*r,.004,m.black,0,0,-depth+.009,nozzle)
}
function trim(root,front,m){
 for(const z of [1.988,-2.656]){
  flange(1.36,.108,m.cool,0,0,z,root,1.238)
  for(const v of [z,z+.097])bead(1.346,.014,m.steel,0,0,v,root,96)
  for(let i=0;i<60;i++){
   const a=i*tau/60
   rivet(.021,m.steel,1.357*cos(a),1.357*sin(a),z+.046,root).rotation.set(-PI/2,0,a-PI/2,'ZXY')
   nut(.025,m.steel,1.27*cos(a),1.27*sin(a),z+.147,root)
  }
 }
 shaft(1.317,.127,m.plate,0,0,-2.655,root,96)
 for(let i=0;i<44;i++)rivet(.025,m.steel,1.224*cos(i*tau/44),1.224*sin(i*tau/44),-2.719,root).rotation.y=PI
 // Front valve stems, inspection plate and external capillary loops.
 valve(front,m,-.944,.406,2.122,.526,.184)
 valve(front,m,.991,-.346,2.122,.218,.077,0,-PI/2+.48)
 shaft(.306,.058,m.cool,-.226,.734,2.149,front,56)
 for(let i=0;i<10;i++)nut(.019,m.steel,-.226+.255*cos(i*tau/10),.734+.255*sin(i*tau/10),2.18,front)
 outlet(front,m,-.37,.66,2.74,false,.068,.577)
 for(const x of [-.44,-.31]){
  pipe([[x,.66,2.19],[x,.66,2.39],[x,1.496,2.39],[x,1.496,1.64],[x,1.28,1.64]],.021,m.steel,front)
  for(const y of [.724,.948])stem(.032,.047,m.cool,x,y,2.39,front)
  stem(.047,.073,m.cool,x,1.304,1.64,front)
 }
 pipe([[-.944,.51,2.413],[-.944,1.038,2.413],[-.944,1.038,1.63],[-.944,.827,1.63]],.026,m.steel,front)
 for(const sign of [-1,1]){
  const x=.94*sign
  pipe([[x,-.358,2.127],[x,-.358,2.276],[x,1.05,2.276],[x,1.05,-2.489],[x,.877,-2.489]],.024,m.steel,root)
  for(const y of [-.327,.673,.852])stem(.034,.057,m.cool,x,y,2.276,root)
  for(const z of [1.702,.466,-1.14,-2.23]){
   stem(.028,.151,m.cool,x,.977,z,root)
   stem(.042,.028,m.steel,x,1.044,z,root)
  }
  if(sign<0)valve(root,m,-1.136,-.625,1.484,.344,.205,-PI/2)
 }
 outlet(root,m,0,1.79,.73,true,.057,.475)
 outlet(root,m,-.21,1.71,.73,true,.052,.441)
 outlet(root,m,.31,1.69,-1.88,true,.072,.467)
 valve(root,m,.31,1.462,-1.88,.449,.162,PI/2)
 up(wheel(.127,m,0,1.727,.73,root))
 // Riveted smoke stack, collar, mouth and dark lining.
 up(turn([[.36,1.20],[.36,1.352],[.336,1.4],[.314,1.42],[.314,3.241],
  [.327,3.28],[.327,3.309],[.287,3.309],[.287,1.20],[.001,1.20]],m.cool,0,0,-1.31,root,64))
 for(const y of [1.39,1.485,3.19]){
  up(flange(.363,.055,m.steel,0,y,-1.31,root))
  for(let i=0;i<16;i++){
   const a=tau*i/16
   rivet(.019,m.caseMetal,.363*sin(a),y+.028,-1.31+.363*cos(a),root).rotation.y=a
  }
 }
}

// At failure the tube sheet has torn through the firehole and the valve
// seat. Keep the retaining flange. Cut a recessed, irregular through-opening
// in a second thick casting, and fold the torn lugs away from that aperture.
function rupture(m){
 const front=pivot(0,1.61,0),broken=pivot(0,1.61,0)
 const handle=pivot(.641,2.165,2.124)
 valve(handle,m,0,0,0,.419,.212)
 batch(handle)
 const land=new T.Shape()
 land.moveTo(-.207,.06)
 for(const [x,y] of [[-.109,.201],[.003,.192],[.094,.278],[.218,.03],[.192,-.146],[.088,-.101],[.03,-.243],[-.172,-.174]])
  land.lineTo(x,y)
 land.closePath()
 const seat=extrude(land,.076,m.slag,0,0,-.079,handle,.007)
 const sheet=new T.Shape(),hole=new T.Path()
 sheet.absarc(0,0,1.323,0,tau,false)
 const edge=[]
 for(let i=0;i<69;i++){
  const a=tau*i/69
  const r=1.032+.092*sin(5*a)+.042*sin(17*a)+.071*cos(27*a)-.127*cos(3*a)
  edge.push([Math.min(1.201,r)*cos(a),Math.min(1.201,r)*sin(a)])
 }
 hole.moveTo(...edge[0])
 for(let i=1;i<edge.length;i++)hole.lineTo(...edge[i])
 hole.closePath();sheet.holes.push(hole)
 extrude(sheet,.096,m.slag,0,0,2.03,broken,.006)
 // Torn teeth have volume and retain the short cut edge at grazing angles.
 for(const i of [1,4,7,11,15,20,26,31,39,43,48,52,58,61,65]){
  const a=tau*i/69
  const tooth=new T.Shape()
  tooth.moveTo(-.106,.068);tooth.lineTo(.124,.064);tooth.lineTo(.082,-.092)
  tooth.lineTo(.041,-.066);const length=.116+.082*(1+cos(19*a))
  tooth.lineTo(.018+.028*sin(a*8),-length)
  tooth.lineTo(-.049,-length*(.71+.29*sin(7*a)))
  tooth.lineTo(-.076,-.097);tooth.closePath()
  const lug=extrude(tooth,.047,m.graphite,...edge[i],2.067,broken,.004)
  lug.rotation.set(-.27-.45*cos(13*a),0,a-PI/2,'ZXY')
 }
 const fire=blackbody()
 const heart=mesh(new T.SphereGeometry(1.205,42,22),fire,0,0,1.15,broken)
 heart.scale.z=.642;heart.castShadow=false
 for(let i=0;i<5;i++){
  const a=.46+i*1.18
  const bore=pivot(1.047*cos(a),1.047*sin(a),1.737,broken)
  bore.rotation.set(.19*sin(3*a),.24*cos(7*a),a)
  turn([[.089,-.25],[.089,.21],[.071,.21],[.071,-.24]],m.slag,0,0,0,bore,18)
 }
 batch(broken)
 function update(blast,heat){
  const age=Math.max(0,blast-.083)
  front.visible=age===0
  broken.visible=seat.visible=age>0
  const incandescence=heat*6.3*Math.exp(-age*.72)
  fire.color.setRGB(incandescence,.314*incandescence,.052*incandescence)
  // The handwheel carries the torn valve seat down and out in front.
  handle.position.set(.641-.48*age,Math.max(.328,2.165+.83*age-4.905*age*age),2.124+age*2.62)
  handle.rotation.set(-age*4.74,age*3.9,-age*2.73)
 }
 return {front,update}
}

// The hot seam propagates away from the front flange. The milled edge narrows
// with distance and loses both temperature and luminance towards the rear.
function hotJoint(){
 const xyz=[],color=[],uv=[],idx=[]
 const material=blackbody();material.vertexColors=true;material.side=T.DoubleSide
 for(let i=0;i<=96;i++){
  const u=i/96,v=1-u
  const power=v**1.56*(.92+.07*sin(127*u)+.04*sin(250*u))
  const half=.002+.007*v**1.1
  for(const sign of [-1,1]){
   xyz.push(0,sign*half+.00125*sin(u*92),-4.588*u)
   color.push(power,power*v**.64,power*v)
   uv.push(i/96,sign*.5+.5)
  }
  const k=i*2
  if(i)idx.push(k-2,k-1,k+1,k-2,k+1,k)
 }
 const geo=geometry(xyz,idx,uv)
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 const strip=mesh(geo,material,1.348,1.61,1.984,world)
 strip.castShadow=false
 return (t,heat,blast)=>{
  const split=ease(9.85,13.31,t)
  strip.visible=heat>0&&split>0&&blast<.043
  strip.scale.z=Math.max(.001,split)
  strip.scale.y=.61+.51*split
  material.color.setRGB(heat*5.24,heat*.92,heat*.108)
 }
}

// A single cylindrical chart split along the riveted joint. Each plate keeps
// the same UVs all the way through the release and has a freshly cut edge.
// Evaluate in undeformed plate coordinates. The rib is a fixed boundary,
// with quadratic flex out to the cut. Inverse-transpose the local Jacobian
// so the metal highlight follows the same wave as the bolts and shadow.
function bendingSkin(group,sign,mid,radius){
 batch(group,true)
 const hinge=radius*sin(.56)
 const streams=[]
 for(const child of group.children){
  if(!child.isMesh)continue
  const {position,normal}=child.geometry.attributes
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  const rest=position.array.slice()
  const profile=new Float32Array(rest.length)
  for(let i=0;i<rest.length;i+=3){
   const y=sign*rest[i+1],z=rest[i+2]
   const v=Math.min(1,Math.max(0,1-y/hinge))
   const buckle=1+.19*cos(6*(z-mid))+.052*sin(14*z)
   profile[i]=v*v*buckle
   profile[i+1]=v<1?-2*sign*v*buckle/hinge:0
   profile[i+2]=v*v*(-1.14*sin(6*(z-mid))+.728*cos(14*z))
  }
  streams.push({position,normal,rest,basis:normal.array.slice(),profile})
  child.geometry.computeBoundingSphere()
  child.geometry.boundingSphere.radius+=.38
 }
 let previous=0
 return (age,preload)=>{
  const curl=ease(0,.172,age)
  const bend=.023*preload+curl*(.144+.023*sin(9*mid)+.068*sin(age*19)*Math.exp(-age*3))
  if(previous===bend)return
  previous=bend
  const lift=sign*.49*curl
  for(const {position,normal,rest,basis,profile} of streams){
   const p=position.array,n=normal.array
   if(bend===0){p.set(rest);n.set(basis)}
   else for(let i=0;i<p.length;i+=3){
    const dx=profile[i]*bend,dy=profile[i+1]*bend,dz=profile[i+2]*bend
    p[i]=rest[i]+dx;p[i+1]=rest[i+1]+lift*dx
    const x=basis[i],y=(basis[i+1]-dy*x)/(1+lift*dy),z=basis[i+2]-dz*(x+lift*y)
    const scale=1/Math.sqrt(x*x+y*y+z*z+1e-20)
    n[i]=x*scale;n[i+1]=y*scale;n[i+2]=z*scale
   }
   position.needsUpdate=normal.needsUpdate=true
  }
 }
}
function jacket(root,m){
 const plates=[],radius=1.323
 const joint=hotJoint()
 function section(a,b,start,end,moving=false){
  const p=pivot(0,0,0,root)
  const n=Math.ceil((b-a)*21),nz=moving?24:1
  const xyz=[],uv=[],index=[],normals=[]
  const sign=b>0&&b<=.58?1:-1
  const mid=(start+end)/2
  for(let i=0;i<=n;i++)for(let j=0;j<=nz;j++){
   const z=start+(end-start)*j/nz
   const atSplit=moving&&((i===0&&a===0)||(i===n&&b===0))
   const u=a+i*(b-a)/n+(atSplit?.005*sin(22*z)+.002*sin(61*z):0)
   xyz.push(radius*cos(u),radius*sin(u),z)
   normals.push(cos(u),sin(u),0)
   uv.push(z*.59,u*1.1)
   const k=i*(nz+1)+j
   if(i&&j)index.push(k-nz-2,k-1,k,k-nz-2,k,k-nz-1)
  }
  mesh(geometry(xyz,index,uv,normals),m.shell,0,0,0,p)
  if(moving){
   const edge=pivot(0,0,0,p)
   for(let i=0;i<24;i++){
    const z=start+(end-start)*(i+.5)/24
    const cut=.0066*sin(22*z)+.0026*sin(61*z)
    bar(.036,.019,(end-start)/24+.002,m.graphite,radius-.016,cut+sign*.008,z,edge)
   }
   for(const y of [.018,.084]){
    bar(.016,.021,end-start,m.graphite,radius+.003,sign*y,mid,p)
   }
   const count=Math.round((end-start)/.086)
   for(let i=0;i<count;i++){
    rivet(.012,m.graphite,radius+.006,sign*.076,start+(i+.5)*(end-start)/count,p).rotation.y=PI/2
   }
   if(sign<0&&end>1.98)valve(p,m,1.136,-.625,1.484,.344,.205,PI/2)
   plates.push({p,sign,mid})
  }
  // Split bands at matching positions so the rivets depart with the sheet.
  if(end<1.99){
   const s=a,e=b
   const band=mesh(new T.CylinderGeometry(radius+.014,radius+.014,.087,Math.ceil((e-s)*22),1,true,PI/2-e,e-s),
    m.plate,0,0,end,p)
   band.rotation.x=-PI/2
   const count=Math.ceil((e-s)*10)
   for(let i=0;i<count;i++){
    const u=s+(i+.5)*(e-s)/count
    const o=rivet(.018,m.steel,1.335*cos(u),1.335*sin(u),end,p)
    o.rotation.set(-PI/2,0,u-PI/2,'ZXY')
   }
  }
 }
 m.shell.side=T.DoubleSide
 const cuts=[-2.645,-1.142,.428,2.032]
 for(let i=0;i<3;i++){
  section(-.56,0,cuts[i],cuts[i+1],true)
  section(0,.56,cuts[i],cuts[i+1],true)
  section(.56,tau-.56,cuts[i],cuts[i+1])
 }
 // Blackened water drum and glowing split visible once the jacket peels away.
 mesh(new T.CylinderGeometry(1.236,1.236,4.63,72,1,true),m.graphite,0,0,-.31,root).rotation.x=PI/2
 const core=blackbody()
 mesh(new T.CylinderGeometry(1.243,1.243,4.58,24,1,true,PI/2-.34,.68),core,0,0,-.31,root).rotation.x=PI/2
 for(const plate of plates){
  const {p,sign,mid}=plate
  root.remove(p);p.position.y=1.61;world.add(p)
  plate.bend=bendingSkin(p,sign,mid,radius)
 }
 return (t,heat,blast,strain)=>{
  const preload=heat>0?strain*(1-ease(0,.16,blast)):0
  joint(t,heat,blast)
  const power=heat*8*ease(0,.076,blast)*Math.exp(-Math.max(0,blast-.1)*1.35)
  core.color.setRGB(power,.31*power,.045*power)
  for(const {p,sign,mid,bend} of plates){
   const age=Math.max(0,blast-.025*(2-mid))
   // The upper and lower skins peel away about their riveted ribs.
   // Their outer lips stay at the hinge so no sheet can fly overhead.
   bend(age,preload)
   const swing=ease(0,.214,age)
   const angle=swing*sign*(.59+.14*sin(mid*4)+.11*sin(15*age)*Math.exp(-age*2.6))
   const x=radius*cos(.56),y=sign*radius*sin(.56)
   p.rotation.z=angle
   p.position.set(x-x*cos(angle)+y*sin(angle),1.61+y-x*sin(angle)-y*cos(angle),0)
  }
 }
}
function debris(m){
 const count=74
 // Torn rolled strips and chips have distinct profiles. Give the strips
 // thickness and a permanent curl before their ballistic rotation.
 const strip=new T.Shape()
 for(const [i,p] of [[-.92,-.31],[-.36,-.52],[.57,-.37],[.93,-.44],[.72,.12],
                      [.87,.39],[.08,.31],[-.24,.46],[-.86,.34]].entries()){
  if(i)strip.lineTo(...p)
  else strip.moveTo(...p)
 }
 strip.closePath()
 const fold=new T.ExtrudeGeometry(strip,{depth:.116,bevelSegments:1,bevelSize:.014,bevelThickness:.017})
 const pos=fold.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i)
  pos.setZ(i,pos.getZ(i)-.14+.34*x*x+.25*x*y)
 }
 fold.computeVertexNormals()
 const chips=new T.InstancedMesh(new T.DodecahedronGeometry(1),m.slag,count)
 const strips=new T.InstancedMesh(fold,m.graphite,count)
 for(const group of [chips,strips]){
  group.frustumCulled=false
  group.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fx.add(group)
 }
 const flying=Array.from({length:count},(_,i)=>{
  const front=i%3===0,r=.017+rand()**3*.141
  return {r,delay:rand()*.23,v:V(front?rand()*7-3:1.2+rand()*5,rand()*6-.7,front?3.1+rand()*6.2:rand()*6-1.5),
   origin:front?V(rand()*.67-.33,1.12,2.34):V(1.31,1.59,rand()*3.6-1.8)}
 })
 // Large pieces cross separate sight lines after the initial flash.
 // These are ballistic launches. They remain in world space when orbiting.
 const hero=[
  [V(1.27,1.52,1.49),V(5.39,1.37,7.51),.077],
  [V(1.04,1.44,1.95),V(4.81,2.41,7.86),.064],
  [V(.06,1.19,2.27),V(4.8,2.66,6.95),.069],
  [V(.14,1.63,2.35),V(4.38,1.46,6.51),.041]
 ]
 hero.forEach(([origin,v,r],i)=>{flying[i]={origin,v,r,delay:.04+.014*i}})
 const matrix=new T.Object3D()
 return blast=>{
  chips.visible=strips.visible=blast>0
  if(!chips.visible)return
  chips.count=strips.count=0
  for(let i=0;i<count;i++){
   const {r,delay,v,origin}=flying[i]
   const metal=i%3!==2
   const dt=blast-delay
   if(dt<=0)continue
   // Analytic first impact, short rebound and rapid loss of horizontal speed.
   const clearance=.88*r
   const hit=(v.y+Math.sqrt(v.y*v.y+19.62*(origin.y-clearance)))/9.81
   const after=Math.max(0,dt-hit),rebound=.29*(9.81*hit-v.y)
   const travel=Math.min(hit,dt)+.66*(1-Math.exp(-5*after))/5
   matrix.position.copy(origin).addScaledVector(v,travel)
   matrix.position.y=after>0?clearance+Math.max(0,after*(rebound-4.905*after)):
    origin.y+dt*(v.y-4.905*dt)
   matrix.rotation.set(7*travel,v.y+3*travel,v.x*travel)
   matrix.scale.set(metal?1.72*r:1.23*r,metal?1.19*r:.67*r,r);matrix.updateMatrix()
   const chunks=metal?strips:chips
   chunks.setMatrixAt(chunks.count++,matrix.matrix)
  }
  chips.instanceMatrix.needsUpdate=strips.instanceMatrix.needsUpdate=true
 }
}
export function vessel(m){
 const root=pivot(0,1.61,0)
 const coals=blackbody(),glow=blackbody()
 const failure=rupture(m)
 firebox(failure.front,m,coals,glow)
 trim(root,failure.front,m)
 batch(failure.front)
 const tear=jacket(root,m),shards=debris(m)
 batch(root)
 return {update(t,heat,blast,strain){
  coals.color.setRGB(heat*1.52,heat*.274,heat*.0053)
  glow.color.setRGB(heat*2.4,heat*.51,heat*.05)
  failure.update(blast,heat);tear(t,heat,blast,strain);shards(blast)
 }}
}
