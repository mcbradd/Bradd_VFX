import {readFileSync} from 'node:fs'
import {AnimationMixer, LoopOnce, Vector3} from '../../../studies/realtime/vendor/three.module.js'
import {GLTFLoader} from '../../../studies/lab/vendor/GLTFLoader.js'
import {armBand, armFinish, grainPhase, padGaps, padRanges, placeGrip} from '../../../studies/principles/arm.mjs'

// Sample the delivered rig with the same loader, mixer and bone transforms as the viewer.
// Drop the image references from this in-memory copy for a headless Node run.
async function armRig() {
  const source = readFileSync(new URL('../../../studies/ashfall/arm.glb', import.meta.url))
  const offset = 20 + source.readUInt32LE(12)
  const doc = JSON.parse(source.subarray(20, offset))
  for (const key of ['materials', 'textures', 'images', 'samplers']) delete doc[key]
  for (const mesh of doc.meshes) for (const primitive of mesh.primitives) delete primitive.material
  const json = Buffer.from(JSON.stringify(doc))
  const size = Math.ceil(json.length / 4) * 4
  const copy = Buffer.alloc(20 + size + source.length - offset, 32)
  source.copy(copy, 0, 0, 20)
  copy.writeUInt32LE(copy.length, 8)
  copy.writeUInt32LE(size, 12)
  json.copy(copy, 20)
  source.copy(copy, 20 + size, offset)
  const g = await new GLTFLoader().parseAsync(copy.buffer, '')
  let mesh
  g.scene.traverse(o => { if (o.isSkinnedMesh) mesh = o })
  const mixer = new AnimationMixer(g.scene)
  const action = mixer.clipAction(g.animations[0]).setLoop(LoopOnce, 1).play()
  const center = new Vector3(), axis = new Vector3(), point = new Vector3()
  const ranges = padRanges(doc.extras.parts)
  if (ranges.length !== 5) throw new Error('The grip exercise requires five finger pads')
  function pose(frame) {
    action.paused = false
    mixer.setTime(frame / 24)
    g.scene.updateMatrixWorld(true)
    const fore = mesh.skeleton.getBoneByName('fore')
    const angle = 2 * Math.acos(Math.min(1, Math.abs(fore.quaternion.w)))
    if (frame === 0) placeGrip(mesh.skeleton.getBoneByName('hand'), center, axis)
    const gaps = padGaps(mesh, mesh.geometry, ranges, center, axis, point)
    const grain = grainPhase(...point.fromBufferAttribute(mesh.geometry.attributes.position, ranges[0][0]).toArray())
    return {...armFinish(gaps, angle), gaps, grain}
  }
  return pose
}

export async function measure() {
  const pose = await armRig()
  const initial = pose(0)
  const holds = Array.from({length: 16}, (_,frame) => pose(frame))
  const held = holds.at(-1)
  const release = pose(18)
  const clear = pose(20)
  const released = pose(34)
  const relaxed = pose(54)
  const flexed = pose(106)
  const repeat = pose(15)
  return {
    contact: {held_min: Math.min(...holds.map(s => s.load)), release_max: Math.max(clear.load, released.load),
      gap_min_mm: 1000 * Math.min(...holds.flatMap(s => s.gaps)),
      gap_max_mm: 1000 * Math.max(...holds.flatMap(s => s.gaps)),
      elbow_gain: flexed.compression - relaxed.compression},
    lighting: {bounce_gain: held.bounce - clear.bounce, crease_darkening: flexed.crease - relaxed.crease},
    effects: {release_fraction: release.load / held.load, recovery: clear.bounce + clear.polish,
      seek_error: Math.abs(held.polish - repeat.polish) + Math.abs(held.bounce - repeat.bounce)},
    detail: {roughness_drop: held.polish * armBand(held.gaps[0]), outside_band: armBand(.035),
      grain_drift: Math.abs(flexed.grain - initial.grain)}
  }
}
