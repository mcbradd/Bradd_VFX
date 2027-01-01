// Reusable optical stage. One externally owned WebGL2 context, one camera
// and one pose for both sides of the gallery comparison.
import * as T from '../realtime/vendor/three.module.js'
import { vegetationLens } from './clear-water.js?v=27010128'
import { createWaterFields } from './water-fields.js?v=27010128'
import { createLights } from './lights.js?v=27010128'
import { createOptics } from './optics.js?v=27010128'
import { surfaceMaterial, attachMaterials } from './reflection.js?v=27010128'
import { travel, periodFrame } from './track.js?v=27010128'
import { stagePose, anchors, frameCamera } from './direction.js?v=27010128'

import { prefetchPoses } from './pose-stream.js?v=27010128'

const val=value=>({value})
const v3=()=>val(new T.Vector3())
export async function createOcean(gl,cast,bundles,rig={},sea){
  sea??=await createWaterFields()
  const renderer=new T.WebGLRenderer({canvas:gl.canvas,context:gl,alpha:false,antialias:false})
  renderer.autoClear=false
  renderer.info.autoReset=false
  renderer.setClearColor(0x000000,1)
  const scene=new T.Scene(),veil=new T.Scene()
  // draw() updates the posed tree once before the light and camera passes.
  scene.matrixWorldAutoUpdate=false
  const camera=new T.PerspectiveCamera(34,1,.05,410)
  const U={...sea.uniforms,uNearFar:val(new T.Vector2()),uSize:val(new T.Vector2()),
    uPulseFrame:val(0),uOrbitL:v3(),uOrbitR:v3(),uEnergy:val(.65),uMode:val(0),uSplit:val(.5),uIsolate:val(0),uInverse:val(new T.Matrix4()),
    uEye:val(camera.position),uLamp:v3(),uAxis:v3(),uRing:v3(),uTap:v3(),uSwimmer:v3(),uFlash:val(0),uLampGain:val(1),
    uPhotophores:val(1),uTissue:val(1),uBeam:val(1),uCaustic:val(1),uInterception:val(1),uShafts:val(1),uBloom:val(1),uFocus:val(1)}
  const optics=createOptics(renderer,U),lights=createLights(renderer,U,cast.habitat?.cull)
  U.uOpaque=U.uBase
  sea.surface.material=surfaceMaterial(sea.uniforms)
  const parts=[]
  for(const name of Object.keys(cast)){
    scene.add(cast[name].root)
    attachMaterials(cast[name],bundles[name],name==='diver'?{...U,uPhotophores:U.uBeam,uReturn:U.uPhotophores}:U,lights,parts)
  }
  const {fx,history,lightEffects}=rig
  const layout={},driver={history,sample:()=>layout}
  let particles
  if(fx){
    veil.add(fx.root)
    particles=lightEffects(fx,U)
  }
  scene.add(sea.root)
  const key=new T.DirectionalLight(0xfff9ed,2.35),edge=new T.DirectionalLight(0xcdeeff,1.3)
  key.position.set(4,8,5);edge.position.set(-4,2,-6)
  scene.add(new T.HemisphereLight(0xeaf6ff,0x5c6a73,1.55),key,edge)
  const wire=new T.MeshBasicMaterial({color:0x459698,wireframe:true,side:T.DoubleSide})
  const dark=new T.MeshBasicMaterial({color:0x0e2532,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
  const center=new T.Vector3(0,0,-60),pulse=new T.Vector3()
  const lens=vegetationLens()
  for(const p of parts){
    const leaf=p.o.name.startsWith("H")
    if(leaf){p.lit=lens(p.lit);p.clay=lens(p.clay)}
    p.wire=leaf?lens(wire):wire
    p.dark=leaf?lens(dark):dark
  }
  function change(which){
    for(const p of parts)p.o.material=p[which]
  }
  let stream
  function initStream(){
    if(stream===undefined&&cast.creature&&cast.habitat)stream=prefetchPoses(cast)??null
  }
  draw.preparePose=t=>{
    initStream()
    return stream?.prepare(periodFrame(t))
  }
  function draw(t,x=0,y=0,mode=0,energy=.65,controls={},capture=null){
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
    if(!w||!h)return
    // The transport seeks in exact exposures, including the repeated endpoint.
    const time=controls.shot>=0?Math.floor(t*24+1e-5)%360:periodFrame(t)
    // A centered shutter may straddle the loop in the offline film capture.
    const f=controls.shutter?(360+time+controls.shutter)%360:time
    const {split=.5,steering=.5,tap}=controls
    const study=mode===1||mode===3||mode===4,plain=mode===1||mode===4
    renderer.resetState()
    renderer.info.reset()
    renderer.setClearColor(0x000000,1)
    optics.size(w,h)
    U.uPulseFrame.value=f
    U.uEnergy.value=energy
    U.uMode.value=mode;U.uSplit.value=split;U.uIsolate.value=+(mode===2)
    const run=!!controls.streamPoses&&controls.shot>=0&&Number.isInteger(f)&&f>=0&&f<360
    if(run)initStream()
    stream?.(controls.shot<0&&controls.streamPoses?'free':run)
    stagePose(cast,f,controls.shot>=0?0:x,controls.shot>=0?0:y)
    rig.update?.(f,cast,controls,x,y)
    anchors(cast,layout)
    if(cast.creature){
      center.copy(cast.creature.root.position)
      U.uOrbitL.value.copy(layout.eyeL)
      U.uOrbitR.value.copy(layout.eyeR)
    }
    if(layout.torch){
      U.uLamp.value.copy(layout.torch)
      U.uAxis.value.subVectors(layout.aim,layout.torch).normalize()
      U.uSwimmer.value.copy(layout.head)
    }
    sea.pose(f,travel(f),(steering-.5)*3.34)
    frameCamera(camera,f,w/h,controls)
    U.uInverse.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    U.uNearFar.value.set(camera.near,camera.far)
    U.uFlash.value=0
    if(tap&&controls.shot<0){
      const age=(t-tap.time+15)%15
      if(age<2.75){
        pulse.set(2*tap.x-1,2*tap.y-1,.5).unproject(camera).sub(camera.position).normalize()
        U.uRing.value.copy(camera.position).addScaledVector(pulse,camera.position.distanceTo(center)-8.)
        U.uTap.value.set(tap.x,tap.y,age)
        U.uFlash.value=.76*Math.exp(-age*1.42)
      }
    }
    scene.updateMatrixWorld()
    sea.root.visible=false
    if(study){
      renderer.setClearColor(mode===4?0x010203:0x02070a)
      cast.habitat?.cull?.(camera)
      optics.diagnostic()
      if(mode===4){
        change('dark');renderer.render(scene,camera);change('wire')
      }else change('clay')
      renderer.render(scene,camera)
      renderer.setClearColor(0x000000,1)
    }
    if(!plain){
      change('block')
      lights.render(scene,center)
      sea.root.visible=true
      cast.habitat?.cull?.(camera)
      change('lit')
      optics.target(optics.base)
      renderer.render(scene,camera)
      optics.scatter()
      if(fx&&veil.visible){
        fx.pose(f,driver)
        if(controls.shot<0)fx.lamp.pose(layout,driver)
        particles?.pose?.(f)
        renderer.render(veil,camera)
      }
    }
    optics.finish(plain,capture)
    renderer.resetState()
  }
  // Compile during loading. A delayed selection may be superseded by a
  // different study, so never touch the shared canvas during preparation.
  async function prepare(){
    const holder=new T.WebGLRenderTarget(24,16,{depthBuffer:false})
    renderer.resetState()
    try{
      renderer.setRenderTarget(optics.base)
      const programs=[renderer.compileAsync(scene,camera)]
      if(fx)programs.push(renderer.compileAsync(veil,camera))
      renderer.setRenderTarget(null)
      renderer.resetState()
      await Promise.all(programs)
      if(gl.isContextLost())throw Error('WebGL context lost during loading')
      draw(72/24,0,0,0,.65,{shot:3},holder)
      draw(0,0,0,0,.65,{shot:0},holder)
      renderer.setRenderTarget(null)
      renderer.resetState()
    }finally{holder.dispose()}
    const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(fence){
      gl.flush()
      const until=performance.now()+1750
      try{
        while(performance.now()<until&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)
          await new Promise(resolve=>setTimeout(resolve,12))
      }finally{gl.deleteSync(fence)}
    }
  }
  return {draw,prepare,uniforms:U,camera,renderer,sea,scene,veil,parts,cast,layout,lights,optics}
}
