import {motionSound} from './salt/foley.js?v=1'
// Shot ownership follows the edit. All resources must be available before the
// player compiles the six scenes or begins its audio-clocked playback.
import {trackingLens} from './salt/tracking-lens.js'
import {createShot as station} from './salt/station.js?v=154289415628192'
import {createShot as pilot} from './salt/pilot.js?v=27010102'
import {createShot as studio} from './salt/studio.js?v=27010101'
import {createShot as burst} from './salt/burst.js?v=27010101'
import {createShot as rover} from './salt/rover.js?v=104551700048572'
import {createShot as pursuit} from './salt/pursuit.js?v=56507139842432'

export async function createFilm(context) {
  const {renderer,THREE} = context
  const viewport=new THREE.Vector4(),scissor=new THREE.Vector4(),clear=new THREE.Color()
  const compare=new THREE.Vector4(),color=new THREE.Color()
  // The player applies the viewer's orbit after update(). Lift its radial vector
  // before any depth, reflection or beauty pass, keeping the same azimuth,
  // radius and off-axis framing. A soft stop eases the last half metre.
  const ray=new THREE.Vector3(),raised=new THREE.Vector3(),lift=new THREE.Quaternion()
  function clearGround({camera,orbitTarget,eyeFloor}) {
    if (eyeFloor===undefined || camera.position.y>=eyeFloor+.5) return
    const gap=camera.position.y-eyeFloor
    const y=eyeFloor+.5*Math.exp(2*gap-1)-orbitTarget.y
    const radius=ray.subVectors(camera.position,orbitTarget).length()
    raised.set(ray.x,0,ray.z).setLength(Math.sqrt(radius*radius-y*y))
    raised.y=y
    camera.position.copy(orbitTarget).add(raised)
    lift.setFromUnitVectors(ray.normalize(),raised.normalize())
    camera.quaternion.premultiply(lift)
    camera.updateMatrixWorld()
  }
  // Both vehicle shots share only immutable geometry during this film.
  const rally={disposed:new WeakSet()}
  const results = await Promise.allSettled([station,pilot,studio,burst,rover,pursuit].map(async create => {
    const shot = await create({...context,rally})
    try {
      await shot.ready
      return shot
    } catch (error) {
      shot.dispose()
      throw error
    }
  }))
  delete rally.template
  const shots = results.filter(row => row.status === 'fulfilled').map(row => row.value)
  const failed = results.find(row => row.status === 'rejected')
  if (failed) {
    for (const shot of shots) shot.dispose()
    throw failed.reason
  }
  const lens = trackingLens(THREE, renderer)
  let current = shots[0]
  return {
    handlesIntensity:true,
    foley:motionSound(),
    get camera() { return current.camera },
    get scene() { return current.scene },
    get orbitTarget() { return current.orbitTarget },
    update(pose) {
      if (!shots[pose.shot]) throw new RangeError('Unknown Salt Circuit shot ' + pose.shot)
      current = shots[pose.shot]
      const frame=pose.presentationFrame??pose.frame
      const localFrame=pose.localFrame+(frame-pose.frame)
      current.update({...pose,frame,localFrame,time:frame/24,localTime:localFrame/24,intensity:pose.intensity??1})
    },
    compileBeauty() {
      const {scene,camera}=current
      renderer.compile(scene,camera)
      // The brine reflector needs linear variants as well as canvas ones.
      let mirror
      scene.traverseVisible(object=>{if(object.isReflector)mirror=object})
      if(!mirror)return
      const previous=renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(mirror.getRenderTarget())
        renderer.compile(scene,camera)
      } finally { renderer.setRenderTarget(previous) }
    },
    render(pose) {
      clearGround(current)
      if (!current.render) { renderer.render(current.scene,current.camera); return }
      const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
      renderer.getViewport(viewport);renderer.getScissor(scissor);renderer.getClearColor(clear)
      const test=renderer.getScissorTest(),alpha=renderer.getClearAlpha(),auto=renderer.autoClear
      const xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate
      try {
        current.render(pose)
        if (current === shots[4] && pose.pass === 'final' && !target) lens.expose(current)
      }
      finally {
        if(renderer.getRenderTarget()!==target || renderer.getActiveCubeFace()!==face || renderer.getActiveMipmapLevel()!==mip)
          renderer.setRenderTarget(target,face,mip)
        if(!renderer.getViewport(compare).equals(viewport)) renderer.setViewport(viewport)
        if(!renderer.getScissor(compare).equals(scissor)) renderer.setScissor(scissor)
        if(renderer.getScissorTest()!==test) renderer.setScissorTest(test)
        if(renderer.getClearAlpha()!==alpha || !renderer.getClearColor(color).equals(clear)) renderer.setClearColor(clear,alpha)
        renderer.autoClear=auto;renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows
      }
    },
    dispose() { lens.dispose(); for (const shot of shots) shot.dispose() }
  }
}
