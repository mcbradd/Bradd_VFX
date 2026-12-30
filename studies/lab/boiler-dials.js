import {T,mesh,mat,tau} from './common.js'
import {pivot,turn,flange,shaft,stem,bar,rivet,nut,bead,extrude,pipe,wheel,batch,ease} from './boiler-metal.js?v=pressure7g'
const {PI,cos,sin}=Math

function printedFace(map,warning,angle,exposure){
 // The enamel is slightly eccentric in the case. Reference both the shadow
 // and the swept alarm sector to the same local pivot as the hand.
 const paint=mat(0xcde0ed,.038,.74,{map})
 paint.color.multiplyScalar(exposure)
 paint.onBeforeCompile=s=>{
  s.uniforms.warning=warning;s.uniforms.directionOfHand=angle
  s.fragmentShader='uniform float warning;uniform vec2 directionOfHand;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 p=2.*vMapUv-1.;
   float r=length(p),theta=atan(p.x,p.y);
   float edge=smoothstep(.69,.94,r);
   diffuseColor.rgb*=max(.018,1.-edge*(-.114+1.38*max(p.y,0.)));
   float band=smoothstep(.455,.467,r)*(1.-smoothstep(.912,.927,r));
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
   diffuseColor.rgb*=1.-.16*lip;`)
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
 const level=-.771
 const barrel=m.bankIron.clone()
 barrel.color.setHex(0x676665)
 barrel.metalness=.59
 barrel.roughness=.83
 barrel.normalScale.setScalar(.23)
 barrel.onBeforeCompile=m.bankIron.onBeforeCompile
 const steel=m.steel.clone()
 steel.color.setHex(0xbab4ac)
 steel.metalness=.76
 steel.roughness=.59
 steel.normalScale.setScalar(.32)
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
   outgoingLight+=vec3(.054,.018,.004)*spill*side;
   #include <opaque_fragment>`)
 }
 const shaftMetal=m.caseMetal.clone()
 shaftMetal.color.setHex(0x675e55)
 shaftMetal.roughness=.66
 const metal={...m,steel,rim:edge,cool:cast,caseMetal:shaftMetal}
 pipe([[-.52,-1.95,0],[-.52,level,0],[.52,level,0],[.52,-1.95,0]],.158,cast,bank)
 const sleeve=turn([[.156,-.243],[.169,-.234],[.173,-.219],[.173,-.098],
  [.177,-.05],[.177,.08],[.173,.167],[.164,.191],[.158,.193]],barrel,0,level,0,bank)
 sleeve.rotation.y=PI/2
 const union=pivot(.26,level,0,bank)
 union.rotation.y=PI/2
 for(const z of [-.049,.006]){
  flange(.207,.044,cast,0,0,z,union,.153)
  bead(.201,.005,steel,0,0,z+.037,union)
 }
 for(let i=0;i<8;i++){
  const a=tau*i/8+.17,bx=.178*cos(a),by=.178*sin(a)
  shaft(.014,.14,shaftMetal,bx,by,0,union,12)
  nut(.023,steel,bx,by,-.066,union)
  nut(.023,steel,bx,by,.063,union)
 }
 // The forged branch, two hexagonal locknuts and exposed thread meet the
 // underside of each case. The sockets run into the casting below the lip.
 for(const [x,z] of [[-.51867,-.01335],[-.00223,-.02364],[.45524,-.04209]]){
  const tap=pivot(x,0,z,bank)
  turn([[.115,-.756],[.117,-.663],[.111,-.55],[.102,-.518],
   [.094,-.484],[.093,-.421],[.087,-.398],[.081,-.394],[.042,-.394]],barrel,0,0,0,tap).rotation.x=-PI/2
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
  const valve=pivot(right ? .491 : -.457,level,.055,bank)
  valve.name=right ? 'inlet-right' : 'inlet-left'
  valve.rotation.y=right ? .194 : .502
  const reach=right ? .439 : .488
  turn([[.002,-.095],[.125,-.095],[.165,-.061],[.177,.018],
   [.176,.093],[.166,.132],[.151,.165],[.1,.173]],barrel,0,0,0,valve)
  for(const z of [.135,.181])flange(.192,.038,cast,0,0,z,valve,.121)
  bead(.186,.006,steel,0,0,.215,valve)
  for(let i=0;i<6;i++){
   const a=i*PI/3+.24,bx=.151*cos(a),by=.151*sin(a)
   shaft(.016,.121,shaftMetal,bx,by,.181,valve,12)
   nut(.027,steel,bx,by,.23,valve)
  }
  turn([[.128,.184],[.123,.211],[.102,.229],[.088,.237],
   [.074,.257],[.07,.262],[.068,.274],[.049,.276]],cast,0,0,0,valve)
  bead(.068,.005,steel,0,0,.263,valve,32)
  shaft(.05,reach-.256,shaftMetal,0,0,(reach+.256)/2,valve)
  const handwheel=wheel(right ? .29 : .27,metal,0,0,reach,valve,3)
  handwheel.name='handwheel'
  // The rounded back of the rolled rim broadens the contact surface.
  bead(.915,.112,steel,0,0,-.013,handwheel,48)
  // Retaining bands and floor shoes keep both legs on the same bed.
  for(const y of [-1.089,-1.826]){
   stem(.173,.057,cast,x,y,0,bank)
   for(const dy of [-.026,.026])bead(.17,.004,steel,x,y+dy,0,bank).rotation.x=PI/2
  }
  stem(.186,.049,cast,x,-1.923,0,bank)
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
   outgoingLight+=vec3(.087,.032,.005)*spill*max(0.,nWorld.x);
   #include <opaque_fragment>`)
 }
 bar(.084,5.34,.041,facing,1.116,.72,.033,back)
 bar(.018,5.34,.022,m.steel,.994,.72,.028,back)
 // Bridge the back of each leg to the panel. Keep the clamp off the
 // shaft and leave the front of the downpipe visible between the bands.
 for(const x of [-.52,.52]){
  for(const y of [-1.089,-1.826]){
   bar(.16,.085,.125,m.graphite,x,y,-.178,gauges)
   stem(.178,.03,m.caseMetal,x,y,0,gauges)
  }
  bar(.454,.042,.411,m.graphite,x,-1.928,0,gauges)
 }
 const brass=m.bronze.clone()
 brass.color.setHex(0xb6965b)
 brass.metalness=.58
 brass.roughness=.69
 brass.normalScale.setScalar(.31)
 brass.flatShading=true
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
   float edge=pow(1.-max(dot(normal,v),0.),3.);
   outgoingLight+=vec3(.108,.138,.17)*(glint*.45+edge);
   diffuseColor.a+=.174*edge;
   #include <opaque_fragment>`)
 }
 const bezel=m.rim.clone()
 bezel.roughness=.63
 bezel.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
   // A narrow glint along the inside of the lower rolled lip. The
   // lathe puts the bottom at the UV seam on every gauge.
   outgoingLight*=.59+.41*smoothstep(.28,.96,abs(nWorld.y));
   float arc=smoothstep(.253,.431,abs(vMapUv.x-.5));
   outgoingLight+=vec3(.658,.661,.636)*arc*smoothstep(.13,.75,nWorld.y)*max(nWorld.x,0.);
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
 const dials=[.32683,.24946,.24042].map((yaw,i)=>{
  const g=pivot(0,0,0,gauges)
  g.rotation.y=yaw
  if(i===0)g.position.set(-.51867,.00344,-.01335)
  if(i===1)g.position.set(-.00223,-.00429,-.02364)
  if(i===2)g.position.set(.45524,-.01510,-.04209)
  g.scale.setScalar([1.17424,1.09726,1.03405][i])
  const face=printedFace(m.dial,warning,axes[i],[.947,1.20,1.089][i])
  windows.push(gauge(g,{...m,rim:bezel,caseMetal:housing},face,glass))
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
  76.49,48.6,24.49,10.98,0.98,-6.37,-10.95,-14.02,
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
   n.rotation.z=-reading*PI/180
   axes[i].value.set(-sin(n.rotation.z),cos(n.rotation.z))
  })
 }
 function cutaway(camera){back.visible=bank.worldToLocal(camera.position.clone()).z>-.22}
 // Expose the recessed mechanism when Clay overrides the transparent cover.
 function covers(mode){for(const lens of windows)lens.visible=mode!==1&&mode!==2}
 return {update,cutaway,covers}
}
