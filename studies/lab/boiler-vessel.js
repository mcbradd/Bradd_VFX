import {T,V,tau,mesh,fx,rand} from './common.js'
import {pivot,turn,flange,shaft,stem,bar,rivet,nut,bead,extrude,pipe,wheel,batch,ease,geometry} from './boiler-metal.js?v=pressure4'
import {poseVessel,vesselMatrix,flue,frontVent,seamHeight,releasePose,flight,contact} from './boiler-motion.js?v=pressure4'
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
 const opening=arch(.353,.249,.067,T.Path)

 // Extrude centered around the firebox. Offset the outer circle above the arch.
 const outer=new T.Shape();outer.absarc(0,.48,1.323,0,tau,false)
 outer.holes.push(opening)
 extrude(outer,.096,m.plate,0,-.48,2.03,root,.009)
 const door=pivot(0,-.48,0,root)
 door.scale.set(.755,.665,1)
 const collar=arch(.699,.915,.667)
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
 for(const x of [-.296,0,.296])nut(.028,m.steel,x,.816-.57*x*x,2.254,door)
 // With the hinge swung beyond a right angle the heat-scaled inside is visible.
 const hatch=pivot(-.548,0,2.353,door)
 hatch.rotation.y=-3.014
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
 const clinkers=new T.DodecahedronGeometry(1,1)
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
 // The rear head has a rolled shoulder and a shallow convex knuckle.
 // Orbiting behind the retaining ring reveals the inspection plug.
 const rear=pivot(0,0,-2.714,root);rear.rotation.y=PI
 turn([[1.286,-.035],[1.285,.083],[1.26,.214],[1.187,.349],[1.016,.464],
  [.822,.544],[.634,.603],[.382,.657],[.142,.672],[.001,.672]],m.plate,0,0,0,rear,80)
 flange(.211,.058,m.cool,0,0,.649,rear)
 nut(.134,m.steel,0,0,.668,rear)
 for(let i=0;i<44;i++)rivet(.022,m.steel,1.278*cos(i*tau/44),1.278*sin(i*tau/44),.121,rear)
 // Front valve stems, inspection plate and external capillary loops.
 // Close to the left riser in projection, but the second wheel is on
 // a cross spindle. The two hubs part as the camera rounds the flange.
 shaft(.133,.244,m.cool,-.977,.46,2.239,front)
 flange(.161,.055,m.caseMetal,-.977,.46,2.286,front)
 valve(front,m,-.977,.46,2.344,.341,.179,-.182)
 stem(.098,.226,m.cool,-.977,.627,2.306,front)
 stem(.137,.041,m.steel,-.977,.752,2.306,front)
 valve(front,m,.991,-.346,2.122,.176,.098,0,-PI/2+.11)
 shaft(.306,.058,m.cool,-.033,.79,2.149,front,56)
 for(let i=0;i<10;i++)nut(.019,m.steel,-.033+.255*cos(i*tau/10),.79+.255*sin(i*tau/10),2.18,front)
 outlet(front,m,frontVent.x,frontVent.y-1.61,frontVent.z,false,.042,frontVent.z-2.163)
 for(const x of [-.142,-.017]){
  pipe([[x,.75,2.19],[x,.75,2.39],[x,1.496,2.39],[x,1.496,1.64],[x,1.28,1.64]],.021,m.steel,front)
  for(const y of [.824,.991])stem(.032,.047,m.cool,x,y,2.39,front)
  stem(.047,.073,m.cool,x,1.304,1.64,front)
 }
 pipe([[-.977,.713,2.306],[-.977,1.038,2.306],[-.944,1.038,1.63],[-.944,.827,1.63]],.026,m.steel,front)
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
 stem(.097,.195,m.steel,.31,1.326,-1.88,root)
 outlet(root,m,.31,1.832,-1.88,true,.124,.536)
 stem(.151,.28,m.cool,.31,1.588,-1.88,root)
 stem(.184,.042,m.steel,.31,1.73,-1.88,root)
 stem(.056,.104,m.cool,.31,1.874,-1.88,root)
 valve(root,m,.31,1.588,-1.88,.542,.184,PI/2)
 // Put the shutoff on its own spindle ahead of the two open outlets.
 stem(.072,.297,m.cool,-.178,1.43,1.246,root)
 stem(.095,.04,m.steel,-.178,1.557,1.246,root)
 stem(.028,.364,m.steel,-.178,1.727,1.246,root)
 up(wheel(.122,m,-.178,1.908,1.246,root))
 // Riveted smoke stack, collar, mouth and dark lining.
 const collar=pivot(flue.x,2.984,flue.z,root.parent)
 const stack=pivot(0,1.61-collar.position.y,0,collar)
 stack.scale.y=(flue.y-1.61)/3.55
 up(turn([[.417,1.12],[.417,1.342],[.383,1.365],[.355,1.42],[.355,3.529],
  [.357,3.543],[.349,3.55],[.326,3.55],[.326,1.22],[.001,1.22]],m.cool,0,0,0,stack,64))
 for(const y of [1.326,1.459]){
  up(flange(.408,.055,m.steel,0,y,0,stack))
  for(let i=0;i<18;i++){
   const a=tau*i/18
   rivet(.02,m.caseMetal,.408*sin(a),y+.028,.408*cos(a),stack).rotation.y=a
  }
 }
 for(const a of [.438,PI+.438]){
  bar(.053,1.997,.006,m.cool,.356*sin(a),2.514,.356*cos(a),stack).rotation.y=a
  for(let i=0;i<32;i++)
   rivet(.008,m.steel,.36*sin(a),1.535+.063*i,.36*cos(a),stack).rotation.y=a
 }
 stem(.331,.012,m.black,0,2.48,0,stack)
 batch(collar,true)
 // Narrow bleeds behind the rolled crown. Heat condenses on the
 // downstream sides of these seats before the joint opens.
 for(const z of [1.23,-.36,-1.89]){
  const tap=pivot(.922,.956,z,root)
  tap.rotation.y=PI/2;tap.rotateX(-.786)
  flange(.066,.028,m.cool,0,0,-.018,tap)
  turn([[.034,.008],[.034,.058],[.021,.058],[.021,.009]],m.steel,0,0,0,tap,16)
  shaft(.021,.006,m.black,0,0,.014,tap)
 }
 // A little flex at the collar opposes the roll of the heavy drum.
 // Update the shared smoke origin in pre-rolling space.
 const length=flue.y-collar.position.y
 return sway=>{
  const angle=.0048*sway
  collar.rotation.z=angle
  flue.x=collar.position.x-length*sin(angle)
  flue.y=collar.position.y+length*cos(angle)
 }
}

