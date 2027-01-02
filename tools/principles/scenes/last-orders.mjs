import assert from 'node:assert/strict'
import * as T from '../../../studies/realtime/vendor/three.module.js'
import {atelier} from '../../../studies/realtime/scenes/quay/model.js'
import {buildBoat} from '../../../studies/realtime/scenes/quay/boat.js'
import {makeCat,poseCats} from '../../../studies/realtime/scenes/quay/cats.js'
import {buildWeather} from '../../../studies/realtime/scenes/quay/weather.js'
import {deckHeight,kittenStep,lanternOutput,rainState} from '../../../studies/principles/last-orders.mjs'

function contact(A) {
  const root = new T.Group()
  const blue = makeCat(A,root,false,false,false)
  const ginger = makeCat(A,root,true,true,false)
  const last = new Map()
  let slide = 0, clearance = 0, height = 0, reach = 0
  for(let frame = 0; frame <= 79; frame += .25) {
    poseCats([blue,ginger],1,80 + frame,0)
    root.updateMatrixWorld(true)
    for(const {foot,z} of blue.movingLegs) {
      const step = kittenStep(frame,foot.position.x,z)
      const sole = new T.Vector3(0,.002,z).applyMatrix4(foot.matrixWorld)
      const top = new T.Vector3(0,.17,z).applyMatrix4(foot.matrixWorld)
      reach = Math.max(reach,Math.hypot(sole.x-top.x,sole.z-top.z))
      height = Math.max(height,sole.y-deckHeight)
      if(step.planted) {
        if(last.has(foot)) slide = Math.max(slide,sole.distanceTo(last.get(foot)))
        clearance = Math.max(clearance,Math.abs(sole.y-deckHeight))
        last.set(foot,sole)
      } else last.delete(foot)
    }
  }
  return {planted_slide:slide,deck_error:clearance,step_height:height,max_reach:reach}
}

function water(A) {
  let offset = 0, width = 0
  for(const shot of [0,1]) {
    const root = new T.Group()
    const uniforms = {swimmer:{value:new T.Vector4()},wakeWidth:{value:0}}
    const update = buildWeather(A,root,shot,{m:{uniforms}})
    for(const time of [0,.75,2.25,4.9,1.5,.75]) {
      update(time,1)
      root.updateMatrixWorld(true)
      const fish = root.getObjectByName('fish')
      const fin = new T.Vector3(0,0,-.239).applyMatrix4(fish.matrixWorld)
      const wake = uniforms.swimmer.value
      offset = Math.max(offset,Math.hypot(wake.x-fin.x,wake.y-fin.z))
      width = Math.max(width,uniforms.wakeWidth.value)
      assert.ok(uniforms.wakeWidth.value >= .12)
    }
  }
  return {tail_offset_error:offset,wake_width:width}
}

function effects(A) {
  const root = new T.Group()
  const uniforms = {swimmer:{value:new T.Vector4()},wakeWidth:{value:0}}
  const update = buildWeather(A,root,1,{m:{uniforms}})
  const rain = root.getObjectByName('Weather').children.filter(o=>o.isInstancedMesh)
  assert.equal(rain.length,4)
  update(1.37,1)
  const before = rain.map(o=>o.instanceMatrix.array.slice())
  update(3.35,1)
  update(1.37,1)
  const direction = new T.Vector3(.18,1,.16).normalize()
  let first = 0, peak = 0, residual = 0, seek = 0
  rain.forEach((o,i)=>o.instanceMatrix.array.forEach((v,j)=>{
    seek = Math.max(seek,Math.abs(v-before[i][j]))
  }))
  for(const length of [.19,.43,.67]) {
    const impact = rainState(.5-1e-10,.5,0,length)
    const tip = new T.Vector3(impact.x,impact.y,impact.z).addScaledVector(direction,-length*.5)
    first = Math.max(first,tip.length())
    const a = rainState(.125,.5,0,length)
    peak = Math.max(peak,a.spray)
    residual = Math.max(residual,rainState(.31,.5,0,length).spray)
    const b = rainState(.125,.5,0,length)
    for(const key of Object.keys(a)) seek = Math.max(seek,Math.abs(a[key]-b[key]))
  }
  return {first_contact_error:first,peak_spray:peak,residual_spray:residual,seek_error:seek}
}

function detail(A) {
  const root = new T.Group()
  buildBoat(A,root,1)
  const boards = root.children.filter(o=>o.userData.kind==='deck')
  assert.equal(boards.length,18)
  const widths = [], joints = []
  // Measure all visible seams at each cross section. Outer boards taper
  // to zero where the bow narrows, so only full widths count as stock.
  for(let i=0;i<boards[0].geometry.attributes.position.count;i+=2){
    let previous
    for(const board of boards){
      const pos = board.geometry.attributes.position
      const left = pos.getX(i), right = pos.getX(i+1)
      if(right-left < 1e-6)continue
      if(previous !== undefined)joints.push(left-previous)
      previous=right
    }
  }
  for(const board of boards){
    const pos = board.geometry.attributes.position
    const width=Math.max(...Array.from({length:pos.count/2},(_,i)=>pos.getX(i*2+1)-pos.getX(i*2)))
    if(width>.12)widths.push(width)
  }
  const fresh = new T.Group(), B = atelier(T)
  buildBoat(B,fresh,1)
  const repeated = fresh.children.filter(o=>o.userData.kind==='deck')
  let drift = 0
  boards.forEach((o,i)=>o.geometry.attributes.position.array.forEach((v,j)=>{
    drift = Math.max(drift,Math.abs(v-repeated[i].geometry.attributes.position.array[j]))
  }))
  for(const resource of B.resources)resource.dispose()
  return {narrowest_joint:Math.min(...joints),widest_joint:Math.max(...joints),
    width_span:Math.max(...widths)-Math.min(...widths),width_drift:drift}
}

export function measure() {
  const A = atelier(T)
  const output = Array.from({length:320},(_,i)=>lanternOutput(1,i/64))
  const low = Math.min(...output), high = Math.max(...output)
  const result = {water:water(A),contact:contact(A),
    lighting:{lowest_output:low,highest_output:high,pulse_span:high-low},
    effects:effects(A),detail:detail(A)}
  for(const resource of A.resources) resource.dispose()
  return result
}
