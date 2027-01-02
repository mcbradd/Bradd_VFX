import {bootContact} from '../../../../principles/salt-circuit.mjs?v=143483916336023'
import {bindSuit} from './suit.js?v=3'
import {interpolate} from './stage.js?v=27010102'

// Local axes use metres, +Y up and -Z forward.
export function walker(stage,contacts) {
  const {T,scene,motion,register}=stage
  const joint=(parent,x=0,y=0,z=0)=>{
    const group=new T.Bone()
    parent.add(group)
    group.position.set(x,y,z)
    return group
  }
  const root=joint(scene),hips=joint(root),body=joint(root),head=joint(body,0,.66)
  const mesh=(parent,name,geo,mat,x=0,y=0,z=0)=>{
    const m=new T.Mesh(geo,mat)
    m.name='surveyor-'+name
    register(m,mat)
    parent.add(m)
    m.position.set(x,y,z)
    return m
  }
  const limbs=[]
  const bones=[hips,body,head]
  hips.position.y=body.position.y=.856
  for(const side of [-1,1]){
    const thigh=joint(hips,side*.088),shin=joint(thigh,0,-.405),shoe=joint(shin,0,-.405)
    const arm=joint(body,side*.178,.412),forearm=joint(arm,0,-.271),hand=joint(forearm,0,-.238)
    limbs.push({side,thigh,shin,shoe,arm,forearm,hand})
    bones.push(thigh,shin,shoe,arm,forearm,hand)
  }
  bindSuit(stage,stage.extras,root,bones)
  const shadowMaterial=new T.MeshBasicMaterial({color:0x563624,transparent:true,opacity:.36,depthWrite:false})
  const falloff=new Uint8Array(64*64*4)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const r=Math.hypot(x-31.5,y-31.5)/32
    falloff[(y*64+x)*4+1]=255*(1-T.MathUtils.smoothstep(r,.32,1))
  }
  const alpha=new T.DataTexture(falloff,64,64)
  alpha.magFilter=T.LinearFilter
  alpha.needsUpdate=true
  stage.retain(alpha)
  shadowMaterial.alphaMap=alpha
  const shadow=mesh(root,'contact',new T.CircleGeometry(1,32),shadowMaterial,.43,.062,0)
  shadow.rotation.x=-Math.PI/2
  shadow.scale.set(.87,.125,1)
  function swing(upper,lower,end,angle,bend){
    upper.rotation.set(angle,0,0)
    lower.rotation.set(bend,0,0)
    end.rotation.set(-angle-bend,0,0)
  }
  const anklePoint=new T.Vector3()
  return frame=>{
    const [,cx,top,bottom,left,right,lo,hi]=interpolate(motion.walker,frame)
    const depth=2060/(bottom+2-stage.surface.cy)
    root.position.set((cx-642.0)*depth/1030,.004,-depth)
    const scale=(bottom+1-top)/1030*depth/1.77
    root.scale.set(.94*scale,scale,scale)
    // The reference shifts onto the right foot before stepping across the
    // left. Track pelvis sway separately from the measured ankle spacing.
    const [,lean,turn]=interpolate([[4,.036,.06],[16,-.052,-.08],[31,-.145,.05],[45,-.024,.19],[52,.027,.27],[65,-.06,.34]],frame)
    const phase=(frame-17)*.114
    const stride=.42*Math.sin(phase),lift=.62*Math.cos(phase)
    const height=.856+.012*stride*stride
    hips.position.set(.014*lift-lean*.25,height,0)
    body.position.copy(hips.position)
    hips.rotation.y=-.093*stride
    body.rotation.set(.035,.097*stride+turn,lean-.028*lift)
    head.rotation.set(-.03,-.075*stride+.08,.015*lift-lean*.46)
    shadow.visible=shadow.material===shadowMaterial
    for(const {side,thigh,shin,shoe,arm,forearm,hand} of limbs){
      const step=side*stride,passing=Math.max(0,side*lift)
      const reach=.21*step
      const ankle=((side<0?left:right)-cx)*depth/1030/scale
      const pass=T.MathUtils.smoothstep(frame,34,49)
      const lateral=T.MathUtils.lerp(ankle,side*(.019+.014*passing)+.029*stride,.96*pass)-side*.088
      const drift=T.MathUtils.clamp(lateral-hips.position.x,-.11,.11)
      const vertical=height-.051-.055*passing
      const bend=2*Math.acos(Math.min(1,Math.hypot(vertical,reach,drift)/.81))
      swing(thigh,shin,shoe,Math.atan2(reach,vertical)+bend*.5,-bend)
      thigh.rotation.z=Math.atan2(drift,vertical)
      shoe.rotation.x+=.13*passing
      shoe.rotation.z=-thigh.rotation.z
      const armSwing=-step*.31
      swing(arm,forearm,hand,armSwing-.075,.26+.11*passing)
      arm.rotation.z=side*.061+T.MathUtils.clamp((((side<0?lo:hi)-cx)*depth/1030/scale-side*.18)*.45,-.09,.09)
      hand.rotation.z=-arm.rotation.z
      // Recalculate from the posed skeleton for every seek, including the
      // lateral weight transfer. The surface shader supplies the ground height.
      shoe.getWorldPosition(anklePoint)
      const shadow=bootContact(anklePoint.x,anklePoint.z,passing,hips.rotation.y,scale)
      contacts[side>0?1:0].set(shadow.x,shadow.z,shadow.opacity)
    }
  }
}
