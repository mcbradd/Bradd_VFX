import {hipAngle,hipRadius} from './surveyor-mounts.js'
import {support} from './surveyor-support.js?v=119429677193995'
import {hydraulicKit,attachDrives,driveLength,kneeCosine} from './surveyor-drive.js?v=hoses9'
import {T,V,mat,mesh,put,pi,tau} from './common.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'

import {speeds,steady} from './surveyor-gait.js?v=lunar1'
export {speeds,gaitClock} from './surveyor-gait.js?v=lunar1'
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
  orm[p+2]=chip?232:painted?0:238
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
 const finish=mat(0xffffff,1,1,{map,metalnessMap:packed,roughnessMap:packed,
   bumpMap:map,bumpScale:.00055,vertexColors:true})
 // The merged leg uses constant per-part vertex tints. Decode the black
 // boot/seal and nickel rod here without splitting the six draw batches.
 if(!painted)finish.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   float seal=1.-step(.05,vColor.r);
   float polish=step(.59,vColor.r);
   metalnessFactor*=1.-seal;
   roughnessFactor=mix(roughnessFactor*(1.-.46*polish),.69,seal);`)
 }
 return finish
}

// Each rigid part uses two shared materials. The bevels, fasteners and
// stamped side panels are merged once and reused by all six legs.
function part(materials,draw){
 const batches=[[],[]]
 function add(g,color,x=0,y=0,z=0){
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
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

function armor(add,outline,cutouts,side){
 // The outer skin is one continuous stamped part with open, chamfered pockets.
 const path=points=>points.map(point=>new T.Vector2(...point))
 const shape=new T.Shape(path(outline))
 for(const opening of cutouts)shape.holes.push(new T.Path(path(opening)))
 const shell=new T.ExtrudeGeometry(shape,{
  depth:.021,bevelThickness:.004,bevelSize:.005,bevelSegments:1
 })
 const {position,normal,uv}=shell.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  const edge=Math.abs(normal.getZ(i))<.5
  uv.setXY(i,x*1.15,edge?z*1.45+y*1.4:y*1.4+.5)
 }
 add(shell,0xffffff,0,0,side*.136-.0105)
}

function upperLink(materials){
 return part(materials,({add,plate,box,bolt,hinge,disc})=>{
  hinge(0,.155,.252)
  hinge(upperLength,.171,.265)
  const outline=[[.145,-.117],[.802,-.117],[.885,-.075],[.885,.081],
   [.812,.131],[.229,.131],[.145,.074]]
  const pockets=[
   [[.25,-.071],[.39,-.071],[.476,.084],[.27,.084],[.25,.052]],
   [[.469,-.071],[.755,-.071],[.78,-.05],[.78,.062],[.746,.084],[.561,.084]]
  ]
  // Dark internal spar under a pair of pierced side plates.
  plate(outline,.226,0x75522f,0,.006)
  box(.51,0,0,.81,.165,.224,steel)
  for(const side of [-1,1]){
   armor(add,outline,pockets,side)
   for(const polygon of pockets){
    plate(polygon,.004,0x96632b,side*.114,0)
   }
   for(const x of [.194,.827])for(const y of [-.065,.063]){
    bolt(x,y,side*.148,.014)
    disc(x,y,side*.161,.006,.006,black,6)
   }
   for(const y of [-.119,.131])box(.52,y,side*.11,.59,.009,.021,0x876537)
   for(const x of [.326,.629]){
    disc(x,-.096,side*.152,.011,.006,0x645447,10)
    disc(x,-.096,side*.156,.007,.004,alloy,6)
   }
   for(let j=0;j<4;j++)box(.796+j*.02,-.016,side*.152,.009,.05,.005,0x4b3f31)
   for(const x of [.14,.91]){
    disc(x,0,side*.109,.07,.035,steel)
    disc(x,0,side*.128,.044,.008,alloy,12)
   }
   // Split bearing races and a narrow witness mark on the service cover.
   for(const x of [0,upperLength]){
    const r=x ? .171 : .155
    const face=side*(x ? .201 : .194)
    for(let j=0;j<3;j++){
     const a=j*tau/3+.2
     disc(x+r*.32*Math.cos(a),r*.32*Math.sin(a),face,.008,.008,black,8)
    }
    box(x+r*.81,0,side*.153,.025,.016,.009,0xdaa748)
    // Recessed lock ring with two spanner holes on opposite sides.
    for(const direction of [-1,1]){
     const z=side*(x ? .176 : .17)
     disc(x,direction*r*.64,z,.012,.008,black,10)
     disc(x,direction*r*.64,z+side*.004,.007,.005,steel,8)
    }
   }
  }
  for(const y of [-.12,.134]){
   box(.52,y,0,.614,.012,.231,0xffffff)
   for(const x of [.264,.745])box(x,y*1.036,0,.015,.011,.219,0x554533)
  }
  for(const x of [.207,.805]){
   box(x,-.11,0,.034,.03,.194,steel)
   box(x,-.127,0,.021,.014,.198,alloy)
  }
 })
}

function lowerLink(materials){
 return part(materials,({add,plate,box,bolt,hinge,disc})=>{
  hinge(lowerLength,.117,.174)
  const outline=[[.216,-.1],[.296,-.131],[1.067,-.11],[1.151,-.06],
   [1.151,.075],[1.069,.119],[.314,.132],[.216,.085]]
  const opening=[[.373,-.078],[.614,-.074],[.553,.077],[.394,.084],[.373,.055]]
  plate(outline,.209,0x81552e,0,.005)
  box(.626,0,0,1.132,.135,.14,steel)
  for(const side of [-1,1]){
   const z=side*.078
   // An exposed guide and a polished sliding rail meet the ankle fork.
   add(new T.CylinderGeometry(.034,.034,1.36,20).rotateZ(pi/2),nickel,.782,.04,z)
   add(new T.CylinderGeometry(.041,.041,.65,20).rotateZ(pi/2),black,.658,-.036,z)
   for(const x of [.265,1.19,1.415]){
    box(x,0,z,.056,.188,.088,steel)
    box(x,0,z,.022,.202,.096,alloy)
   }
   for(const x of [1.218,1.436]){
    add(new T.CylinderGeometry(.049,.049,.034,18).rotateZ(pi/2),black,x,.04,z)
    add(new T.CylinderGeometry(.045,.045,.011,18).rotateZ(pi/2),alloy,x+.018,.04,z)
   }
   for(const x of [1.236,1.248,1.26]){
    add(new T.CylinderGeometry(.039,.039,.007,16).rotateZ(pi/2),steel,x,.04,z)
   }
   const fork=[[1.36,-.093],[1.484,-.097],[1.564,-.059],[1.566,.063],
    [1.485,.091],[1.36,.083],[1.334,.038]]
   plate(fork,.049,steel,side*.098,.004)
   bolt(1.405,.023,side*.122,.017)
   disc(1.475,-.044,side*.128,.018,.009,black,8)
   disc(1.475,-.044,side*.134,.011,.007,alloy,6)
   plate([[.075,-.091],[.227,-.089],[.271,.068],[.157,.115],[.071,.068]],.052,steel,side*.095,.005)
   bolt(.156,0,side*.121,.023)
   armor(add,outline,[opening],side)
   plate(opening,.007,0x926333,side*.116,0)
   const inset=[[.387,-.065],[.596,-.06],[.544,.061],[.405,.068],[.387,.045]]
   plate(inset,.004,0xb47c3e,side*.121,0)
   for(const x of [.411,.505])disc(x,-.042,side*.124,.007,.003,0x694723,8)
   for(const x of [.306,1.066])for(const y of [-.066,.064])bolt(x,y,side*.148,.014)
   // Stencilled service warning and three cut slots in the end shield.
   const warning=[[.896,-.038],[.974,-.04],[.937,.036]]
   plate(warning,.003,0x352f26,side*.151,0)
   plate([[.907,-.03],[.963,-.031],[.937,.023]],.003,0xffffff,side*.153,0)
   box(.937,-.007,side*.155,.007,.023,.002,black)
   disc(.937,-.022,side*.156,.004,.003,black,6)
   for(let j=0;j<3;j++)box(.956+j*.028,.061,side*.152,.013,.043,.004,0x473527)
   for(const x of [.665,.708])disc(x,-.055,side*.152,.009,.004,0x79552c,10)
   box(1.143,0,side*.127,.064,.176,.044,steel)
   bolt(1.142,.053,side*.15,.013)
  }
  for(const s of [-1,1]){
   box(.704,s*.112,0,.813,.026,.254,0xffffff)
   box(.38,s*.132,0,.097,.012,.206,0x8d673e)
   box(.81,s*.127,0,.478,.012,.2,0x764f2a)
   box(.81,s*.135,0,.458,.006,.183,0xffffff)
   for(let i=0;i<4;i++)box(.894+i*.041,s*.139,0,.014,.004,.102,black)
   for(const z of [-.075,.075]){
    box(.34,s*.136,z,.141,.025,.023,alloy)
    box(.331,s*.15,z,.071,.005,.014,steel)
   }
   for(const x of [.56,.778,1.055]){
    add(new T.CylinderGeometry(.011,.011,.008,8),steel,x,s*.139,.075)
    add(new T.CylinderGeometry(.006,.006,.006,6),black,x,s*.144,.075)
   }
   box(.278,s*.14,0,.062,.035,.158,steel)
   box(.264,s*.161,0,.036,.008,.108,alloy)
  }
  box(1.16,0,0,.085,.237,.241,steel)
  for(const sign of [-1,1])box(1.178,sign*.119,0,.05,.012,.225,alloy)
 })
}

function footPad(materials){
 return part(materials,({add})=>{
  const hubProfile=[[0,.008],[.128,.008],[.155,.019],[.168,.033],[.174,.064],
   [.166,.078],[.145,.082],[.132,.095],[.127,.121],[.123,.138],[.11,.156],[0,.156]]
  add(new T.LatheGeometry(hubProfile.map(p=>new T.Vector2(...p)),32),steel)
  function hub(r,h,y,c){add(new T.CylinderGeometry(r,r,h,32),c,0,y,0)}
  hub(.176,.03,.055,black)
  hub(.169,.011,.079,alloy)
  hub(.134,.013,.107,black)
  hub(.125,.009,.143,alloy)
  for(let i=0;i<3;i++){
   const angle=i*tau/3
   const x=Math.cos(angle), z=Math.sin(angle)
   function shoe(g,r,height,lateral,color){
    add(g.rotateY(-angle),color,x*r-z*lateral,height,z*r+x*lateral)
   }
   // Rubber tread, tapered sole plate and transverse hinge pins.
   const sole=new T.Shape([[-.103,-.067],[.064,-.074],[.098,-.052],[.098,.052],
    [.064,.074],[-.103,.067]].map(p=>new T.Vector2(...p)))
   const pad=new T.ExtrudeGeometry(sole,{depth:.024,bevelEnabled:true,
    bevelSegments:1,bevelSize:.005,bevelThickness:.004})
   shoe(pad.rotateX(-pi/2),.221,.014,0,black)
   const toe=new T.Shape([[-.1,-.06],[.05,-.061],[.096,-.044],[.096,.044],
    [.05,.061],[-.1,.06]].map(p=>new T.Vector2(...p)))
   const cap=new T.ExtrudeGeometry(toe,{depth:.026,bevelEnabled:true,
    bevelSegments:1,bevelSize:.006,bevelThickness:.005})
   shoe(cap.rotateX(-pi/2),.216,.046,0,steel)
   for(const side of [-1,1]){
    shoe(new T.BoxGeometry(.081,.07,.021),.165,.094,side*.046,steel)
    shoe(new T.CylinderGeometry(.025,.025,.011,14).rotateX(pi/2),.183,.108,side*.063,black)
    shoe(new T.CylinderGeometry(.017,.017,.009,8).rotateX(pi/2),.183,.108,side*.071,alloy)
    shoe(new T.CylinderGeometry(.011,.011,.008,6),.271,.082,side*.036,nickel)
   }
   shoe(new T.CylinderGeometry(.023,.023,.113,16).rotateX(pi/2),.183,.108,0,alloy)
   shoe(new T.BoxGeometry(.084,.018,.093),.239,.082,0,0x777573)
   shoe(new T.BoxGeometry(.069,.011,.066),.246,.096,0,steel)
   for(const offset of [-.023,0,.023]){
    shoe(new T.BoxGeometry(.011,.005,.054),.246+offset,.103,0,0x8a8984)
   }
   for(let j=0;j<4;j++)shoe(new T.BoxGeometry(.013,.014,.132),.198+j*.03,.007,0,0x404247)
   shoe(new T.BoxGeometry(.008,.016,.046),.312,.065,0,alloy)
  }
 })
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
 const kit=hydraulicKit(materials[0])
 const legs=Array.from({length:6},(_,i)=>{
  const angle=hipAngle(i)
  const spread=[32,113,150,210,243,328][i]*pi/180
  const direction=V(Math.sin(spread),0,Math.cos(spread))
  const mount=V(Math.sin(angle)*hipRadius(i),-.092,Math.cos(angle)*hipRadius(i))

  function copy(group,name){
   const instance=group.clone()
   instance.name='Surveyor '+(i+1)+' '+name
   parent.add(instance)
   return instance
  }
  const femur=copy(upper,'femur'),tibia=copy(lower,'tibia')
  return {angle:spread,direction,mount,upper:femur,lower:tibia,
    foot:copy(foot,'foot'),drive:attachDrives(kit,copy,femur,tibia,upperLength,body,i===0?1:i===5?-1:0),
    joints:[V(),V(),V()]}
 })
 const poses=legs.map(()=>({foot:V(),normal:V(),load:0}))
 function update(timeSeconds,modeIndex,height,travelOverride=timeSeconds*speeds[modeIndex],settings={},gait=steady(timeSeconds,modeIndex,travelOverride)){
  const travel=travelOverride
  update.state=support(legs,poses,body,height,gait,settings)
  body.updateMatrix()
  for(let i=0;i<legs.length;i++){
   const leg=legs[i],pose=poses[i]
   const [hip,knee,ankle]=leg.joints
   hip.copy(leg.mount).applyMatrix4(body.matrix)
   ankle.copy(pose.foot).addScaledVector(pose.normal,ankleHeight)
   // Opposite swing legs can straddle a crest. Lift the downhill foot
   // into reach without disturbing a loaded anchor.
   if(!pose.load && ankle.y<hip.y){
    const horizontal2=(ankle.x-hip.x)**2+(ankle.z-hip.z)**2
    const drop=Math.sqrt(Math.max(0,(upperLength+lowerLength-.005)**2-horizontal2))
    const lift=Math.max(0,hip.y-drop-ankle.y)
    pose.foot.y+=lift
    ankle.y+=lift
   }
   leg.foot.position.copy(pose.foot)
   // Project the upper link onto hip-to-ankle, then offset toward the
   // upward pole by the other side of the right triangle.
   const axis=V().subVectors(ankle,hip)
   const length=axis.length()
   axis.divideScalar(length)
   const side=V().crossVectors(axis,up).normalize()
   const pole=V().crossVectors(side,axis).normalize()
   // Fixed knee poles keep the front hinges clear of the middle links.
   const splay=[-.69,.34,0,0,-.14,.69][i]
   pole.applyAxisAngle(axis,splay)
   pose.pole=pole
   pose.orientation=leg.foot.quaternion
   side.crossVectors(axis,pole).normalize()
   // Convert requested reach to cylinder stroke, then close the pinned linkage.
   const stroke=driveLength(length,upperLength,lowerLength)
   const along=upperLength*(upperLength-lowerLength*kneeCosine(stroke))/length
   const bend=Math.sqrt(Math.max(0,upperLength**2-along**2))
   knee.copy(hip).addScaledVector(axis,along).addScaledVector(pole,bend)
   orient(leg.upper,hip,knee,side)
   orient(leg.lower,knee,ankle,side)
   leg.drive.pose(side,stroke)
  }
  return travel
 }
 // Solve historical contacts without moving the displayed linkage.
 const probes=legs.map(leg=>({...leg,foot:new T.Group()}))
 const contacts=legs.map(()=>({foot:V(),normal:V(),load:0}))
 const proxy=new T.Group()
 update.contact=(cycle,gait,height,settings)=>{
  const step={...gait.atCycle(cycle),cycle,atCycle:gait.atCycle}
  return support(probes,contacts,proxy,height,step,settings)
 }
 update.drives=legs.map(leg=>leg.drive)
 update.joints=legs.map(leg=>leg.joints)
 return update
}
