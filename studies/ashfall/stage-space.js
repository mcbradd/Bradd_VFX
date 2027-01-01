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
    [0,-784,0,-821],[61,-784,0,-821],[62,-781,-1,-817],[63,-771,-5,-803],
    [64,-754,-9,-777],[65,-732,-14,-740],[66,-706,-20,-695],[68,-649,-31,-591],
    [70,-590,-31,-486],[71,-562,-26,-438],[72,-537,-20,-394],[73,-516,-12,-359],
    [74,-501,-5,-333],[75,-493,-1,-320],[76,-490,0,-315],[94,-490,0,-315],
    [95,-488,-1,-310],[96,-486,-5,-299],[97,-485,-10,-279],[98,-482,-16,-249],
    [99,-480,-23,-213],[101,-478,-32,-132],[102,-475,-30,-92],[103,-472,-25,-57],
    [104,-469,-17,-29],[105,-466,-9,-9],[106,-465,-2,1],[107,-465,0,5],
    [360,-465,0,5]
  ])
  const r=sample([
    [0,-654,0,-1295],[44,-654,0,-1295],[45,-651,-2,-1291],[46,-642,-5,-1278],
    [47,-627,-9,-1256],[48,-607,-15,-1226],[49,-583,-22,-1190],[51,-531,-34,-1110],
    [53,-479,-36,-1029],[55,-431,-27,-951],[56,-409,-21,-916],[57,-392,-16,-887],
    [58,-379,-9,-868],[59,-372,-3,-857],[60,-370,0,-854],[77,-370,0,-854],
    [78,-367,-2,-848],[79,-359,-6,-830],[80,-344,-9,-796],[81,-320,-12,-747],
    [82,-291,-17,-686],[84,-224,-27,-544],[86,-156,-31,-383],[87,-121,-30,-305],
    [88,-88,-26,-232],[89,-62,-21,-169],[90,-42,-16,-118],[91,-28,-9,-86],
    [92,-20,-3,-69],[93,-17,0,-63],[360,-17,0,-63]
  ])
  const root=sample([
    [0,-480,-823,-1011],[7,-481,-831,-1014],[11,-476,-844,-1020],[13,-475,-857,-1024],
    [16,-476,-885,-1025],[22,-490,-954,-1012],[26,-513,-988,-1015],[29,-544,-999,-1008],
    [35,-616,-1005,-985],[38,-642,-1005,-970],[41,-668,-1000,-943],[43,-683,-995,-935],
    [45,-695,-992,-945],[49,-712,-990,-977],[51,-712,-982,-983],[53,-706,-971,-974],
    [55,-685,-960,-954],[57,-645,-952,-930],[59,-597,-948,-901],[62,-527,-951,-854],
    [65,-472,-961,-801],[67,-455,-966,-756],[69,-450,-967,-705],[72,-460,-962,-623],
    [77,-487,-951,-495],[79,-485,-947,-449],[81,-472,-942,-404],[84,-434,-932,-336],
    [86,-399,-928,-289],[89,-330,-924,-216],[93,-229,-922,-126],[95,-191,-927,-88],
    [96,-180,-935,-71],[97,-177,-946,-55],[98,-181,-960,-41],[99,-192,-973,-31],
    [100,-207,-984,-26],[102,-241,-998,-29],[104,-260,-1005,-34],[106,-258,-1009,-27],
    [110,-239,-1020,-8]
  ])
  return {l,r,root}
}
// One continuous camera path. Control points are 10 frames apart at
// 24 Hz. Coordinates are in millimetres and milliradians. The camera
// holds the latch, retreats with the worker, arcs over the vent, then
// rests on the damage. No per-frame actor landmarks drive this lens.
const camera=[
  [1120,1430,2810,328,-12], [1120,1430,2810,328,-12],
  [1120,1440,2810,368,-10], [1120,1490,2830,434,6],
  [1150,1570,2810,507,23], [1170,1560,2750,551,29],
  [1140,1490,2690,584,27], [1100,1470,2610,552,20],
  [1030,1500,2390,494,10], [933,1580,2180,375,0],
  [773,1620,2200,251,-5], [440,1560,2620,118,-10],
  [230,1542,3668,-1,-17], [132,1660,3883,-3,-30],
  [63,1811,4024,-13,-71], [45,2009,4202,-17,-135],
  [79,2224,4288,-9,-189], [151,2315,4286,-2,-193],
  [245,2205,4069,0,-165], [302,2074,3878,0,-131],
  [326,1949,3813,0,-109], [323,1835,3802,0,-102],
  [312,1777,3813,0,-100], [297,1776,3816,0,-100],
  [283,1826,3817,-1,-100], [274,1908,3817,-2,-100],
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
  // The camera is an independent spline. Keep foot contacts and the
  // skinned pose on the authored tick, even between lens samples.
  const cameraFrame=s.cameraFrame??s.frame
  const {root,l,r}=blocking(s.frame)
  s.boots=[l[0],l[2],r[0],r[2]]
  let [x0,y0,z0,pan,elevation]=lens(cameraFrame)
  // Ease down to the struck sleeve. Carry the last part of the dolly
  // through the palm turn, then widen as he gives in to the weight.
  // Both ends of each move join with zero speed and acceleration.
  function ease(start,end){
    const u=Math.max(0,Math.min(1,(cameraFrame-start)/(end-start)))
    return u**3*(10+u*(-15+6*u))
  }
  const push=.925*ease(207,254)+.09*ease(230,284)
  const close=push*(1-ease(275,337))
  const cuff=ease(198,225)*(1-ease(225,258))
  x0+=.439*close
  y0-=.30*close+.095*cuff
  z0-=1.303*close
  elevation+=.051*close
  // Bring the torn glazing back to eye level as the camera settles.
  // The tilt control keeps the same orbit target for inspecting the floor.
  const settle=smooth(169,233,cameraFrame)
  s.anchor=[x0+.006*settle,y0-.116*settle-.215*ease(287,339),z0]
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
  // Follow the second toe down to the boots, then recover the original
  // framing for the bow. The inspection camera retains its own dolly.
  const surge=ease(263,303)*(1-ease(307,351))*(1-k)
  focus[1]+=.57*surge
  s.focus=focus
  s.distance=distance+1.22*surge
  return s
}
