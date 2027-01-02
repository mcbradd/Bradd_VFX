import assert from 'node:assert/strict'
import {T, world, fx} from '../../../studies/lab/common.js'
import {engine} from '../../../studies/lab/engine.js'
import {turbineAt, vaneFinish, guard, seal} from '../../../studies/principles/engine.mjs'

export function measure() {
  const demo = engine()
  const assembly = fx.children[0]
  const stages = assembly.children.filter(o => o.isGroup)
  const shaft = assembly.children.find(o => o.geometry?.type === 'CylinderGeometry')
  const body = world.children[0]
  const light = body.children.find(o => o.isPointLight)
  const lip = body.children.find(o => o.children.some(m => m.geometry?.parameters?.radius === seal.radius))
  const gasket = lip.children.find(o => o.geometry.parameters.radius === seal.radius).geometry.parameters
  const intake = lip.children.find(o => o.geometry.type === 'LatheGeometry').geometry.attributes.position
  const radius = (a, i) => Math.hypot(a.getX(i), a.getY(i))
  const minRadius = a => Math.min(...Array.from({length:a.count}, (_, i) => radius(a, i)))
  const maxRadius = a => Math.max(...Array.from({length:a.count}, (_, i) => radius(a, i)))
  const blades = stages.map(stage => stage.children[0])
  const tip = Math.max(...blades.map(o => maxRadius(o.geometry.attributes.position)))
  const patina = []
  for (const [i, blade] of blades.entries()) {
    const finish = Array.isArray(blade.material) ? blade.material[0] : blade.material
    const program = {...T.ShaderLib.standard}
    finish.onBeforeCompile(program)
    assert.ok(program.fragmentShader.includes('guardBand'))
    assert.ok(program.fragmentShader.includes('smoothstep(' + guard.start + ',' + guard.end))
    assert.ok(program.vertexShader.includes('bladeRadius=length(position.xy)'))
    for (let j = 0; j < blade.count; j++) {
      const value = blade.instanceColor.getX(j)
      assert.ok(Math.abs(value - vaneFinish(i, j)[0]) < 1e-6)
      patina.push(value)
    }
  }
  let phase_error = 0, speed_error = 0, seek_error = 0, shaft_overlap = Infinity
  const contrast = (variant, start, end) => {
    const samples = Array.from({length: 241}, (_, i) => {
      const time = start + (end - start) * i / 240
      demo.update(time, 1, variant)
      const transmission = turbineAt(time, 1, variant).transmission
      assert.ok(Math.abs(light.intensity / 2.6 - transmission) < 1e-10)
      return light.intensity / 2.6
    })
    return Math.max(...samples) - Math.min(...samples)
  }
  const slow_contrast = contrast(0, 0, 2)
  const fast_contrast_ratio = contrast(1, 8.5, 9.5) / slow_contrast
  for (const gain of [.3, .75, 1, 1.7]) {
    for (const variant of [0, 1, 2, 3]) {
      demo.update(0, gain, variant)
      const first = stages.map(stage => stage.rotation.z)
      const half = shaft.geometry.parameters.height * shaft.scale.y / 2
      for (const stage of stages) {
        const hub = stage.children.find(o => o.geometry?.type === 'LatheGeometry')
        hub.geometry.computeBoundingBox()
        const {min, max} = hub.geometry.boundingBox
        const fit = Math.min(stage.position.z + max.z, shaft.position.z + half)
          - Math.max(stage.position.z + min.z, shaft.position.z - half)
        shaft_overlap = Math.min(shaft_overlap, fit)
      }
      demo.update(18, gain, variant)
      stages.forEach((stage, i) => {
        const delta = stage.rotation.z - first[i]
        phase_error = Math.max(phase_error, Math.abs(Math.sin(delta)), Math.abs(1 - Math.cos(delta)))
      })
      demo.update(5.35, gain, variant)
      const middle = stages.map(stage => stage.rotation.z)
      const illumination = light.intensity
      demo.update(5.45, gain, variant)
      const travel = stages.map((stage, i) => stage.rotation.z - middle[i])
      for (let i = 1; i < travel.length; i++) {
        speed_error = Math.max(speed_error, Math.abs(travel[i] + travel[i - 1]) / .1)
      }
      demo.update(5.35, gain, variant)
      seek_error = Math.max(seek_error, Math.abs(illumination - light.intensity))
      stages.forEach((stage, i) => {
        seek_error = Math.max(seek_error, Math.abs(stage.rotation.z - middle[i]))
      })
    }
  }
  const band = radius => {
    const t = Math.min(1, Math.max(0, (radius - guard.start) / (guard.end - guard.start)))
    return 1 + guard.lift * t * t * (3 - 2 * t)
  }
  return {
    contact: {
      tip_clearance: minRadius(intake) - tip,
      seal_clearance: gasket.radius - gasket.tube - tip,
      shaft_overlap
    },
    lighting: {slow_contrast, fast_contrast_ratio},
    effects: {phase_error, speed_error, seek_error},
    detail: {
      guard_contrast: band(tip) - band(1.24),
      vane_variation: Math.max(...patina) - Math.min(...patina)
    }
  }
}
