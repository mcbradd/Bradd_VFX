import {T,V,scene,key} from './common.js'
import {optics} from './boiler-post.js?v=pressure7g'
import {frontVent} from './boiler-motion.js?v=pressure7g'
import {failure} from './boiler-cues.js?v=8'

// Seconds, camera in metres, yaw/pitch/roll in radians, focal length in pixels
// at a 354 px gate. Fit to instrument centres, their projected ellipses,
// the two lamp housings, furnace and drum with a rail acceleration penalty.
const rail=[
 [0.00000,-0.09324,2.09198,5.81267,1.10713,-0.04161,0.00969,240.35720],
 [0.33333,-0.06963,2.08812,5.81914,1.10842,-0.03552,0.00706,242.64185],
 [0.66667,-0.04672,2.09314,5.82425,1.11199,-0.03816,0.00834,243.96789],
 [1.00000,-0.02753,2.08808,5.81779,1.11415,-0.03949,0.01084,244.02874],
 [1.33333,-0.00146,2.09070,5.82494,1.10571,-0.04397,0.01394,239.63253],
 [1.66667,0.05012,2.09419,5.84495,1.07868,-0.04812,0.01624,236.27508],
 [2.00000,0.14305,2.10333,5.84127,1.06563,-0.05293,0.02141,233.56675],
 [2.33333,0.24291,2.12232,5.86639,1.01943,-0.06512,0.02976,232.44917],
 [2.50000,0.28233,2.13492,5.87730,0.99097,-0.07496,0.03096,230.61939],
 [3.00000,0.44044,2.17911,5.98912,0.84357,-0.10694,0.03005,224.31311],
 [3.50000,0.72529,2.16871,5.97562,0.78391,-0.12910,0.00067,217.50067],
 [4.00000,1.14018,2.15215,5.96393,0.76370,-0.11653,-0.01137,221.10679],
 [4.50000,1.57600,2.12900,6.02494,0.73402,-0.09555,-0.01895,233.47769],
 [5.00000,2.06415,2.06405,6.02575,0.73737,-0.07598,-0.02011,245.93221],
 [5.50000,2.53492,1.96598,5.99372,0.73567,-0.05561,-0.01240,252.34569],
 [6.00000,2.78494,1.78793,5.91669,0.72584,-0.01695,-0.00162,255.56305],
 [6.50000,2.95344,1.61245,5.79468,0.71395,0.02939,-0.00096,254.62566],
 [7.00000,3.08240,1.45342,5.69331,0.70007,0.08984,-0.00043,256.34617],
 [7.50000,3.24401,1.35548,5.65678,0.69869,0.14238,0.00263,257.40288],
 [8.00000,3.39929,1.33292,5.62230,0.69698,0.18987,-0.00210,261.26698],
 [8.50000,3.63551,1.30260,5.62850,0.70838,0.23893,-0.01088,264.56822],
 [9.00000,3.90602,1.24271,5.68121,0.71966,0.28031,-0.01957,273.28421],
 [9.50000,4.21676,1.11407,5.88089,0.72121,0.29651,-0.02580,283.44108],
 [10.00000,4.61448,0.91137,6.23587,0.72453,0.30999,-0.02705,288.21107],
 [10.50000,5.03189,0.67327,6.61413,0.71866,0.31899,-0.02695,289.37601],
 [11.00000,5.14508,0.48146,6.82627,0.71046,0.32278,-0.00518,294.70311],
 [11.50000,5.12261,0.37681,6.93404,0.69164,0.31866,0.00258,293.69345],
 [12.00000,5.08526,0.32599,6.99446,0.68300,0.30198,-0.00362,292.29776],
 [12.50000,5.04745,0.32143,7.06747,0.66943,0.28338,-0.00154,287.07807],
 [13.00000,5.02994,0.32007,7.17964,0.65784,0.26658,0.01296,284.85300],
 [13.50000,5.00771,0.31744,7.26408,0.64330,0.24713,0.01499,284.13392],
 [13.87500,5.00311,0.30876,7.34415,0.64210,0.24247,0.01298,285.25880],
 [14.33333,5.05406,0.28714,7.41130,0.65972,0.24250,0.01325,286.03071],
 [15.00000,5.05513,0.25843,7.47270,0.65981,0.24145,0.01316,279.70124],
]
const mix=T.MathUtils.lerp
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const path=rail.map(row=>row.slice(1))
function sample(t){
 let i=0
 while(i<rail.length-2&&rail[i+1][0]<t)i++
 const a=rail[i],b=rail[i+1],c=rail[Math.max(i-1,0)],d=rail[Math.min(i+2,rail.length-1)]
 const dt=b[0]-a[0],x=T.MathUtils.clamp((t-a[0])/dt,0,1)
 return path[i].map((v,j)=>{
  const k=j+1
  const incoming=i?(b[k]-c[k])/(b[0]-c[0]):0
  const outgoing=(d[k]-v)/(d[0]-a[0])
  return mix(v,b[k],x*x*(3-2*x))+dt*x*(1-x)*((1-x)*incoming-x*outgoing)
 })
}
function pose(camera,time,offset,tilt,zoom,state){
 const {low,air,strain,blast}=state
 let [x,y,z,yaw,pitch,roll,f]=sample(time)
 const age=blast>=0?Math.max(0,time-failure):0
 const impact=ease(.008,.104,age)*Math.exp(-2.95*Math.max(0,age-.12))
 z+=.032*impact
 y+=.006*impact*Math.sin(32*age)
 const aim=V(0,0,-1).applyEuler(new T.Euler(pitch,yaw,0,'YXZ'))
 const eye=V(x,y,z)
 // Move the focus plane along the optical axis, independently of the pan.
 const marks=V(-1.115,2.11,5.677)
 marks.z-=.48*ease(1.25,2.15,time)+.52*ease(2.06,2.91,time)
 marks.lerp(frontVent,ease(2.78,3.95,time))
 marks.lerp(V(0,1.13,2.23),ease(4.22,5.39,time))
 marks.lerp(V(0,3.4,.73),ease(6.82,8.84,time))
 marks.lerp(V(1.31,1.55,.25),ease(9.88,12.79,time))
 marks.lerp(V(1.85,1.6,2.76),ease(13.89,14.88,time))
 const focus=marks.sub(eye).dot(aim)
 const target=eye.clone().addScaledVector(aim,focus)
 const arm=new T.Spherical().setFromVector3(eye.sub(target))
 arm.theta+=offset;arm.phi-=tilt;arm.makeSafe();arm.radius*=zoom
 camera.position.copy(target).add(V().setFromSpherical(arm))
 camera.position.y=T.MathUtils.clamp(camera.position.y,.105,6.1)
 camera.lookAt(target)
 // Spring response to the pressure wave, with a separate high-frequency
 // mechanical vibration during the strain and valve releases.
 const rumble=.00068*low*low+.00033*air+.00081*strain
 const impulse=.007*impact*(.76+.44*low)
 camera.rotateZ(roll+impulse*.5*Math.sin(48*age)+rumble*Math.sin(time*33))
 camera.rotateX(impulse*(Math.sin(39*age)+.25*Math.sin(92*age))+rumble*Math.sin(time*49))
 camera.rotateY(.59*impulse*Math.cos(52*age)+rumble*.61*Math.cos(time*40))
 camera.fov=2*Math.atan(100.5/f)*180/Math.PI
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
 return camera.position.distanceTo(target)
}

