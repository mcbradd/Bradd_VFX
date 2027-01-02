import {T,V,tau,mesh,fx,rand} from './common.js'
import {floorImpact,slideDistance} from '../principles/smoke.mjs?v=202382168195694'
import {pivot,turn,flange,shaft,stem,bar,rivet,nut,bead,extrude,pipe,batch,ease,geometry} from './boiler-metal.js?v=144363431044728'
import {poseVessel,vesselMatrix,flue,frontVent,seamHeight,releasePose,flight,contact} from './boiler-motion.js?v=pressure10n'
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
// The stoking plate is a pressed casting. The opening has a low arch,
// the outer hood has a circular crown and the bottom corners turn in.
function hood(w,h,lip=0,Path=T.Shape){
 const a=w-lip,b=h-lip,c=.271-lip*.5,d=b-.448,s=new Path()
 s.moveTo(-a,-b+c)
 s.quadraticCurveTo(-a,-b,-a+c,-b)
 s.lineTo(a-c,-b);s.quadraticCurveTo(a,-b,a,-b+c)
 s.lineTo(a,d)
 s.bezierCurveTo(a,d+.243,a*.543,b,0,b)
 s.bezierCurveTo(-a*.543,b,-a,d+.243,-a,d)
 s.closePath()
 return s
}
// Center the nested arches on one door pivot. Offset the outer arc
// back to the pressure vessel axis so the front rim stays concentric.
function firebox(root,m,coals,glow){
 const cx=.008,cy=-.472
 // The freshly opened draft exposes a few incandescent faces through
 // the darker coke. Keep the bed's geometry and material batch intact.
 const ember={value:0}
 coals.onBeforeCompile=shader=>{
  shader.uniforms.ember=ember
  shader.fragmentShader='uniform float ember;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   diffuseColor.rgb*=1.+ember*vec3(1.36,1.91,12.);`)
 }
 const door=pivot(cx,cy,0,root)
 const sheet=new T.Shape()
 sheet.absarc(-cx,-cy,1.323,0,tau,false)
 sheet.holes.push(arch(.305,.279,.064,T.Path))
 // Give the casting and the refractory inside the door separate finishes.
 const cast=m.plate.clone(),lining=m.slag.clone()
 // The inclined cheeks of the stoking plate face the open bed. Vary
 // their return in casting space, following the assembly through recoil.
 cast.onBeforeCompile=(shader,renderer)=>{
  m.plate.onBeforeCompile(shader,renderer)
  shader.vertexShader='varying vec2 throatXY;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   throatXY=transformed.xy-vec2(${cx},${cy});`)
  shader.fragmentShader='varying vec2 throatXY;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   vec2 hood=(throatXY-vec2(-.205,.296))*vec2(2.97,3.97);
   vec2 sill=(throatXY-vec2(-.5,-.299))*vec2(2.89,3.24);
   totalEmissiveRadiance*=.95+3.47*exp(-dot(hood,hood))+2.49*exp(-dot(sill,sill));`)
 }
 lining.color.setHex(0x564938)
 lining.normalScale.setScalar(.73)
 lining.emissiveMap=lining.map
 const returnBrick=m.iron.clone()
 returnBrick.roughness=.94
 returnBrick.emissiveMap=lining.map
 extrude(sheet,.096,cast,0,0,2.03,door,.009)
 const collar=hood(.529,.639)
 collar.holes.push(arch(.295,.272,.066,T.Path))
 extrude(collar,.073,cast,0,0,2.131,door,.014)
 const rim=hood(.529,.639,.009)
 rim.holes.push(hood(.529,.639,.027,T.Path))
 extrude(rim,.012,m.cool,0,0,2.204,door,.004)
 const lip=arch(.34,.289,.076)
 lip.holes.push(arch(.281,.259,.063,T.Path))
 extrude(lip,.066,m.caseMetal,0,0,2.205,door,.006)
 const frame=arch(.353,.303,.08)
 frame.holes.push(arch(.312,.276,.071,T.Path))
 extrude(frame,.017,m.caseMetal,0,0,2.246,door,.004)
 const seat=arch(.321,.279,.068)
 seat.holes.push(arch(.278,.254,.063,T.Path))
 extrude(seat,.011,m.steel,0,0,2.271,door,.003)
 const throat=arch(.306,.269,.072)
 throat.holes.push(arch(.271,.249,.063,T.Path))
 extrude(throat,.946,returnBrick,0,0,1.293,door,.003)
 extrude(arch(.299,.261,.073),.018,glow,0,0,1.276,door,.002)
 const pin=.349,axis=2.33,levels=[-.185,.152]
 for(const sign of [-1,1]){
  for(const y of [-.391,.309])rivet(.026,m.cool,sign*.425,y,2.208,door)
  const x=sign*pin
  stem(.014,.31,m.caseMetal,x,0,axis,door,12)
  for(const y of levels){
   turn([[.001,0],[.061,0],[.061,.035],[.043,.073],[.036,.098],[.034,.129],[.001,.129]],m.caseMetal,x,y,2.206,door,12)
   bar(.117,.091,.019,m.cool,x,y,2.217,door)
   rivet(.014,m.caseMetal,x+.054*sign,y,2.228,door)
   stem(.023,.168,m.steel,x,y,axis,door,16)
   for(const dy of [-.056,0,.056]){
    stem(.032,dy===0?.055:.046,m.cool,x,y+dy,axis,door,16)
    stem(.035,.009,m.steel,x,y+dy+.021,axis,door,16)
   }
   if(sign>0){
    bar(.053,.037,.042,m.cool,.358,y,axis,door)
    rivet(.014,m.steel,.342,y,axis+.022,door)
   }
  }
 }
 for(const x of [-.229,0,.229])rivet(.024,m.cool,x,.535-.95*x*x,2.209,door)
 for(const x of [-.213,.213])rivet(.023,m.caseMetal,x,-.549,2.209,door)
 // The ash face closes just inside the clear arch. The rolled rebate
 // bears against the polished land rather than the firebrick.
 const hatch=pivot(-pin,0,axis,door)
 hatch.rotation.y=-2.974
 extrude(arch(.325,.286,.068),.046,m.cool,pin,0,-.019,hatch,.009)
 extrude(arch(.305,.256,.063),.022,m.iron,pin,0,-.042,hatch,.005)
 extrude(arch(.261,.221,.06),.02,lining,pin,0,-.064,hatch,.004)
 const rebate=arch(.318,.269,.067)
 rebate.holes.push(arch(.304,.254,.061,T.Path))
 extrude(rebate,.017,m.steel,pin,0,-.045,hatch,.003)
 for(const x of [.071,.621])for(const y of [-.202,.152])rivet(.015,m.steel,x,y,-.045,hatch).rotation.y=PI
 for(const y of levels){
  bar(.618,.04,.035,m.steel,pin,y,.039,hatch)
  bar(.154,.049,.035,m.cool,.057,y,0,hatch)
  for(let i=0;i<6;i++)nut(.012,m.caseMetal,.096+i*.101,y,.058,hatch)
 }
 pipe([[.63,-.006,.017],[.701,-.006,.017],[.806,-.194,.017]],.013,m.steel,hatch)
 shaft(.037,.106,m.steel,.63,-.008,0,hatch,16)
 bar(.056,.047,.01,m.cool,.655,-.006,-.021,hatch)
 // A slotted iron sill retains the coal above a hot firebrick return.
 bar(.551,.02,.081,m.caseMetal,0,-.245,2.195,door)
 bar(.554,.028,.121,m.cool,0,-.255,2.215,door)
 bar(.552,.016,.102,returnBrick,0,-.249,2.208,door)
 bar(.556,.018,.022,m.caseMetal,0,-.245,2.268,door)
 for(let i=0;i<13;i++)bar(.019,.019,.071,m.graphite,(i-6)*.041,-.24,2.223,door)
 bar(.531,.014,.107,returnBrick,0,-.242,2.104,door)
 const bed=pivot(0,0,0,door)
 bed.scale.set(.641,.744,1)
 const ash=pivot(.022,0,0,hatch)
 ash.scale.set(.614,.726,1)
 // Embedded refractory and an irregular bed of coke, with gaps to the radiant floor.
 bar(.891,.012,.987,coals,0,-.329,1.765,bed)
 const clinkers=new T.DodecahedronGeometry(1,1)
 // Use a repeatable chipped silhouette without consuming any of the
 // seeded random stream shared with the pressure fragments.
 const points=clinkers.attributes.position
 for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
  const size=.93+.14*sin(9*x+11*y)*cos(17*z-5*y)
  points.setXYZ(i,x*size,y*(size-.14),z*size)
 }
 clinkers.computeVertexNormals()
 for(let i=0;i<158;i++){
  const x=rand()*.804-.402,z=1.384+rand()*.813,r=.016+rand()**3*.07
  const o=mesh(clinkers,i%7?m.slag:coals,x,-.324+.28*r+(2.19-z)*.087,z,bed)
  o.scale.set(r,.84*r,1.37*r);o.rotation.set(rand()*tau,rand(),rand())
 }
 for(let i=0;i<18;i++){
  const size=.031+rand()*.061,x=(i%9-4)*.087
  const o=mesh(clinkers,i%4===1?coals:m.slag,x,-.277+rand()*.039+.018*cos(27*x),2.142+rand()*.093,bed)
  o.scale.set(.96*size,.92*size,1.14*size);o.rotation.set(rand(),rand()*tau,rand())
 }
 for(let i=0;i<60;i++){
  const o=mesh(clinkers,i%4===0?lining:m.slag,.156+rand()*.701,-.254+rand()**2*.187,-.073,ash)
  o.scale.set(.008+rand()*.032,.017,.012);o.rotation.z=rand()*tau
  if(i%6===2){
   const spark=mesh(clinkers,coals,o.position.x,o.position.y-.007,-.079,ash)
   spark.scale.set(.006,.011,.006)
  }
 }
 return (t,heat)=>{
  const pressure=ease(11.23,13.58,t)
  const draw=ease(2.48,2.99,t)*(1.-ease(9.14,9.7,t))
  ember.value=draw
  const amber=heat*(.0078+.032*pressure+.019*draw*(1.-ease(3.58,4.19,t)))
  cast.emissive.setRGB(amber,.286*amber,.071*amber)
  const reflected=heat*(1-.616*ease(4.,6.93,t))
  lining.emissive.setRGB((.077+.047*draw)*reflected,(.02+.011*draw)*reflected,(.017+.002*draw)*reflected)
  returnBrick.emissive.setRGB((2.019+2.64*draw)*heat,(.683+.27*draw)*heat,(.154+.053*draw)*heat)
 }
}

// Compact castings are turned around the valve spindle, with a narrow
// bronze gland and worn rim. The handle and hub share the spindle axis.
function handwheel(r,m,x,y,z,parent,arms=5){
 const w=pivot(x,y,z,parent)
 w.scale.setScalar(r)
 bead(.901,.111,m.bronze,0,0,0,w,44)
 bead(.926,.039,m.steel,0,0,.078,w,44)
 turn([[.148,-.31],[.162,-.21],[.153,-.092],[.183,-.082],[.183,.046],
  [.156,.083],[.001,.083]],m.cool,0,0,0,w,16)
 nut(.11,m.steel,0,0,.088,w)
 for(let i=0;i<arms;i++){
  const arm=pivot(0,0,0,w);arm.rotation.z=tau*i/arms+.215
  const spoke=stem(.056,.782,m.cool,0,.51,-.062,arm,8)
  spoke.rotation.x+=.158
  stem(.072,.128,m.steel,0,.186,-.113,arm,8).rotation.x+=.158
 }
 return w
}
function valve(root,m,x,y,z,reach,r,yaw=0){
 const seat=pivot(x,y,z,root)
 seat.rotation.y=yaw
 const spindle=pivot(0,0,0,seat);spindle.scale.set(r,r,reach)
 turn([[.001,-.022],[.545,-.022],[.556,.032],[.54,.07],[.437,.085],
  [.403,.136],[.293,.167],[.29,.328],[.34,.377],[.392,.388],
  [.405,.443],[.392,.49],[.301,.53],[.284,.599],[.001,.601]],m.cool,0,0,0,spindle,20)
 shaft(.478,.048,m.bronze,0,0,.117,spindle,20)
 shaft(.348,.092,m.bronze,0,0,.56,spindle,8)
 shaft(.24,.095,m.steel,0,0,.633,spindle,12)
 shaft(.122,.352,m.steel,0,0,.805,spindle,12)
 for(let i=0;i<6;i++)nut(.058*r,m.steel,.47*r*cos(i*PI/3),.47*r*sin(i*PI/3),reach*.067,seat)
 handwheel(r,m,0,0,reach,seat)
 return seat
}
// A domed bonnet sits across the spindle on the inlet. The stepped
// cap ends in a short packing nut and a recessed stem.
function bonnet(root,m,x,y,z,r){
 const c=pivot(x,y,z,root)
 c.scale.setScalar(r)
 up(turn([[.72,.02],[.863,.31],[.86,.978],[.917,1.062],[1.079,1.102],
  [1.086,1.293],[1.019,1.325],[.996,1.414],[.817,1.501],[.279,1.562],
  [.261,1.65],[.001,1.65]],m.cool,0,0,0,c,24))
 stem(1.097,.053,m.cool,0,1.2,0,c,24)
 stem(.21,.214,m.steel,0,1.727,0,c,6)
 stem(.158,.164,m.cool,0,1.891,0,c,8)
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
// A flexible door return drops from the cooler edge of the hatch, bends
// beneath the opening and enters a threaded elbow on the tube sheet.
function returnLine(front,m){
 // The upper ferrule fits over the lower edge of the open cover.
 const x=-.846,z=2.419
 const curve=new T.CatmullRomCurve3([
  V(x,-.769,z),V(x,-.916,z),V(-.834,-1.019,2.393),V(-.779,-1.078,2.367),
  V(-.698,-1.094,2.319),V(-.604,-1.072,2.278),V(-.532,-1.065,2.254),V(-.51,-1.013,2.147)])
 mesh(new T.TubeGeometry(curve,28,.027,12,false),m.graphite,0,0,0,front)
 stem(.036,.102,m.caseMetal,x,-.755,z,front,8)
 stem(.039,.015,m.steel,x,-.796,z,front,14)
 stem(.031,.031,m.cool,x,-.819,z,front,14)
 shaft(.057,.045,m.cool,-.51,-1.013,2.146,front,8)
 shaft(.041,.036,m.steel,-.51,-1.013,2.176,front,12)
 shaft(.045,.023,m.caseMetal,-.515,-1.019,2.196,front,8)
}
// Rolled liquid-level tubes. A short branch feeds the open vent from
// between the two stopcocks. Keep the mouth on the shared vapor origin.
function gauge(front,m){
 const cover=pivot(.064,.757,2.126,front)
 turn([[.001,0],[.308,0],[.313,.011],[.312,.035],[.298,.048],
  [.264,.048],[.258,.039],[.001,.039]],m.plate,0,0,0,cover,48)
 bead(.302,.006,m.cool,0,0,.042,cover,48)
 shaft(.258,.017,m.plate,0,0,.037,cover,40)
 for(let i=0;i<12;i++){
  const a=i*tau/12
  rivet(.016,m.steel,.281*cos(a),.281*sin(a),.048,cover)
 }
 for(const sign of [-1,1]){
  shaft(.035,.045,m.cool,.322*sign,0,.018,cover,12)
  nut(.019,m.steel,.322*sign,0,.04,cover)
 }
 // Cast T with an open bore, reducer, opposing check nuts and retainers.
 const y=frontVent.y-1.61,x=frontVent.x,z=2.36
 shaft(.058,.19,m.cool,x,y,2.262,front,18)
 shaft(.073,.027,m.caseMetal,x,y,2.201,front,8)
 shaft(.035,.285,m.cool,x,y,z,front,16).rotation.y=PI/2
 for(const sign of [-1,1]){
  const a=x+.129*sign
  shaft(.041,.043,m.caseMetal,a,y,z,front,6).rotation.y=PI/2
  shaft(.019,.026,m.steel,a+.021*sign,y,z,front,12).rotation.y=PI/2
 }
 outlet(front,m,x,y,frontVent.z,false,.024,frontVent.z-z)
 // Sight tubes in a dark jacket with a bright glass strip exposed
 // between the top and bottom compression glands.
 for(const sign of [-1,1]){
  const a=x+.056*sign,b=1.505+.013*sign,c=1.492-.106*sign
  pipe([[a,y,z],[a,b-.077,z],[a,b-.025,z-.015],[a,b,z-.067],
    [a,b,c+.084],[a,b-.026,c+.023],[a,b-.078,c],[a,1.298,c]],.018,m.bronze,front)
  stem(.024,.21,m.caseMetal,a,.873,z,front,14)
  stem(.011,.143,m.steel,a,.88,z+.018,front,10)
  stem(.011,.074,m.bronze,a,.846,z+.019,front,10)
  bar(.024,.146,.016,m.caseMetal,a+.023,.875,z+.011,front)
  for(let i=0;i<5;i++)bar(i%2?.009:.018,.003,.004,m.steel,a+.023,.823+i*.026,z+.02,front)
  for(const dy of [.792,.958,.992]){
   stem(.031,.028,m.cool,a,dy,z,front,8)
   stem(.034,.008,m.steel,a,dy+.012,z,front,12)
  }
  stem(.046,.099,m.caseMetal,a,1.348,c,front,8)
  stem(.058,.021,m.cool,a,1.349,c,front,16)
  stem(.026,.093,m.steel,a,1.421,c,front,16)
 }
}
function servicePipes(front,root,m){
 const left=pivot(-.779,.427,2.126,front)
 turn([[.001,-.019],[.157,-.019],[.177,.017],[.177,.047],[.148,.066],
  [.133,.092],[.131,.31],[.143,.33],[.144,.374],[.123,.391],[.001,.391]],m.cool,0,0,0,left,24)
 shaft(.15,.026,m.caseMetal,0,0,.337,left)
 bonnet(left,m,0,.005,.233,.137)
 valve(left,m,0,0,.368,.236,.173,-.15)
 // The feed comes over the left shoulder and lands on the bonnet.
 pipe([[-.779,.673,2.359],[-.779,1.066,2.359],[-.779,1.135,2.322],
  [-.779,1.135,1.391],[-.779,.999,1.391]],.018,m.cool,front)
 stem(.037,.089,m.steel,-.779,.705,2.359,front,8)
 stem(.047,.067,m.cool,-.779,1.062,1.391,front,12)
 // A transverse blowdown cock with a forked lever terminates the high
 // feed. The two flared unions fit just outside the retaining flange.
 const x=.894,y=-.425,z=2.252
 const cock=pivot(x,y,z,root)
 shaft(.086,.048,m.plate,0,0,-.107,cock,20)
 shaft(.054,.094,m.steel,0,0,-.042,cock,8)
 stem(.041,.139,m.cool,0,0,0,cock,12)
 for(const k of [-.069,.061])stem(.049,.032,m.caseMetal,0,k,0,cock,8)
 stem(.034,.023,m.steel,0,-.092,0,cock,6)
 shaft(.025,.212,m.steel,-.075,0,0,cock,12).rotation.y=PI/2
 shaft(.039,.064,m.caseMetal,-.17,0,0,cock,8).rotation.y=PI/2
 bar(.163,.013,.021,m.cool,-.099,.041,0,cock)
 bar(.012,.044,.015,m.steel,-.035,.024,0,cock)
 bar(.052,.023,.032,m.steel,-.164,.056,0,cock)
 // A broad radius on the shoulder clears the front band. Clips sit
 // directly on the barrel, independent of the pipe's bend radius.
 const top=1.042
 pipe([[x,y,z],[x,top-.151,z],[x,top-.069,z-.021],[x,top-.02,z-.07],
  [x,top,z-.154],[x,top,.651],[x,top,.59]],.022,m.cool,root)
 for(const h of [.617,.674]){
  stem(.029,.036,m.cool,x,h,z,root,8)
  stem(.032,.009,m.steel,x,h+.014,z,root,12)
 }
 pipe([[x,top,.62],[x,top,.535],[x,top+.037,.438],[x,top+.037,.34],
  [x,top,.234],[x,top,-2.319],[x,.897,-2.319]],.021,m.cool,root)
 for(const k of [1.72,.649,.211,-.649,-1.583,-2.144]){
  stem(.026,.096,m.caseMetal,x,top-.045,k,root,8)
  shaft(.031,.047,m.steel,x,top,k,root,12)
  shaft(.035,.011,m.caseMetal,x,top,k+.02,root,12)
 }
 stem(.043,.107,m.cool,x,.969,-2.319,root,8)
 // Two lifting eyes, bent out from pads on the shell.
 for(const k of [1.303,-.336]){
  const pad=pivot(.68,1.133,k,root)
  pad.rotation.z=-.54
  bar(.092,.036,.363,m.plate,0,.01,0,pad)
  pipe([[0,0,.144],[0,.072,.135],[0,.082,-.135],[0,0,-.144]],.014,m.cool,pad)
  for(const side of [-1,1])stem(.019,.019,m.steel,0,.032,.147*side,pad,8)
 }
 valve(root,m,-1.136,-.625,1.484,.344,.205,-PI/2)
}
function crownValve(root,m){
 const inlet=pivot(.493,1.804,-1.912,root)
 // Enlarged pressure chest with waisted neck, flange, and cap studs.
 up(turn([[.001,-.634],[.178,-.634],[.209,-.551],[.211,-.485],[.179,-.472],
  [.123,-.413],[.125,-.262],[.161,-.235],[.193,-.218],[.194,-.151],
  [.173,-.134],[.13,-.107],[.13,.042],[.001,.061]],m.cool,0,0,0,inlet,28))
 stem(.204,.019,m.steel,0,-.189,0,inlet)
 bonnet(inlet,m,0,-.049,0,.202)
 shaft(.133,.245,m.cool,.117,0,0,inlet,20).rotation.y=PI/2
 shaft(.156,.051,m.steel,.243,0,0,inlet).rotation.y=PI/2
 shaft(.148,.028,m.caseMetal,.28,0,0,inlet,20).rotation.y=PI/2
 for(let i=0;i<8;i++){
  const a=tau*i/8
  nut(.016,m.steel,.289,.123*cos(a),.123*sin(a),inlet).rotation.y=PI/2
  up(nut(.016,m.steel,.166*cos(a),-.155,.166*sin(a),inlet))
 }
 // Polished contact surface on the rear handwheel. The high strip of
 // reflected light travels around the torus as the casting rocks.
 const worn=m.steel.clone()
 worn.roughness=.48
 worn.metalness=.86
 worn.normalScale.setScalar(.17)
 worn.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
   vec3 sky=reflect(-inverseTransformDirection(normalize(vViewPosition),viewMatrix),nWorld);
   float skylight=smoothstep(.38,.71,sky.y)*smoothstep(-.83,-.09,sky.x);
   outgoingLight+=vec3(.476,.44,.38)*skylight;
   #include <opaque_fragment>`)
 }
 valve(inlet,{...m,bronze:worn},.274,0,0,.298,.217,PI/2-.124)
 pipe([[0,-.346,0],[0,-.346,.342],[-.239,-.346,.342],[-.239,-.539,.342]],.047,m.cool,inlet)
 stem(.069,.062,m.steel,-.239,-.483,.342,inlet,10)
}
function trim(root,front,m){
 for(const z of [1.966,-2.656]){
  const depth=z>0?.159:.108
  flange(1.36,depth,m.cool,0,0,z,root,1.238)
  bead(1.348,.014,m.steel,0,0,z+depth-.009,root,96)
  bead(1.353,.007,m.caseMetal,0,0,z+.009,root,96)
  for(let i=0;i<66;i++){
   const a=i*tau/66
   const head=rivet(.024,m.steel,1.358*cos(a),1.358*sin(a),z+.5*depth,root)
   head.rotation.set(-PI/2,0,a-PI/2,'ZXY')
   if(z>0)rivet(.0235,m.steel,1.281*cos(a),1.281*sin(a),2.134,root)
  }
 }
 shaft(1.317,.127,m.plate,0,0,-2.655,root,96)
 // The rear knuckle rolls back from a short full-diameter shoulder.
 // Offset the return and its drain from the removable manway cover.
 const rear=pivot(0,0,-2.714,root);rear.rotation.y=PI
 turn([[1.317,-.035],[1.318,.219],[1.307,.331],[1.262,.449],[1.177,.567],
  [1.046,.676],[.863,.761],[.691,.799],[.421,.822],[.222,.85],[.001,.852]],m.plate,0,0,0,rear,80)
 flange(.341,.071,m.cool,0,0,.825,rear)
 shaft(.282,.067,m.caseMetal,0,0,.879,rear,36)
 shaft(.198,.037,m.cool,0,0,.932,rear,32)
 nut(.109,m.steel,0,0,.963,rear)
 for(let i=0;i<12;i++)nut(.024,m.steel,.304*cos(i*tau/12),.304*sin(i*tau/12),.896,rear)
 for(const sign of [-1,1]){
  pipe([[.812*sign,.412,.686],[.812*sign,.412,.856],
   [.812*sign,-.607,.856],[.812*sign,-.607,.643]],.033,m.cool,rear)
  for(const y of [.412,-.607]){
   shaft(.067,.18,m.caseMetal,.812*sign,y,.718,rear,8)
   shaft(.077,.031,m.steel,.812*sign,y,.791,rear,16)
  }
 }
 // Copper lines, shutoffs and glass leave with the front casting.
 returnLine(front,m)
 gauge(front,m)
 servicePipes(front,root,m)
 outlet(root,m,-.345,1.96,1.05,true,.057,.723)
 outlet(root,m,-.565,1.88,1.05,true,.052,.724)
 crownValve(root,m)
 // Put the shutoff on its own spindle ahead of the two open outlets.
 stem(.072,.297,m.cool,-.178,1.43,1.246,root)
 stem(.095,.04,m.steel,-.178,1.557,1.246,root)
 // The short crown spindle yields against its seat as the barrel
 // rolls. Turn the stem and handwheel together around the gland.
 const crown=pivot(-.178,1.61+1.557,1.246,root.parent)
 // Rolled packing glands around the crown spindle, with short
 // compression sleeves above and below the split retaining ring.
 up(turn([[.073,0],[.074,.033],[.056,.056],[.045,.061],[.045,.135],
  [.063,.149],[.063,.176],[.038,.186],[.001,.186]],m.cool,0,0,0,crown,18))
 stem(.032,.213,m.steel,0,.239,0,crown,14)
 stem(.046,.062,m.bronze,0,.217,0,crown,8)
 stem(.039,.012,m.steel,0,.264,0,crown,16)
 up(handwheel(.126,m,0,.357,0,crown))
 batch(crown,true)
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
 // A little flex at the collar follows the roll of the heavy drum.
 // Update the shared smoke origin in pre-rolling space.
 const length=flue.y-collar.position.y
 return sway=>{
  const angle=-.003985*sway
  crown.rotation.z=-.0189114*sway
  collar.rotation.z=angle
  flue.x=collar.position.x-length*sin(angle)
  flue.y=collar.position.y+length*cos(angle)
 }
}

