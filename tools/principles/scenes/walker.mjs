import assert from 'node:assert/strict'
import {T} from '../../../studies/lab/common.js'
import {buildLegs} from '../../../studies/lab/surveyor-legs.js'
import {steady} from '../../../studies/lab/surveyor-gait.js'
import {lunarSurface} from '../../../studies/lab/surveyor-dust.js'
import {
  landing, response, scattering, shoeWeight, shoeRadius, transfer, markLifetime
} from '../../../studies/principles/walker.mjs'

export function measure() {
  const settings = {mass:840, grip:0.65, bias:0, seed:42}
  const rig = new T.Group()
  const floor = new T.Group()
  const body = new T.Group()
  rig.add(body)
  const walk = buildLegs(rig, body)
  const height = (x, z) => 0.04*x + 0.02*z
  height.route = z => ({x:0.13*z, z, yaw:Math.atan(0.13), c:1/Math.hypot(1,0.13), s:0.13/Math.hypot(1,0.13)})
  const sand = new T.MeshStandardMaterial()
  floor.add(new T.Mesh(new T.PlaneGeometry(), sand))
  const debris = lunarSurface(rig, floor, height, walk, settings, sand)
  const [chips,haze] = debris.children
  const shader = {uniforms:{}, vertexShader:'#include <begin_vertex>', fragmentShader:'#include <normal_fragment_maps>'}
  sand.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /treadMarks\[i\]/)
  assert.match(shader.vertexShader, /treadPoint=\(modelMatrix/)
  assert.match(haze.material.fragmentShader, /sunDirection/)
  const marks = shader.uniforms.treadMarks.value
  const gait = steady(2, 0, 1.28)
  const step = Math.floor(gait.cycle*2)/2
  const visit = phase => {
    const time = gait.atCycle(phase).time
    const current = steady(time, 0, gait.atCycle(phase).travel)
    walk(time, 0, height, current.travel, settings, current)
    const {here, poses} = walk.state
    rig.rotation.y = here.yaw
    debris.update(current, here)
    const anchors = poses.filter(p => p.load > 0).map(p => landing(here,p))
    const reaction = poses.reduce((sum,p) => sum + p.load,0)
    const matrices = mesh => Array.from(mesh.instanceMatrix.array.subarray(0, mesh.count*16))
    return {
      anchors, reaction, weight:settings.mass*1.62, marks:marks.map(m => m.toArray()),
      opacity:haze.geometry.attributes.mist.getX(0),
      chips:matrices(chips), haze:matrices(haze)
    }
  }
  const initial = visit(0.33)
  assert.ok(initial.marks.slice(3,6).every(m => m[3] > 0), 'The preceding tripod must leave marks before the opening frame')
  const first = visit(step+transfer+0.01)
  const later = visit(step+0.39)
  const repeated = visit(step+transfer+0.01)
  assert.equal(first.anchors.length,3)
  assert.equal(later.anchors.length,3)
  const anchorDrift = Math.max(...first.anchors.map((p,i) =>
    Math.hypot(p.x-later.anchors[i].x,p.z-later.anchors[i].z)))
  const differences = (a,b) => {
    assert.equal(a.length, b.length)
    return Math.max(...a.map((n,i) => Math.abs(n-b[i])))
  }
  const seekError = Math.max(differences(first.chips,repeated.chips),
    differences(first.haze,repeated.haze), differences(first.marks.flat(),repeated.marks.flat()),
    Math.abs(first.opacity-repeated.opacity))
  const unloaded = response(0,0,0.2)
  settings.mass = 420
  const light = visit(step+transfer+0.01)
  settings.mass = 1680
  const heavy = visit(step+transfer+0.01)
  const grainSize = model => Math.hypot(...model.chips.slice(0,3))
  assert.ok(grainSize(heavy) > grainSize(light))
  assert.ok(heavy.marks[0][3] > light.marks[0][3])
  const unslipped = response(180,0,0.2)
  const skid = response(180,0.14,0.2)
  const peak = Math.max(...Array.from({length:100},(_,i) => response(2000,0.14,i/100).opacity))
  const yaw = first.marks[0][2]
  const shoe = angle => shoeWeight(shoeRadius*Math.cos(angle-yaw),shoeRadius*Math.sin(angle-yaw),yaw)
  assert.ok(first.marks[0][3] > 0)
  assert.ok(first.opacity > 0)
  return {
    contact:{
      anchor_drift_m:anchorDrift,
      reaction_error_n:Math.abs(first.reaction-first.weight),
      unloaded_response:unloaded.opacity+unloaded.grain+unloaded.compression
    },
    lighting:{sunward_gain:scattering(1),opposed_gain:scattering(-1)},
    effects:{
      heavy_to_light:heavy.opacity/light.opacity,
      skid_gain:skid.opacity/unslipped.opacity,
      peak_opacity:peak,
      recovered_opacity:response(720,0.14,1.73).opacity,
      seek_error:seekError
    },
    detail:{
      shoe_weight:Math.min(shoe(0),shoe(2*Math.PI/3),shoe(4*Math.PI/3)),
      gap_weight:shoe(Math.PI/3),
      edge_weight:shoeWeight(0.4,0,yaw),
      expired_mark:response(720,0.14,markLifetime).compression
    }
  }
}
