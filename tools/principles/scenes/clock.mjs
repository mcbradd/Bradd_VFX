import assert from 'node:assert/strict'
import {T, fx} from '../../../studies/lab/common.js'
import {escapement} from '../../../studies/lab/clock.js'
import {gearAt, wheels, pitchRadius, wheelFinish} from '../../../studies/principles/clock.mjs'

export function measure() {
  const demo = escapement()
  const assemblies = fx.children
  const gears = assemblies.map(o => o.children[0])
  const settings = gears.map(o => o.children.find(m => m.geometry.type === 'SphereGeometry').material)
  const programs = gears.map(o => {
    const program = {...T.ShaderLib.standard, uniforms:{}}
    o.children[0].material.onBeforeCompile(program)
    assert.ok(program.fragmentShader.includes('roughnessFactor*=1.-.20*brush'))
    assert.ok(program.fragmentShader.includes('abs(radius-wheelPitch)'))
    return program
  })
  const poseAt = (time, gain, variant) => {
    demo.update(time, gain, variant)
    const expected = gearAt(time, gain, variant)
    return gears.map((gear, i) => {
      const highlight = settings[i].emissiveIntensity
      assert.equal(programs[i].uniforms.settingLight.value, highlight)
      assert.equal(expected[i].highlight, highlight)
      return {angle:gear.rotation.z, highlight}
    })
  }
  let center_error = 0, pitch_error = 0, peak_highlight = 0, minimum = Infinity
  let seek_error = 0, tick_drift = 0, finish_drift = 0
  const pairs = [[0, 1], [1, 2], [1, 3], [0, 4]]
  for (const [a, b] of pairs) {
    const first = assemblies[a].position, second = assemblies[b].position
    const dx = second.x - first.x, dy = second.y - first.y
    const direction = Math.atan2(dy, dx)
    center_error = Math.max(center_error, Math.abs(Math.hypot(dx,dy) - programs[a].uniforms.wheelPitch.value - programs[b].uniforms.wheelPitch.value))
    for (const variant of [0, 1, 2]) {
      for (const gain of [.3, 1, 1.7]) {
        for (const time of [0, .39, 2.4, 9, 17.99, 18.1]) {
          const state = poseAt(time, gain, variant)
          const tooth = (i, side) => (side - state[i].angle) * wheels[i].teeth / (2 * Math.PI)
          const cycles = tooth(a, direction) + tooth(b, direction + Math.PI) - .5
          pitch_error = Math.max(pitch_error, Math.abs(cycles - Math.round(cycles)))
        }
      }
    }
  }
  for (let i = 0; i <= 360; i++) {
    const time = i / 20
    const before = poseAt(time, 1, 0)
    poseAt(18 - time, .75, 2)
    const again = poseAt(time, 1, 0)
    for (const [j, pose] of before.entries()) {
      peak_highlight = Math.max(peak_highlight, pose.highlight)
      minimum = Math.min(minimum, pose.highlight)
      seek_error = Math.max(seek_error, Math.abs(pose.angle - again[j].angle),
        Math.abs(pose.highlight - again[j].highlight))
    }
  }
  const first = poseAt(2.21, 1, 1)
  const held = poseAt(2.39, 1, 1)
  const next = poseAt(2.4, 1, 1)
  for (const [i, pose] of first.entries()) {
    tick_drift = Math.max(tick_drift, Math.abs(pose.angle - held[i].angle),
      Math.abs(pose.highlight - held[i].highlight))
  }
  const tick_step = next[0].angle - first[0].angle
  const contrasts = wheels.map((wheel, i) => {
    const pitch = programs[i].uniforms.wheelPitch.value
    assert.equal(pitch, pitchRadius(wheel))
    const before = wheelFinish(pitch, pitch)
    const adjacent = wheelFinish(pitch - .02, pitch)
    poseAt(14, 1.7, 3)
    finish_drift = Math.max(finish_drift, Math.abs(before - wheelFinish(pitch, pitch)))
    return before - adjacent
  })
  return {
    contact: {center_error, pitch_error},
    lighting: {highlight_range: peak_highlight - minimum, peak_highlight},
    effects: {tick_drift, tick_step, seek_error},
    detail: {polish_contrast: Math.min(...contrasts), finish_drift}
  }
}
