import {T,mesh,mat,tau} from './common.js'
import {pivot,turn,flange,shaft,stem,bar,rivet,nut,bead,extrude,pipe,wheel,batch,ease} from './boiler-metal.js?v=8'
const {PI,cos,sin}=Math

function printedFace(map){
 const paint=mat(0xffffff,.04,.72,{map})
 const warning={value:0}
 paint.onBeforeCompile=s=>{
  s.uniforms.warning=warning
  s.fragmentShader='uniform float warning;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 p=2.*vMapUv-1.;
   float r=length(p);
   float angle=atan(p.x,p.y);
   float band=smoothstep(.539,.546,r)*(1.-smoothstep(.919,.925,r));
   band*=smoothstep(.323,.329,angle)*(1.-smoothstep(warning,warning+.018,angle));
   diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.037,.031),band);`)
 }
 return {paint,warning}
}

function gauge(g,m,paint,glass){
 // Cast barrel, two rolled beads, narrow gasket, recessed dial and bezel.
 turn([[.001,-.083],[.147,-.083],[.17,-.079],[.18,-.07],[.184,-.062],
  [.184,.046],[.182,.056],[.172,.063],[.001,.063]],m.caseMetal,0,0,0,g,80)
 for(const z of [-.055,.035])bead(.183,.00165,m.cool,0,0,z,g,72)
 turn([[.18,.043],[.187,.047],[.19,.052],[.19,.074],[.188,.079],[.186,.081],
  [.182,.082],[.178,.081],[.175,.079],[.17,.073],[.169,.067],[.169,.058]],m.rim,0,0,0,g,96)
 bead(.17,.0033,m.black,0,0,.068,g,80)
 mesh(new T.CircleGeometry(.17,96),paint,0,0,.064,g).castShadow=false
 for(const x of [-.0206,.0206]){
  shaft(.0054,.003,m.steel,x,-.0816,.0655,g)
  rivet(.005,m.rim,x,-.0816,.066,g)
  bar(.008,.001,.0009,m.black,x,-.0816,.0696,g).rotation.z=.35+x*30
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
 const n=pivot(0,0,.068,g)
 const shape=new T.Shape()
 shape.moveTo(-.00048,.153);shape.lineTo(-.0032,.042);shape.lineTo(-.0045,.019)
 shape.quadraticCurveTo(-.008,.006,-.006,-.017)
 shape.lineTo(-.013,-.051);shape.quadraticCurveTo(0,-.056,.013,-.051)
 shape.lineTo(.006,-.017);shape.quadraticCurveTo(.008,.006,.0045,.019)
 shape.lineTo(.0032,.042);shape.lineTo(.00048,.153);shape.closePath()
 extrude(shape,.0023,m.black,0,0,0,n,.00032)
 shaft(.014,.006,m.black,0,0,.0018,n,32)
 shaft(.0091,.003,m.steel,0,0,.0045,n)
 bead(.008,.00084,m.bronze,0,0,.006,n,24)
 rivet(.0058,m.steel,0,0,.0053,n)
 return n
}
function header(bank,m){
 // Two dressed elbows terminate the manifold at its downpipes.
 pipe([[-.455,-1.95,0],[-.455,-.588,0],[.455,-.588,0],[.455,-1.95,0]],.122,m.cool,bank)
 for(const x of [-.455,.455]){
  const node=pivot(x,-.588,0,bank)
  node.scale.set(1.27,1.27,1.07)
  for(const y of [-.23,-.985]){
   stem(.112,.062,m.steel,0,y,0,node)
   for(const dy of [-.031,.031])bead(.108,.005,m.caseMetal,0,y+dy,0,node).rotation.x=PI/2
  }
  turn([[.001,-.089],[.066,-.088],[.091,-.073],[.103,-.045],[.105,.037],
   [.099,.062],[.095,.088],[.095,.111]],m.cool,0,0,0,node)
  for(const z of [.085,.124])flange(.131,.033,m.cool,0,0,z,node)
  turn([[.098,.126],[.093,.164],[.075,.176],[.045,.19],[.043,.209],[.002,.21]],m.cool,0,0,0,node)
  for(let i=0;i<6;i++)nut(.015,m.steel,.104*cos(i*PI/3),.104*sin(i*PI/3),.157,node)
  shaft(.029,.139,m.steel,0,0,.253,node)
  wheel(.209,m,0,0,.33,node,3)
  bar(.17,.12,.22,m.cool,0,-.71,-.129,node)
  stem(.106,.028,m.steel,0,-.71,0,node)
  const union=pivot(.224*Math.sign(x),-.588,0,bank);union.rotation.y=PI/2;union.scale.set(1.22,1.22,1)
  for(const z of [-.035,.003])flange(.128,.032,m.cool,0,0,z,union)
  for(let i=0;i<8;i++){
   const a=tau*i/8
   nut(.012,m.caseMetal,.108*cos(a),.108*sin(a),.035,union)
   shaft(.009,.087,m.cool,.108*cos(a),.108*sin(a),0,union,12)
  }
 }
 for(const x of [-.45,0,.45]){
  const g=pivot(x,0,0,bank)
  turn([[.11,-.601],[.108,-.562],[.102,-.537],[.085,-.515],[.076,-.505],[.071,-.44],[.071,-.403],
   [.069,-.397],[.057,-.395],[.052,-.391],[.04,-.391]],m.cool,0,0,0,g).rotation.x=-PI/2
  stem(.038,.207,m.bronze,0,-.286,0,g)
  for(let j=0;j<27;j++)bead(.037,.0019,m.bronze,0,-.389+j*.0076,0,g,24).rotation.x=PI/2
  for(const y of [-.316,-.228]){
   const fitting=nut(.057,m.bronze,0,y-.024,0,g)
   fitting.rotation.x=-PI/2
   stem(.049,.007,m.caseMetal,0,y+.025,0,g)
  }
  stem(.049,.047,m.caseMetal,0,-.189,0,g,8)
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
 stem(.033,7.72,m.steel,-.713,1.91,-.197,back)
 header(gauges,m)
 const {paint,warning}=printedFace(m.dial)
 const glass=new T.MeshPhysicalMaterial({roughness:.105,metalness:0,color:0x92a7b9,
   transparent:true,opacity:.083,depthWrite:false,clearcoat:.65,clearcoatRoughness:.09,ior:1.52})
 const dials=[.18,.08,.12].map((yaw,i)=>{
  const g=pivot((i-1)*.45,0,0,gauges)
  g.rotation.y=yaw
  if(i===2)g.scale.setScalar(1.046)
  gauge(g,m,paint,glass);return g
 })
 batch(back);batch(gauges)
 const hands=dials.map(g=>hand(m,g))
 // Measured poses in degrees clockwise from twelve. The hands rebound after
 // the first discharge. Evaluate from shot time for repeatable reverse seeks.
 const poses=[-135,-126,-96,-66,-39,-7,18,43,73,98,123,135,128,84,13,-7,-15,-25,-31,-40,-47,-54,-59,-64,-68,-71]
 function update(t,air,low){
  warning.value=.30+2.05*T.MathUtils.clamp((t-.62)/.82,0,1)
  hands.forEach((n,i)=>{
   const k=Math.min(poses.length-1,Math.max(0,8*(t-i*.018)))
   const lo=Math.floor(k),a=T.MathUtils.lerp(poses[lo],poses[Math.ceil(k)],k-lo)
   const click=Math.max(0,t-.1-i*.012)
   const tap=7.4*Math.exp(-13*click)*sin(59*click)
   const rattle=air*(.45+1.2*low)*sin(47*t+i)+3.8*sin(4*t+i)*ease(2,3,t)
   n.rotation.z=-(a+tap+rattle)*PI/180
  })
 }
 function cutaway(camera){back.visible=bank.worldToLocal(camera.position.clone()).z>-.22}
 return {update,cutaway}
}
