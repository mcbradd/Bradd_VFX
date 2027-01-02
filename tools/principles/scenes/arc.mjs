import assert from 'node:assert/strict'
import {world, fx} from '../../../studies/lab/common.js'
import {arc} from '../../../studies/lab/arc.js'
import {dischargeAt, windingFinish, terminal} from '../../../studies/principles/arc.mjs'

export function measure() {
  const demo = arc()
  const lights = fx.children.filter(o => o.isLight)
  const contacts = fx.children.filter(o => o.isSprite)
  const channel = fx.children.find(o => o.isMesh).geometry
  const electrodes = world.children.filter(o => o.geometry.parameters.radius === terminal.radius)
  const wire = world.children.filter(o => o.geometry.type === 'TorusGeometry' && o.position.x > 0)
  const turns = wire.map(o => o.material.color.g)
  assert.equal(turns.length, 7)
  const base = turns[0] / windingFinish(0)[1]
  turns.forEach((value, i) => assert.ok(Math.abs(value / base - windingFinish(i)[1]) < 1e-9))
  let terminal_gap = 0, terminal_depth = 0, seek_error = 0, finish_drift = 0
  const sample = (time, gain, variant) => {
    demo.update(time, gain, variant)
    const expected = dischargeAt(time, gain, variant)
    const positions = channel.attributes.position
    const width = channel.attributes.style
    // Once the four forks have finished growing, the remaining 32-segment
    // paths should all connect the same pair of contact balls.
    if (expected.phase > .24) {
      const limit = channel.drawRange.count / 6
      for (let start = 0; start < limit; start += start === 0 ? 80 : 32) {
        for (let i = 0; i < 2; i++) {
          const index = start * 4 + i * 125
          const p = electrodes[i].position
          const d = Math.hypot(positions.getX(index) - p.x, positions.getY(index) - p.y, positions.getZ(index) - p.z)
          const depth = electrodes[i].geometry.parameters.radius - d
          terminal_gap = Math.max(terminal_gap, -depth)
          terminal_depth = Math.max(terminal_depth, depth)
        }
      }
    }
    const energy = lights.map(o => o.intensity)
    const halos = contacts.map(o => o.material.opacity)
    energy.forEach((value, i) => assert.ok(Math.abs(value - expected.lights[i]) < 1e-9))
    halos.forEach((value, i) => assert.ok(Math.abs(value - expected.contacts[i]) < 1e-9))
    const pulse = width.getW(16 * 4)
    return {phase: expected.phase, power: expected.power, energy, halos, pulse}
  }
  const samples = Array.from({length: 100}, (_, i) => sample(i / 100, 1, 1))
  const arrival = samples.reduce((brightest, frame) =>
    frame.halos[1] > brightest.halos[1] ? frame : brightest)
  for (const variant of [0, 1, 2, 3]) {
    for (const gain of [.3, 1, 1.7]) {
      const first = sample(2.47, gain, variant)
      sample(7.18, gain, variant)
      const again = sample(2.47, gain, variant)
      seek_error = Math.max(seek_error, Math.abs(first.pulse - again.pulse))
      for (const field of ['energy', 'halos']) {
        first[field].forEach((value, i) => {
          seek_error = Math.max(seek_error, Math.abs(value - again[field][i]))
        })
      }
    }
  }
  wire.forEach((o, i) => {
    finish_drift = Math.max(finish_drift, Math.abs(turns[i] - o.material.color.g))
  })
  const response = samples.map(frame => frame.energy[1] / frame.power / 19)
  return {
    contact: {terminal_gap, terminal_depth},
    lighting: {
      pulse_contrast: Math.max(...response) - Math.min(...response),
      decay_ratio: samples.at(-1).energy[0] / samples[0].energy[0]
    },
    effects: {
      arrival_phase: arrival.phase,
      residual: samples.at(-1).halos[1] / arrival.halos[1],
      seek_error
    },
    detail: {turn_contrast: (Math.max(...turns) - Math.min(...turns)) / base, finish_drift}
  }
}
