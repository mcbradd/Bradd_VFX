import {T,V,mat,mesh,put,pi,tau} from './common.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'

export const speeds = [.64,1.25,.36,.48]
const periods = [1.26,.74,1.65,1.45]
const upperLength = 1.04, lowerLength = 1.58, ankleHeight = .18
const up = V(0,1,0)
const clamp = T.MathUtils.clamp
const steel = 0x54585b, black = 0x2b2d30, alloy = 0xb7b8b9, nickel = 0xd7d9dc

// A shared, seeded wear pattern. The same pits that expose the substrate
// also change its reflectivity, roughness and relief.
function finish(painted){
 const size=256, count=size*size
 const albedo=new Uint8Array(count*4), orm=new Uint8Array(count*4)
 let seed=1891
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 const dust=Float32Array.from({length:count},random)
 function grain(x,y,scale){
  const u=x/scale,v=y/scale, i=Math.floor(u),j=Math.floor(v)
  const at=(a,b)=>dust[(a%size)+(b%size)*size]
  return T.MathUtils.lerp(T.MathUtils.lerp(at(i,j),at(i+1,j),u-i),
    T.MathUtils.lerp(at(i,j+1),at(i+1,j+1),u-i),v-j)
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const idx=x+size*y,p=idx*4
  const n=.46*grain(x,y,24)+.31*grain(x,y,6)+.23*dust[idx]
  const edge=Math.min(x,y,size-x,size-y)
  const chip=painted && n>.81-Math.max(0,1-edge/11)*.21
  const shade=clamp(.98+(n-.5)*.5,0,1)
  const base=painted ? (chip?[103,96,85]:[216,142,46]) : [234,230,227]
  for(let c=0;c<3;c++)albedo[p+c]=base[c]*shade
  albedo[p+3]=255
  orm[p]=255
  orm[p+1]=clamp((chip?.46:painted?.53:.42)+(n-.5)*.32,0,1)*255
  orm[p+2]=chip?220:painted?14:180
  orm[p+3]=255
 }
 for(let i=0;i<160;i++){
  const x=Math.floor(random()*size),y=Math.floor(random()*size)
  const length=5+random()*50, slope=(random()-.5)*.35
  for(let j=0;j<length;j++){
   const p=4*((x+j)%size+((y+Math.floor(j*slope)+size)%size)*size)
   const value=painted?109:211
   albedo[p]=albedo[p+1]=albedo[p+2]=value
   orm[p+1]=100
   orm[p+2]=221
  }
 }
 function texture(data){
  const t=new T.DataTexture(data,size,size)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter
  t.anisotropy=4
  t.needsUpdate=true
  return t
 }
 const map=texture(albedo), packed=texture(orm)
 map.colorSpace=T.SRGBColorSpace
 return mat(0xffffff,1,1,{map,metalnessMap:packed,roughnessMap:packed,
   bumpMap:map,bumpScale:.00055,vertexColors:true})
}

