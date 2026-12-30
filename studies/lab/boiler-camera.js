import {T,V,scene,key,environment} from './common.js'
import {optics} from './boiler-post.js?v=pressure2'
import {frontVent} from './boiler-motion.js?v=pressure2'
import {failure} from './boiler-cues.js?v=8'

// Seconds, camera in metres, yaw/pitch/roll in radians, focal length in pixels
// at a 354 px gate. Fit to instrument centres, their projected ellipses,
// the two lamp housings, furnace and drum with a rail acceleration penalty.
const rail=[
 [0.00000,-0.33333,1.93083,5.77327,1.03109,-0.03572,0.01935,227.13638],
 [0.33333,-0.33014,1.93055,5.77550,1.02848,-0.03566,0.01936,226.98150],
 [0.66667,-0.32274,1.92976,5.78012,1.02714,-0.03647,0.01946,226.64928],
 [1.00000,-0.30997,1.92932,5.78581,1.02162,-0.03974,0.01987,224.48183],
 [1.33333,-0.28885,1.93072,5.80028,1.00599,-0.04580,0.02064,218.73035],
 [1.66667,-0.25984,1.93630,5.81550,0.96746,-0.05531,0.02202,209.84723],
 [2.00000,-0.22733,1.94446,5.82873,0.92293,-0.06644,0.02326,203.18334],
 [2.33333,-0.15782,1.95396,5.85168,0.86980,-0.08239,0.02552,197.33270],
 [2.50000,-0.10791,1.96276,5.86936,0.82994,-0.09544,0.02751,193.62057],
 [3.00000,0.27800,1.97604,5.80000,0.83200,-0.09240,0.01908,188.36232],
 [3.50000,0.69100,1.97603,5.73800,0.83200,-0.08417,0.01105,188.27614],
 [4.00000,1.19800,1.97639,5.61900,0.86400,-0.09103,0.01693,194.59680],
 [4.50000,1.81500,2.00167,5.67700,0.85200,-0.08548,0.01588,206.69865],
 [5.00000,2.34700,1.93993,5.79000,0.80700,-0.06416,0.01440,218.27418],
 [5.50000,2.69300,1.79471,5.87200,0.77200,-0.01932,0.01435,226.63522],
 [6.00000,2.89100,1.60293,5.87600,0.74600,0.04941,0.01944,234.21188],
 [6.50000,3.01200,1.40388,5.85100,0.72100,0.09900,0.04118,237.91713],
 [7.00000,3.11000,1.25341,5.82300,0.67400,0.16407,0.03689,239.85830],
 [7.50000,3.22300,1.23613,5.80700,0.64500,0.23210,0.01561,239.40473],
 [8.00000,3.34000,1.24277,5.79800,0.64100,0.28492,-0.00594,237.69282],
 [8.50000,3.47000,1.22202,5.78800,0.64000,0.30411,-0.02192,236.81471],
 [9.00000,3.61000,1.16328,5.79500,0.64100,0.31732,-0.03163,237.13276],
 [9.50000,3.78000,1.06845,5.85000,0.64500,0.31614,-0.03277,239.20647],
 [10.00000,4.00000,0.95025,5.99000,0.65500,0.32305,-0.02342,243.66572],
 [10.50000,4.26000,0.82032,6.19000,0.66100,0.31893,-0.00460,247.29871],
 [11.00000,4.47000,0.66031,6.42000,0.65900,0.29917,0.02037,252.45871],
 [11.50000,4.55000,0.52943,6.58000,0.65500,0.29932,0.02654,257.69696],
 [12.00000,4.59000,0.38463,6.73000,0.65100,0.29904,0.02420,262.12970],
 [12.50000,4.62000,0.24799,6.88000,0.64300,0.29691,0.01712,265.07364],
 [13.00000,4.66000,0.19255,7.01000,0.63700,0.29561,0.01652,267.96714],
 [13.50000,4.70000,0.19192,7.13000,0.62900,0.29879,0.01908,270.24639],
 [13.87500,4.74000,0.19717,7.19000,0.62900,0.29108,0.01382,273.55928],
 [14.33333,4.78000,0.19900,7.26000,0.64000,0.28400,0.00138,275.10376],
 [15.00000,4.84000,0.19999,7.33000,0.65300,0.26700,-0.00057,276.31009],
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
 const marks=V(-1.115,1.95,5.624)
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

export async function direction(mist){
 await environment('industrial_workshop_foundry',.212,.08,1.47)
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
 bounce.position.set(.96,1.52,-2.84)
 const rim=new T.PointLight(0xfff6e7,29.4,5)
 rim.position.set(1.64,4.72,1.67)
 // The burning gas hits the floor and wall beyond the front door.
 // Direct its spill away from the heavy plate to hold the silhouette.
 const flash=new T.SpotLight(0xff9957,0,14,1.52,.56)
 flash.position.set(.18,1.91,2.22)
 flash.target.position.set(-.24,1.70,4.9)
 scene.add(flash.target)
 scene.add(rake,bounce,rim,flash)
 const post=optics(mist)
 const shutter=new T.PerspectiveCamera()
 const motion=[new T.Matrix4(),new T.Matrix4()]
 let state,focus=1,inspecting=false
 return {target:V(),angle:0,elev:0,distance:1,
  update(cue){
   state=cue
   const {t,gain,variant,pulse,crack,strain}=state
   const rise=ease(.64,1.97,t)
   flash.intensity=gain*pulse*284
   bounce.intensity=variant===1?0:gain*(crack*109+19*strain+242*pulse)
   rake.position.set(-1.05-.17*rise,1.51+.01*rise,4.04+.28*rise)
   rake.intensity=variant===1?0:gain*rise*(3.76+.34*Math.sin(29*t)+.18*Math.cos(19*t))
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
