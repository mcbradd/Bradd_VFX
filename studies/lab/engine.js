import {turbineAt,vaneFinish,guard,inlet,vaneCounts,tipRadius,intakeRadius,seal,shaftCenter,hubHalfLength,shaftHalfLength} from '../principles/engine.mjs?v=214192624402353'
import {T,V,pi,tau,world,fx,mesh,mat,box,ring,rod,put} from './common.js'
import {nickel,brass,steel,black,group,round,circle} from './workshop.js?v=27010101'
const {sin,cos}=Math
const titanium=mat(0xc1c7cd,1,.215,{vertexColors:true})
const graphite=mat(0x8996a1,1,.365,{vertexColors:true})
const enamel=new T.MeshPhysicalMaterial({color:0x193249,roughness:.42,clearcoat:.7,clearcoatRoughness:.23})
const trim=mat(0xd78a2a,0,.4)
const ivory=mat(0xe3e0d5,0,.37)

// Polished tips catch grazing light where the blade runs closest to the lining.
for(const finish of [titanium,graphite]){
 finish.onBeforeCompile=shader=>{
  shader.vertexShader='varying float bladeRadius;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   bladeRadius=length(position.xy);`)
  shader.fragmentShader='varying float bladeRadius;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float guardBand=smoothstep(${guard.start},${guard.end},bladeRadius);
   diffuseColor.rgb*=1.+${guard.lift}*guardBand;`)
 }
}

function turn(parent,profile,m,start=0,length=tau){
 const geo=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),96,start,length)
 geo.rotateX(pi/2)
 return mesh(geo,m,0,0,0,parent)
}

// Sweep a closed, cambered section from the dovetail to the tip.
// A denser row along the leading edge carries the polished guard.
function blade(front){
 const geo=new T.BufferGeometry(),xyz=[],colors=[]
 const rows=22,steps=36,edges=[],faces=[]
 for(let i=0;i<=rows;i++){
  const v=i/rows,r=.37+(tipRadius-.37)*v
  const sweep=.14*v-.31*v*v*v
  const chord=(.22+.21*v+.085*sin(pi*v))*(front?1:.83)
  const twist=.92-.53*v
  for(let j=0;j<=steps;j++){
   const a=tau*j/steps,u=(1-cos(a))/2
   const x=(u-.5)*chord
   const y=.105*chord*sin(a)*(1-.63*u)+.052*chord*sin(pi*u)
   const angle=sweep+(x*cos(twist)-y*sin(twist))/r
   xyz.push(r*sin(angle),r*cos(angle),x*sin(twist)+y*cos(twist)+.11*v*v)
   const shade=(.16+.84*Math.sqrt(v))*(.66+.34*(1-u))
   colors.push(shade,shade,shade)
   if(i&&j){
    const n=i*(steps+1)+j,b=n-steps-1
    const section=j<=4||j>steps-4?edges:faces
    section.push(b-1,n,n-1,b-1,b,n)
   }
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const tip=[]
 for(let j=1;j<steps-1;j++)tip.push(rows*(steps+1),rows*(steps+1)+j+1,rows*(steps+1)+j)
 geo.setIndex(edges.concat(faces,tip))
 geo.addGroup(0,edges.length,0)
 geo.addGroup(edges.length,faces.length,1)
 geo.addGroup(edges.length+faces.length,tip.length,0)
 geo.computeVertexNormals()
 const normal=geo.attributes.normal
 for(let i=0;i<=rows;i++){
  const n=i*(steps+1),end=n+steps
  const avg=V().fromBufferAttribute(normal,n).add(V().fromBufferAttribute(normal,end)).normalize()
  for(const k of [n,end])normal.setXYZ(k,...avg.toArray())
 }
 return geo
}

function bolts(parent,r,z,count,size,m=nickel){
 const geometry=new T.CylinderGeometry(size,size,.035,6)
 const batch=put(new T.InstancedMesh(geometry,m,count),0,0,0,parent)
 batch.castShadow=batch.receiveShadow=true
 const transform=new T.Matrix4().makeRotationX(pi/2)
 circle(count,(a,i)=>batch.setMatrixAt(i,transform.setPosition(r*sin(a),r*cos(a),z)))
}

function rotor(parent,i,z,geo){
 const stage=group(parent,0,0,z)
 const count=vaneCounts[i]
 // Mirrored stages use titanium across the entire section, including the tip.
 const vanes=put(new T.InstancedMesh(geo,i%2?titanium:[titanium,graphite],count),0,0,0,stage)
 const roots=put(new T.InstancedMesh(new T.BoxGeometry(.082,.064,.17),steel,count),0,0,0,stage)
 vanes.castShadow=vanes.receiveShadow=roots.castShadow=roots.receiveShadow=true
 const transform=new T.Matrix4()
 circle(count,(a,j)=>{
  transform.makeRotationZ(a)
  roots.setMatrixAt(j,transform.clone().setPosition(-.392*sin(a),.392*cos(a),0))
  vanes.setMatrixAt(j,transform)
  vanes.setColorAt(j,new T.Color(...vaneFinish(i,j)))
 })
 if(i%2)vanes.scale.x=-1
 turn(stage,[[.27,-hubHalfLength],[.38,-hubHalfLength],[.407,-.085],[.407,.085],[.38,hubHalfLength],[.27,hubHalfLength]],nickel)
 for(const s of [-1,1]){
  ring(.36,.012,black,0,0,s*.114,stage)
  ring(.304,.018,brass,0,0,s*.117,stage)
 }
 return stage
}

function shell(parent,side){
 const half=group(parent,0,0,0),start=side>0?0:pi
 const strip=(profile,m)=>turn(half,profile,m,start+.006,pi-.012)
 strip([[1.414,-1.33],[1.49,-1.33],[1.49,.83],[1.414,.83],[1.414,-1.33]],enamel)
 strip([[1.413,-1.31],[1.413,.82]],black)
 for(const z of [-1.29,-.87,-.39,.09,.57,.81]){
  strip([[1.49,z-.033],[1.53,z-.022],[1.53,z+.022],[1.49,z+.033]],steel)
  strip([[1.53,z-.009],[1.534,z-.009],[1.534,z+.009],[1.53,z+.009]],nickel)
 }
 for(const z of [-.8,-.32,.16,.64]){
  strip([[1.41,z+.018],[1.41,z-.018]],brass)
 }
 // Split flanges, fastener heads and recessed access panels.
 for(const s of [-1,1]){
  const seam=group(half,0,0,0)
  seam.rotation.z=s>0?0:pi
  box(.08,.125,2.08,steel,side*.048,1.51,-.25,seam)
  for(let j=0;j<12;j++)round(.024,.032,nickel,side*.096,1.53,-1.2+j*.17,seam).rotation.y=pi/2
 }
 for(const z of [-.62,.34]){
  const port=group(half,0,0,z)
  port.rotation.z=-side*1.39
  box(.32,.055,.32,steel,0,1.502,0,port)
  box(.285,.028,.286,nickel,0,1.538,0,port)
  box(.255,.016,.26,enamel,0,1.557,0,port)
  for(const x of [-.116,.116])for(const dz of [-.116,.116])
   round(.019,.017,nickel,x,1.57,dz,port).rotation.x=0
  for(let j=0;j<5;j++)box(.18,.009,.016,black,0,1.566,(j-2)*.039,port)
 }
 return half
}

export function engine(){
 const body=group(world,0,1.8,0),spin=group(fx,0,1.8,0)
 const halves=[shell(body,1),shell(body,-1)]
 const lip=group(body,0,0,0)
 turn(lip,[[1.414,.79],[1.49,.79],[1.546,.86],[1.563,.944],[1.554,.992],[1.526,1.024],[1.476,1.03],[1.435,1.002],[intakeRadius,.94],[1.414,.79]],nickel)
 ring(1.55,.015,steel,0,0,.901,lip)
 ring(seal.radius,seal.thickness,black,0,0,.83,lip)
 bolts(lip,1.493,1.025,48,.018,steel)
 const front=blade(true),inner=blade(false)
 const stages=Array.from({length:4},(_,i)=>rotor(spin,i,.64-i*.48,i===0?front:inner))
 const nose=group(stages[0],0,0,.12)
 turn(nose,[[.25,0],[.302,.02],[.33,.055],[.33,.11],[.305,.135],[.258,.135]],steel)
 bolts(nose,.292,.14,16,.017)
 ring(.335,.012,brass,0,0,.105,nose)
 const crown=(u,a)=>V(.258*sin(u)*sin(a),.258*sin(u)*cos(a),.13+.52*cos(u))
 turn(nose,Array.from({length:33},(_,j)=>{
  const u=(32-j)*pi/64
  return [.258*sin(u),.13+.52*cos(u)]
 }),black)
 const stripe=new T.CatmullRomCurve3(Array.from({length:90},(_,j)=>crown(j*pi/186,j*.091)))
 mesh(new T.TubeGeometry(stripe,90,.013,8),ivory,0,0,0,nose)
 const shaft=round(.246,shaftHalfLength*2,steel,0,0,shaftCenter,spin)
 const rear=group(body,0,0,-1.33)
 round(.207,.13,black,0,0,-.11,rear)
 ring(.193,.012,nickel,0,0,-.18,rear)
 turn(rear,[[.19,-.17],[.39,-.08],[.435,0],[.42,.13],[.26,.16]],steel)
 ring(1.48,.035,nickel,0,0,0,rear)
 bolts(rear,.385,-.09,16,.022)
 circle(9,a=>{
  const rib=group(rear,0,0,0)
  rib.rotation.z=a
  box(.06,1.02,.11,steel,0,.91,0,rib).rotation.y=.4
 })
 for(const z of [-.87,.57]){
  const support=group(body,0,0,z)
  turn(support,[[1.528,-.096],[1.61,-.096],[1.63,-.063],[1.63,.063],[1.61,.096],[1.528,.096]],steel,pi*1.71,pi*.58)
  for(const s of [-1,1]){
   box(.42,.125,.39,steel,.92*s,-1.73,0,support)
   rod(V(.92*s,-1.7,0),V(1.18*s,-1.07,0),.09,steel,support)
   rod(V(.92*s,-1.7,0),V(.62*s,-1.47,0),.065,nickel,support)
   round(.142,.214,trim,1.18*s,-1.07,0,support)
   round(.087,.235,steel,1.18*s,-1.07,0,support)
   round(.052,.256,nickel,1.18*s,-1.07,0,support)
   for(const dz of [-.14,.14])round(.04,.054,nickel,1.06*s,-1.65,dz,support).rotation.x=0
  }
 }
 // A fixed workshop reflection on the intake. Occlusion follows the passing vanes.
 const spill=put(new T.PointLight(0xffd7ac,0,2.3),inlet.x,inlet.y,inlet.z,body)
 const target=V(0,1.8,0)
 let distance=5.9
 return {target,distance,angle:.52,elev:.15,update(t,g,k){
  const phase=t*tau/18
  const state=turbineAt(t,g,k)
  const {open,travel}=state
  stages.forEach((stage,i)=>{
   stage.position.z=state.stages[i].z
   stage.rotation.z=state.stages[i].angle
  })
  shaft.scale.y=state.shaftScale
  spill.position.z=inlet.z+travel*1.5
  spill.intensity=state.transmission*2.6
  lip.position.z=travel*1.5
  rear.position.z=-1.33-travel*1.5
  halves[0].visible=k!==2&&k!==3
  halves[1].visible=k!==2
  body.rotation.y=spin.rotation.y=k===3 ? .35*sin(phase)-.94*open : k===2 ? -.56 : 0
  distance=k===2 ? 8.65 : 5.9+open*.6
 },before(renderer,camera,yaw,pitch,zoom){
  // Allow the longer exploded assembly room on a portrait screen.
  if(camera.aspect<1.2){
   const width=Math.tan(camera.fov*pi/360)*camera.aspect
   const extent=halves[1].visible?2.18:3.05
   distance=Math.max(distance,extent/width+1.15)
  }
  camera.position.sub(target).setLength(distance*zoom).add(target)
 }}
}