// Each rigid part uses two shared materials. The bevels, fasteners and
// stamped side panels are merged once and reused by all six legs.
function part(materials,draw){
 const batches=[[],[]]
 function add(g,color,x=0,y=0,z=0){
  if(g.index)g=g.toNonIndexed()
  g.translate(x,y,z)
  const c=new T.Color(color), colors=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
  g.setAttribute('color',new T.BufferAttribute(colors,3))
  batches[color===0xffffff?1:0].push(g)
 }
 function plate(points,depth,colour,z=0,bevel=.009){
  const shape=new T.Shape(points.map(p=>new T.Vector2(...p)))
  const g=new T.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelEnabled:bevel>0,
    bevelSize:bevel,bevelThickness:bevel,bevelSegments:2})
  const pos=g.attributes.position,uv=g.attributes.uv
  const normals=g.attributes.normal
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
   const nx=Math.abs(normals.getX(i)),ny=Math.abs(normals.getY(i)),nz=Math.abs(normals.getZ(i))
   if(nx>ny && nx>nz)uv.setXY(i,z*1.5+.6,y*1.5+.5)
   else if(ny>nz)uv.setXY(i,x*1.15,z*1.4+.5)
   else uv.setXY(i,x*1.15,y*1.4+.5)
  }
  add(g,colour,0,0,z-depth/2+bevel)
 }
 function box(x,y,z,w,h,d,c){add(new T.BoxGeometry(w,h,d),c,x,y,z)}
 function disc(x,y,z,r,d,c,sides=24){
  add(new T.CylinderGeometry(r,r,d,sides).rotateX(pi/2),c,x,y,z)
 }
 function rim(x,y,z,r,d,c){
  add(new T.TorusGeometry(r,d,5,24),c,x,y,z)
 }
 function bolt(x,y,z,r=.017){
  disc(x,y,z,r*1.55,.013,black,10)
  disc(x,y,z+Math.sign(z)*.009,r,.015,alloy,6)
 }
 function hinge(x,r,depth){
  disc(x,0,0,r*.92,depth,steel)
  disc(x,0,0,r*.96,depth*.56,black)
  for(const s of [-1,1])disc(x,0,s*depth*.32,r*.956,.018,alloy)
  for(const side of [-1,1]){
   const face=side*depth/2
   disc(x,0,face,r,.042,steel)
   rim(x,0,face+side*.02,r*.91,.012,alloy)
   disc(x,0,face+side*.023,r*.72,.022,black)
   rim(x,0,face+side*.034,r*.58,.009,alloy)
   disc(x,0,face+side*.043,r*.44,.025,steel)
   disc(x,0,face+side*.06,r*.26,.012,alloy,12)
   disc(x,0,face+side*.067,r*.17,.01,black,6)
   for(let j=0;j<6;j++){
    const a=tau*j/6
    disc(x+r*.79*Math.cos(a),r*.79*Math.sin(a),face+side*.025,.011,.01,nickel,6)
   }
  }
 }
 draw({add,box,plate,disc,bolt,hinge})
 const group=new T.Group()
 batches.forEach((batch,i)=>{
  if(batch.length)mesh(mergeGeometries(batch),materials[i],0,0,0,group)
 })
 return group
}

function upperLink(materials){
 return part(materials,({add,plate,box,bolt,hinge})=>{
  hinge(0,.155,.252)
  hinge(upperLength,.171,.265)
  box(.52,0,0,.94,.18,.23,steel)
  plate([[.13,-.133],[.83,-.133],[.9,-.08],[.9,.085],[.81,.144],[.22,.144],[.13,.08]],.285,0xffffff)
  for(const side of [-1,1]){
   const z=side*.15
   for(const x of [.22,.83])for(const y of [-.085,.087])bolt(x,y,z)
   for(const points of [[[.265,-.082],[.415,-.082],[.51,.08],[.265,.08]],
      [[.49,-.082],[.756,-.082],[.756,.08],[.587,.08]]]){
    plate(points,.012,0x65482b,z,0)
    plate(points.map(([x,y])=>[x,y*.8]),.008,0xa87334,z+side*.006,0)
   }
   box(.46,-.145,side*.119,.47,.018,.032,black)
   for(let j=0;j<3;j++)box(.82+j*.027,-.072,side*.13,.012,.11,.038,alloy)
   const cable=new T.CatmullRomCurve3([V(.14,-.102,side*.09),V(.24,-.238,side*.11),
    V(.41,-.31,side*.12),V(.60,-.27,side*.12),V(.713,-.13,side*.105)])
   add(new T.TubeGeometry(cable,17,.017,7,false),black)
   for(const x of [.22,.68])box(x,-.156,side*.103,.053,.06,.062,steel)
  }
 })
}