// Turn the feed into the spindle chest beside the upright. The short
// cross-piece remains on the front sheet until the mounting breaks.
function feedWheel(handle,front,m){
 const body=pivot(.641,.429,2.201,front)
 shaft(.041,.249,m.cool,.117,0,0,body,16).rotation.y=PI/2
 for(const x of [.091,.214])shaft(.046,.018,m.steel,x,0,0,body,16).rotation.y=PI/2
 shaft(.043,.088,m.cool,.253,0,.041,body,14)
 stem(.043,.114,m.cool,.253,0,.051,body,16)
 for(const k of [-.061,.061])stem(.05,.014,m.steel,.253,k,.051,body,12)
 const chest=pivot(0,0,0,handle)
 chest.rotation.y=-.076
 turn([[.001,-.018],[.108,-.018],[.109,.015],[.096,.036],[.074,.04],
  [.059,.098],[.047,.14],[.06,.168],[.067,.214],[.057,.242],
  [.046,.269],[.041,.289],[.001,.289]],m.cool,0,0,0,chest,24)
 shaft(.101,.014,m.steel,0,0,.022,chest,24)
 for(let i=0;i<6;i++)nut(.011,m.caseMetal,.087*cos(i*PI/3),.087*sin(i*PI/3),.029,chest)
 shaft(.069,.015,m.steel,0,0,.204,chest,20)
 shaft(.048,.032,m.caseMetal,0,0,.279,chest,8)
 shaft(.026,.087,m.steel,0,0,.33,chest,16)
 // Keep the released wheel on the original spindle and within its
 // collision profile. The upper rim is polished by repeated handling.
 const grip=m.steel.clone()
 grip.color.setHex(0xb69b84)
 grip.roughness=.656
 grip.normalScale.setScalar(.119)
 const w=handwheel(.183,{...m,bronze:grip,steel:m.caseMetal},0,0,.39,chest)
 w.rotation.z=.04
}

