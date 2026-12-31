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
    [0,-784,0,-821],[54,-784,0,-821],[55,-782,-3,-818],[56,-777,-13,-808],
    [57,-768,-25,-792],[58,-757,-39,-771],[59,-744,-52,-747],[60,-729,-62,-720],
    [61,-713,-67,-692],[62,-696,-67,-663],[63,-680,-62,-634],[65,-650,-39,-583],
    [66,-638,-25,-562],[67,-629,-12,-546],[68,-622,-3,-536],[69,-620,0,-532],
    [87,-620,0,-532],[88,-618,-4,-523],[89,-611,-16,-498],[90,-600,-32,-460],
    [91,-586,-47,-412],[92,-570,-60,-356],[93,-553,-67,-297],[94,-533,-67,-236],
    [95,-514,-60,-177],[96,-496,-47,-121],[97,-480,-32,-72],[98,-467,-16,-34],
    [99,-459,-4,-9],[100,-456,0,1],[360,-456,0,1]
  ])
  const r=sample([
    [0,-654,0,-1295],[37,-654,0,-1295],[38,-651,-3,-1291],[39,-642,-11,-1281],
    [40,-629,-23,-1265],[41,-612,-36,-1244],[43,-569,-59,-1191],[45,-520,-68,-1131],
    [47,-471,-59,-1071],[49,-428,-36,-1018],[50,-411,-23,-997],[51,-397,-11,-981],
    [52,-389,-3,-970],[53,-386,0,-966],[70,-386,0,-966],[71,-382,-3,-957],
    [72,-371,-11,-929],[73,-353,-23,-886],[74,-331,-36,-830],[75,-304,-48,-764],
    [76,-274,-59,-690],[77,-241,-65,-610],[79,-173,-66,-438],[80,-136,-59,-355],
    [81,-102,-48,-277],[82,-73,-36,-207],[83,-50,-23,-147],[84,-33,-11,-102],
    [85,-21,-3,-73],[86,-17,0,-63],[360,-17,0,-63]
  ])
  const root=sample([
    [0,-623,-862,-1083],[2,-624,-865,-1083],[5,-630,-880,-1081],[16,-667,-975,-1069],
    [21,-679,-1004,-1065],[36,-681,-1007,-1065],[41,-691,-1006,-1065],[43,-690,-996,-1061],
    [46,-680,-976,-1043],[47,-674,-973,-1033],[48,-661,-969,-1016],[52,-583,-959,-915],
    [53,-568,-958,-892],[57,-522,-966,-813],[59,-506,-970,-772],[61,-498,-971,-724],
    [68,-480,-965,-522],[71,-458,-963,-444],[73,-439,-958,-396],[77,-385,-926,-308],
    [80,-341,-928,-241],[81,-325,-921,-218],[84,-281,-876,-155],[87,-245,-843,-111],
    [88,-235,-847,-99],[89,-227,-875,-88],[91,-226,-963,-67],[94,-242,-983,-35],
    [96,-253,-990,-26],[98,-265,-994,-29],[100,-277,-999,-37],[103,-281,-1008,-47],
    [105,-270,-1014,-38],[108,-240,-1022,-10],[110,-230,-1024,0]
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