export function direction(mist){
 scene.background=new T.Color(0x24262b)
 scene.fog=new T.FogExp2(0x505565,.027)
 // North clerestory. Bias in metres, small enough to retain threaded fittings.
 const sun=key(0xe2ebfb,1.48,[1,9,-5],5.35)
 sun.target.position.set(0,1,1.35);scene.add(sun.target)
 sun.shadow.mapSize.set(2048,2048)
 sun.shadow.normalBias=.003;sun.shadow.bias=-.000063;sun.shadow.radius=2
 scene.add(new T.HemisphereLight(0xc9dfef,0x876950,.17))
 // Furnace reflected in the gauge glass and the lower service wall.
 const rake=new T.PointLight(0xff993f,0,2.66)
 const bounce=new T.PointLight(0xffab50,0,5.8)
 bounce.position.set(1.14,1.53,-3.03)
 const rim=new T.PointLight(0xfff6e7,35.5,5.7)
 rim.position.set(1.71,4.84,1.412)
 // The burning gas hits the floor and wall beyond the front door.
 // Direct its spill away from the heavy plate to hold the silhouette.
 const flash=new T.SpotLight(0xff9957,0,14,1.52,.56)
 flash.position.set(.18,1.91,2.22)
 flash.target.position.set(-.24,1.70,4.9)
 scene.add(flash.target)
 scene.add(rake,bounce,rim,flash)
 const {render:post,warmOptics}=optics(mist)
 const shutter=new T.PerspectiveCamera()
 const motion=[new T.Matrix4(),new T.Matrix4()]
 let state,focus=1,inspecting=false
 return {target:V(),angle:0,elev:0,distance:1,warmOptics,
  update(cue){
   state=cue
   const {t,gain,variant,pulse,crack,strain}=state
   const rise=ease(.64,1.97,t)
   const glint=ease(.047,.174,t)*(1-ease(.219,.428,t))
   flash.intensity=gain*pulse*284
   bounce.intensity=variant===1?0:gain*(crack*88+15*strain+232*pulse)
   rake.position.set(-.913-.034*rise,1.58+.01*rise,4.05+.174*rise)
   rake.color.setHex(glint ? 0xffeedc : 0xff993f)
   if(glint)rake.position.set(-.64,2.48,5.65)
   rake.intensity=variant===1?0:gain*(.356*glint+rise*(3.15+.34*Math.sin(29*t)+.18*Math.cos(19*t)))
  },
  before(renderer,camera,yaw,pitch,zoom){
   inspecting=yaw!==0||pitch!==0||zoom!==1
   focus=pose(camera,state.t,yaw,pitch,zoom,state)
   // Center a 180-degree shutter around the sample instead of smearing
   // by a one-sided velocity. Freeze it when inspecting a free angle.
   for(let i=0;i<2;i++){
    if(inspecting){motion[i].identity();continue}
    shutter.copy(camera)
    pose(shutter,state.t+(i-.5)/48,yaw,pitch,zoom,state)
    motion[i].multiplyMatrices(shutter.projectionMatrix,shutter.matrixWorldInverse)
     .multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
   }
  },
  render(renderer,camera,mode){
   post(renderer,camera,mode,state,focus,motion,inspecting)
  }
 }
}