// At failure the tube sheet has torn through the firehole and the valve
// seat. Keep the retaining flange. Cut a recessed, irregular through-opening
// in a second thick casting, and fold the torn lugs away from that aperture.
function rupture(m,rig){
 const front=pivot(0,1.61,0,rig),broken=pivot(0,1.61,0,rig)
 const handle=pivot(.641,2.039,2.124)
 valve(handle,m,0,0,0,.419,.199,-.088)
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
 for(const i of [2,6,11,15,20,26,31,39,43,48,52,58,61,65]){
  const a=tau*i/69
  const tooth=new T.Shape()
  tooth.moveTo(-.106,.068);tooth.lineTo(.124,.064);tooth.lineTo(.082,-.092)
  tooth.lineTo(.041,-.066);const length=.089+.073*(1+cos(19*a))
  tooth.lineTo(.066+.017*sin(a*8),-length)
  tooth.lineTo(-.049,-length*(.71+.29*sin(7*a)))
  tooth.lineTo(-.076,-.097);tooth.closePath()
  const lug=extrude(tooth,.047,m.graphite,...edge[i],2.067,broken,.004)
  lug.rotation.set(-.27-.45*cos(13*a),0,a-PI/2,'ZXY')
 }
 // Two large folded tabs, bent back at different depths, frame the
 // exposed cut near the intact retaining ring.
 for(const [x,y,bend] of [[.945,.378,-.21],[.87,-.398,.26]]){
  const torn=new T.Shape()
  torn.moveTo(.27,.183);torn.lineTo(-.137,.16);torn.lineTo(-.19,.117)
  torn.lineTo(-.156,-.221);torn.lineTo(.19,-.157);torn.closePath()
  const tab=extrude(torn,.061,m.graphite,x,y,2.056,broken,.009)
  tab.rotation.y=.31;tab.rotation.z=bend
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
 const kick=releasePose(.083)
 const throwWheel=flight(V(.641,2.039,2.124).applyMatrix4(kick),V(-.91,-2.52,2.17),.142,.51)
 const initial=new T.Quaternion().setFromRotationMatrix(kick)
 const profile=[]
 for(let i=0;i<24;i++)for(const [z,r] of [[-.074,.232],[.416,.224]]){
  const angle=i*tau/24
  profile.push(r*cos(angle),r*sin(angle),z)
 }
 function update(blast,heat){
  const age=Math.max(0,blast-.083)
  front.visible=age===0
  broken.visible=seat.visible=age>0
  const incandescence=heat*6.3*Math.exp(-age*.72)
  fire.color.setRGB(incandescence,.314*incandescence,.052*incandescence)
  if(age===0){
   handle.position.set(.641,2.039,2.124).applyMatrix4(vesselMatrix)
   handle.quaternion.copy(rig.quaternion)
   return
  }
  // The handwheel carries the torn valve seat down and out in front.
  const spin=throwWheel(handle,age)
  handle.rotation.set(-spin*5.47,spin*3.9,-spin*4.74)
  handle.quaternion.premultiply(initial)
  contact(handle,profile)
 }
 return {front,update}
}

// The hot seam propagates away from the front flange. The milled edge narrows
// with distance and loses both temperature and luminance towards the rear.
// A shallow helical joint climbs 40 cm over the length of the jacket.
// Its flanges, double rivet courses and molten edge share one angular datum.
const jointAngle=z=>.066*(1.984-z)
function hotJoint(rig){
 const xyz=[],color=[],uv=[],idx=[]
 const material=blackbody();material.vertexColors=true;material.side=T.DoubleSide
 for(let i=0;i<=96;i++){
  const u=i/96,v=1-u
  const power=v**.97*(.92+.07*sin(127*u)+.04*sin(250*u))
  const half=.0022+.0047*v**1.1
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
 const strip=mesh(geo,material,0,0,1.984,rig)
 const position=geo.attributes.position
 position.setUsage(T.DynamicDrawUsage)
 strip.frustumCulled=false
 strip.castShadow=false
 return (t,heat,blast,preload)=>{
  const split=ease(10.34,13.04,t)
  strip.visible=heat>0&&split>0&&blast<.043
  if(!strip.visible)return
  const radius=1.352+.047*preload
  for(let i=0;i<position.count;i++){
   const z=xyz[3*i+2]*split,y=xyz[3*i+1]*(.66+.51*split)
   const a=jointAngle(z+1.984)
   position.setXYZ(i,radius*cos(a)-y*sin(a),radius*sin(a)+y*cos(a),z)
  }
  position.needsUpdate=true
  material.color.setRGB(heat*6.37,heat*.94,heat*.073)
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
  const rest=position.array
  const radial=new Float32Array(rest.length),vertical=new Float32Array(rest.length)
  const tilt=new Float32Array(rest.length),slope=new Float32Array(rest.length)
  for(let i=0;i<rest.length;i+=3){
   const y=sign*rest[i+1],z=rest[i+2]
   const v=Math.min(1,Math.max(0,1-y/hinge))
   // Rotate the cut in the cylindrical chart, tapering to zero at the
   // fixed rib. Preserve undeformed cross sections through the valve.
   const a=jointAngle(z)*(1-ease(.105,hinge,y))
   const c=cos(a),s=sin(a),x0=rest[i],y0=rest[i+1]
   rest[i]=c*x0-s*y0;rest[i+1]=s*x0+c*y0
   const nx=normal.array[i],ny=normal.array[i+1]
   normal.array[i]=c*nx-s*ny;normal.array[i+1]=s*nx+c*ny
   const buckle=1+.19*cos(6*(z-mid))+.052*sin(14*z)
   const d=v*v*buckle
   const dy=v<1?-2*sign*v*buckle/hinge:0
   const dz=v*v*(-1.14*sin(6*(z-mid))+.728*cos(14*z))
   radial[i]=vertical[i+1]=d
   // Cofactors of the deformation gradient. The determinant cancels
   // when the material normalizes its transformed normal.
   const x=normal.array[i],yAxis=normal.array[i+1],nz=normal.array[i+2]
   tilt[i+1]=-dy*x;tilt[i+2]=-dz*x
   slope[i]=dy*x;slope[i+2]=dy*nz-dz*yAxis
  }
  const attr=data=>new T.BufferAttribute(data,3)
  child.geometry.morphTargetsRelative=true
  child.geometry.morphAttributes.position=[attr(radial),attr(vertical)]
  child.geometry.morphAttributes.normal=[attr(tilt),attr(slope)]
  child.updateMorphTargets()
  streams.push(child.morphTargetInfluences)
  child.geometry.computeBoundingSphere()
  child.geometry.boundingSphere.radius+=.38
 }
 let previous=0,previousCurl=0
 return (age,preload)=>{
  const curl=ease(0,.172,age)
  const bend=.039*preload+curl*(sign>0?.034:.107)*(.97+.14*sin(9*mid)+.44*sin(age*19)*Math.exp(-age*3))
  if(previous===bend&&previousCurl===curl)return
  previousCurl=curl
  previous=bend
  const lift=sign*.49*curl
  for(const weights of streams){
   weights[0]=bend
   weights[1]=bend*lift
  }
 }
}
function jacket(root,m){
 const plates=[],radius=1.323
 const joint=hotJoint(root.parent)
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
   for(const y of [.017,.064]){
    bar(.012,.009,end-start,m.graphite,radius+.003,sign*y,mid,p)
   }
   const count=Math.round((end-start)/.086)
   for(let i=0;i<count;i++){
    rivet(.013,m.steel,radius+.009,sign*.073,start+(i+.5)*(end-start)/count,p).rotation.y=PI/2
   }
   if(sign<0&&end>1.98)valve(p,m,1.119,-.65,1.484,.369,.219,PI/2)
   plates.push({p,sign,mid})
  }
  // Split bands at matching positions so the rivets depart with the sheet.
  if(end<1.99){
   const s=a,e=b
   const band=mesh(new T.CylinderGeometry(radius+.014,radius+.014,.087,Math.ceil((e-s)*22),1,true,PI/2-e,e-s),
    m.plate,0,0,end,p)
   band.rotation.x=-PI/2
   const count=Math.ceil((e-s)*12)
   for(let i=0;i<count;i++){
    const u=s+(i+.5)*(e-s)/count
    const o=rivet(.021,m.steel,1.335*cos(u),1.335*sin(u),end,p)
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
 mesh(new T.CylinderGeometry(1.243,1.243,4.58,24,1,true,PI/2-.42,.96),core,0,0,-.31,root).rotation.x=PI/2
 for(const plate of plates){
  const {p,sign,mid}=plate
  root.remove(p);root.parent.add(p)
  plate.bend=bendingSkin(p,sign,mid,radius)
 }
 return (t,heat,blast,strain)=>{
  const preload=heat>0?(.48*ease(10.67,13.81,t)+.52*strain)*(1-ease(0,.16,blast)):0
  joint(t,heat,blast,preload)
  const power=heat*8*ease(0,.076,blast)*Math.exp(-Math.max(0,blast-.1)*1.35)
  core.color.setRGB(power,.31*power,.045*power)
  for(const {p,sign,mid,bend} of plates){
   const age=Math.max(0,blast-.009*(1.23-mid))
   // The upper and lower skins peel away about their riveted ribs.
   // Their outer lips stay at the hinge so no sheet can fly overhead.
   bend(age,preload)
   const swing=.54*ease(0,.036,age)+.46*ease(.036,.166,age)
   const angle=swing*sign*(sign>0?.063:.29)*(.93+.15*sin(mid*4)+.29*sin(15*age)*Math.exp(-age*2.6))
   const x=radius*cos(.56),y=sign*radius*sin(.56)
   p.rotation.z=angle
   p.position.set(x-x*cos(angle)+y*sin(angle),y-x*sin(angle)-y*cos(angle),0)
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
 const clinker=new T.DodecahedronGeometry(1,1)
 const points=clinker.attributes.position
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
  const q=.97+.142*sin(9*x+3*y+5*z)+.062*cos(8*y+4*x)
  points.setXYZ(i,q*x,q*y,q*z)
 }
 clinker.computeVertexNormals()
 const chips=new T.InstancedMesh(clinker,m.slag,count)
 const strips=new T.InstancedMesh(fold,m.graphite,count)
 for(const group of [chips,strips]){
  group.frustumCulled=false
  group.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fx.add(group)
 }
 const flying=Array.from({length:count},(_,i)=>{
  const front=i%3===0,r=.009+rand()**3*.054
  return {r,delay:rand()*.23,v:V(front?rand()*5-3.2:1.2+rand()*4.4,rand()*4.7-1.57,front?1.85+rand()*3.67:rand()*4.82-1.5),
   origin:front?V(rand()*.67-.33,1.12,2.34):V(1.34,seamHeight,rand()*3.6-1.8)}
 })
 // The near fragments roll about fixed axes in free flight. Fit the
 // three half-extents, launch quaternion and local angular velocity
 // together so the thin edge reads on each pass through the light.
 function fragment(origin,v,delay,size,orientation,omega,skid=false){
  const r=Math.max(size.x,size.y,size.z)
  const initial=new T.Quaternion(...orientation).normalize()
  const rate=omega.length(),axis=omega.normalize()
  const launch=flight(origin,v,skid?0:.33*r,2*r)
  const hit=(v.y+Math.sqrt(v.y*v.y+19.62*origin.y))/9.81
  return {origin,v,r,delay,move(obj,t){
   let travel=launch(obj,t)
   if(skid&&t>=hit){
    // The thin low shard lands flat. Absorb the normal impulse and
    // integrate the remaining tangential slip with exponential drag.
    const slip=.88*(1-Math.exp(-3.2*(t-hit)))/3.2
    obj.position.copy(origin).addScaledVector(v,hit+slip)
    obj.position.y=0
    travel=hit+.23*slip
   }
   obj.quaternion.setFromAxisAngle(axis,travel*rate).premultiply(initial)
   obj.scale.copy(size)
   if(obj.position.y<2.3*r)contact(obj,points.array)
   else obj.updateMatrix()
  }}
 }
 const hero=[
  fragment(V(.919,1.255,2.116),V(1.158,2.211,5.065),.055,V(.051,.037,.028),
   [-.74368,-.17952,-.54458,.34373],V(-11.36,0,0)),
  fragment(V(1.088,1.123,2.159),V(1.241,2.084,3.821),.044,V(.065,.038,.029),
   [-.69833,.09441,-.54047,.45969],V(6.57,0,0)),
  fragment(V(1.233,1.212,1.821),V(4.812,1.838,5.766),.062,V(.111,.085,.045),
   [.14525,.67811,-.18852,.69536],V(14.162,-11.123,2.057)),
  fragment(V(1.337,.988,1.682),V(4.474,1.738,5.333),.012,V(.065,.035,.023),
   [-.09515,.96537,.0395,.2397],V(0,17.674,0),true)
 ]
 flying.forEach((piece,i)=>{
  if(i<hero.length){flying[i]=hero[i];return}
  const {origin,v,r,delay}=piece
  // Late secondary chips start on the rising seam, even on a seek.
  if(i%3!==0)origin.y+=1.323*jointAngle(origin.z)
  origin.applyMatrix4(releasePose(delay))
  piece.move=flight(origin,v,.33*r,2*r)
 })
 const matrix=new T.Object3D()
 const crossings=hero.map(()=>({a:V(),b:V(),centre:V(),radius:0}))
 function update(blast){
  for(const track of crossings)track.radius=0
  chips.visible=strips.visible=blast>0
  if(!chips.visible)return
  chips.count=strips.count=0
  for(let i=0;i<count;i++){
   const {r,delay,v,move}=flying[i]
   const dt=blast-delay
   if(dt<=0)continue
   if(i<hero.length){
    const track=crossings[i]
    move(matrix,Math.max(0,dt-1/96));track.a.copy(matrix.position)
    move(matrix,dt+1/96);track.b.copy(matrix.position)
    move(matrix,dt);track.centre.copy(matrix.position)
    track.radius=r
    chips.setMatrixAt(chips.count++,matrix.matrix)
    continue
   }
   const metal=i%3===0
   const travel=move(matrix,dt)
   matrix.rotation.set(7*travel+i,v.y+3*travel,i*.53+v.x*travel)
   matrix.scale.set(metal?1.52*r:1.12*r,metal?r:.78*r,r)
   const chunks=metal?strips:chips
   if(matrix.position.y<2.3*r)contact(matrix,chunks.geometry.attributes.position.array)
   else matrix.updateMatrix()
   chunks.setMatrixAt(chunks.count++,matrix.matrix)
  }
  chips.instanceMatrix.needsUpdate=strips.instanceMatrix.needsUpdate=true
 }
 return {update,crossings}
}
export function vessel(m){
 const rig=pivot(),root=pivot(0,1.61,0,rig)
 const coals=blackbody(),glow=blackbody()
 const failure=rupture(m,rig)
 firebox(failure.front,m,coals,glow)
 const stack=trim(root,failure.front,m)
 batch(failure.front)
 // The joint begins below the midline. Rotate the complete cylindrical
 // chart, including inner lining, hot strip and both rivet courses.
 const chart=pivot(0,1.61,0,rig),base=pivot(0,0,0,chart)
 chart.rotation.z=Math.asin((seamHeight-1.61)/1.323)
 const tear=jacket(base,m),shards=debris(m)
 batch(base)
 batch(root)
 let staticShadow=true
 return {crossings:shards.crossings,get staticShadow(){return staticShadow},update(t,heat,blast,strain){
  staticShadow=t<=9.85
  stack(poseVessel(rig,t,blast,strain))
  coals.color.setRGB(heat*1.52,heat*.274,heat*.0053)
  glow.color.setRGB(heat*2.4,heat*.51,heat*.05)
  failure.update(blast,heat);tear(t,heat,blast,strain);shards.update(blast)
  return vesselMatrix
 }}
}
