import {T,V,pi,tau,rand,world,scene,fx,put,mesh,mat,box,cyl,ring,rod,key,environment,surface,prop,model} from './common.js'
const {sin,cos}=Math
const nickel=mat(0xb5b6b3,.92,.28),brass=mat(0xda9442,.89,.26),steel=mat(0x34383f,.86,.34),black=mat(0x090b10,.48,.41),red=mat(0xb22612,.43,.28)
const diode=new T.MeshBasicMaterial({color:0x99edff})
function group(parent,...p){return put(new T.Group(),...p,parent)}
function bead(r,m,x,y,z,parent){return mesh(new T.SphereGeometry(r,32,20),m,x,y,z,parent)}
function round(r,h,m,x,y,z,parent){const o=cyl(r,h,m,x,y,z,parent);o.rotation.x=pi/2;return o}
function circle(n,fun){for(let i=0;i<n;i++)fun(i*tau/n,i)}
function bolts(parent,r,z,count,size,m=nickel){
 circle(count,a=>{const o=mesh(new T.CylinderGeometry(size,size,.035,6),m,r*sin(a),r*cos(a),z,parent);o.rotation.x=pi/2})
}
async function studio(color,env='industrial_workshop_foundry'){
 const [,floor]=await Promise.all([environment(env,1.3,.11,.3),surface('damaged_concrete_floor',6,0x55565a)])
 scene.backgroundBlurriness=.24;scene.fog=new T.FogExp2(0x121925,.082)
 floor.map.repeat.set(26,26);floor.roughnessMap.repeat.set(26,26);floor.normalMap.repeat.set(26,26)
 box(104,.1,104,floor,0,-.05,0)
 key(0xffeccf,3.6,[4,7,3]);put(new T.PointLight(color,21,9),-2,2,-1,scene)
}
function engine(){
 const body=group(world,0,1.8,0),spin=group(fx,0,1.8,0)
 const stacks=[]
 for(let i=0;i<4;i++){
  const z=.64-i*.48,stage=group(spin,0,0,z);stacks.push(stage)
  for(let j=0;j<27;j++){
   const blade=group(stage,0,0,0);blade.rotation.z=tau*j/27
   const profile=new T.Shape()
   profile.moveTo(.0,.27);profile.bezierCurveTo(.12,.66,.02,1.15,-.26,1.38)
   profile.lineTo(.034,1.38);profile.quadraticCurveTo(.31,1.02,.12,.27)
   const geo=new T.ExtrudeGeometry(profile,{depth:.016,bevelThickness:.005,bevelSize:.004,bevelSegments:2,curveSegments:12})
   const pos=geo.attributes.position
   for(let k=0;k<pos.count;k++)pos.setZ(k,pos.getZ(k)+pos.getX(k)*(.8-pos.getY(k)*.22))
   geo.computeVertexNormals()
   mesh(geo,i%2?steel:nickel,0,0,0,blade)
  }
  ring(1.416,.045,brass,0,0,z,body)
 }
 const outer=mesh(new T.CylinderGeometry(1.49,1.49,2.3,96,1,true),mat(0x364958,.7,.27,{side:T.DoubleSide}),0,0,-.2,body)
 outer.rotation.x=pi/2
 for(let z of [.96,.82,.17,-.85,-1.33])ring(1.493,.055,z===.96?nickel:steel,0,0,z,body)
 bolts(body,1.488,1.018,48,.026)
 round(.37,1.9,steel,0,0,0,spin)
 ring(.38,.043,brass,0,0,.91,spin);bolts(spin,.33,.94,16,.023)
 bead(.28,black,0,0,.95,spin).scale.z=1.75
 const stripe=new T.CatmullRomCurve3(Array.from({length:48},(_,i)=>{
 const a=i*.12,r=.275*i/48;return V(r*cos(a),r*sin(a),.96+.49*Math.sqrt(1-(r/.28)**2))}))
 mesh(new T.TubeGeometry(stripe,48,.018,8),mat(0xfff9e1),0,0,0,spin)
 for(let s of [-1,1]){
  box(.16,1.86,1.6,red,s*1.55,.93,0);box(.53,.13,2,steel,s*1.55,.07,0)
  for(let j=0;j<3;j++)ring(.22,.026,brass,1.6*s,1.84,-.62+j*.55).rotation.y=pi/2
 }
 return {target:V(0,1.72,0),distance:5.55,angle:.4,elev:.14,update(t,g,k){
  spin.rotation.z=-t*g*(k===1?5:.65)
  outer.visible=k!==2
  stacks.forEach((s,i)=>{s.position.z=.64-i*.48+(k===2?(1-i)*.44:0);s.rotation.z=i%2?t*g*1.4:0})
  body.rotation.y=spin.rotation.y=k===3?sin(t*.6)*.8:0
 }}
}
function silk(){
 const geo=new T.PlaneGeometry(4.4,4.4,128,128)
 const base=geo.attributes.position.array.slice(),pos=geo.attributes.position
 const fabric=new T.MeshPhysicalMaterial({color:0x970b1f,side:T.DoubleSide,sheen:1,sheenColor:0xff9988,sheenRoughness:.44,roughness:.34})
 const cloth=mesh(geo,fabric,0,0,0,fx)
 const orb=bead(.83,brass,0,1,0,world)
 const post=cyl(.085,1,steel,0,.5,0)
 cyl(1.05,.18,black,0,.09,0);cyl(.97,.02,brass,0,.19,0)
 const looks=[0x9d0617,0x134666,0xe6c895,0x541a89]
 return {target:V(0,1.02,0),distance:6.1,angle:.55,elev:.39,update(t,g,k){
  fabric.color.setHex(looks[k]);fabric.sheen=k===2?.35:1
  const y=1.35+.25*sin(t*1.8),x=.45*sin(t)
  orb.position.set(x,y,0);post.position.set(x,y*.5,0);post.scale.y=y
  for(let i=0;i<pos.count;i++){
   const u=base[i*3],v=base[i*3+1],r=Math.hypot(u,v),a=Math.atan2(v,u),s=Math.max(0,r-.62)
   const f=.095*sin(a*12+t*.7+sin(a*4)*1.6)+.055*cos(a*19+t*1.3)+.14*sin(a*5+1.2*t)
   const rho=(r<.64?r:.64+.41*s+s*f*.74)+s*.032*sin(11*a+4*r-t)
   const h=r<=.64?Math.sqrt(.86**2-r*r):.575-.78*s+.08*f*s
   const drift=g*s*(.22+.18*sin(3*r-2.6*t+4*v))*(k===3?2:1)
   const X=cos(a)*rho+drift,Z=sin(a)*rho
   const contact=Math.sqrt(Math.max(0,.855**2-X*X-Z*Z))
   const floor=X*X+Z*Z<.855**2 && h>0?contact:h
   pos.setXYZ(i,x+X,Math.max(.23,y+Math.max(h,floor)+.024*sin(26*u+t*2)*s),Z)
  }
  pos.needsUpdate=true;geo.computeVertexNormals();cloth.frustumCulled=false
 }}
}
function walker(){
 const bot=group(fx,0,0,0)
 const shell=mat(0xd18417,.42,.3)
 for(let i=0;i<5;i++){
  const radius=[.51,.62,.65,.61,.49][i]
  cyl(radius,.125,i%2?steel:shell,0,i*.105-.21,0,bot)
 }
 bead(.48,steel,0,.18,0,bot).scale.y=.52
 round(.275,.26,black,0,.03,.61,bot);ring(.227,.035,nickel,0,.03,.755,bot)
 bead(.192,mat(0x164361,.7,.1,{emissive:0x003755}),0,.03,.74,bot).scale.z=.53
 ring(.148,.009,diode,0,.03,.821,bot);bolts(bot,.252,.75,10,.018)
 const legs=[]
 circle(6,(a,i)=>{
  a+=pi/6
  const links=[]
  for(let j=0;j<2;j++){
   const link=group(fx,0,0,0)
   cyl(.078,1,steel,0,0,0,link)
   cyl(.11,.52,shell,0,.13,0,link)
   for(let y of [-.25,-.21,.36])cyl(.116,.035,nickel,0,y,0,link)
   for(let z of [-.115,.115])cyl(.024,.84,nickel,0,0,z,link)
   links.push(link)
  }
  const joints=[.17,.148,.093].map(r=>bead(r,steel,0,0,0,fx))
  const foot=cyl(.13,.065,black,0,0,0,fx)
  legs.push({a,i,links,joints,foot})
 })
 return {target:V(0,.74,0),distance:4.7,angle:.32,elev:.32,update(t,g,k){
 const phase=t*(k===1?6:3.3)*g
 const lift=k===2?.48+.24*sin(phase):.82+.046*sin(2*phase)
 bot.position.y=lift
 for(const {a,i,links,joints,foot} of legs){
  const step=phase+i*pi,reach=k===3?1.76:1.55
  const hip=V(sin(a)*.54,lift,cos(a)*.54)
  const toe=V(sin(a)*reach,.067+(k===2?0:.3*Math.max(0,sin(step))),cos(a)*reach+(k===2?0:.28*cos(step)))
  const axis=toe.clone().sub(hip),d=axis.length();axis.normalize()
  const normal=V(0,1,0).addScaledVector(axis,-axis.y).normalize()
  const along=(.88**2-1.16**2+d*d)/(2*d)
  const knee=hip.clone().addScaledVector(axis,along).addScaledVector(normal,Math.sqrt(Math.max(0,.88**2-along*along)))
  const pts=[hip,knee,toe]
  joints.forEach((o,j)=>o.position.copy(pts[j]));foot.position.copy(toe);foot.position.y-=.033
  links.forEach((o,j)=>{const diff=pts[j+1].clone().sub(pts[j]);o.position.copy(pts[j]).lerp(pts[j+1],.5);o.scale.y=diff.length();o.quaternion.setFromUnitVectors(V(0,1,0),diff.normalize())})
 }
 }}
}
function escapement(){
 const dial=group(world,0,1.8,0)
 round(1.74,.23,black,0,0,-.25,dial)
 for(let r of [1.42,1.54,1.69,1.76])ring(r,.037,brass,0,0,0,dial)
 circle(60,(a,i)=>{
  const o=box(i%5?.009:.032,i%5?.067:.16,.022,nickel,1.605*sin(a),1.605*cos(a),0,dial);o.rotation.z=-a
 })
 const train=[]
 for(const [x,y,n] of [[-.55,.14,42],[.56,.14,24],[.56,-.684,25],[.56,.864,19],[-.26,-.884,21]]){
  const radius=n*.0168
  const g=group(fx,x,y+1.8,.14)
  const gold=n%2?nickel:brass
  const profile=new T.Shape()
  circle(n,(a,i)=>{
   for(const j of [0,.18,.58,.76]){
    const r=radius+(j===0||j===.76?-.027:.026),ang=a+j*tau/n
    profile[i===0&&j===0?'moveTo':'lineTo'](r*cos(ang),r*sin(ang))
   }
  })
  const hole=new T.Path();hole.absarc(0,0,radius*.77,0,tau,true);profile.holes.push(hole)
  mesh(new T.ExtrudeGeometry(profile,{depth:.066,bevelSegments:2,bevelThickness:.004,bevelSize:.003}),gold,0,0,0,g)
  circle(6,a=>{const o=box(.058,radius*.79,.062,gold,.39*radius*sin(a),.39*radius*cos(a),.03,g);o.rotation.z=-a})
  round(.104,.36,steel,x,y,0,dial);round(.097,.11,gold,0,0,.06,g)
  round(.067,.04,nickel,0,0,.13,g);box(.087,.017,.006,black,0,0,.151,g)
  ring(radius*.868,.007,steel,0,0,.071,g)
  train.push(g)
 }
 bolts(dial,1.48,.02,16,.037)
 for(let s of [-1,1])box(.22,.41,.65,brass,s*.96,.205,-.19)
 return {target:V(0,1.8,0),distance:5.45,angle:-.22,elev:.11,update(t,g,k){
 const a=(k===1?Math.floor(5*t)*.2:t)*.34*g*(k===2?-1:1)
 train.forEach((o,i)=>{o.rotation.z=a*[1,-42/24,42/25,42/19,-2][i]+[0,.064,0,.105,.04][i];o.position.z=.14+(k===3?i*.22:0)})
 }}
}
async function meadow(){
 await environment('autumn_field',1,.78,2.3);key(0xffefb4,3.8,[-4,6,-4],12)
 scene.fog=new T.FogExp2(0xe9d3a6,.074)
 const h=(x,z)=>.14*sin(x*1.6+.8*z)+.17*sin(z*1.25)+.36*cos(x*.67)
 const soil=new T.PlaneGeometry(42,42,140,140);soil.rotateX(-pi/2)
 const v=soil.attributes.position
 for(let i=0;i<v.count;i++)v.setY(i,h(v.getX(i),v.getZ(i))-.05)
 soil.computeVertexNormals();mesh(soil,mat(0x403321))
 const a=await model('rock_09')
 for(let i=0;i<17;i++){
  const x=(rand()-.5)*14,z=-1.4-rand()*6;prop(a,.65+rand()*1.7,x,h(x,z)-.35,z,rand()*7)
 }
 const count=56000,geo=new T.PlaneGeometry(1,1,1,4);geo.translate(0,.5,0)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){const y=p.getY(i);p.setX(i,p.getX(i)*(1.02-y));p.setZ(i,.22*y*y)}
 geo.computeVertexNormals()
 const grass=mat(0xffffff,0,.81,{side:T.DoubleSide})
 const vars={phase:{value:0},force:{value:1},weather:{value:0}}
 grass.onBeforeCompile=s=>{
  Object.assign(s.uniforms,vars)
  s.vertexShader='uniform float phase,force,weather;\n'+s.vertexShader.replace('#include <project_vertex>',`
 vec3 root=instanceMatrix[3].xyz;
 float g=sin(root.x*1.7+root.z*.8-phase*2.3)+.4*sin(root.z*4.-phase*3.);
 float bend=position.y*position.y*force*.24;
 if(weather==1.)g*=.18;
 if(weather==2.)g+=1.85;
 if(weather==3.)g+=2.*sin(length(root.xz)*3.-phase*4.);
 vec4 plant=instanceMatrix*vec4(transformed,1.);
 plant.x+=bend*g;plant.y-=bend*abs(g)*.28;
 vec4 mvPosition=modelViewMatrix*plant;
 gl_Position=projectionMatrix*mvPosition;
 `)
 }
 const blades=new T.InstancedMesh(geo,grass,count),dummy=new T.Object3D()
 for(let i=0;i<count;i++){
 const x=(rand()-.5)*17,z=(rand()-.64)*17
 dummy.position.set(x,h(x,z)-.042,z);dummy.rotation.y=rand()*tau
 dummy.scale.set(.018+rand()*.043,.23+rand()*.55,.6);dummy.updateMatrix()
 blades.setMatrixAt(i,dummy.matrix)
 const c=new T.Color().setHSL(.18+.047*sin(x*.89+z*.4)+rand()*.017,.41+rand()*.36,.095+rand()*.25)
 blades.setColorAt(i,c)
 }
 blades.receiveShadow=true;fx.add(blades)
 for(let i=0;i<13;i++){
 const x=(i-6)*1.43,z=-3.4+.37*x,y=h(x,z)
 box(.118,1.47,.128,mat(0x483329),x,y+.7,z).rotation.z=.07*sin(i)
 if(i>0)for(let j of [.7,1.19])rod(V(x-1.43,h(x-1.43,z-.529)+j,z-.529),V(x,y+j,z),.014,steel)
 }
 return {target:V(0,.91,0),distance:4.25,angle:.16,elev:.21,update(t,g,k){
 vars.phase.value=t;vars.force.value=g;vars.weather.value=k
 }}
}
function arc(){
 scene.environmentIntensity=.29
 scene.traverse(o=>{if(o.isLight)o.intensity*=.23})
 const purple=new T.MeshBasicMaterial({color:0x7754ff,transparent:true,opacity:.16,blending:T.AdditiveBlending,depthWrite:false})
 const threads=[]
 for(let side of [-1,1]){
 const x=side*1.43
 cyl(.54,.21,steel,x,.11,0)
 cyl(.225,1.8,brass,x,1,0)
 for(let j=0;j<13;j++)cyl(.41-j*.008,.072,mat(0x173237,.24,.18),x,.3+j*.106,0)
 for(let j=0;j<7;j++)ring(.31,.028,brass,x,1.66+j*.058,0).rotation.x=pi/2
 bead(.31,nickel,x,2.05,0)
 rod(V(x,2.05,0),V(side*.87,2.05,0),.078,brass)
 bead(.105,nickel,side*.87,2.05,0)
 }
 const lights=[-.67,.67].map(x=>put(new T.PointLight(0x6042ff,9,4),x,2,.13,fx))
 for(let j=0;j<8;j++){
  const path=Array.from({length:56},()=>V())
  const meshes=[.009,.029,.075,.14].map((r,i)=>{
   const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(56*6*3),3),index=[]
   g.setAttribute('position',pos)
   for(let k=0;k<55;k++)for(let c=0;c<6;c++){
    const a=k*6+c,b=k*6+(c+1)%6;index.push(a,b,a+6,b,b+6,a+6)
   }
   g.setIndex(index)
   const material=i?purple.clone():diode.clone();material.side=T.DoubleSide
   if(i)material.opacity=[1,.26,.09,.035][i]
   const o=mesh(g,material,0,0,0,fx);o.castShadow=false;o.frustumCulled=false
   return {o,pos,r:r*(j?.43:1)}
  })
  threads.push({path,meshes})
 }
 return {target:V(0,1.62,0),distance:4.28,angle:-.29,elev:.12,update(t,g,k){
  const frame=Math.floor(t*(k===1?4:18))
  const color=k===3?0xfe4008:0x7054ff
  for(const l of lights){l.color.setHex(color);l.intensity=(10+4*sin(frame))*g}
  threads.forEach(({path,meshes},j)=>{
   for(let i=0;i<56;i++){
    const u=i/55,f=sin(pi*u)*g,seed=frame*7.9+j*48
    const q=.043*sin(seed+57*u)+.024*sin(seed*5+149*u)
    path[i].set(1.74*u-.87,2.05+f*(q+.12*cos(seed*3+11*u)+.18*sin(seed)+.06*j),f*(.19*cos(seed+4*u)+q))
   }
   for(const {o,pos,r} of meshes){
    o.visible=j<(k===2?8:3)
    if(!o.visible)continue
    if(o.material.transparent)o.material.color.setHex(color)
    path.forEach((p,i)=>{for(let c=0;c<6;c++)pos.setXYZ(i*6+c,p.x,p.y+r*cos(tau*c/6),p.z+r*sin(tau*c/6))})
    pos.needsUpdate=true
   }
  })
 }}
}
export async function build(id){
 if(id==='meadow')return meadow()
 await studio(({silk:0xff9873,arc:0x755dff,clock:0xff8834})[id]||0x83caff,id==='clock'?'burnt_warehouse':'industrial_workshop_foundry')
 return ({engine,silk,walker,clock:escapement,arc})[id]()
}

