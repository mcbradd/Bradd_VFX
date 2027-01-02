import {framing} from '../../principles/still-water.mjs?v=42655044620201'
import {movingCast} from './ink/animals.js?v=44788450295560'
import {finish,lakeDepth,pitch} from './ink/carving.js?v=79309111824797'
import {landscape} from './ink/landscape.js?v=215478563762754'
import {crests,lake,margin,mist} from './ink/water.js?v=6000464692223'

async function measurements(assetURL,signal) {
  const response=await fetch(assetURL('data/still-water/measurements.json'),{signal})
  if(!response.ok) throw Error('Still Water motion data unavailable')
  return response.json()
}
function validBatch(b) {
  const n=b?.kind?.length
  return n>0 && n<=65535 && b.kind instanceof Uint8Array &&
    b.position instanceof Float32Array && b.position.length===3*n &&
    b.normal instanceof Float32Array && b.normal.length===3*n &&
    b.rim instanceof Float32Array && b.rim.length===n &&
    b.color instanceof Uint8Array && b.color.length===3*n &&
    b.index instanceof Uint16Array && b.index.length>0 && b.index.length%3===0
}
export async function createFilm({THREE:T,renderer,assetURL,signal}) {
  const task=globalThis.inkOpening
  let measured,batches
  if(task) {
    globalThis.inkOpening=null
    signal?.addEventListener('abort',task.abort,{once:true})
    try {
      if(signal?.aborted)task.abort()
      measured=await task.measured
      const result=await task.ready
      if(result?.format===1 && Array.isArray(result.batches) && result.batches.length &&
          result.batches.every(validBatch))batches=result.batches
    } finally {
      signal?.removeEventListener('abort',task.abort)
    }
    signal?.throwIfAborted()
  }
  measured??=await measurements(assetURL,signal)
  measured.eye=Object.entries(measured.tracks).filter(([n])=>Number(n)<80).map(([n,v])=>[Number(n),...v])
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-480,480,272,-272,.1,11000)
  scene.background=new T.Color(0xf3eddf)
  const basis=new T.Group()
  basis.rotation.x=-pitch;scene.add(basis)
  const surface=finish(T), land=landscape(T,measured.branches,measured.sedges,measured.roof,surface,batches), fog=mist(T)
  const motion=movingCast(T,measured)
  const cast=new T.Mesh(motion.at(0,0),surface), water=lake(T), border=margin(T)
  const waveSets=[]
  function wavesFor(shot) {
    if(!waveSets[shot]){
      const waves=crests(T,measured.waves[shot],shot)
      waveSets[shot]=waves
      basis.add(waves.mesh)
      // Keep crest meshes before the landscape in traversal order.
      basis.children.unshift(basis.children.pop())
    }
    return waveSets[shot]
  }
  wavesFor(0)
  basis.add(land,fog,cast);scene.add(water)
  const orbitTarget=new T.Vector3()
  let mode='final'
  function update({frame:index,presentationFrame:frame=index,shot,light,pass,intensity=1}) {
    const time=frame/16
    const {zoom,tx,ty}=framing[shot]
    const ox=(480-tx)/zoom-480, oy=272-(272-ty)/zoom
    const forward=new T.Vector3(0,Math.sin(pitch),Math.cos(pitch))
    camera.position.set(ox,oy*Math.cos(pitch),-oy*Math.sin(pitch)).addScaledVector(forward,4200)
    camera.up.set(0,Math.cos(pitch),-Math.sin(pitch)); camera.lookAt(camera.position.clone().sub(forward));camera.zoom=zoom
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    orbitTarget.set(shot===2?147:0,shot===2?50:20,shot===2?350:lakeDepth(469))
    orbitTarget.applyAxisAngle(new T.Vector3(1,0,0),-pitch)
    cast.geometry=motion.at(frame,shot)
    cast.scale.setScalar(1/zoom);cast.position.set(ox,oy,-oy/Math.tan(pitch))
    const code=['final','clay','mesh','ids','effects'].indexOf(pass)
    scene.background.set(code===4?0x1a1a1a:0xf3eddf)
    fog.visible=intensity>0
    if(intensity>0)wavesFor(shot)
    for(const [i,waves] of waveSets.entries()){
      if(!waves)continue
      waves.mesh.visible=i===shot && intensity>0
      if(waves.mesh.visible)waves.update(frame,light,code,intensity)
    }
    for (const m of [surface,fog.material,water.material]) {
      m.uniforms.pass.value=code;m.uniforms.light.value=light
      if(m.uniforms.clock)m.uniforms.clock.value=time
    }
    fog.material.uniforms.intensity.value=intensity
    water.material.uniforms.intensity.value=intensity
    surface.wireframe=pass==='mesh';fog.material.wireframe=pass==='mesh'
    water.material.uniforms.phase.value=time;water.material.uniforms.shot.value=shot
    water.updateMarks(frame,shot,light)
    border.material.uniforms.shot.value=shot
    mode=pass
  }
  // Orbit around the bird while keeping the eye on the air side of the lake.
  // Preserve azimuth, distance and the directed screen offset at the limit.
  const offset=new T.Vector3(),safe=new T.Vector3(),lift=new T.Quaternion()
  function render() {
    offset.copy(camera.position).sub(orbitTarget)
    const distance=offset.length(),minRise=distance*Math.sin(.105)
    if(offset.y<minRise) {
      safe.copy(offset);safe.y=0
      safe.setLength(Math.sqrt(distance*distance-minRise*minRise));safe.y=minRise
      lift.setFromUnitVectors(offset.normalize(),safe.clone().normalize())
      camera.position.copy(orbitTarget).add(safe);camera.quaternion.premultiply(lift)
      camera.updateMatrixWorld()
    }
    renderer.render(scene,camera)
    if(mode==='final') {
      const old=renderer.autoClear
      renderer.autoClear=false;renderer.render(border.scene,border.camera);renderer.autoClear=old
    }
  }
  function dispose() {
    motion.dispose()
    for(const mesh of [...land.children,fog,border.scene.children[0],water])mesh.geometry.dispose()
    for(const w of waveSets)w?.dispose()
    surface.dispose();fog.material.dispose();border.material.dispose();water.dispose()
  }
  return {scene,camera,orbitTarget,update,render,dispose,handlesIntensity:true}
}
