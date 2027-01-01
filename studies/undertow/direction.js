import * as T from '../realtime/vendor/three.module.js'
import { keys } from './blocking.js?v=4391753383564294'
import { glide, travel, diverDepth, balanceX, balanceY, dolly } from './track.js?v=4391753383564294'

const channels=keys[0].slice(1).map((_,i)=>glide(keys.map(row=>[row[0],row[i+1]])))
const [yaw,pitch,roll,offset,x,y]=channels
const distance=f=>offset(f)+dolly(f)
const rad=Math.PI/180
export const focal=1180
export const fov=2*Math.atan(360/focal)/rad
export function project(x,y,z,target=new T.Vector3()){
  return target.set((x-640)*z/focal,(360-y)*z/focal,-z)
}
export function balance(f,target=new T.Vector3()){
  return target.set(balanceX(f),balanceY(f),-diverDepth(f))
}
export function placeCreature(root,f){
  root.position.set(x(f),y(f),-distance(f))
  root.rotation.set(rad*pitch(f),rad*yaw(f),rad*roll(f),'ZXY')
  root.updateMatrix()
}
export function placeDiver(diver,f){
  balance(f,diver.root.position)
  diver.root.position.sub(diver.anchors.balance)
  diver.root.updateMatrix()
}
export function stagePose(cast,f,lampX=0,lampY=0){
  const {creature,diver,habitat}=cast
  if(creature){
    creature.pose(f)
    placeCreature(creature.root,f)
  }
  if(diver){
    diver.pose(f,lampX,lampY)
    placeDiver(diver,f)
  }
  if(habitat){
    habitat.pose(f,travel(f))
    habitat.root.position.z=-dolly(f)
    for(const p of Object.values(habitat.anchors))if(p.isVector3)p.z+=habitat.root.position.z
  }
}
export function anchors(cast,out={}){
  for(const actor of [cast.creature,cast.diver]){
    if(!actor)continue
    for(const key in actor.anchors){
      const v=actor.anchors[key]
      if(!v.isVector3)continue
      const p=out[key]??=new T.Vector3()
      p.copy(v).applyMatrix4(actor.root.matrix)
    }
  }
  return out
}

// Inspect from a true orbit. Move out at steep angles to show the membrane
// roots and the swimmer instead of intersecting the near wing.
const follow=new T.Quaternion(),delta=new T.Quaternion(),rest=new T.Matrix4(),origin=new T.Vector3()
const pivot=new T.Vector3(),up=new T.Vector3(0,1,0),arm=new T.Vector3(),side=new T.Vector3()
export function frameCamera(camera,f,aspect,controls={}){
  const {yaw:az=0,pitch:el=0,amount=.65,shot=-1}=controls
  const angle=az, tilt=T.MathUtils.clamp(el,-1.28,1.28)
  const orbit=Math.hypot(Math.sin(angle*.5),Math.sin(tilt*.5))
  const zoom=T.MathUtils.smoothstep(orbit,0,.94)
  // The swimming tail travels nearly 100 m from the eye plane. Back out of
  // its swept volume and bank gently above it when inspecting from behind.
  const wide=T.MathUtils.smoothstep(orbit,.045,.59)
  const rear=T.MathUtils.smoothstep(Math.abs(Math.sin(angle*.5)),.51,.98)
  const panel=shot<0?1-T.MathUtils.smoothstep(aspect,.64,1.24):0
  const baseFov=2*Math.atan((360/focal)*Math.max(1,(shot<0?1.12+.375*panel:16/9)/aspect))/rad
  camera.fov=baseFov+zoom*9
  camera.aspect=aspect
  camera.near=.05;camera.far=410
  pivot.set(x(f)*.65,y(f)*.6-1.7,-distance(f))
  arm.copy(pivot).negate()
  side.crossVectors(up,arm).normalize()
  const elevation=tilt+.204*rear*Math.max(0,1-(tilt/1.28)**2)
  arm.applyAxisAngle(side,-elevation).applyAxisAngle(up,-angle)
  const radius=arm.length()+zoom*8
  const reach=T.MathUtils.lerp(radius,113,wide)
  arm.setLength(reach+(shot<0?(.65-amount)*(4.2+8*wide):0))
  camera.position.copy(pivot).add(arm)
  // Stay below the trough of the free surface throughout inspection.
  if(camera.position.y>25){
    camera.position.y=25+6*Math.tanh((camera.position.y-25)/6)
    const radius=arm.length(),dy=camera.position.y-pivot.y
    const m=Math.sqrt(Math.max(0,radius*radius-dy*dy))/Math.max(.001,Math.hypot(arm.x,arm.z))
    camera.position.x=pivot.x+arm.x*m
    camera.position.z=pivot.z+arm.z*m
  }
  camera.lookAt(pivot)
  if(orbit<1){
    const correction=(1-T.MathUtils.smoothstep(orbit,0,.65))
    follow.setFromRotationMatrix(rest.lookAt(origin,pivot,up)).invert()
    camera.quaternion.multiply(delta.identity().slerp(follow,correction))
  }
  camera.updateProjectionMatrix()
  if(panel>0){
    // Off-centre viewing frustum. Leave the lower strip clear of the live controls.
    camera.projectionMatrix.elements[9]-=.42*panel
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  camera.updateMatrixWorld()
}
