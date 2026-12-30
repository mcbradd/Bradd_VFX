import {T,V,scene,key} from './common.js'
import {optics} from './boiler-post.js?v=pressure4'
import {frontVent} from './boiler-motion.js?v=pressure4'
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
 [2.33333,-0.16906,1.95901,5.85075,0.87364,-0.07814,0.02675,198.55631],
 [2.50000,-0.11721,1.96324,5.87391,0.83293,-0.08795,0.02827,195.55512],
 [3.00000,0.24414,1.98233,5.82519,0.82645,-0.08398,0.01612,190.55359],
 [3.50000,0.62032,1.94502,5.72893,0.82704,-0.07754,0.00925,185.36674],
 [4.00000,1.07072,1.92870,5.58170,0.84926,-0.07699,0.01256,187.59891],
 [4.50000,1.56614,1.92921,5.59835,0.83272,-0.06855,0.00978,203.17689],
 [5.00000,1.99206,1.86783,5.69840,0.79101,-0.04435,0.00842,219.24155],
 [5.50000,2.31376,1.72301,5.74888,0.75278,-0.00727,0.00658,226.84138],
 [6.00000,2.52328,1.54246,5.74119,0.72154,0.04554,0.00982,233.47700],
 [6.50000,2.69024,1.39502,5.71203,0.69886,0.08460,0.03117,238.73129],
 [7.00000,2.85408,1.25091,5.72013,0.66300,0.13268,0.03020,242.50650],
 [7.50000,3.02244,1.19533,5.74129,0.64273,0.18973,0.01242,244.15521],
 [8.00000,3.24716,1.19978,5.76512,0.64345,0.25356,-0.00729,240.66727],
 [8.50000,3.47000,1.22202,5.78800,0.64000,0.30411,-0.02192,236.81471],
 [9.00000,3.61000,1.16328,5.80500,0.64100,0.32032,-0.03163,237.13276],
 [9.50000,3.77500,1.05345,5.88000,0.64580,0.32584,-0.03527,238.15647],
 [10.00000,3.99150,0.92475,6.03300,0.65636,0.34004,-0.02767,241.88072],
 [10.50000,4.24850,0.78582,6.23700,0.66284,0.34174,-0.01035,244.88371],
 [11.00000,4.45300,0.60931,6.45600,0.66172,0.32615,0.01187,248.88871],
 [11.50000,4.52750,0.46193,6.60500,0.65660,0.32947,0.01929,254.09696],
 [12.00000,4.56600,0.31263,6.73200,0.65284,0.32960,0.02020,259.71470],
 [12.50000,4.61400,0.21499,6.89900,0.64376,0.31125,0.02862,266.13864],
 [13.00000,4.67432,0.22743,7.03561,0.63826,0.28035,0.04323,271.61142],
 [13.50000,4.72278,0.24898,7.16303,0.63175,0.27041,0.04976,274.35506],
 [13.87500,4.75081,0.22780,7.22231,0.63343,0.26591,0.05378,277.11665],
 [14.33333,4.77944,0.19590,7.29290,0.64545,0.26530,0.04318,277.60187],
 [15.00000,4.79520,0.14044,7.35304,0.65829,0.26068,0.02717,273.96308],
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
   const glint=ease(.047,.174,t)*(1-ease(.219,.428,t))
   flash.intensity=gain*pulse*284
   bounce.intensity=variant===1?0:gain*(crack*88+15*strain+232*pulse)
   rake.position.set(-1.05-.17*rise,1.51+.01*rise,4.04+.28*rise)
   rake.color.setHex(glint ? 0xffeedc : 0xff993f)
   if(glint)rake.position.set(-.64,2.48,5.65)
   rake.intensity=variant===1?0:gain*(.356*glint+rise*(3.76+.34*Math.sin(29*t)+.18*Math.cos(19*t)))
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
