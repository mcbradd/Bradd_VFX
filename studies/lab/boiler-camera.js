import {T,V,scene,key,environment} from './common.js'
import {optics} from './boiler-post.js?v=8'
import {failure} from './boiler-cues.js?v=8'

// Seconds, camera in metres, yaw/pitch/roll in radians, focal length in pixels
// at a 354 px gate. Fit to instrument centres, their projected ellipses,
// the two lamp housings, furnace and drum with a rail acceleration penalty.
const rail=[
 [0.0000,-0.3530,1.8766,5.6804,1.0755,0.0191,-0.0006,214.6865],
 [1.5000,-0.2989,1.8927,5.7174,1.0303,-0.0065,0.0048,212.7033],
 [2.0000,-0.2270,1.9121,5.7521,0.9721,-0.0325,0.0093,209.8226],
 [2.5000,-0.1217,1.9344,5.7823,0.8883,-0.0608,0.0097,205.5668],
 [3.0000,0.0488,1.9477,5.8297,0.7984,-0.0856,0.0094,201.0777],
 [3.5000,0.3198,1.9431,5.8506,0.7361,-0.0787,0.0179,202.3845],
 [4.0000,0.7031,1.8996,5.8808,0.6913,-0.0583,0.0192,204.9736],
 [4.5000,1.1341,1.8284,5.8822,0.6750,-0.0323,0.0143,213.7324],
 [5.0000,1.5566,1.7389,5.8764,0.6849,-0.0094,0.0099,225.3531],
 [5.5000,1.9394,1.6415,5.8663,0.6790,0.0129,0.0059,236.0940],
 [6.0000,2.2464,1.5409,5.8648,0.6669,0.0363,0.0021,245.8249],
 [6.5000,2.4767,1.4397,5.8808,0.6569,0.0676,-0.0007,253.8376],
 [7.0000,2.6616,1.3389,5.9034,0.6331,0.1121,-0.0021,260.0111],
 [7.5000,2.8114,1.2395,5.9399,0.6131,0.1686,-0.0030,264.4535],
 [8.0000,2.9354,1.1403,5.9932,0.6030,0.2241,-0.0043,267.5532],
 [8.5000,3.0502,1.0449,6.0603,0.5951,0.2792,-0.0061,269.8190],
 [9.0000,3.1655,0.9540,6.1393,0.5859,0.3254,-0.0078,271.7252],
 [9.5000,3.2834,0.8666,6.2328,0.5793,0.3539,-0.0090,273.3814],
 [10.0000,3.4063,0.7817,6.3444,0.5754,0.3649,-0.0093,274.5155],
 [10.5000,3.5355,0.6995,6.4753,0.5725,0.3635,-0.0074,275.4091],
 [11.0000,3.6700,0.6201,6.6274,0.5704,0.3549,-0.0018,275.9750],
 [11.5000,3.8063,0.5431,6.8004,0.5716,0.3374,0.0075,276.0223],
 [12.0000,3.9452,0.4729,6.9826,0.5679,0.3167,0.0147,277.0097],
 [12.5000,4.0838,0.4088,7.1749,0.5655,0.2944,0.0196,278.0489],
 [13.0000,4.2195,0.3499,7.3722,0.5630,0.2727,0.0242,279.6543],
 [13.5000,4.3503,0.2950,7.5721,0.5628,0.2528,0.0298,281.8630],
 [14.0000,4.4793,0.2463,7.7699,0.5612,0.2413,0.0330,285.2861],
 [15.0000,4.6074,0.1993,7.9679,0.5610,0.2297,0.0355,288.9915],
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
 // Round the firebox to reveal the full flank on the retreat.
 const arc=.116*ease(3.42,6.22,time)
 const s=Math.sin(arc),c=Math.cos(arc)
 const dx=x*c+(z-2.3)*s
 z=2.3+(z-2.3)*c-x*s
 x=dx
 yaw+=arc
 f*=1-.052*ease(3.4,5.95,time)*(1-ease(7.13,9.18,time))
 // Let the far rim clear the frame and hold the gauges on the left as the
 // floor approaches. The retreat has a small translation on the bass hit.
 const settle=ease(4.2,7.2,time)
 f*=1-.063*settle
 pitch-=.029*settle
 yaw-=.017*settle
 const age=blast>=0?Math.max(0,time-failure):0
 const impact=ease(.008,.104,age)*Math.exp(-2.95*Math.max(0,age-.12))
 z+=.102*impact
 y+=.017*impact*Math.sin(32*age)
 const aim=V(0,0,-1).applyEuler(new T.Euler(pitch,yaw,0,'YXZ'))
 const eye=V(x,y,z)
 // Move the focus plane along the optical axis, independently of the pan.
 const marks=V(-1.129,1.95,5.59)
 marks.z-=.45*(ease(1.38,2.35,time)+ease(2.26,3.22,time))
 marks.lerp(V(-.37,2.27,2.74),ease(2.83,3.97,time))
 marks.lerp(V(0,1.13,2.23),ease(3.97,5.07,time))
 marks.lerp(V(0,3.4,.73),ease(6.64,8.62,time))
 marks.lerp(V(1.31,1.55,.25),ease(9.62,12.7,time))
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
 const impulse=.021*impact*(.76+.44*low)
 camera.rotateZ(roll+impulse*Math.sin(48*age)+rumble*Math.sin(time*33))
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
 const rake=new T.PointLight(0xff872e,0,2.66)
 const bounce=new T.PointLight(0xff9247,0,5.8)
 bounce.position.set(.93,1.28,-2.84)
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
   flash.intensity=gain*pulse*565
   bounce.intensity=variant===1?0:gain*(crack*109+19*strain+242*pulse)
   rake.position.set(-1.05-.17*rise,1.51+.01*rise,4.04+.28*rise)
   rake.intensity=variant===1?0:gain*rise*(4.8+.34*Math.sin(29*t)+.18*Math.cos(19*t))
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
