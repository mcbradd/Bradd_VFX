import {T,mesh,mat,tau} from './common.js'
import {pivot,turn,flange,shaft,stem,bar,rivet,nut,bead,extrude,pipe,wheel,batch,ease} from './boiler-metal.js?v=pressure2'
const {PI,cos,sin}=Math

function printedFace(map){
 const paint=mat(0xddecea,.04,.72,{map})
 const warning={value:0}
 paint.onBeforeCompile=s=>{
  s.uniforms.warning=warning
  s.fragmentShader='uniform float warning;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 p=2.*vMapUv-1.;
   float r=length(p);
   float angle=atan(p.x,p.y);
   float band=smoothstep(.475,.48,r)*(1.-smoothstep(.941,.952,r));
   band*=smoothstep(.37,.41,warning)*smoothstep(.365,.373,angle)*(1.-smoothstep(warning,warning+.018,angle));
   diffuseColor.rgb*=mix(vec3(1.),vec3(.79,.008,.006),band);`)
 }
 return {paint,warning}
}

function gauge(g,m,paint,glass){
 // Cast barrel, two rolled beads, narrow gasket, recessed dial and bezel.
 turn([[.001,-.123],[.147,-.123],[.17,-.119],[.18,-.11],[.184,-.102],
  [.184,.046],[.182,.056],[.172,.063],[.001,.063]],m.caseMetal,0,0,0,g,80)
 for(const z of [-.094,.035])bead(.183,.00165,m.cool,0,0,z,g,72)
 turn([[.18,.043],[.187,.047],[.19,.052],[.19,.074],[.188,.079],[.186,.081],
  [.182,.082],[.178,.081],[.175,.079],[.17,.073],[.169,.067],[.169,.058]],m.rim,0,0,0,g,96)
 bead(.17,.0033,m.black,0,0,.068,g,80)
 mesh(new T.CircleGeometry(.17,96),paint,0,0,.064,g).castShadow=false
 for(const x of [-.0208,.0208]){
  shaft(.0054,.003,m.steel,x,-.0822,.0655,g)
  rivet(.005,m.rim,x,-.0822,.066,g)
  bar(.008,.001,.0009,m.black,x,-.0822,.0696,g).rotation.z=.35+x*30
 }
 for(const x of [-.184,.184]){
  const pin=pivot(x,0,.011,g);pin.rotation.y=Math.sign(x)*PI/2
  rivet(.0049,m.steel,0,0,0,pin)
  bar(.006,.0008,.001,m.black,0,0,.0035,pin)
 }
 // Shallow spherical cap. The reflected environment travels over the face as
 // the camera passes the gauge. Depth remains on the dial and ticking hand.
 const lens=mesh(new T.SphereGeometry(.169,64,16,0,tau,0,PI/2),glass,0,0,.0755,g)
 lens.scale.y=.052;lens.rotation.x=PI/2;lens.castShadow=false
}
function hand(m,g){
 const n=pivot(-.006,0,.068,g)
 const shape=new T.Shape()
 shape.moveTo(-.0009,.155);shape.lineTo(-.0038,.044);shape.lineTo(-.0058,.019)
 shape.quadraticCurveTo(-.009,.006,-.006,-.017)
 shape.lineTo(-.016,-.057);shape.quadraticCurveTo(0,-.061,.016,-.057)
 shape.lineTo(.006,-.017);shape.quadraticCurveTo(.009,.006,.0055,.019)
 shape.lineTo(.0038,.044);shape.lineTo(.0009,.155);shape.closePath()
 extrude(shape,.0023,m.black,0,0,0,n,.00032)
 shaft(.014,.006,m.black,0,0,.0018,n,32)
 shaft(.0091,.003,m.steel,0,0,.0045,n)
 bead(.008,.00084,m.bronze,0,0,.006,n,24)
 rivet(.0058,m.steel,0,0,.0053,n)
 n.traverse(o=>{o.castShadow=false})
 return n
}
function header(bank,m){
 // Two dressed elbows terminate the manifold at its downpipes.
 pipe([[-.52,-1.95,0],[-.52,-.685,0],[.52,-.685,0],[.52,-1.95,0]],.122,m.cool,bank)
 for(const x of [-.52,.52]){
  const node=pivot(x,-.685,0,bank)
  node.scale.set(1.38,1.38,1.07)
  for(const y of [-.23,-.935]){
   stem(.112,.062,m.steel,0,y,0,node)
   for(const dy of [-.031,.031])bead(.108,.005,m.caseMetal,0,y+dy,0,node).rotation.x=PI/2
  }
  turn([[.001,-.089],[.066,-.088],[.091,-.073],[.103,-.045],[.105,.037],
   [.099,.062],[.095,.088],[.095,.111]],m.cool,0,0,0,node)
  for(const z of [.085,.124])flange(.131,.033,m.cool,0,0,z,node)
  turn([[.098,.126],[.093,.164],[.075,.176],[.045,.19],[.043,.209],[.002,.21]],m.cool,0,0,0,node)
  for(let i=0;i<6;i++)nut(.015,m.steel,.104*cos(i*PI/3),.104*sin(i*PI/3),.157,node)
  const spindle=pivot(0,0,.16,node)
  spindle.rotation.x=x>0 ? .59 : .47
  spindle.rotation.y=x>0 ? .28 : .38
  shaft(.035,.374,m.steel,0,0,.187,spindle)
  shaft(.053,.065,m.cool,0,0,.095,spindle,16)
  bead(.052,.005,m.steel,0,0,.123,spindle)
  const valve=wheel(.21,m,0,0,.36,spindle,3)
  valve.rotation.x=-.45
  bar(.17,.12,.22,m.cool,0,-.662,-.129,node)
  stem(.106,.028,m.steel,0,-.662,0,node)
  const union=pivot(.262*Math.sign(x),-.685,0,bank);union.rotation.y=PI/2;union.scale.set(1.22,1.22,1)
  for(const z of [-.035,.003])flange(.128,.032,m.cool,0,0,z,union)
  for(let i=0;i<8;i++){
   const a=tau*i/8
   nut(.012,m.caseMetal,.108*cos(a),.108*sin(a),.035,union)
   shaft(.009,.087,m.cool,.108*cos(a),.108*sin(a),0,union,12)
  }
 }
 for(const x of [-.52,0,.52]){
  const g=pivot(x,0,0,bank)
  turn([[.11,-.698],[.108,-.659],[.102,-.634],[.085,-.612],[.076,-.602],[.071,-.537],[.071,-.500],
   [.069,-.494],[.057,-.492],[.052,-.488],[.04,-.488]],m.cool,0,0,0,g).rotation.x=-PI/2
  // The union covers both ends of the pipe. Only the exposed thread
  // between the two nuts needs individually turned teeth.
  stem(.044,.164,m.bronze,0,-.274,-.012,g)
  for(let j=0;j<6;j++)bead(.044,.0019,m.bronze,0,-.324+j*.006,-.012,g,24).rotation.x=PI/2
  stem(.062,.074,m.caseMetal,0,-.201,-.023,g,8)
  stem(.057,.064,m.bronze,0,-.264,-.012,g,6)
  turn([[.071,-.506],[.077,-.49],[.078,-.377],[.073,-.356],[.059,-.349],
   [.057,-.333],[.053,-.326],[.035,-.326]],m.cool,0,0,0,g).rotation.x=-PI/2
  for(const y of [-.352,-.334])bead(.057,.004,m.steel,0,y,0,g,36).rotation.x=PI/2
 }
}
export function instruments(m){
 const bank=pivot(-1.20,1.95,5.15)
 bank.rotation.y=1.58
 const back=pivot(0,0,0,bank)
 const gauges=pivot(0,0,0,bank)
 for(let i=0;i<4;i++){
  const y=-1.146+2.062*i
  bar(3.8,2.060,.098,m.wall,-.89,y,-.282,back).castShadow=false
  bar(3.8,.011,.012,m.cool,-.89,y+1.031,-.232,back).castShadow=false
 }
 for(const x of [-.81,.748,.986]){
  bar(.082,7.72,.084,m.cool,x,1.91,-.20,back).castShadow=false
  for(let i=0;i<30;i++)rivet(.012,m.steel,x,-1.76+i*.24,-.157,back)
 }
 stem(.033,7.72,m.steel,-.803,1.91,-.197,back)
 // Bright inner edge of the service jamb and the heavy stand behind the manifold.
 bar(.095,5.63,.083,m.cool,.823,.865,-.137,back)
 bar(.024,5.63,.038,m.bronze,.863,.865,-.083,back)
 stem(.095,1.38,m.cool,.663,-1.26,-.089,gauges)
 stem(.135,.044,m.steel,.663,-1.925,-.089,gauges)
 stem(.124,.085,m.caseMetal,.663,-.621,-.089,gauges)
 for(const y of [-1.783,-.764])stem(.118,.068,m.steel,.663,y,-.089,gauges)
 bar(.22,.099,.183,m.cool,.62,-.685,-.045,gauges)
 header(gauges,m)
 const {paint,warning}=printedFace(m.dial)
 const glass=new T.MeshPhysicalMaterial({roughness:.105,metalness:0,color:0x92a7b9,
   transparent:true,opacity:.083,depthWrite:false,clearcoat:.65,clearcoatRoughness:.09,ior:1.52})
 const dials=[.16,.156,.115].map((yaw,i)=>{
  const g=pivot((i-1)*.52,0,0,gauges)
  g.rotation.y=yaw
  if(i===0)g.position.set(-.488,.005,-.027)
  if(i===1)g.position.set(.006,.002,-.036)
  if(i===2)g.position.set(.514,.01,-.035)
  g.scale.setScalar([.998,1.017,.997][i])
  gauge(g,m,paint,glass);return g
 })
 batch(back);batch(gauges)
 const hands=dials.map(g=>hand(m,g))
 // Measured poses in degrees clockwise from twelve. The hands rebound after
 // the first discharge. Evaluate from shot time for repeatable reverse seeks.
 const poses=[
  -135,-135,-115,-93,-75,-53,-32,-11,9,33,55,83,108,130,142,142,
  116,65,22,2,-13,-19,-25,-31,-36,-41,-45,-49,-52,-55,-57,-59,
  -61,-63,-65,-67,-68,-69,-70,-71,-72,-73,-74,-75,-76,-76,-76,-77,-77
 ]
 function update(t,air,low){
  warning.value=.37+2.01*T.MathUtils.clamp((t-.61)/.77,0,1)
  hands.forEach((n,i)=>{
   const delay=i*.008-.034*ease(1.5,1.66,t)*(1-ease(1.72,1.94,t))
   const k=T.MathUtils.clamp(10*(t-delay),0,poses.length-1)
   const lo=Math.floor(k),a=T.MathUtils.lerp(poses[lo],poses[Math.ceil(k)],k-lo)
   const tap=3.2*Math.exp(-13*t)*sin(59*t)
   const rattle=air*(.45+1.2*low)*sin(47*t+i)+2.4*sin(4*t+i)*ease(2,3,t)
   n.rotation.z=-(a+tap+rattle)*PI/180
  })
 }
 function cutaway(camera){back.visible=bank.worldToLocal(camera.position.clone()).z>-.22}
 return {update,cutaway}
}
