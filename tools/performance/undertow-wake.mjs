// node tools/performance/undertow-wake.mjs <reference checkout> [all]
// Serial CPU test. Reuse interpolated creature history and live, steered diver
// anchors in both builds. Time only effects.pose after verifying all fields.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createEffects, effectsHistoryKeys } from '../../studies/undertow/fx-main.js'
import { Vector3 } from '../../studies/realtime/vendor/three.module.js'
import { createDiver } from '../../studies/undertow/diver.js'
import { stagePose, anchors } from '../../studies/undertow/direction.js'

assert(process.argv[2], 'Pass the reference checkout as the first argument')
const before=await import(pathToFileURL(resolve(process.argv[2],'studies/undertow/fx-main.js')))
const blob=await readFile(new URL('../../studies/undertow/fx-history.bin',import.meta.url))
const data=new Float32Array(blob.buffer,blob.byteOffset,blob.byteLength/4)
let cursor=0
const history=Array.from({length:360},()=>Object.fromEntries(effectsHistoryKeys.map(key=>{
  const v=new Vector3().fromArray(data,cursor)
  cursor+=3
  return [key,v]
})))
assert.equal(cursor,data.length)
const cast={diver:createDiver()}
const driver={history,version:0,sample:f=>poses.get(f)}
const count=process.argv[3]==='all'?360:72
const frames=Array.from({length:count},(_,i)=>i*360/count)
frames.push(27.1,39.65,42.25,53.25,51.01,63.4375,69.0003,82.375,93.999,94,
  118.125,138.5,150.25,211.25,347.3,354.01,359.995,0,0)
const poses=new Map(frames.map(f=>{
  const i=Math.floor(f),a=history[i],b=history[(i+1)%360],live={}
  for(const k of effectsHistoryKeys)live[k]=a[k].clone().lerp(b[k],f-i)
  stagePose(cast,f,Math.sin(f),Math.cos(f))
  return [f,anchors(cast,live)]
}))
const ref=before.createEffects(),candidate=createEffects()
function same(a,b,where){
  assert(Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),where)
}
let samples=0
function compare(f){
  ref.pose(f,driver)
  candidate.pose(f,driver)
  assert.deepEqual(candidate.stats,ref.stats)
  same(candidate.lamp.data.rays,ref.lamp.data.rays,'lamp rays '+f)
  for(const key of ['position','normal'])same(candidate.lamp.cone.geometry.attributes[key].array,ref.lamp.cone.geometry.attributes[key].array,'lamp '+key+' '+f)
  for(const [name,field] of Object.entries(ref.fields)){
    const other=candidate.fields[name],where=name+' at '+f
    assert.equal(other.mesh.count,field.mesh.count,where)
    same(other.ids,field.ids,where+' IDs')
    same(other.mesh.instanceMatrix.array,field.mesh.instanceMatrix.array,where+' matrices')
    samples+=field.mesh.count
  }
}
for(const f of frames)compare(f)
for(const f of frames.slice().reverse().filter((_,i)=>i%5===0))compare(f)
driver.version++
compare(53.25)
compare(413.25)
compare(-148.75)
function measure(fx){
  const times=[]
  for(const f of frames){
    const start=performance.now()
    fx.pose(f,driver)
    times.push(performance.now()-start)
  }
  times.sort((a,b)=>a-b)
  return [times[Math.floor(times.length*.5)],times[Math.floor(times.length*.95)]].map(ms=>+ms.toFixed(3))
}
for(const [label,fx] of [['reference',ref],['candidate',candidate]])console.log(label,'p50/p95 ms',measure(fx))
driver.history=history.map(row=>Object.fromEntries(effectsHistoryKeys.slice(0,11).map(k=>[k,row[k]])))
driver.version++
for(const f of [53.25,69.0003,118.125,359.995])compare(f)
// Shift the entire rig out of range of the wake masks. The exact falloff
// constraint still applies when any or all axes need their fallback path.
function shift(row){
  return Object.fromEntries(Object.entries(row).map(([k,v])=>[k,v.clone().addScalar(256)]))
}
driver.history=history.map(shift)
driver.sample=f=>shift(poses.get(f))
driver.version++
for(const f of [53.25,69.0003,118.125,359.995])compare(f)
console.log(samples,'instances matched, including padded matrices and IDs')
