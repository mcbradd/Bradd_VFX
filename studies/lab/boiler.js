import {T,V,scene,world,fx,mat,put,mesh,box,cyl,ring,rod,key,environment,surface,tau,rand} from './common.js'
import {atmosphere} from './boiler-fx.js'

const {sin,cos,PI}=Math
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const group=(...args)=>put(new T.Group(),...args)
function axial(...args){
 const o=cyl(...args)
 o.rotation.x=PI/2
 return o
}
function flange(r,h,m,x,y,z,parent=world,inner=.78*r){
 const shape=new T.Shape()
 shape.absarc(0,0,r,0,tau,false)
 const hole=new T.Path()
 hole.absarc(0,0,inner,0,tau,true)
 shape.holes.push(hole)
 return mesh(new T.ExtrudeGeometry(shape,{depth:h,bevelSegments:2,bevelSize:h*.075,bevelThickness:h*.075,curveSegments:32}),m,x,y,z,parent)
}
function dial(){
 const c=document.createElement('canvas')
 c.width=c.height=768
 const g=c.getContext('2d')
 g.translate(384,384)
 const gradient=g.createRadialGradient(-50,20,50,0,0,384)
 gradient.addColorStop(0,'#ffefce');gradient.addColorStop(.87,'#e9d8b8');gradient.addColorStop(1,'#635445')
 g.fillStyle=gradient;g.fillRect(-384,-384,768,768)
 g.beginPath();g.arc(0,0,350,.12-PI/2,.79);g.arc(0,0,228,.79,.12-PI/2,true)
 g.fillStyle='#ba2818';g.fill()
 g.fillStyle='#211f19';g.textAlign='center'
 for(let i=0;i<=100;i++){
  const a=(i/100-.5)*PI*1.5
  g.save();g.rotate(a);g.fillRect(-2,-349,i%10?4:8,i%10?i%5?18:32:52);g.restore()
  if(i%10===0){g.font='bold 44px Georgia';g.fillText(i*2,sin(a)*256,15-cos(a)*256)}
 }
 g.font='bold 29px Georgia';g.fillText('B   &   M',0,-126)
 g.font='26px Georgia';g.fillText('lb / in²',0,139);g.font='18px Georgia';g.fillText('No.  0716   •   CLASS  1',0,184)
 for(let i=0;i<26000;i++){
  g.fillStyle='rgba(67,42,22,'+rand()*.23+')';g.fillRect(rand()*768-384,rand()*768-384,rand()*4,rand()*4)
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return mat(0xffffff,0,.68,{map})
}
export async function build(){
 const loader=new T.TextureLoader()
 const [iron,stone,,paint,norm,orm,cloud]=await Promise.all([
  surface('rusty_metal_02',3,0x807774),surface('damaged_concrete_floor',5,0x827e76),
  environment('industrial_workshop_foundry',.24,.1,1.2),
  ...['color.webp','normal.webp','orm.webp','cloud.png'].map(s=>loader.loadAsync('assets/boiler-'+s))])
 paint.colorSpace=T.SRGBColorSpace
 for(const m of [paint,norm,orm]){
  m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(1.5,1);m.anisotropy=8
 }
 const enamel=mat(0x333c41,.46,.88,{map:paint,normalMap:norm,roughnessMap:orm,normalScale:new T.Vector2(.42,.42)})
 const steel=mat(0x51545a,.83,.36,{normalMap:iron.normalMap,normalScale:new T.Vector2(.22,.22)})
 const trim=mat(0xa8a49b,.9,.29),brass=mat(0x947359,.8,.47,{normalMap:iron.normalMap,normalScale:new T.Vector2(.17,.17)}),black=mat(0x171617,.34,.62)
 const red=mat(0x8b2414,.45,.45,{normalMap:iron.normalMap})
 const bulb=new T.MeshBasicMaterial({color:new T.Color(6,3.3,1.3)})
 const face=dial(),needles=[]
 scene.background=new T.Color(0x171b20)
 scene.fog=new T.FogExp2(0x35383a,.061)
 const sun=key(0xd4e3ff,2.35,[3,7,-3],6)
 sun.shadow.camera.near=.2
 put(new T.HemisphereLight(0xb5c6da,0x47382e,.55),0,0,0,scene)
 function lamp(x,y,z,color,power,range){
  return put(new T.PointLight(color,power,range),x,y,z,scene)
 }
 const hearth=lamp(0,1,2.96,0xff731d,4,6),flash=lamp(1.75,1,1.5,0xff8729,0,12)
 lamp(-2.8,2.46,5.3,0xffc282,2.4,4)
 function bolt(r,x,y,z,p=world){
  axial(r*1.25,r*.28,steel,x,y,z,p)
  mesh(new T.CylinderGeometry(r*.92,r,r*.89,6),trim,x,y,z+.44*r,p).rotation.x=PI/2
 }
 function wheel(r,x,y,z,p=world){
  ring(r,.078*r,red,x,y,z,p)
  axial(.21*r,.43*r,steel,x,y,z,p)
  for(let i=0;i<3;i++){
   const a=i*PI/3
   rod(V(x-r*cos(a),y-r*sin(a),z),V(x+r*cos(a),y+r*sin(a),z),r*.045,red,p)
  }
  bolt(.116*r,x,y,z+.22*r,p)
 }
 function pipe(points,r,m=steel){
  const curve=new T.CurvePath()
  let last=V(...points[0])
  for(let i=1;i<points.length;i++){
   const a=V(...points[i])
   if(i===points.length-1){curve.add(new T.LineCurve3(last,a));break}
   const b=a.clone().lerp(last,Math.min(.45,2*r/last.distanceTo(a)))
   const next=V(...points[i+1]),c=a.clone().lerp(next,Math.min(.45,2*r/next.distanceTo(a)))
   curve.add(new T.LineCurve3(last,b));curve.add(new T.QuadraticBezierCurve3(b,a,c));last=c
  }
  mesh(new T.TubeGeometry(curve,96,r,16,false),m)
 }
 // Masonry bays, overhead steam mains and a recessed drain.
 box(34,.24,34,stone,0,-.13,0)
 box(24,12,.4,stone,0,5.9,-5)
 for(const x of [-5.4,6.5])box(.32,12,22,stone,x,5.9,0)
 for(let i=-2;i<=2;i++){
  const x=i*2.6
  box(.25,9,.3,iron,x,4.5,-4.62)
  for(const dx of [-.15,.15])box(.065,9,.5,steel,x+dx,4.5,-4.58)
  box(.34,.47,12,iron,x,6,0)
  for(let j=0;j<2;j++)pipe([[x+.4+j*.3,0,-4.1],[x+.4+j*.3,3.6+j*.36,-4.1],[x+2.55,3.6+j*.36,-4.1],[x+2.55,5.12+j*.36,-4.1],[x+2.55,5.12+j*.36,6]],.08+j*.046,iron)
  const z=-2.73
  cyl(.026,1.8,black,x,5,z)
  mesh(new T.CylinderGeometry(.09,.34,.2,32),steel,x,4.1,z)
  axial(.099,.17,bulb,x,3.96,z)
  lamp(x,3.68,z,0xffbc76,3.5,3.9)
 }
 for(let i=0;i<5;i++){
  const x=-4.75+i*.37
  pipe([[x,0,1],[x,4.8,1],[x,4.8,-4]],.135,iron)
  for(const y of [.3,1.4,3,4.2])cyl(.17,.1,steel,x,y,1)
  axial(.085,.53,brass,x,1.65,1.22)
  wheel(.177,x,1.65,1.5)
 }
 for(let i=0;i<44;i++)box(.54,.028,.065,steel,2.53,.004,3.1-i*.122)
 for(const side of [-1,1])box(.043,.04,5.4,iron,2.53+side*.28,.01,.47)
 // Rolled shell, cradles, fire tubes and double rows of fasteners.
 // Pressed steel wall panels with reinforced edges and anchor bolts.
 for(let i=-2;i<=2;i++){
  const x=i*2.6+1.3
  box(2.23,2.59,.12,iron,x,1.3,-4.69)
  for(const y of [.15,2.45,4.34]){
   box(2.3,.095,.125,steel,x,y,-4.57)
   for(let k=-2;k<=2;k++)bolt(.026,x+k*.49,y,-4.5)
  }
 }
 for(const side of [-1,1]){
  const x=side*1.52
  cyl(.16,.15,steel,x,.085,-1.8)
  cyl(.082,.23,brass,x,.23,-1.8)
  for(const y of [.61,1.03,1.71])cyl(.093,.075,steel,x,y,-1.8)
  axial(.076,.27,brass,x,1.33,-1.69)
  wheel(.22,x,1.33,-1.51)
  for(let i=0;i<7;i++){
   const z=i*.53-1.58
   box(.114,.063,.04,steel,side*1.453,2.39,z)
   rod(V(side*1.52,2.39,z),V(side*1.05,2.11,z),.021,steel)
  }
 }
 const shell=group(0,1.61,0)
 axial(1.32,4.02,enamel,0,0,0,shell)
 for(const z of [-2,-1.35,0,1.35,2]){
  axial(1.362,.102,steel,0,0,z,shell)
  for(const dz of [-.055,.055])ring(1.347,.018,trim,0,0,z+dz,shell)
  for(let i=0;i<36;i++){
   const a=tau*i/36
   const o=cyl(.035,.035,trim,1.37*sin(a),1.37*cos(a),z,shell);o.rotation.z=-a
  }
  if(Math.abs(z)===1.35){
   box(2.08,.69,.35,iron,0,.35,z)
   box(2.34,.11,.57,steel,0,.06,z)
  }
 }
 axial(1.31,.14,iron,0,0,2.08,shell)
 flange(1.38,.079,steel,0,0,2.15,shell,1.19)
 ring(1.18,.029,brass,0,0,2.16,shell)
 for(let i=0;i<40;i++)bolt(.048,1.28*cos(i*tau/40),1.28*sin(i*tau/40),2.24,shell)
 for(const side of [-1,1]){
  for(let i=0;i<3;i++){
   const x=side*(.77+.11*i)
   pipe([[x,.28,2.43],[x,2.12,2.43],[x,2.12,2.14]],.035,brass)
   for(const y of [.58,1.67])cyl(.05,.1,steel,x,y,2.43)
  }
  pipe([[side*1.52,.2,-1.8],[side*1.52,2.39,-1.8],[side*1.52,2.39,1.76],[side*.8,2.39,1.76]],.059,brass)
 }
 const door=group(0,1.13,2.16)
 for(const [w,h,z,m] of [[1.37,1.06,.06,steel],[1.19,.9,.14,trim],[1.12,.84,.18,black]])box(w,h,.12,m,0,0,z,door)
 const fireMat=new T.MeshBasicMaterial({color:new T.Color(5,1,.05)})
 box(.94,.66,.03,fireMat,0,0,.252,door)
 for(let i=-4;i<=4;i++)box(.034,.71,.06,iron,i*.105,0,.3,door)
 for(const x of [-.614,.614])for(const y of [-.431,0,.431])bolt(.042,x,y,.138,door)
 const hatch=group(-.69,0,.31,door);hatch.rotation.y=-1.87
 box(1.18,.94,.13,iron,.59,0,0,hatch)
 box(.98,.76,.06,black,.59,0,.086,hatch)
 for(const y of [-.3,.3])cyl(.078,.23,steel,0,y,0,hatch)
 for(const y of [-.398,.398]){
  box(1.14,.064,.047,steel,.59,y,-.08,hatch)
  for(let i=0;i<6;i++)bolt(.023,.08+i*.2,y,-.114,hatch)
 }
 for(const x of [.06,1.12])box(.048,.82,.05,steel,x,0,-.08,hatch)
 axial(.076,.21,brass,.59,0,-.067,hatch)
 wheel(.24,.59,0,-.174,hatch)
 // Through-bored relief outlets. The dark lining stops inside each throat.
 function outlet(x,y,z,up){
  const pivot=group(x,y,z)
  if(up)pivot.rotation.x=-PI/2
  const bore=mesh(new T.CylinderGeometry(.112,.112,.59,48,1,true),steel,0,0,-.295,pivot)
  bore.rotation.x=PI/2
  const lining=black.clone();lining.side=T.BackSide
  mesh(new T.CylinderGeometry(.094,.094,.59,48,1,true),lining,0,0,-.295,pivot).rotation.x=PI/2
  for(const d of [-.47,-.36,-.049])flange(d<-.1?.213:.137,.05,brass,0,0,d,pivot,.094)
  for(let i=0;i<8;i++)bolt(.024,.173*cos(tau*i/8),.173*sin(tau*i/8),-.3,pivot)
 }
 outlet(-.37,2.27,2.74,false)
 outlet(0,3.4,.73,true)
 axial(.055,.56,brass,.46,2.22,2.42);wheel(.28,.46,2.22,2.72)
 cyl(.235,2.95,iron,0,4.26,-1.31)
 for(const y of [3,3.1,4.7,5.7])cyl(.301,.085,steel,0,y,-1.31)
 const seam=new T.MeshBasicMaterial({color:0xff5b11})
 const crack=group(1.343,1.62,0)
 for(let i=0;i<32;i++){
  const s=box(.026,.023+rand()* .025,.139,seam,0,.017*sin(i),i*.121-1.9,crack)
  s.rotation.x=.27*cos(i)
 }
 // Gauge manifold. Local -Z recedes toward the boiler.
 const bank=group(-1.76,1.69,4.56)
 bank.rotation.y=.73
 rod(V(-.56,-.54,0),V(.59,-.54,0),.095,iron,bank)
 for(const x of [-.49,.49]){
  cyl(.073,1.15,steel,x,-1.12,0,bank)
  for(const y of [-.79,-1.56])cyl(.093,.072,brass,x,y,0,bank)
  axial(.064,.32,brass,x,-.54,.16,bank)
  wheel(.168,x,-.54,.33,bank)
 }
 for(let i=0;i<3;i++){
  const g=group((i-1)*.405,0,0,bank)
  cyl(.047,.16,brass,(i-1)*.405,-.46,0,bank)
  g.scale.setScalar(i===0?1:.84)
  cyl(.033,.38,brass,0,-.346,0,g)
  for(const y of [-.236,-.334,-.487])mesh(new T.CylinderGeometry(.058,.058,.056,6),brass,0,y,0,g)
  axial(.19,.111,steel,0,0,0,g)
  axial(.174,.02,face,0,0,.057,g).rotateY(PI/2)
  ring(.181,.012,trim,0,0,.066,g)
  ring(.166,.003,brass,0,0,.069,g)
  for(const x of [-.106,.106])bolt(.006,x,-.088,.069,g)
  const n=group(0,0,.074,g);needles.push(n)
  mesh(new T.CylinderGeometry(.0016,.006,.16,8),black,0,.072,0,n)
  box(.015,.05,.006,black,0,-.027,0,n)
  axial(.015,.016,brass,0,0,.008,n)
  const glass=new T.MeshPhysicalMaterial({roughness:.13,metalness:.5,transparent:true,opacity:.125,depthWrite:false,clearcoat:1})
  const lens=mesh(new T.SphereGeometry(.165,48,24),glass,0,0,.084,g)
  lens.scale.z=.045;lens.castShadow=false
 }
 // Skin curls away on either side of the glowing longitudinal joint.
 const leaves=[-1,1].map(sign=>{
  const hinge=group(1.258,1.61+sign*.46,0)
  const geo=new T.CylinderGeometry(1.337,1.337,3.32,16,32,true,sign>0?PI/2-.35:PI/2,.35)
  geo.rotateX(-PI/2)
  const plate=steel.clone();plate.side=T.DoubleSide
  const leaf=mesh(geo,plate,0,-sign*.46,0,hinge)
  leaf.position.x=-1.258
  return {hinge,sign}
 })
 const mist=atmosphere(cloud)
 const fragments=Array.from({length:56},(_,i)=>{
  const r=.022+rand()**3*.19
  const o=mesh(new T.DodecahedronGeometry(r),i%3?iron:steel,0,0,0,fx)
  o.scale.set(1,.22,1.65);o.castShadow=false
  return {o,v:V(rand()*10-4,rand()*6,rand()*6+1),delay:rand()*.2}
 })
 // Batch repeated geometry without losing independent moving pivots.
 batch(world,[...needles,shell,crack,...leaves.map(l=>l.hinge)])
 batch(shell,[])
 let clock=0
 return {target:V(),angle:0,elev:.1,distance:1,
 update(t,gain,variant){
  clock=t
  const blast=variant===0||variant===3?t-13.83:-1
  const heat=variant===1?0:gain*(.3+.7*ease(2,5,t))*(1+.11*sin(t*33)+.08*cos(t*23))
  needles.forEach((n,i)=>n.rotation.z=1.98-3.94*ease(.15,1.95+i*.31,t)+.034*sin(t*51+i))
  hearth.intensity=heat*4.5
  fireMat.color.setRGB(.05+heat*4,.02+heat*1.28,.01+heat*.21)
  flash.intensity=(variant===1?0:gain)*(ease(10,13.8,t)*5+(blast<0?0:430*Math.exp(-blast*1.93)))
  crack.visible=variant!==1&&t>10.6&&blast<.04
  crack.scale.z=ease(10.6,13.8,t)
  seam.color.setRGB(heat*3,heat*.72,.05)
  for(const {hinge,sign} of leaves){
   hinge.visible=blast>0
   hinge.rotation.z=sign*ease(0,.43,blast)*2.2
   hinge.position.x=1.258+Math.max(0,blast)*1.65
   hinge.position.y=1.61+sign*.46+Math.max(0,blast)*(1.34+sign*.92)-1.5*Math.max(0,blast)**2
  }
  shell.rotation.x=blast>0?-.28*blast:0
  shell.position.y=1.61+(blast>0?.42*sin(blast*2.7):0)
  for(const {o,v,delay} of fragments){
   const a=blast-delay;o.visible=a>0
   o.position.copy(v).multiplyScalar(a).add(V(.81,1.41-4.905*a*a,1.55))
   o.position.y=Math.max(.09,o.position.y);o.rotation.set(a*7,v.x+a*3,a*v.y)
  }
  mist.update(t,gain,variant,blast,heat)
 },
 before(renderer,camera,yaw,pitch,zoom){
  const t=clock,pan=ease(1.15,6.35,t),wide=ease(3,13.74,t),pull=ease(1,4.6,t)
  const target=V(-1.81+pan*1.88+.25*sin(pan*PI),1.67+.16*pan+.14*wide,4.56-3.88*pan)
  const pos=V(-1.15+pull*2.84+wide*3.85,1.73-.76*wide,5.63+pull*1.17+wide*1.93)
  const orbit=new T.Spherical().setFromVector3(pos.sub(target))
  orbit.theta+=yaw;orbit.phi-=pitch-.1;orbit.makeSafe();orbit.radius*=zoom
  camera.position.copy(target).add(V().setFromSpherical(orbit))
  camera.position.y=Math.max(.14,camera.position.y)
  camera.lookAt(target)
  const jolt=t>=13.83&&shell.rotation.x!==0 ? .022*Math.exp(-3*(t-13.83)):0
  camera.rotateZ(-.033*wide+jolt*sin(t*81))
  camera.rotateX(jolt*cos(t*67))
  camera.fov=(35+5*pan+1*wide)*Math.max(1,Math.pow(1.65/camera.aspect,.68))
  camera.updateProjectionMatrix()
  mist.focus=orbit.radius
 },render:mist.render}
}

function batch(root,skip){
 const sets=new Map()
 root.updateWorldMatrix(true,true)
 function visit(node){
  if(skip.includes(node))return
  if(node.isMesh&&!node.material.transparent){
   const key=node.material.uuid+node.geometry.type+JSON.stringify(node.geometry.parameters)
   if(!sets.has(key))sets.set(key,[])
   sets.get(key).push(node)
  }
  node.children.forEach(visit)
 }
 visit(root)
 const inv=root.matrixWorld.clone().invert()
 for(const list of sets.values()){
  if(list.length<3)continue
  const o=new T.InstancedMesh(list[0].geometry,list[0].material,list.length)
  list.forEach((m,i)=>{o.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));m.removeFromParent()})
  o.castShadow=o.receiveShadow=true;root.add(o)
 }
}
