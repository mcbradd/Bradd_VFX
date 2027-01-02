import {ashfallResponse} from '../principles/ashfall.mjs?v=214513528378515'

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
// Hold for the lift, then ease away as the operator seats the window.
// Leave headroom for the crossing and settle before the glass breaks.
export function stageSpace(s){
  const {root,l,r}=blocking(s.frame)
  s.boots=[l[0],l[2],r[0],r[2]]
  s.response=ashfallResponse(s.frame,l[1],r[1],s.energy)
  const time=s.cameraFrame??s.frame
  const travel=smooth(14,159,time)
  const sky=smooth(54,150,time)
  const pan=mix(.36,-.026,smooth(14,144,time)),elevation=mix(.012,-.16,sky)
  s.anchor=[mix(1.11,.08,travel),mix(1.42,1.80,sky),mix(2.81,6.37,travel)]
  s.pivot=s.anchor[2]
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
  const {yaw:baseYaw,pitch:basePitch}=s
  // Ring the tripod head about its optical centre. Amplitudes are
  // expressed as offsets in the 1280 x 704 reference frame. No random
  // state, no residual drift, and an exact return to the original plate.
  let joltX=0,joltY=0
  function kick(frame,length,h,v,rate){
    const t=(s.cameraFrame??s.frame)-frame
    if(t<0||t>=length)return
    const decay=(1-t/length)**2
    joltX+=h*decay*Math.cos(rate*t)
    joltY+=v*decay*Math.cos(rate*1.21*t)
  }
  kick(111,11,1.6,4.2,1.04)   // vent
  kick(181,9,-7.6,6.3,1.52)   // glass
  kick(193,5,1.9,-1.3,1.67)   // cuff
  kick(331,8,1.0,2.5,1.04)    // distant repeat
  s.yaw=baseYaw+(1-k)*joltX/1152
  s.pitch=basePitch+(1-k)*joltY/1152
  if(joltX||joltY){
    const axis=(a,b)=>[-Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)]
    const before=axis(baseYaw,basePitch),after=axis(s.yaw,s.pitch)
    s.focus=s.focus.map((v,i)=>v+distance*(after[i]-before[i]))
  }
  return s
}
