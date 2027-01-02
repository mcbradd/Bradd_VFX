import {T,mesh,mat,tau} from './common.js'
import {pivot,turn,flange,shaft,stem,bar,rivet,nut,bead,extrude,pipe,wheel,batch,ease} from './boiler-metal.js?v=144363431044728'
const {PI,cos,sin}=Math

function printedFace(map,warning,angle,exposure,station){
 // The enamel is slightly eccentric in the case. Reference both the shadow
 // and the swept alarm sector to the same local pivot as the hand.
 const paint=mat([0xcde0ed,0xd4e0f2,0xd1e0f5][station],0,.54,{map})
 paint.color.multiplyScalar(exposure)
 paint.onBeforeCompile=s=>{
  s.uniforms.warning=warning;s.uniforms.directionOfHand=angle
  s.uniforms.recess={value:station?1:0}
  s.fragmentShader='uniform float warning,recess;uniform vec2 directionOfHand;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 p=2.*vMapUv-1.;
   float r=length(p),theta=atan(p.x,p.y);
   float edge=smoothstep(.69,.94,r);
   diffuseColor.rgb*=max(.018,1.-edge*(-.114+1.38*max(p.y,0.)));
   float band=smoothstep(.455+.031*recess,.467+.031*recess,r)*(1.-smoothstep(.912,.927,r));
   band*=smoothstep(.37,.43,warning)*smoothstep(.32,.329,theta)*(1.-smoothstep(warning,warning+.013,theta));
   diffuseColor.rgb*=mix(vec3(1.),vec3(.815,.003,.001),band);
   // Area-light penumbra under the staff, blade and flared counterweight.
   vec2 d=p-vec2(-.026,-.037);
   float y=dot(d,directionOfHand),x=abs(dot(d,vec2(directionOfHand.y,-directionOfHand.x)));
   float blade=max(x-.032+.028*y,max(y-.878,-y-.045));
   float weight=max(x-.025+.205*y,max(-.342-y,y-.01));
   float shadow=min(min(blade,weight),length(d)-.068);
   diffuseColor.rgb*=.256+.744*smoothstep(-.046,.067,shadow);
   float lip=1.-smoothstep(.0,.02,abs(r-.928));
   diffuseColor.rgb*=1.-.16*lip;
   // The far cups receive a narrow return from the strip above the
   // furnace. The lower side of the glass falls in the seat's shadow.
   float shoulder=smoothstep(.5,.92,r);
   float lower=smoothstep(-.18,.7,-p.y);
   float upper=smoothstep(.18,.76,p.y);
   float ink=1.-smoothstep(.22,.6,texture2D(map,vMapUv).r);
   float paperMix=(.994+.2*ink)*(1.-.04*lower*shoulder)*(1.+.06*upper*shoulder);
   diffuseColor.rgb*=1.+recess*(paperMix-1.);
   `)
 }
 return paint
}

function gauge(g,m,paint,glass){
 // Raised back plate, shallow rolled case, inward-facing rebate, felt seal
 // and a slightly domed separate cover. All heights are along the spindle.
 turn([[.001,-.094],[.135,-.094],[.152,-.091],[.162,-.086],[.171,-.075],
  [.177,-.059],[.179,-.051],[.179,.041],[.182,.048],[.182,.057],[.001,.057]],m.caseMetal,0,0,0,g,80)
 bead(.176,.0017,m.cool,0,0,-.063,g,72)
 bead(.179,.0012,m.cool,0,0,.036,g,72)
 turn([[.178,.039],[.185,.041],[.189,.045],[.190,.051],[.19,.068],
  [.1894,.074],[.188,.077],[.185,.0796],[.182,.0805],[.179,.0805],
  [.175,.079],[.172,.077],[.17,.074],[.1695,.072],[.1695,.066],
  [.1685,.065],[.167,.064],[.167,.059]],m.rim,0,0,0,g,112)
 turn([[.169,.0724],[.167,.0724],[.166,.071],[.166,.063],[.164,.061]],m.black,0,0,0,g,96)
 bead(.165,.0016,m.cool,0,0,.062,g,88)
 if(m.rolled)bead(.187,.0038,m.rolled,0,0,.076,g,88)
 mesh(new T.CircleGeometry(.1694,96),paint,0,0,.060,g).castShadow=false
 for(const x of [-.033,.0086]){
  turn([[.006,.0001],[.006,.0014],[.0052,.0023],[.0044,.003],[.001,.0031]],m.steel,x,-.0822,.060,g,20)
  bead(.0056,.00058,m.bronze,x,-.0822,.061,g,20)
  bar(.008,.0011,.00066,m.black,x,-.0822,.0631,g).rotation.z=.35+x*30
 }
 for(const x of [-.179,.179]){
  const pin=pivot(x,0,.009,g);pin.rotation.y=Math.sign(x)*PI/2
  rivet(.0049,m.steel,0,0,0,pin)
  bar(.006,.0008,.001,m.black,0,0,.0035,pin)
 }
 const lens=mesh(new T.SphereGeometry(.168,72,14,0,tau,0,PI/2),glass,0,0,.072,g)
 lens.scale.y=.036;lens.rotation.x=PI/2;lens.castShadow=false
 return lens
}

function hand(m,g){
 const n=pivot(-.012,.001,.066,g)
 const shape=new T.Shape()
 shape.moveTo(-.0006,.146);shape.lineTo(-.0032,.044);shape.lineTo(-.0055,.019)
 shape.quadraticCurveTo(-.009,.006,-.005,-.017)
 shape.lineTo(-.013,-.052);shape.quadraticCurveTo(-.0137,-.055,-.011,-.056)
 shape.quadraticCurveTo(0,-.058,.011,-.056);shape.quadraticCurveTo(.0137,-.055,.013,-.052)
 shape.lineTo(.005,-.017);shape.quadraticCurveTo(.009,.006,.0055,.019)
 shape.lineTo(.0032,.044);shape.lineTo(.0006,.146);shape.closePath()
 extrude(shape,.0016,m.black,0,0,0,n,.00033)
 shaft(.0137,.004,m.black,0,0,.0018,n,36)
 turn([[.0104,0],[.0104,.001],[.0094,.002],[.008,.0026],[.004,.003],[.001,.003]],m.bronze,0,0,.0036,n,32)
 for(const r of [.0047,.0082])bead(r,.00059,m.steel,0,0,.006,n,28)
 rivet(.0029,m.steel,0,0,.0063,n)
 n.traverse(o=>{o.castShadow=false})
 batch(n,true)
 return n
}
function header(bank,m){
 // A continuous cast pipe runs behind the valve seats. The centre branch
 // has a thicker sleeve. Only the downstream union has a bolted joint.
 const level=-.691, axle=-.801
 const jacket=.205
 const barrel=m.bankIron.clone()
 barrel.color.setHex(0x62605e)
 barrel.metalness=.59
 barrel.roughness=.83
 barrel.normalScale.setScalar(.23)
 barrel.onBeforeCompile=s=>{
  m.bankIron.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   // Dark oxide covers the broad cast surfaces between the turned lips.
   outgoingLight*=.71;
   outgoingLight+=vec3(.012,.009,.006)*smoothstep(.12,.83,nWorld.y);
   #include <opaque_fragment>`)
 }
 const steel=m.steel.clone()
 steel.color.setHex(0xbab4ac)
 steel.metalness=.76
 steel.roughness=.59
 steel.normalScale.setScalar(.32)
 // The forged rim and spokes share the same light from the hearth.
 steel.onBeforeCompile=s=>{
  m.bankIron.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight*=vec3(.83,.76,.71);
   outgoingLight+=vec3(.166,.062,.011)*spill*smoothstep(.17,.96,-nWorld.z);
   #include <opaque_fragment>`)
 }
 const edge=m.rim.clone()
 edge.color.setHex(0xd6cbc0)
 edge.roughness=.56
 const cast=m.cool.clone()
 cast.color.setHex(0x67615c)
 cast.normalScale.setScalar(.32)
 cast.onBeforeCompile=s=>{
  m.bankIron.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   // A broad amber edge from the open doorway, strongest across the
   // shoulders of the tee. The dark cleft between the flanges stays clear.
   float side=smoothstep(.08,.92,-nWorld.z);
   outgoingLight+=vec3(.056,.021,.008)*spill*side;
   #include <opaque_fragment>`)
 }
 const shaftMetal=m.caseMetal.clone()
 shaftMetal.color.setHex(0x675e55)
 shaftMetal.roughness=.66
 const metal={...m,steel,rim:edge,cool:cast,caseMetal:shaftMetal}
 const line=pipe([[-.52,-1.95,0],[-.52,level,0],[.52,level,0],[.52,-1.95,0]],.174,cast,bank)
 line.name='instrument-manifold'
 const sleeve=turn([[.173,-.256],[.18,-.248],[.185,-.234],[.192,-.212],
  [.198,-.192],[jacket,-.168],[jacket,.167],[.201,.181],[.194,.19],
  [.183,.198],[.174,.2]],barrel,0,level,0,bank)
 sleeve.rotation.y=PI/2
 sleeve.name='cast-bridge'
 const union=pivot(.266,level,0,bank)
 union.name='pressure-union'
 union.rotation.y=PI/2
 for(const z of [-.063,.006]){
  flange(.234,.056,cast,0,0,z,union,.171)
  bead(.228,.005,steel,0,0,z+.049,union)
 }
 for(let i=0;i<8;i++){
  const a=tau*i/8+.17,bx=.202*cos(a),by=.202*sin(a)
  shaft(.017,.174,shaftMetal,bx,by,0,union,12)
  nut(.027,steel,bx,by,-.087,union)
  nut(.027,steel,bx,by,.075,union)
 }
 // The forged branch, two hexagonal locknuts and exposed thread meet the
 // underside of each case. The sockets run into the casting below the lip.
 for(const [x,z] of [[-.51867,-.01335],[-.00223,-.02064],[.46424,-.04209]]){
  const tap=pivot(x,0,z,bank)
  tap.name=x<-.2 ? 'near-tap' : x>.2 ? 'far-tap' : 'centre-tap'
  // The outer branches widen into the two elbows. Their packed sockets
  // are turned on the same vertical axes as the threaded stems.
  const base=Math.abs(x)>.2?[
   [.17,-.788],[.181,-.737],[.189,-.684],[.186,-.633],[.166,-.586],
   [.143,-.549],[.123,-.515],[.112,-.484],[.101,-.45]
  ]:[]
  const socket=turn([...base,[.096,-.437],[.094,-.422],[.091,-.409],
   [.086,-.399],[.081,-.394],[.042,-.394]],barrel,0,0,0,tap)
  socket.rotation.x=-PI/2
  // Blend the middle branch into the cylindrical jacket with a broad
  // fillet. The lower ring follows the sleeve and meets it tangentially.
  if(!base.length){
   const vertices=[],uv=[],indices=[],steps=10,sides=48
   for(let i=0;i<=steps;i++){
    const t=i/steps,r=.096+.079*t*t
    for(let k=0;k<=sides;k++){
     const a=tau*k/sides,d=r*sin(a)
     const seat=level+Math.sqrt(jacket*jacket-(z+d)**2)-.002
     const y=seat+(-.437-seat)*(1-t*t)**2
     vertices.push(r*cos(a),y,d)
     uv.push(k/sides,t)
     if(i&&k){
      const q=i*(sides+1)+k
      indices.push(q-sides-2,q-sides-1,q,q-sides-2,q,q-1)
     }
    }
   }
   const fillet=new T.BufferGeometry()
   fillet.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   fillet.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
   fillet.setIndex(indices)
   fillet.computeVertexNormals()
   mesh(fillet,barrel,0,0,0,tap).name='cast-branch-fillet'
  }
  bead(.079,.004,steel,0,-.394,0,tap,32).rotation.x=PI/2
  stem(.04,.238,m.bronze,0,-.292,0,tap)
  for(const y of [-.389,-.382,-.375,-.368,-.361,-.354,-.286,-.279,-.272])
   bead(.041,.0024,m.bronze,0,y,0,tap,24).rotation.x=PI/2
  for(const [y,h,r] of [[-.32,.065,.059],[-.229,.067,.059]]){
   const nutBody=stem(r,h,m.brass,0,y,0,tap,6)
   nutBody.rotation.z=.24
   for(const side of [-1,1])
    stem(r*.96,.005,m.bronze,0,y+side*h/2,0,tap,6).rotation.z=.24
  }
 }
 // Each seat, packing gland, shaft and handwheel shares the same local Z
 // axis. Both hubs project from the casting at the same working height.
 for(const x of [-.52,.52]){
  const right=x>0
  const valve=pivot(right ? .478 : -.485,axle,.055,bank)
  valve.name=right ? 'inlet-right' : 'inlet-left'
  valve.rotation.y=right ? .351 : .645
  const reach=right ? .411 : .466
  const casing=turn([[.002,-.111],[.143,-.111],[.178,-.091],[.195,-.067],
   [.206,-.038],[.213,.006],[.211,.049],[.201,.089],[.185,.128],
   [.158,.162],[.1,.173]],barrel,0,0,0,valve)
  casing.name='valve-casting'
  for(const z of [.138,.19])flange(.202,.044,cast,0,0,z,valve,.121)
  bead(.196,.006,steel,0,0,.23,valve)
  for(let i=0;i<6;i++){
   const a=i*PI/3+.24,bx=.161*cos(a),by=.161*sin(a)
   shaft(.017,.13,shaftMetal,bx,by,.185,valve,12)
   nut(.029,steel,bx,by,.246,valve)
  }
  turn([[.129,.189],[.126,.216],[.119,.23],[.106,.248],
   [.098,.266],[.092,.281],[.086,.299],[.079,.316],[.072,.326],
   [.06,.329],[.049,.329]],cast,0,0,0,valve)
  bead(.074,.005,steel,0,0,.322,valve,32)
  shaft(.052,reach-.287,shaftMetal,0,0,(reach+.287)/2,valve).name='level-spindle'
  const handwheel=wheel(right ? .292 : .269,metal,0,0,reach,valve,3)
  handwheel.rotation.z=right ? .72 : .43
  handwheel.name='handwheel'
  // The rounded back of the rolled rim broadens the contact surface.
  bead(.915,.112,steel,0,0,-.013,handwheel,48)
  // Retaining bands and floor shoes keep both legs on the same bed.
  for(const y of [-1.089,-1.826]){
   stem(.19,.057,cast,x,y,0,bank)
   for(const dy of [-.026,.026])bead(.188,.004,steel,x,y+dy,0,bank).rotation.x=PI/2
  }
  stem(.195,.049,cast,x,-1.923,0,bank)
  for(const dx of [-.163,.163])for(const dz of [-.126,.126])
   nut(.026,shaftMetal,x+dx,-1.899,dz,bank).rotation.x=-PI/2
 }
}
export function instruments(m){
 const bank=pivot(-1.19,2.11,5.15)
 bank.scale.setScalar(1.08205)
 bank.rotation.y=1.58
 const back=pivot(0,0,0,bank)
 const gauges=pivot(0,0,0,bank)
 for(let i=0;i<4;i++){
  const y=-1.167+2.062*i
  bar(3.8,2.060,.098,m.wall,-.89,y,-.282,back).castShadow=false
  bar(3.8,.011,.012,m.cool,-.89,y+1.031,-.232,back).castShadow=false
 }
 // Narrow shadow gaps in the panel reveal the rolled ribs. The right
 // jamb is a shallow channel with a brass facing carried down to the floor.
 for(const x of [-.75,.244,.709,.987]){
  bar(.075,7.72,.082,m.graphite,x,1.91,-.20,back).castShadow=false
  for(let i=0;i<30;i++)rivet(.012,m.steel,x,-1.76+i*.24,-.157,back)
 }
 stem(.044,7.72,m.caseMetal,-.742,1.91,-.149,back)
 bar(.169,5.63,.115,m.graphite,.89,.865,-.191,back)
 bar(.203,5.34,.262,m.graphite,1.048,.72,-.094,back)
 bar(.044,5.34,.03,m.caseMetal,1.04,.72,.034,back)
 const facing=m.bronze.clone()
 facing.color.setHex(0xb99661)
 facing.roughness=.56
 facing.metalness=.59
 facing.normalScale.setScalar(.35)
 facing.onBeforeCompile=s=>{
  m.bankIron.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   // The warm return on the raised lip catches the furnace and work light.
   vec3 position=cameraPosition-inverseTransformDirection(vViewPosition,viewMatrix)*length(vViewPosition);
   float height=smoothstep(1.45,2.21,position.y);
   outgoingLight+=vec3(.228,.092,.039)*spill*max(0.,nWorld.x);
   outgoingLight*=.94-.47*height;
   #include <opaque_fragment>`)
 }
 bar(.049,5.34,.041,m.caseMetal,1.116,.72,.033,back)
 bar(.039,5.34,.03,facing,.892,.72,-.003,back)
 bar(.064,5.34,.19,m.graphite,.882,.72,-.107,back)
 bar(.105,5.34,.04,m.cool,.965,.72,.038,back)
 bar(.018,5.34,.022,m.steel,.994,.72,.028,back)
 // Bridge the back of each leg to the panel. Keep the clamp off the
 // shaft and leave the front of the downpipe visible between the bands.
 for(const x of [-.52,.52]){
  for(const y of [-1.089,-1.826]){
   bar(.16,.085,.125,m.graphite,x,y,-.178,gauges)
   stem(.194,.03,m.caseMetal,x,y,0,gauges)
  }
  bar(.454,.042,.411,m.graphite,x,-1.928,0,gauges)
 }
 const brass=m.bronze.clone()
 brass.color.setHex(0xb6965b)
 brass.metalness=.88
 brass.roughness=.51
 brass.normalScale.setScalar(.31)
 brass.flatShading=true
 brass.onBeforeCompile=s=>{
  m.bankIron.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight+=vec3(.118,.039,.006)*spill*smoothstep(.23,.81,-nWorld.z);
   outgoingLight*=.69;

   #include <opaque_fragment>`)
 }
 header(gauges,{...m,brass})
 m.dial.repeat.set(1.038,1.01)
 m.dial.offset.set(.0014,.0038)
 m.dial.needsUpdate=true
 const warning={value:0}
 const axes=Array.from({length:3},()=>({value:new T.Vector2()}))
 const glass=new T.MeshPhysicalMaterial({roughness:.125,metalness:0,color:0x989da4,
   transparent:true,opacity:.022,depthWrite:false,clearcoat:.53,clearcoatRoughness:.087,ior:1.52})
 glass.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   // Grazing return from the skylight drifts over the cover as the eye moves.
   vec3 v=normalize(vViewPosition);
   vec3 reflected=inverseTransformDirection(reflect(-v,normal),viewMatrix);
   float glint=smoothstep(.025,.064,reflected.y)*(1.-smoothstep(.075,.133,reflected.y));
   float edge=.043+.957*pow(1.-clamp(dot(normal,v),0.,1.),5.);
   outgoingLight+=vec3(.108,.138,.17)*(glint*.45+edge);
   diffuseColor.a+=.47*edge+.062*glint;
   #include <opaque_fragment>`)
 }
 const rolled=m.rim.clone()
 rolled.roughness=.48
 rolled.onBeforeCompile=s=>{
  m.bankIron.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   // Roll the warm reflection onto the edge of the raised iron seat.
   float upper=smoothstep(.04,.83,nWorld.y);
   float side=smoothstep(-.28,.74,nWorld.z);
   outgoingLight+=vec3(.71,.247,.043)*spill*(.07+.93*upper)*side;
   outgoingLight*=vec3(.66,.64,.62);
   #include <opaque_fragment>`)
 }
 const bezel=m.rim.clone()
 bezel.roughness=.47
 bezel.onBeforeCompile=s=>{
  m.bankIron.onBeforeCompile(s)
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   // A narrow glint along the inside of the lower rolled lip. The
   // lathe puts the bottom at the UV seam on every gauge.
   outgoingLight*=.59+.41*smoothstep(.28,.96,abs(nWorld.y));
   float arc=smoothstep(.253,.431,abs(vMapUv.x-.5));
   outgoingLight+=vec3(.658,.661,.636)*arc*smoothstep(.13,.75,nWorld.y)*max(nWorld.x,0.);
   // Furnace return on the outer face of the rolled steel.
   float upper=smoothstep(.49,.62,vMapUv.x)*(1.-smoothstep(.74,.85,vMapUv.x));
   float lip=smoothstep(.27,.62,vMapUv.y)*(1.-smoothstep(.76,.96,vMapUv.y));
   outgoingLight+=vec3(.44,.153,.022)*spill*spill*upper*lip;
   outgoingLight*=.74;
   #include <opaque_fragment>`)
 }
 const housing=m.caseMetal.clone()
 housing.color.setHex(0x6b615a)
 housing.metalness=.69
 housing.roughness=1.1
 housing.normalScale.setScalar(.203)
 housing.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
   float key=smoothstep(-.36,.82,nWorld.y);
   outgoingLight+=vec3(.026,.023,.02)*key*(.12+.88*texture2D(map,vMapUv).r);
   #include <opaque_fragment>`)
 }
 const enamel=m.black.clone()
 enamel.color.setHex(0x080708);enamel.roughness=.97;enamel.metalness=.04
 const boss=m.bronze.clone()
 boss.color.setHex(0xb39b79);boss.metalness=.66;boss.roughness=.88
 const windows=[]
 const dials=[.32683,.228,.213].map((yaw,i)=>{
  const g=pivot(0,0,0,gauges)
  g.rotation.y=yaw
  if(i===0)g.position.set(-.51867,.00344,-.01335)
  if(i===1)g.position.set(-.00223,-.00729,-.02064)
  if(i===2)g.position.set(.46424,-.01610,-.04209)
  g.scale.setScalar([1.17424,1.07826,1.00905][i])
  const face=printedFace(m.dial,warning,axes[i],[.947,1.094,1.015][i],i)
  windows.push(gauge(g,{...m,rim:bezel,rolled:i?rolled:null,caseMetal:housing},face,glass))
  return g
 })
 batch(back);batch(gauges)
 const hands=dials.map(g=>hand({...m,black:enamel,bronze:boss},g))
 // Measured poses in degrees clockwise from twelve. The hands rebound after
 // the first discharge. Evaluate from shot time for repeatable reverse seeks.
 // Resolve the fast initial rebound in the near movement at film cadence.
 // These readings already include the tap of the needle on its stop.
 const nearHand=[
  -134.25,-133.82,-131.81,-126.79,-120.31,-112.85,-103.44,-95.41,
  -86.72,-78.75,-69.84,-60.41,-50.25,-40.75,-30.25,-21.25,
  -11.17,-2.33,7.25,17.08,25.0,34.5,43.08,53.42,
  63.0,71.75,80.5,89.0,97.67,105.5,113.5,120.75,
  127.17,133.25,137.5,139.25,137.25,127.32,114.71,98.16,
  76.49,48.6,24.49,10.98,.98,-6.37,-10.95,-14.02,
  -17.15,-20.41,-23.44,-25.65,-27.98,-29.91,-31.59,-33.71
 ]
 const poses=[
  -135,-135,-115,-93,-75,-53,-29,-6,14,41,64,85,104,125,142,142,
  116,65,22,2,-13,-19,-25,-31,-36,-41,-45,-49,-52,-55,-57,-59,
  -61,-63,-65,-67,-68,-69,-70,-71,-72,-73,-74,-75,-76,-76,-76,-77,-77
 ]
 function update(t,air,low){
  warning.value=.37+1.99*T.MathUtils.clamp((t-.62)/.80,0,1)
  hands.forEach((n,i)=>{
   const delay=i*.004-.034*ease(1.5,1.66,t)*(1-ease(1.72,1.94,t))
   const k=T.MathUtils.clamp(10*(t-delay),0,poses.length-1)
   const lo=Math.floor(k),a=T.MathUtils.lerp(poses[lo],poses[Math.ceil(k)],k-lo)
   const tap=3.2*Math.exp(-13*t)*sin(59*t)
   const rattle=air*(.45+1.2*low)*sin(47*t+i)+2.4*sin(4*t+i)*ease(2,3,t)
   let reading=a+tap+rattle
   if(i===0&&t<62/24){
    const f=T.MathUtils.clamp(t*24,0,nearHand.length-1),j=Math.floor(f)
    const measured=T.MathUtils.lerp(nearHand[j],nearHand[Math.ceil(f)],f-j)
    reading=T.MathUtils.lerp(measured,reading,ease(55,62,t*24))
   }
   // The two smaller movements rebound slightly before the near pointer.
   if(i>0&&t>=31/24&&t<52/24){
    const f=T.MathUtils.clamp(t*24+(i===1 ? .79 : .58),0,nearHand.length-1)
    const j=Math.floor(f)
    const measured=T.MathUtils.lerp(nearHand[j],nearHand[Math.ceil(f)],f-j)
    reading=T.MathUtils.lerp(reading,measured,ease(31,35,t*24)*(1-ease(42,52,t*24)))
   }
   n.rotation.z=-reading*PI/180
   axes[i].value.set(-sin(n.rotation.z),cos(n.rotation.z))
  })
 }
 function cutaway(camera){
  back.visible=bank.worldToLocal(camera.position.clone()).z>-.22
  return back.visible
 }
 // Expose the recessed mechanism when Clay overrides the transparent cover.
 function covers(mode){for(const lens of windows)lens.visible=mode!==1&&mode!==2}
 return {update,cutaway,covers}
}
