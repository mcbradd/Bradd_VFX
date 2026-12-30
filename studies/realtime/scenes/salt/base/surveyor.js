import {bindSuit} from './suit.js?v=2'
import {interpolate} from './stage.js?v=2'

// Local axes use metres, +Y up and -Z forward.
export function walker(stage) {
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
  const shadow=mesh(root,'contact',new T.CircleGeometry(1,32),shadowMaterial,.27,.05,0)
  shadow.rotation.x=-Math.PI/2
  shadow.scale.set(.58,.108,1)
  function swing(upper,lower,end,angle,bend){
    upper.rotation.set(angle,0,0)
    lower.rotation.set(bend,0,0)
    end.rotation.set(-angle-bend,0,0)
  }
  return frame=>{
    const [,cx,top,bottom,left,right,lo,hi]=interpolate(motion.walker,frame)
    const depth=2060/(bottom+2-stage.surface.cy)
    root.position.set((cx-639.5)*depth/1030,.004,-depth)
    const scale=(bottom+1-top)/1030*depth/1.77
    root.scale.setScalar(scale)
    const phase=(frame-16)*.128
    const stride=Math.sin(phase),lift=Math.cos(phase)
    const height=.856+.012*stride*stride
    hips.position.set(.014*lift,height,0)
    body.position.copy(hips.position)
    hips.rotation.y=-.093*stride
    body.rotation.set(.035,.097*stride,-.028*lift)
    head.rotation.set(-.03,-.075*stride+.08,.015*lift)
    shadow.visible=shadow.material===shadowMaterial
    for(const {side,thigh,shin,shoe,arm,forearm,hand} of limbs){
      const step=side*stride,passing=Math.max(0,side*lift)
      const reach=.15*step
      const lateral=((side<0?left:right)-cx)*depth/1030/scale-side*.088
      const drift=T.MathUtils.clamp(lateral,-.115,.115)
      const vertical=height-.066-.058*passing
      const bend=2*Math.acos(Math.min(1,Math.hypot(vertical,reach,drift)/.81))
      swing(thigh,shin,shoe,Math.atan2(reach,vertical)+bend*.5,-bend)
      thigh.rotation.z=Math.atan2(drift,vertical)
      shoe.rotation.x+=.13*passing
      shoe.rotation.z=-thigh.rotation.z
      const armSwing=-step*.28
      swing(arm,forearm,hand,armSwing-.075,.26+.11*passing)
      arm.rotation.z=side*.041+T.MathUtils.clamp((((side<0?lo:hi)-cx)*depth/1030/scale-side*.18)*.45,-.09,.09)
      hand.rotation.z=-arm.rotation.z
    }
  }
}
