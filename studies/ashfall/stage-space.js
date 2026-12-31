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
    [0,-784,0,-821],[54,-784,0,-821],[55,-781,-1,-817],[56,-771,-5,-803],
    [57,-754,-9,-777],[58,-732,-14,-740],[59,-706,-20,-695],[61,-649,-31,-591],
    [63,-590,-31,-486],[64,-562,-26,-438],[65,-537,-20,-394],[66,-516,-12,-359],
    [67,-501,-5,-333],[68,-493,-1,-320],[69,-490,0,-315],[87,-490,0,-315],
    [88,-488,-1,-310],[89,-487,-5,-299],[90,-485,-10,-279],[91,-483,-16,-250],
    [93,-480,-29,-176],[94,-477,-32,-136],[96,-467,-25,-62],[97,-461,-17,-34],
    [98,-457,-9,-14],[99,-456,-2,-3],[100,-456,0,1],[360,-456,0,1]
  ])
  const r=sample([
    [0,-654,0,-1295],[37,-654,0,-1295],[38,-651,-2,-1291],[39,-642,-5,-1278],
    [40,-627,-9,-1256],[41,-607,-15,-1226],[42,-583,-22,-1190],[44,-531,-34,-1110],
    [46,-479,-36,-1029],[47,-454,-32,-989],[49,-409,-21,-916],[50,-392,-16,-887],
    [51,-379,-9,-868],[52,-372,-3,-857],[53,-370,0,-854],[70,-370,0,-854],
    [71,-367,-2,-848],[72,-359,-6,-830],[73,-344,-9,-796],[74,-320,-12,-747],
    [75,-291,-17,-686],[77,-224,-27,-544],[79,-156,-31,-383],[80,-121,-30,-305],
    [81,-88,-26,-232],[82,-62,-21,-169],[83,-42,-16,-118],[84,-28,-9,-86],
    [85,-20,-3,-69],[86,-17,0,-63],[360,-17,0,-63]
  ])
  const root=sample([
    [0,-605,-823,-1023],[3,-609,-834,-1026],[5,-614,-847,-1029],[8,-626,-874,-1035],
    [17,-666,-972,-1057],[20,-674,-993,-1061],[22,-678,-1001,-1063],[27,-685,-1005,-1054],
    [35,-707,-998,-1014],[39,-717,-994,-1002],[42,-718,-988,-996],[45,-704,-976,-984],
    [47,-681,-966,-970],[50,-621,-952,-938],[54,-529,-949,-877],[57,-480,-957,-822],
    [59,-461,-964,-780],[62,-450,-967,-705],[65,-460,-962,-623],[70,-487,-951,-495],
    [72,-485,-947,-449],[74,-472,-942,-404],[77,-434,-932,-336],[79,-399,-928,-289],
    [83,-304,-924,-192],[86,-230,-923,-128],[88,-196,-926,-95],[89,-185,-931,-81],
    [91,-176,-945,-57],[94,-188,-970,-33],[97,-216,-987,-25],[100,-246,-996,-31],
    [102,-258,-1003,-34],[105,-259,-1012,-30],[110,-239,-1020,-8]
  ])
  return {l,r,root}
}
// One continuous camera path. Control points are 10 frames apart at
// 24 Hz. Coordinates are in millimetres and milliradians. The camera
// holds the latch, retreats with the worker, arcs over the vent, then
// rests on the damage. No per-frame actor landmarks drive this lens.
const camera=[
  [815,1268,2829,100,7], [790,1280,2808,100,7],
  [809,1376,2698,108,6], [878,1512,2656,124,4],
  [911,1533,2640,137,3], [911,1502,2635,141,1],
  [846,1489,2649,133,0], [762,1466,2714,109,-2],
  [648,1423,2824,70,-4], [511,1385,3019,34,-5],
  [413,1376,3248,13,-7], [319,1446,3468,3,-12],
  [230,1542,3668,-1,-17], [132,1660,3883,-3,-30],
  [63,1811,4024,-13,-71], [45,2009,4202,-17,-135],
  [79,2224,4288,-9,-189], [151,2315,4286,-2,-193],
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
  s.anchor=[x0+.006*settle,y0-.116*settle-.215*smooth(291,337,s.frame),z0]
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
