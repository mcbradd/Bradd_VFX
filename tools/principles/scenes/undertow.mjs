import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from '../../../studies/realtime/vendor/three.module.js'
import {createDiver} from '../../../studies/undertow/diver.js'
import {createEffects,effectsHistoryKeys} from '../../../studies/undertow/fx-main.js'
import {lightEffects} from '../../../studies/undertow/fx-light.js'
import {drift,dolly,travel} from '../../../studies/undertow/track.js'
import {scatteringGain} from '../../../studies/principles/undertow.mjs'

function loadHistory(){
  const bytes=readFileSync(new URL('../../../studies/undertow/fx-history.bin',import.meta.url))
  const data=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
  let cursor=0
  const history=Array.from({length:360},()=>Object.fromEntries(effectsHistoryKeys.map(key=>{
    const point=new Vector3().fromArray(data,cursor)
    cursor+=3
    return [key,point]
  })))
  assert.equal(cursor,data.length)
  return history
}

function sample(fx,frame){
  for(const field of Object.values(fx.fields))field.reset()
  fx.water.pose(frame,travel(frame))
  const {mesh,ids}=fx.fields.front
  const positions=new Map()
  for(let index=0;index<mesh.count;index++){
    const offset=index*16
    const position=new Vector3().fromArray(mesh.instanceMatrix.array,offset+12)
    position.x+=travel(frame)-drift(frame)
    position.z+=dolly(frame)
    positions.set(ids[index],position)
  }
  const matrices=mesh.instanceMatrix.array.slice(0,mesh.count*16)
  const cloud=fx.fields.cloud
  const pockets=cloud.mesh.instanceMatrix.array.slice(0,cloud.mesh.count*16)
  let offset=0
  for(let i=0;i<cloud.mesh.count;i++){
    const point=new Vector3().fromArray(pockets,i*16+12)
    point.x+=travel(frame)-drift(frame)
    point.z+=dolly(frame)
    offset=Math.max(offset,point.distanceTo(positions.get(cloud.ids[i])))
  }
  return {positions,matrices,pockets,offset,density:fx.water.silt.w}
}

function glove(){
  const diver=createDiver()
  const positions=diver.root.getObjectByName('D1.gloves.fingerL0').geometry.attributes.position
  const sampleDigit=()=>[positions.count-2,positions.count-1].map(i=>new Vector3().fromBufferAttribute(positions,i))
  diver.pose(55)
  const rest=sampleDigit()
  diver.pose(64)
  const bent=sampleDigit()
  let wristError=0,lensError=0
  const grip=diver.root.getObjectByName('D5.grip')
  for(const frame of [55,59,64,67,82,135,180,359,0,64]){
    diver.pose(frame,.17,-.13)
    const at=(x,y,z)=>new Vector3(x,y,z).applyQuaternion(grip.quaternion).add(grip.position)
    wristError=Math.max(wristError,at(-.027,.055,-.106).distanceTo(diver.anchors.wrist))
    lensError=Math.max(lensError,at(0,0,.202).distanceTo(diver.anchors.torch))
  }
  return {finger_deflection_m:rest[1].distanceTo(bent[1]),knuckle_motion_m:rest[0].distanceTo(bent[0]),
    wrist_error_m:wristError,lens_error_m:lensError}
}

export function measure(){
  const fx=createEffects()
  fx.bake({history:loadHistory()})
  const light=lightEffects(fx,{})
  const shader=fx.fields.front.mesh.material
  assert.equal(shader.uniforms.fxSilt.value,fx.water.silt)
  assert.match(shader.fragmentShader,/float scatter=shoulderScatter\(P\)/)
  assert.match(fx.root.getObjectByName('F1.torchCone.scatter').material.fragmentShader,/\*shoulderScatter\(point\)/)
  assert.equal(fx.fields.cloud.mesh.material.defines.SILT,1)
  assert.equal(fx.fields.cloud.mesh.material.uniforms.fxSilt.value,fx.water.silt)
  const first=sample(fx,60)
  const crest=sample(fx,64)
  const recovered=sample(fx,92)
  const repeat=sample(fx,64)
  const delta=crest.matrices.map((value,i)=>Math.abs(value-repeat.matrices[i]))
  assert.equal(crest.matrices.length,repeat.matrices.length)
  assert.deepEqual(crest.pockets,repeat.pockets)
  const offsets=[],sizes=[]
  for(const [id,position] of crest.positions){
    if(id<100)continue
    const parent=crest.positions.get(Math.floor((id-100)/3))
    offsets.push(position.distanceTo(parent))
  }
  for(let i=0;i<fx.fields.front.mesh.count;i++){
    if(fx.fields.front.ids[i]<100)continue
    const offset=i*16
    sizes.push(Math.hypot(...crest.matrices.subarray(offset,offset+3)))
  }
  light.dispose()
  return {
    water:{
      crest_travel_m:first.positions.get(0).distanceTo(crest.positions.get(0)),
      settled_drift_m:Math.abs(fx.water.impulse(82)-fx.water.impulse(92)),
      reversal_error_m:crest.positions.get(0).distanceTo(repeat.positions.get(0))
    },
    contact:glove(),
    lighting:{
      crest_gain:scatteringGain(crest.density,0),
      clear_gain:scatteringGain(recovered.density,0),
      far_gain:scatteringGain(crest.density,36)
    },
    effects:{
      active_grains:offsets.length,
      recovered_grains:[...recovered.positions.keys()].filter(id=>id>=100).length,
      seek_error:Math.max(...delta),
      active_pockets:crest.pockets.length/16,
      recovered_pockets:recovered.pockets.length/16,
      pocket_offset_m:crest.offset
    },
    detail:{
      size_ratio:Math.max(...sizes)/Math.min(...sizes),
      maximum_offset_m:Math.max(...offsets),
      minimum_offset_m:Math.min(...offsets)
    }
  }
}