function lowerLink(materials){
 return part(materials,({add,plate,box,bolt,hinge,disc})=>{
  hinge(lowerLength,.117,.174)
  box(.626,0,0,1.132,.135,.14,steel)
  for(const side of [-1,1]){
   const z=side*.10
   box(.688,.009,z,1.145,.067,.055,black)
   for(const x of [.24,1.12,1.40])box(x,0,z,.062,.138,.074,alloy)
   add(new T.CylinderGeometry(.032,.032,1.38,16).rotateZ(pi/2),nickel,.79,.046,z)
   add(new T.CylinderGeometry(.048,.048,.19,16).rotateZ(pi/2),steel,1.29,-.035,z)
   box(1.29,-.016,z,.22,.056,.038,alloy)
   box(1.36,.01,z,.044,.13,.072,black)
   box(.15,0,z,.23,.19,.069,steel)
   bolt(.15,0,side*.145,.024)
   box(1.445,0,z,.153,.141,.06,steel)
   bolt(1.39,0,side*.14)
  }
  plate([[.213,-.116],[.28,-.137],[1.09,-.115],[1.18,-.064],[1.18,.091],[1.06,.125],[.32,.136],[.22,.094]],.263,0xffffff)
  box(1.17,0,0,.09,.24,.244,steel)
  box(1.17,.12,0,.07,.018,.242,alloy)
  box(1.18,-.117,0,.055,.018,.235,alloy)
  for(const s of [-1,1]){
   box(.83,s*.128,0,.53,.016,.196,0x745126)
   box(.83,s*.138,0,.48,.01,.175,0xffffff)
   for(let i=0;i<4;i++)box(.91+i*.041,s*.148,0,.015,.008,.101,black)
   for(const z of [-.075,.075])box(.322,s*.145,z,.12,.018,.018,alloy)
   box(.255,s*.14,0,.066,.037,.158,steel)
   box(.248,s*.16,0,.039,.008,.114,alloy)
  }
  for(const side of [-1,1]){
   const z=side*.14
   for(const x of [.32,1.08])for(const y of [-.076,.076])bolt(x,y,z)
   const panel=[[.39,-.097],[.59,-.085],[.50,.095],[.39,.095]]
   plate(panel,.009,0x704523,z,0)
   plate(panel.map(([x,y])=>[x+.012,y*.76]),.007,0xb1772f,z+side*.005,0)
   for(let j=0;j<3;j++)box(0.95+j*.034,.074,z,.019,.064,.012,black)
   plate([[0.857,-.045],[0.962,-.048],[0.91,.05]],.008,black,z,0)
   plate([[0.871,-.038],[0.948,-.04],[0.91,.034]],.006,0xffffff,z+side*.005,0)
   box(0.91,-.006,z+side*.009,.01,.035,.012,black)
   disc(0.91,-.029,z+side*.009,.006,.013,black,6)
   box(1.205,0,side*.124,.13,.205,.045,steel)
   bolt(1.22,.052,side*.15)
  }
 })
}

function footPad(materials){
 return part(materials,({add,box,bolt})=>{
  function hub(r,h,y,c){add(new T.CylinderGeometry(r,r,h,24),c,0,y,0)}
  hub(.135,.08,.128,steel)
  hub(.164,.04,.088,alloy)
  hub(.181,.051,.05,black)
  hub(.146,.021,.019,steel)
  for(let i=0;i<3;i++){
   const a=i*tau/3, x=Math.cos(a), z=Math.sin(a)
   function shoe(r,y,w,h,d,colour){
    add(new T.BoxGeometry(w,h,d).rotateY(-a),colour,x*r,y,z*r)
   }
   shoe(.215,.023,.203,.042,.132,black)
   shoe(.208,.058,.181,.037,.125,steel)
   shoe(.246,.08,.088,.024,.104,alloy)
   shoe(.148,.101,.109,.08,.09,steel)
   shoe(.177,.109,.061,.048,.11,black)
   shoe(.18,.117,.047,.024,.115,alloy)
   for(let j=0;j<3;j++)shoe(.25+j*.026,.011,.014,.02,.14,steel)
  }
 })
}

function actuator(materials){
 const sleeve=part(materials,({add})=>{
  function section(x,r,d,c){
   add(new T.CylinderGeometry(r,r,d,16).rotateZ(pi/2),c,x,0,0)
  }
  section(.155,.049,.31,steel)
  section(.293,.057,.039,black)
  section(.319,.052,.019,alloy)
  section(.024,.063,.048,black)
  section(.066,.057,.032,alloy)
 })
 const shaft=part(materials,({add})=>{
  add(new T.CylinderGeometry(.026,.026,.36,12).rotateZ(pi/2),nickel,-.18,0,0)
  add(new T.CylinderGeometry(.054,.054,.058,16).rotateZ(pi/2),black,-.024,0,0)
 })
 return {sleeve,shaft}
}

function orient(group,a,b,side){
 const axis=V().subVectors(b,a).normalize()
 const normal=V().crossVectors(side,axis).normalize()
 group.position.copy(a)
 group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(axis,normal,side))
}

