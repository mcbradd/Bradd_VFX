import {readFileSync} from 'node:fs'
import * as T from '../../../studies/realtime/vendor/three.module.js'
import {walker} from '../../../studies/realtime/scenes/salt/base/surveyor.js'
import {brineResponse, powderResponse, panelDeposit, coatingFraction} from '../../../studies/principles/salt-circuit.mjs'

const data = name => readFileSync(new URL('../../../studies/realtime/data/salt-circuit/' + name, import.meta.url))

function sampleBoots() {
  const scene = new T.Scene()
  const contacts = [new T.Vector3(), new T.Vector3()]
  const stage = {
    T, scene, register() {}, retain() {},
    motion: JSON.parse(data('station/flats/motion.json')),
    surface: JSON.parse(data('station/flats/surface.json')),
    extras: {
      data: Uint8Array.from(data('station/flats/surveyor/suit.bin')).buffer,
      base: new T.Texture(), orm: new T.Texture()
    }
  }
  const animate = walker(stage, contacts)
  const {bones} = scene.getObjectByName('surveyor-suit').skeleton
  const samples = []
  for (let frame = 0; frame < 66; frame++) {
    animate(frame)
    for (const [i, index] of [5, 11].entries()) {
      const shoe = bones[index].getWorldPosition(new T.Vector3())
      const contact = contacts[i]
      samples.push({
        opacity: contact.z,
        offset: Math.hypot(contact.x - shoe.x, contact.y - shoe.z)
      })
    }
  }
  return samples
}

export function measure() {
  const station = Array.from({length: 66}, (_, frame) => brineResponse(frame / 24, 0))
  const offsets = station.map(({shoreOffset}) => shoreOffset)
  const start = brineResponse(31 / 24, .4)
  brineResponse(58 / 24, -.21)
  const returned = brineResponse(31 / 24, .4)
  const seekError = Math.max(...Object.keys(start).map(key => Math.abs(start[key] - returned[key])))

  const boot = sampleBoots()
  const opacity = boot.map(sample => sample.opacity)
  const source = brineResponse(12 / 24, 0)
  const opposing = brineResponse(12 / 24, Math.PI)
  const reflectance = sun => sun.radiance * Math.max(0, sun.sunX * source.sunX + sun.sunZ * source.sunZ)
  const {road} = JSON.parse(data('rally/camera.json'))
  const release = road.map(row => powderResponse(row[2]).release)
  // The measured cut ends while the rover is still in loose salt. A dry
  // patch after that seam exercises the decay branch independently.
  const path = t => ({z: t >= 0 && t < 1 ? road.at(-1)[2] : road[0][2]})
  const peak = panelDeposit(.99, path)
  const lingering = panelDeposit(1.25, path)
  return {
    water: {shore_excursion_m: Math.max(...offsets) - Math.min(...offsets), seek_error: seekError},
    contact: {lift_fade: Math.max(...opacity) - Math.min(...opacity), ankle_offset_m: Math.max(...boot.map(sample => sample.offset))},
    lighting: {sunward_gain: reflectance(source) - reflectance(opposing), peak_radiance: Math.max(...station.map(sample => sample.radiance))},
    effects: {loaded_ratio: Math.max(...release) / Math.min(...release), retained_fraction: lingering / peak},
    detail: {
      height_contrast: coatingFraction(.46, .82, peak) - coatingFraction(1.5, .82, peak),
      grain_contrast: coatingFraction(.46, .82, peak) - coatingFraction(.46, .2, peak)
    }
  }
}
