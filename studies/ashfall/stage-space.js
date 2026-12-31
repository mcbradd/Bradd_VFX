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
    [0,-784,0,-821],[54,-784,0,-821],[55,-779,-2,-816],[56,-766,-8,-799],
    [57,-747,-17,-774],[58,-725,-28,-742],[59,-702,-39,-705],[61,-657,-59,-624],
    [63,-612,-62,-542],[65,-569,-39,-469],[66,-549,-25,-438],[67,-532,-12,-413],
    [68,-520,-3,-396],[69,-516,0,-390],[87,-516,0,-390],[88,-514,-2,-382],
    [89,-508,-10,-361],[90,-501,-21,-329],[92,-492,-48,-250],[93,-489,-58,-209],
    [94,-485,-63,-169],[95,-480,-60,-131],[96,-474,-47,-93],[98,-461,-16,-28],
    [99,-457,-4,-7],[100,-456,0,1],[360,-456,0,1]
  ])
  const r=sample([
    [0,-654,0,-1295],[37,-654,0,-1295],[38,-650,-2,-1289],[39,-639,-8,-1274],
    [40,-622,-16,-1250],[41,-602,-26,-1221],[44,-535,-56,-1119],[46,-489,-64,-1050],
    [47,-467,-60,-1017],[48,-445,-49,-984],[50,-406,-23,-927],[51,-392,-12,-905],
    [52,-382,-3,-891],[53,-379,0,-885],[70,-379,0,-885],[71,-374,-2,-875],
    [72,-362,-7,-847],[73,-343,-15,-804],[74,-320,-25,-749],[75,-293,-37,-687],
    [77,-234,-56,-551],[79,-170,-64,-403],[80,-134,-60,-331],[81,-100,-49,-262],
    [82,-72,-37,-199],[83,-49,-24,-144],[84,-32,-12,-101],[85,-21,-3,-73],
    [86,-17,0,-63],[360,-17,0,-63]
  ])
  const root=sample([
    [0,-605,-823,-1023],[3,-609,-834,-1026],[5,-614,-847,-1029],[8,-626,-874,-1035],
    [17,-666,-972,-1057],[20,-674,-993,-1061],[22,-678,-1001,-1063],[27,-685,-1005,-1054],
    [35,-707,-998,-1014],[39,-717,-994,-1002],[42,-718,-986,-996],[45,-704,-973,-984],
    [47,-681,-965,-970],[49,-644,-960,-950],[54,-529,-957,-877],[57,-480,-961,-822],
    [59,-461,-963,-780],[62,-450,-964,-705],[65,-460,-963,-623],[70,-487,-957,-495],
    [72,-485,-951,-449],[74,-472,-942,-404],[77,-434,-929,-336],[79,-399,-926,-289],
    [81,-355,-929,-241],[85,-253,-941,-147],[87,-211,-938,-110],[88,-196,-939,-95],
    [89,-185,-948,-81],[91,-176,-958,-57],[94,-188,-971,-33],[96,-205,-980,-26],
    [99,-236,-992,-28],[101,-253,-1000,-33],[103,-261,-1006,-34],[105,-259,-1011,-30],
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