export function buildLegs(parent,body){
 const materials=[finish(false),finish(true)]
 const upper=upperLink(materials),lower=lowerLink(materials),foot=footPad(materials)
 const {sleeve,shaft}=actuator(materials)
 const legs=Array.from({length:6},(_,i)=>{
  const angle=tau*(i+.5)/6
  const spread=[32,113,150,210,243,328][i]*pi/180
  const direction=V(Math.sin(spread),0,Math.cos(spread))
  const mount=V(Math.sin(angle)*.772,-.092,Math.cos(angle)*.772)

  function copy(group,name){
   const instance=group.clone()
   instance.name='Surveyor '+(i+1)+' '+name
   parent.add(instance)
   return instance
  }
  return {angle:spread,direction,mount,upper:copy(upper,'femur'),lower:copy(lower,'tibia'),
    foot:copy(foot,'foot'),sleeve:copy(sleeve,'cylinder'),shaft:copy(shaft,'piston'),
    joints:[V(),V(),V()]}
 })
 const poses=legs.map(()=>({foot:V(),normal:V(),weight:0}))
 function update(timeSeconds,modeIndex,height,travelOverride=timeSeconds*speeds[modeIndex]){
  const travel=travelOverride
  const period=periods[modeIndex],stride=speeds[modeIndex]*period
  const stance=.59
  const radius=[2.50,2.44,2.38,2.64][modeIndex]
  const lift=[.28,.34,.16,.22][modeIndex]
  const cycle=timeSeconds/period+.33
  let sum=0,base=0,slopeX=0,slopeZ=0
  for(let i=0;i<legs.length;i++){
   const {direction}=legs[i],pose=poses[i]
   const phase=(cycle+(i%2)*.5)%1
   const swing=clamp((phase-stance)/(1-stance),0,1)
   const eased=swing*swing*(3-2*swing)
   // The support anchor is invariant in world coordinates for the entire
   // stance. Absolute phase also makes isolated scrubbing deterministic.
   const reach=(i===1||i===4)?radius*1.04:radius
   const x=direction.x*reach
   const z=direction.z*reach+stride*(stance/2-phase+eased)
   const y=height(x,z,travel)
   const delta=.112
   const dx=(height(x+delta,z,travel)-height(x-delta,z,travel))/(2*delta)
   const dz=(height(x,z+delta,travel)-height(x,z-delta,travel))/(2*delta)
   const arc=Math.sin(pi*swing)**2
   pose.normal.set(-dx*(1-arc),1,-dz*(1-arc)).normalize()
   pose.foot.set(x,y+lift*arc,z)
   pose.weight=1-arc
   sum+=pose.weight
   base+=y*pose.weight
   slopeX+=dx*pose.weight
   slopeZ+=dz*pose.weight
  }
  const motion=cycle*tau
  const clearance=[1.25,1.23,.88,1.22][modeIndex]
  body.position.set(.021*Math.cos(motion),base/sum+clearance-.028*Math.cos(2*motion),0)
  body.rotation.set(clamp(-slopeZ/sum*.48,-.14,.14)+.009*Math.sin(2*motion),
    .009*Math.sin(motion),clamp(slopeX/sum*.48,-.14,.14)+.016*Math.cos(motion),'YXZ')
  body.updateMatrix()
  for(let i=0;i<legs.length;i++){
   const leg=legs[i],pose=poses[i]
   const [hip,knee,ankle]=leg.joints
   hip.copy(leg.mount).applyMatrix4(body.matrix)
   ankle.copy(pose.foot).addScaledVector(pose.normal,ankleHeight)
   leg.foot.position.copy(pose.foot)
   leg.foot.quaternion.setFromUnitVectors(up,pose.normal)
   leg.foot.rotateY(pi/2-leg.angle)
   // Project the upper link onto hip-to-ankle, then offset toward the
   // upward pole by the other side of the right triangle.
   const axis=V().subVectors(ankle,hip)
   const length=axis.length()
   axis.divideScalar(length)
   const side=V().crossVectors(axis,up).normalize()
   const pole=V().crossVectors(side,axis).normalize()
   // Fixed knee poles keep the front hinges clear of the middle links.
   const splay=[-.12,.34,0,0,-.14,.69][i]
   pole.applyAxisAngle(axis,splay)
   side.crossVectors(axis,pole).normalize()
   const along=(upperLength**2-lowerLength**2+length**2)/(2*length)
   const bend=Math.sqrt(Math.max(0,upperLength**2-along**2))
   knee.copy(hip).addScaledVector(axis,along).addScaledVector(pole,bend)
   orient(leg.upper,hip,knee,side)
   orient(leg.lower,knee,ankle,side)
   const a=V(.57,-.12,0).applyQuaternion(leg.upper.quaternion).add(hip)
   const b=V(.41,-.125,0).applyQuaternion(leg.lower.quaternion).add(knee)
   orient(leg.sleeve,a,b,side)
   leg.shaft.position.copy(b)
   leg.shaft.quaternion.copy(leg.sleeve.quaternion)
   const extension=a.distanceTo(b)
   leg.sleeve.scale.x=Math.min(1,extension/.4)
   leg.shaft.scale.x=Math.max(.05,extension-.23*leg.sleeve.scale.x)/.36
  }
  return travel
 }
 update.joints=legs.map(leg=>leg.joints)
 return update
}
