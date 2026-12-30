import {T} from './common.js'

// Rest space is the same metre-based world as the fixed walls and saddle.
// The shared transforms also drive attached steam sources and hearth light.
export const vesselMatrix=new T.Matrix4(),vesselInverse=new T.Matrix4()
export const frontVent=new T.Vector3(.03,2.36,2.58)
export const flue=new T.Vector3(-.38,5.19,-.49),seamHeight=1.276
const {sin,cos,exp,max}=Math
const smooth=T.MathUtils.smoothstep,axis=new T.Vector3()
export function poseVessel(rig,t,blast,strain){
 const sway=place(rig,t,blast,strain)
 vesselMatrix.copy(rig.matrix)
 vesselInverse.copy(vesselMatrix).invert()
 return sway
}
export function releasePose(age){
 const rest=new T.Object3D()
 place(rest,13.9+age,age,0)
 return rest.matrix
}
// Lateral excursion relative to the two lamp housings. The track has
// a short recoil at 322, a second peak at 327 and a hard pull at 332.
// Smooth through the reversals without sampling previous playback frames.
const recoil=[[314,0],[319,-.035],[322,.21],[324,.08],[327,.29],[329,.115],[330,-.08],[332.46,-.736],[333.6,-.78]]
function rock(frame){
 for(let i=1;i<recoil.length;i++){
  const [a,x]=recoil[i-1],[b,y]=recoil[i]
  if(frame<b)return x+(y-x)*smooth(frame,a,b)
 }
 return recoil.at(-1)[1]
}
function place(rig,t,blast,strain){
 const age=max(0,blast)
 const wind=smooth(t,9.85,13.83)*(1-smooth(age,0,.096))
 const sway=wind*rock(t*24)
 const tremor=wind*(1-smooth(t,13,13.25))*(.0018*sin(t*24)+.0022*cos(t*31))
 const shiver=tremor-.0255543*sway
 // The 24 Hz take holds the lip against the fire for roughly half a second.
 // A time-scaled arc lifts it ~1 m. The upper barrel clears the sill first.
 const u=age/1.125,lift=max(0,4*u*(1-u))
 const release=smooth(age,0,.144)
 const ring=release*sin(22*age)*exp(-4*age)
 const pitch=tremor*.33+.0070545*sway-.022*lift+.016*ring
 const roll=shiver-.037*lift+.018*ring
 rig.rotation.set(pitch,.0095583*sway-.024*release*age,roll)
 rig.position.set(.0225927*sway+.155*age+.027*ring,1.61+1.025*lift+.008*wind*strain,.0049031*sway-.109*age)
 rig.position.sub(axis.set(0,1.61,0).applyQuaternion(rig.quaternion))
 rig.updateMatrix()
 return sway
}

// Flight and two inelastic rebounds in world space. The remaining travel
// is integrated under exponential friction. Use a conservative wall radius
// and the actual rotated support point at the floor.
export function flight(origin,v,clearance,wallRadius){
 const g=9.81
 const impact=Math.sqrt(v.y*v.y+2*g*(origin.y-clearance))
 const hit=(v.y+impact)/g
 const up=.31*impact
 const reflect=(x,lo,hi)=>x<lo?lo+.32*(lo-x):x>hi?hi-.32*(x-hi):x
 return (obj,t)=>{
  const after=max(0,t-hit),travel=Math.min(t,hit)+.68*(1-exp(-6*after))/6
  const s=after-2*up/g
  const y=t<hit?origin.y+t*(v.y-g*t/2):
    clearance+max(0,s<=0?after*(up-g*after/2):s*(.26*up-g*s/2))
  obj.position.set(reflect(origin.x+v.x*travel,-2.766+wallRadius,6.5-wallRadius),y,
    reflect(origin.z+v.z*travel,-3.956+wallRadius,10.46-wallRadius))
  return travel
 }
}
export function contact(obj,profile){
 obj.updateMatrix()
 const m=obj.matrix.elements
 let minY=Infinity
 for(let i=0;i<profile.length;i+=3)
  minY=Math.min(minY,m[1]*profile[i]+m[5]*profile[i+1]+m[9]*profile[i+2])
 obj.position.y=Math.max(obj.position.y,.002-minY)
 m[13]=obj.position.y
}
