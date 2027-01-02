import {readFileSync} from 'node:fs'
import * as THREE from '../../../studies/realtime/vendor/three.core.js'
import {animals} from '../../../studies/realtime/scenes/ink/animals.js'
import {
  contacts, departures, framing, lakeKey, lakeTilt, lipReturn, marks
} from '../../../studies/principles/still-water.mjs'

const measured = JSON.parse(readFileSync(new URL(
  '../../../studies/realtime/data/still-water/measurements.json', import.meta.url
)))
measured.eye = Object.entries(measured.tracks)
  .filter(([n]) => Number(n) < 80)
  .map(([n, v]) => [Number(n), ...v])

// Read the actual carved vertices, including the cap poles, and use the same
// object transforms as the film. This catches drift between the rig and the
// analytic toe projection without drawing a frame or starting a GPU.
function contactError(frame, shot) {
  const cast = animals(THREE, measured, frame, shot)
  const {zoom, tx, ty} = framing[shot]
  const ox = (480 - tx) / zoom - 480
  const oy = 272 - (272 - ty) / zoom
  const transform = new THREE.Matrix4().makeRotationX(-lakeTilt).multiply(
    new THREE.Matrix4().makeScale(1 / zoom, 1 / zoom, 1 / zoom)
      .setPosition(ox, oy, -oy / Math.tan(lakeTilt))
  )
  const {position, kind} = cast.attributes
  const targets = contacts(frame, shot)
  const errors = new Array(targets.length).fill(Infinity)
  const p = new THREE.Vector3()
  for (let i = 0; i < kind.count; i++) {
    if (kind.getX(i) !== 8) continue
    p.fromBufferAttribute(position, i).applyMatrix4(transform)
    targets.forEach((target, foot) => {
      errors[foot] = Math.min(errors[foot], Math.hypot(target.x - p.x, target.z - p.z))
    })
  }
  cast.dispose()
  return Math.max(...errors)
}

export function measure() {
  const planted = marks(0, 0)
  const lastPlant = marks(79, 0)
  const releases = departures.map((event, index) => {
    const pulse = time => marks(time, 1)[index + 2]
    return {first: pulse(event.time), later: pulse(event.time + 4),
      before: pulse(event.time - .01), faded: pulse(event.time + 11)}
  })
  const start = marks(148.5, 1)
  marks(159, 1)
  marks(160, 2)
  const rewind = marks(148.5, 1)
  const lit = lakeKey(0)
  const shaded = lakeKey(Math.PI)
  const peak = lipReturn(planted[0].energy, lit[1])
  return {
    water: {
      radial_advance: Math.min(...releases.map(r => r.later.radius - r.first.radius)),
      energy_loss: Math.min(...releases.map(r => r.first.energy - r.later.energy)),
      expired_energy: Math.max(...releases.map(r => r.faded.energy))
    },
    contact: {
      plant_drift: Math.max(...planted.map((p, i) => Math.hypot(p.x - lastPlant[i].x, p.z - lastPlant[i].z))),
      tip_error: Math.max(contactError(0, 0), contactError(79, 0), contactError(80, 1),
        contactError(140, 1), contactError(155, 1)),
      plant_load: Math.min(...planted.map(p => p.energy)),
      airborne_load: Math.max(...contacts(155, 1).map(p => p.load))
    },
    lighting: {
      key_contrast: peak - lipReturn(planted[0].energy, shaded[1]),
      peak_return: peak
    },
    effects: {
      pre_release_energy: Math.max(...releases.map(r => r.before.energy)),
      release_energy: Math.min(...releases.map(r => r.first.energy)),
      cut_residue: marks(160, 2).reduce((sum, p) => sum + p.energy, 0),
      seek_delta: Math.max(...start.map((p, i) => Math.hypot(
        p.x - rewind[i].x, p.z - rewind[i].z, p.radius - rewind[i].radius,
        p.energy - rewind[i].energy, p.grain - rewind[i].grain)))
    },
    detail: {
      grain_variation: Math.abs(planted[0].grain - planted[1].grain),
      grain_drift: Math.max(...releases.map(r => Math.abs(r.first.grain - r.later.grain)))
    }
  }
}
