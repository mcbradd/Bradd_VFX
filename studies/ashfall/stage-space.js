// Everything on the set is in metres. The hatch and the actor share the
// same floor transform. Positive Y points down, the film lens along +Z.
export const mix=(a,b,t)=>a+(b-a)*t
export function smooth(a,b,x){
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
export function blocking(f){
  // Sole centres and pelvis sampled from the skin matrices, in mm.
  const sample=keys=>{
    let i=1
    while(i<keys.length-1&&keys[i][0]<f)i++
    const a=keys[i-1],b=keys[i]
    const t=Math.min(1,Math.max(0,(f-a[0])/(b[0]-a[0])))
    return [1,2,3].map(k=>mix(a[k],b[k],t)*.001)
  }
  const l=sample([
    [0,-784,0,-821],[54,-784,0,-821],[55,-781,-3,-816],[56,-772,-13,-801],
    [57,-757,-25,-777],[58,-739,-39,-746],[59,-717,-52,-711],[60,-693,-62,-670],
    [61,-666,-67,-628],[62,-639,-67,-585],[63,-613,-62,-542],[64,-587,-52,-502],
    [65,-564,-39,-466],[66,-545,-25,-435],[67,-530,-12,-411],[68,-520,-3,-395],
    [69,-516,0,-390],[87,-516,0,-390],[88,-516,-4,-383],[89,-514,-16,-365],
    [90,-510,-32,-337],[91,-506,-47,-302],[92,-501,-60,-261],[93,-495,-67,-218],
    [94,-487,-67,-173],[95,-480,-60,-130],[96,-472,-47,-89],[97,-466,-32,-53],
    [98,-461,-16,-25],[99,-457,-4,-6],[100,-456,0,1],[360,-456,0,1]
  ])
  const r=sample([
    [0,-654,0,-1295],[37,-654,0,-1295],[38,-651,-3,-1290],[39,-642,-11,-1277],
    [40,-629,-23,-1257],[41,-611,-36,-1231],[43,-567,-59,-1166],[45,-517,-68,-1091],
    [47,-466,-59,-1015],[49,-422,-36,-950],[50,-404,-23,-923],[51,-391,-11,-903],
    [52,-382,-3,-890],[53,-379,0,-885],[70,-379,0,-885],[71,-375,-3,-877],
    [72,-364,-11,-851],[73,-347,-23,-812],[74,-325,-36,-762],[75,-299,-48,-702],
    [76,-269,-59,-634],[77,-237,-65,-562],[79,-171,-66,-406],[80,-134,-59,-329],
    [81,-100,-48,-258],[82,-72,-36,-194],[83,-50,-23,-140],[84,-32,-11,-99],
    [85,-21,-3,-73],[86,-17,0,-63],[360,-17,0,-63]
  ])
  const root=sample([
    [0,-624,-865,-1083],[5,-631,-883,-1081],[17,-669,-980,-1068],[22,-678,-1003,-1065],
    [39,-686,-1005,-1064],[42,-687,-997,-1059],[45,-677,-984,-1041],[47,-661,-975,-1018],
    [49,-636,-968,-984],[54,-561,-962,-875],[58,-519,-967,-789],[61,-502,-969,-717],
    [69,-470,-964,-498],[74,-423,-948,-375],[77,-384,-935,-308],[80,-341,-933,-241],
    [84,-285,-946,-162],[87,-252,-948,-115],[89,-239,-959,-90],[91,-235,-967,-68],
    [95,-248,-984,-38],[98,-263,-994,-34],[102,-272,-1004,-37],[105,-263,-1012,-30],
    [110,-239,-1019,-8]
  ])
  return {l,r,root}
}
// One continuous camera path. Control points are 10 frames apart at
// 24 Hz. Coordinates are in millimetres and milliradians. The camera
// holds the latch, retreats with the worker, arcs over the vent, then
// rests on the damage. No per-frame actor landmarks drive this lens.
const camera=[
  [632,1346,3962,306,7], [632,1348,3962,306,7],
  [637,1351,3953,305,6], [650,1397,3922,301,4],
  [659,1433,3908,289,2], [669,1456,3912,270,1],
  [680,1478,3918,244,0], [703,1486,3912,191,-2],
  [685,1490,3849,116,-4], [615,1491,3784,61,-5],
  [491,1494,3671,27,-7], [347,1518,3641,6,-12],
  [222,1573,3693,-3,-21], [132,1660,3883,-5,-42],
  [63,1811,4024,-7,-85], [45,2009,4202,-7,-144],
  [79,2224,4288,-5,-190], [151,2315,4286,-2,-193],
  [245,2235,4069,0,-165], [326,2103,3878,0,-131],
  [329,1995,3813,0,-109], [298,1970,3802,0,-102],
  [304,1956,3813,0,-100], [295,1960,3816,0,-100],
  [283,1965,3817,-1,-100], [274,1970,3817,-2,-100],
  [269,1973,3818,-3,-100], [266,1975,3818,-3,-100],
  [263,1977,3818,-3,-100], [260,1979,3818,-3,-100],
  [257,1981,3818,-3,-100], [254,1982,3819,-3,-100],
  [252,1982,3819,-3,-100], [250,1980,3818,-3,-100],
  [250,1977,3818,-3,-100], [250,1975,3818,-3,-100],
  [251,1974,3818,-3,-100], [252,1974,3818,-3,-100],
  [252,1974,3818,-3,-100], [252,1974,3818,-3,-100]
]
// Uniform cubic B-spline. Velocity and acceleration are continuous,
// even on seeks. A wider support window eases the turn through zenith.
function lens(frame){
  const time=Math.min(36,Math.max(0,frame*.1)), i=Math.floor(time)
  const u=time-i,v=1-u
  const a=v*v*v,b=4-6*u*u+3*u*u*u,c=4-6*v*v+3*v*v*v,d=u*u*u
  return camera[i].map((x,k)=>(a*x+b*camera[i+1][k]+c*camera[i+2][k]+d*camera[i+3][k])/6000)
}
export function stageSpace(s){
  const {root,l,r}=blocking(s.frame)
  s.boots=[l[0],l[2],r[0],r[2]]
  const [x0,y0,z0,pan,elevation]=lens(s.frame)
  // Bring the torn glazing back to eye level as the camera settles.
  // The tilt control keeps the same orbit target for inspecting the floor.
  const settle=smooth(169,233,s.frame)
  s.anchor=[x0+.006*settle,y0-.116*settle,z0]
  s.yaw=Math.atan2(Math.sin(s.yaw),Math.cos(s.yaw))
  const yaw=s.yaw
  const tilt=Math.max(-.207,Math.min(1.18,s.pitch))
  const k=smooth(.024,.48,Math.hypot(yaw,s.pitch))
  s.inspect=1
  const target=[root[0]-.035,-1.105,root[2]]
  const focus=s.anchor.map((v,i)=>mix(i===2?s.pivot:0,target[i]+v,k))
  // Tilt down by hand to inspect runoff without redirecting the film.
  const floorLook=1.14-.66*smooth(.12,.41,-yaw)*(1-smooth(2.64,3.12,-yaw))
  focus[1]+=floorLook*smooth(.14,.47,tilt)
  const distance=mix(s.pivot,4.12,k)
  // The lab's pressure wall intersects a leftward orbit. Use the
  // elevation to its roof on the camera ray as a continuous lower bound.
  // At the end of the wall ease back towards the operator's pitch.
  const dx=Math.sin(yaw),dz=-Math.cos(yaw)
  const x=focus[0]-s.anchor[0]+1.28, z=focus[2]-s.anchor[2]+.94
  const u=.31*x+.951*z, v=.951*x-.31*z
  const dv=.951*dx-.31*dz
  const a=-yaw
  const approach=.5*(Math.hypot(.14,dv)-dv)
  const roof=Math.atan2(1.76*approach,Math.max(.33,v-.16))
  const leave=mix(2.76,2.05,smooth(.12,1.1,u))
  const rise=smooth(.12,.47,a)*(1-smooth(leave-.25,Math.min(3.13,leave+.52),a))
  const pitch=mix(tilt,Math.max(tilt,roof),rise)
  // The authored move fades continuously as the viewer takes control.
  const bank=smooth(1.28,1.98,Math.abs(yaw))
  s.pitch=Math.max(mix(-.207,-.015,bank),pitch+elevation*(1-k))
  s.yaw+=pan*(1-k)
  s.focus=focus
  s.distance=distance
  return s
}
