import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {applyMonolith, monolithMaterials, sampleMonolith, traveler} from '../../../studies/principles/monolith.mjs'

// Read the actual uniform packets that both cameras receive.
const names = ['waveState', 'fabricState', 'bodyRotation', 'keystoneWear[0]', 'plantedBoots[0]', 'scarfRoot']
const locations = Object.fromEntries(names.map(name => [name, name]))
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
const range = values => Math.max(...values) - Math.min(...values)

function sample(age, time = 3, steering = .5) {
  const packet = {}
  const gl = {
    uniform4fv(name, values) { packet[name] = Array.from(values) },
    uniform3fv(name, values) { packet[name] = Array.from(values) },
    uniformMatrix3fv(name, transpose, values) {
      assert.equal(transpose, false)
      packet[name] = Array.from(values)
    }
  }
  applyMonolith(gl, locations, sampleMonolith({time, steering, age}), monolithMaterials())
  return packet
}

function upperBody(point, frame) {
  const [x, y, z] = point
  const lift = y - traveler.knee
  return [0, 1, 2].map(i => frame[i] * x + frame[i + 3] * lift + frame[i + 6] * z +
    (i === 1 ? traveler.knee : 0))
}

export function measure() {
  // Reject disconnected renderer paths even if the controls retain valid values.
  const renderer = readFileSync(new URL('../../../studies/monolith.js', import.meta.url), 'utf8')
  for (const expression of [
    'length(p.xz)-waveState.x', 'exp(-sq(2.*(radius-waveState.x)))*waveState.y',
    'float crest=pressureAt(length(p.xz));', 'y*pressureAt(radius)',
    'vec2 foot=d-boot(i).xz', 'segment(boot(int(id))',
    'kind==7)return traveler()+p', 'scarfRoot+bodyRotation*(p-collar())',
    'return collar()+vec3(trailing,',
    'falloff*fabricState.y', 'exp(-.49*length(p.xz))*fabricState.y',
    'keystoneWear[int(id)]', 'turn(phase)*raw.xy', 'applyMonolith(gl,u,state,materials)'
  ]) assert.ok(renderer.includes(expression), expression)

  const before = sample(-.1)
  const impact = sample(0)
  const incoming = sample(.25)
  const arrival = sample(.58)
  const peak = sample(.6)
  const recovered = sample(10)
  const revisit = sample(.58)
  const stanceA = sample(-.1, .1, 0)
  const stanceB = sample(.58, 4.2, 1)
  const frames = [stanceA, stanceB, impact, peak, recovered]
  const {feet, collar, head} = traveler
  const landing = feet.flat()
  const aging = impact['keystoneWear[0]']
  assert.equal(aging.length, 33 * 4)
  return {
    water: {
      front_speed: (arrival.waveState[0] - incoming.waveState[0]) / (.58 - .25),
      delayed_response: arrival.waveState[1],
      recovered_wave: recovered.waveState[1]
    },
    contact: {
      plant_drift: Math.max(...frames.map(frame => distance(landing, frame['plantedBoots[0]']))),
      collar_gap: Math.max(...frames.map(frame => distance(
        frame.scarfRoot, upperBody(collar, frame.bodyRotation)))),
      head_travel: Math.max(...frames.map(frame => distance(
        upperBody(head, frame.bodyRotation), upperBody(head, stanceA.bodyRotation))))
    },
    lighting: {
      lit_gain: impact.fabricState[1] - before.fabricState[1],
      restoration_error: Math.abs(recovered.fabricState[1] - before.fabricState[1])
    },
    effects: {
      early_gust: incoming.fabricState[0] - before.fabricState[0],
      gust_gain: peak.fabricState[0] - before.fabricState[0],
      seek_error: Math.max(...names.map(name => distance(arrival[name], revisit[name])))
    },
    detail: {
      oxide_range: range(aging.filter((_, i) => i % 4 === 0)),
      wear_range: range(aging.filter((_, i) => i % 4 === 1)),
      seed_error: distance(aging, recovered['keystoneWear[0]'])
    }
  }
}
