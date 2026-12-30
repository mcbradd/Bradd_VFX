import {T,V,scene,key} from './common.js'
import {optics} from './boiler-post.js?v=pressure10n'
import {frontVent} from './boiler-motion.js?v=pressure10n'
import {failure} from './boiler-cues.js?v=8'

// Seconds, camera in metres, yaw/pitch/roll in radians, focal length in pixels
// at a 354 px gate. Fit to instrument centres, their projected ellipses,
// the two lamp housings, furnace and drum with a rail acceleration penalty.
const rail=[
 [0.00000,-0.09324,2.09198,5.81267,1.10713,-0.04161,0.00969,240.35720],
 [0.33333,-0.06613,2.08702,5.82088,1.10842,-0.03458,0.00395,243.30397],
 [0.66667,-0.05999,2.09105,5.82189,1.10949,-0.03888,0.01104,243.83979],
 [1.00000,-0.01730,2.08714,5.82113,1.11540,-0.03855,0.00626,244.68906],
 [1.33333,0.00093,2.09073,5.82717,1.10446,-0.04397,0.00971,239.03309],
 [1.66667,0.05065,2.09430,5.84609,1.07868,-0.04812,0.01185,236.67495],
 [2.00000,0.13728,2.10173,5.84118,1.06563,-0.05275,0.02129,233.79682],
 [2.33333,0.24185,2.12291,5.87111,1.01859,-0.06512,0.02999,234.52589],
 [2.50000,0.27479,2.13525,5.87980,0.98826,-0.07404,0.03665,231.58682],
 [3.00000,0.38985,2.17752,5.97877,0.84578,-0.09817,0.03262,228.06636],
 [3.50000,0.70467,2.17449,5.96054,0.78962,-0.11764,0.00061,214.45501],
 [4.00000,1.06660,2.14253,5.90181,0.76177,-0.11012,-0.01450,213.87407],
 [4.50000,1.51917,2.11974,5.93130,0.72794,-0.09582,-0.02151,223.47232],
 [5.00000,2.00175,2.05286,5.95771,0.72801,-0.07762,-0.01288,237.13997],
 [5.50000,2.45706,1.91887,5.95225,0.73655,-0.05217,0.00161,250.49412],
 [6.00000,2.82517,1.77325,5.94264,0.73401,-0.01361,0.01591,256.18463],
 [6.50000,3.02718,1.60774,5.88715,0.72050,0.02939,0.01043,254.30631],
 [7.00000,3.13287,1.45857,5.76456,0.70496,0.08730,-0.00043,256.55986],
 [7.50000,3.30140,1.35238,5.68728,0.69869,0.13862,-0.00339,258.44536],
 [8.00000,3.43426,1.32945,5.65026,0.69698,0.18733,-0.01291,261.13397],
 [8.50000,3.66091,1.29166,5.59346,0.70698,0.23395,-0.01303,262.73370],
 [9.00000,3.90780,1.21874,5.68756,0.71797,0.27339,-0.01517,269.72296],
 [9.50000,4.21486,1.08982,5.89898,0.71778,0.29602,-0.01814,281.04006],
 [10.00000,4.61917,0.90180,6.24843,0.72157,0.30882,-0.02409,290.53461],
 [10.50000,5.02712,0.67140,6.62769,0.71205,0.31600,-0.02541,294.52371],
 [11.00000,5.15618,0.46862,6.85953,0.70023,0.31826,-0.00750,300.41173],
 [11.50000,5.12868,0.36323,6.98702,0.68140,0.31223,0.00148,301.33417],
 [12.00000,5.10342,0.30630,7.08996,0.67241,0.29819,-0.00570,298.01813],
 [12.50000,5.07531,0.29557,7.18215,0.66053,0.27804,-0.00377,293.45484],
 [13.00000,5.07063,0.29421,7.27701,0.64962,0.26121,0.01069,292.85580],
 [13.50000,5.04840,0.29158,7.37508,0.63578,0.24176,0.01573,290.53808],
 [13.87500,5.04380,0.28290,7.45515,0.63458,0.23710,0.01372,291.66296],
 [14.33333,5.09475,0.26128,7.52230,0.65220,0.23713,0.01399,292.43487],
 [15.00000,5.09582,0.23257,7.58370,0.65229,0.23608,0.01390,286.10540],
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
 // Ease into the second case before the camera leaves the panel.
 // Focal lengths use the same 354-pixel gate as the rail samples.
 const turn=ease(1.14,1.595,time)*(1-ease(1.595,2.24,time))
 const departure=ease(2.08,3.276,time)*(1-ease(3.276,4.96,time))
 x+=.0041*turn-.0134*departure
 z+=.0007*turn+.0018*departure
 pitch+=.0032*departure-.0006*turn
 yaw+=.001*departure
 f+=2.0461*departure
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

export function direction(mist,prepared){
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
 const {render:post,warmOptics}=prepared??optics(mist)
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