// At failure the tube sheet has torn through the firehole and the valve
// seat. Keep the retaining flange. Cut a recessed, irregular through-opening
// in a second thick casting, and fold the torn lugs away from that aperture.
function rupture(m,rig){
 const front=pivot(0,1.61,0,rig),broken=pivot(0,1.61,0,rig)
 const handle=pivot(.641,2.039,2.124)
 feedWheel(handle,front,m)
 batch(handle)
 const land=new T.Shape()
 land.moveTo(-.207,.06)
 for(const [x,y] of [[-.109,.201],[.003,.192],[.094,.278],[.218,.03],[.192,-.146],[.088,-.101],[.03,-.243],[-.167,-.168]])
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
// Keep the longitudinal ribs and the lower valve on their original datum.
// The additional roll of the joint fades out before the lowest fitting.
const ribAngle=Math.asin(-.2/1.323)
const seamBias=Math.asin((seamHeight-1.61)/1.323)-ribAngle
const jointAngle=z=>.066*(1.984-z)
function hotJoint(rig){
 const xyz=[],color=[],uv=[],idx=[]
 const material=blackbody();material.vertexColors=true;material.side=T.DoubleSide
 for(let i=0;i<=96;i++){
  const u=i/96,v=1-u
  const power=v**.97*(.92+.07*sin(127*u)+.04*sin(250*u))
  const half=.0018+.0037*v**1.1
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
  const split=ease(10.67,13.38,t)
  strip.visible=heat>0&&split>0&&blast<.043
  if(!strip.visible)return
  const radius=1.344+.045*preload
  for(let i=0;i<position.count;i++){
   const z=xyz[3*i+2]*split,y=xyz[3*i+1]*(.66+.51*split)
   const a=jointAngle(z+1.984)+seamBias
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
   const a=jointAngle(z)*(1-ease(.105,hinge,y))+seamBias*(1-ease(.09,.408,y))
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
  const bend=.039*preload+curl*(sign>0?.034:.089)*(.97+.14*sin(9*mid)+.44*sin(age*19)*Math.exp(-age*3))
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
   for(const y of [.017,.059]){
    bar(.012,.009,end-start,m.graphite,radius+.003,sign*y,mid,p)
   }
   const count=Math.round((end-start)/.086)
   for(let i=0;i<count;i++){
    rivet(.0165,m.steel,radius+.01,sign*.066,start+(i+.5)*(end-start)/count,p).rotation.y=PI/2
   }
   if(sign<0&&end>1.98){
    // The bottom drain and its stop ride on the lowest front sheet.
    // The bonnet points up in world space after the rib rotation.
    const drain=pivot(1.042,-.733,1.562,p)
    shaft(.113,.218,m.cool,.091,0,0,drain,20).rotation.y=PI/2
    shaft(.131,.041,m.cool,.092,0,0,drain,20).rotation.y=PI/2
    const cap=pivot(.194,0,0,drain)
    cap.rotation.z=-ribAngle
    bonnet(cap,m,0,.016,0,.119)
    valve(drain,m,.184,0,0,.311,.216,PI/2-.079)
    // In-turned end of the lower plate. Stowed between the front
    // ring and the water drum, it rides out with the torn lip.
    const flange=new T.Shape()
    flange.moveTo(radius,-.005)
    flange.lineTo(radius-.173,-.005)
    flange.lineTo(radius-.178,-.126)
    flange.lineTo(radius-.147,-.148)
    flange.lineTo(radius-.169,-.247)
    flange.lineTo(radius-.09,-.378)
    for(let j=7;j>=0;j--){
     const a=j*.042
     flange.lineTo(radius*cos(a),-radius*sin(a)-.005)
    }
    flange.closePath()
    extrude(flange,.019,m.graphite,0,0,end-.038,p,.002)
   }
   plates.push({p,sign,mid})
  }
  // Split bands at matching positions so the rivets depart with the sheet.
  if(end<1.99){
   // Rolled lap strap. Both bevels return into the plate, including
   // at an oblique inspection angle. The split follows the actual cut.
   const s=a,e=b
   const roll=[[1.32,-.053],[1.339,-.053],[1.346,-.045],
    [1.346,.045],[1.339,.053],[1.32,.053]].map(v=>new T.Vector2(...v))
   const band=mesh(new T.LatheGeometry(roll,Math.ceil((e-s)*22),PI/2-e,e-s),
    m.plate,0,0,end,p)
   band.rotation.x=-PI/2
   const count=Math.ceil((e-s)*10)
   for(let i=0;i<count;i++){
    const u=s+(i+.5)*(e-s)/count
    const o=rivet(.0235,m.steel,1.345*cos(u),1.345*sin(u),end,p)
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
   const swing=.81*ease(0,.024,age)+.19*ease(.024,.137,age)
   const angle=swing*sign*(sign>0?.063:.23)*(.93+.15*sin(mid*4)+.29*sin(15*age)*Math.exp(-age*2.6))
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
  const impact=floorImpact(origin,v,delay,skid?0:.33*r)
  return {origin,v,r,delay,impact,move(obj,t){
   let travel=launch(obj,t)
   if(skid&&t>=impact.flight){
    // The thin low shard lands flat. Absorb the normal impulse and
    // integrate the remaining tangential slip with exponential drag.
    const hit=impact.flight
    const slip=slideDistance(t-hit)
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
 return {update,crossings,impacts:[hero[3].impact,hero[1].impact]}
}
export function vessel(m){
 const rig=pivot(),root=pivot(0,1.61,0,rig)
 const coals=blackbody(),glow=blackbody()
 const failure=rupture(m,rig)
 const warm=firebox(failure.front,m,coals,glow)
 const stack=trim(root,failure.front,m)
 batch(failure.front)
 // The joint begins below the midline. Rotate the complete cylindrical
 // chart, including inner lining, hot strip and both rivet courses.
 const chart=pivot(0,1.61,0,rig),base=pivot(0,0,0,chart)
 chart.rotation.z=ribAngle
 const tear=jacket(base,m),shards=debris(m)
 batch(base)
 batch(root)
 let staticShadow=true
 return {impacts:shards.impacts,crossings:shards.crossings,get staticShadow(){return staticShadow},update(t,heat,blast,strain){
  staticShadow=t<=9.85
  stack(poseVessel(rig,t,blast,strain))
  warm(t,heat)
  coals.color.setRGB(heat*1.52,heat*.274,heat*.0053)
  glow.color.setRGB(heat*2.4,heat*.51,heat*.05)
  failure.update(blast,heat);tear(t,heat,blast,strain);shards.update(blast)
  return vesselMatrix
 }}
}
