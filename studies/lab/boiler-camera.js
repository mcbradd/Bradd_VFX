import {T,V,scene,key} from './common.js'
import {optics} from './boiler-post.js?v=pressure8r'
import {frontVent} from './boiler-motion.js?v=pressure8r'
import {failure} from './boiler-cues.js?v=8'

// Seconds, camera in metres, yaw/pitch/roll in radians, focal length in pixels
// at a 354 px gate. Fit to instrument centres, their projected ellipses,
// the two lamp housings, furnace and drum with a rail acceleration penalty.
const rail=[
 [0.00000,-0.09324,2.09198,5.81267,1.10713,-0.04161,0.00969,240.35720],
 [0.33333,-0.06963,2.08812,5.81914,1.10842,-0.03552,0.00706,242.64185],
 [0.66667,-0.06099,2.09284,5.82077,1.10949,-0.03937,0.01227,243.42014],
 [1.00000,-0.01316,2.08864,5.82406,1.11540,-0.03949,0.00691,246.46120],
 [1.33333,0.00841,2.09119,5.83189,1.10446,-0.04397,0.01159,241.48497],
 [1.66667,0.05131,2.09434,5.84645,1.07868,-0.04812,0.01466,236.79971],
 [2.00000,0.13468,2.10157,5.83974,1.06563,-0.05172,0.02141,233.04583],
 [2.33333,0.22607,2.12170,5.86139,1.01859,-0.06512,0.03079,230.88542],
 [2.50000,0.26946,2.13461,5.87503,0.98826,-0.07404,0.03207,229.06377],
 [3.00000,0.42054,2.17752,5.97900,0.84578,-0.10414,0.02667,223.71661],
 [3.50000,0.69901,2.18225,5.96289,0.78391,-0.12179,-0.00494,214.73660],
 [4.00000,1.09682,2.14738,5.93371,0.75600,-0.11012,-0.01655,217.55213],
 [4.50000,1.55779,2.12483,5.99247,0.72913,-0.09412,-0.02151,229.75052],
 [5.00000,2.04228,2.06714,6.00954,0.73248,-0.08096,-0.01838,244.01818],
 [5.50000,2.50954,1.95626,6.02098,0.73775,-0.06059,-0.00293,255.54169],
 [6.00000,2.81413,1.77895,5.94926,0.73073,-0.01695,0.00785,259.46911],
 [6.50000,3.00780,1.61181,5.83839,0.71884,0.02939,0.00333,255.65689],
 [7.00000,3.10778,1.45342,5.72840,0.70496,0.08984,-0.00043,256.34617],
 [7.50000,3.26522,1.35238,5.67336,0.69869,0.14238,-0.00339,258.44536],
 [8.00000,3.39929,1.33292,5.62230,0.69698,0.18987,-0.00984,261.26698],
 [8.50000,3.66089,1.30260,5.59341,0.70698,0.23395,-0.00915,262.73222],
 [9.00000,3.90602,1.22093,5.68121,0.71826,0.27676,-0.01183,270.08821],
 [9.50000,4.21011,1.10207,5.88200,0.72108,0.29639,-0.01655,281.74241],
 [10.00000,4.61221,0.90640,6.22357,0.72385,0.30936,-0.02452,289.79104],
 [10.50000,5.01924,0.67707,6.59882,0.71445,0.31684,-0.02911,292.18774],
 [11.00000,5.14586,0.48359,6.81551,0.70409,0.31991,-0.01036,298.29803],
 [11.50000,5.11667,0.38360,6.93277,0.68611,0.31479,-0.00362,298.46408],
 [12.00000,5.08635,0.32755,7.02429,0.67685,0.29859,-0.01074,295.19516],
 [12.50000,5.05431,0.32143,7.10708,0.66395,0.27967,-0.01046,291.20931],
 [13.00000,5.04963,0.32007,7.20194,0.65304,0.26284,0.00400,290.61027],
 [13.50000,5.02740,0.31744,7.30001,0.63920,0.24339,0.00904,288.29255],
 [13.87500,5.02280,0.30876,7.38008,0.63800,0.23873,0.00703,289.41743],
 [14.33333,5.07375,0.28714,7.44723,0.65562,0.23876,0.00730,290.18934],
 [15.00000,5.07482,0.25843,7.50863,0.65571,0.23771,0.00721,283.85987],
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
 const marks=V(-1.115,2.11,5.7779)
 marks.z-=0.48*ease(1.25,2.15,time)+0.61*ease(2.06,2.91,time)
 marks.lerp(frontVent,ease(2.57,3.95,time))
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
 const rim=new T.PointLight(0xfff6e7,20.58,5.7)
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
   const rise=ease(.64,2.2396,t)
   const glint=ease(.047,.174,t)*(1-ease(.219,.428,t))
   flash.intensity=gain*pulse*119.52
   bounce.intensity=variant===1?0:gain*(crack*66.0+15*strain+164.0*pulse)
   rake.position.set(-.806-.034*rise,1.5428+.01*rise,4.306+.174*rise)
   rake.color.setHex(glint ? 0xffeedc : 0xff993f)
   if(glint)rake.position.set(-.64,2.48,5.65)
   rake.intensity=variant===1?0:gain*(.356*glint+rise*(0.9+.34*Math.sin(29*t)+.18*Math.cos(19*t)))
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
