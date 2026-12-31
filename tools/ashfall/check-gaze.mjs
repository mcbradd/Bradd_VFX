// Check the delivered skin stream independently of the retargeter.
// Optional input is an earlier take.bin for the same 76-joint palette.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {names} from '../../studies/ashfall/operator-buffer.js'
import {flightPoint,panePoint} from '../../studies/ashfall/flight-world.js'
import {strike} from '../../studies/ashfall/spall.js'

const binary=readFileSync(new URL('../../studies/ashfall/take.bin',import.meta.url))
const stride=16*names.length
assert.equal(binary.length,361*stride*4)
const stream=new Float32Array(binary.buffer,binary.byteOffset,361*stride)
const joint=name=>names.indexOf('mixamorig:'+name)
const matrix=(f,i)=>stream.subarray(f*stride+16*i,f*stride+16*(i+1))
const forward=m=>[-m[8],-m[9],-m[10]]
const angle=(a,b)=>{
  const cos=a.reduce((t,v,i)=>t+v*b[i],0)/(Math.hypot(...a)*Math.hypot(...b))
  return Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI
}
const head=joint('Head')
assert.ok(head>=0)
const errors=[],turns=[]
for(let f=110;f<=181;f++){
  const m=matrix(f,head)
  // Approximate eye in the opaque helmet, in lab metres, +Y down.
  const eye=[0,1,2].map(i=>m[i+12]-1.785*m[i+4]-.045*m[i+8])
  const rock=flightPoint([0,0,0],f)
  errors[f]=angle(forward(m),rock.map((x,i)=>x-eye[i]))
  turns[f]=angle(forward(m),forward(matrix(f-1,head)))
}
// Reconstruct the hit in forearm space. He looks at the spot on his
// moving bracer after recoil, even as the chip skips away to the floor.
const axes=[0,1,2],cuff=joint('LeftForeArm'),hit=strike.frame
const initial=matrix(hit,cuff)
const mark=axes.map(c=>axes.reduce((s,i)=>s+initial[4*c+i]*(strike.contact[i]-initial[12+i]),0))
const target=f=>{
  const m=matrix(f,cuff)
  return axes.map(i=>axes.reduce((s,c)=>s+m[4*c+i]*mark[c],m[12+i]))
}
const offset=f=>{
  const m=matrix(f,head)
  const eye=axes.map(i=>m[i+12]-1.785*m[i+4]-.045*m[i+8])
  return angle(forward(m),target(f).map((x,i)=>x-eye[i]))
}
for(let f=hit-5;f<=hit+4;f++)assert.ok(offset(f)>48,'Anticipated cuff hit at '+f)
const shove=target(hit+7)[1]-target(hit)[1]
assert.ok(shove>.04 && shove<.075,'Missing or excessive deflection at cuff')
const inspectionErrors=Array.from({length:9},(_,i)=>offset(hit+16+i))
console.log('Recoil (mm), peak visor offset at bracer (degrees)',shove*1000,Math.max(...inspectionErrors))
assert.ok(Math.max(...inspectionErrors)<3,'Lost contact point during inspection')
// The gaze returns to the exact point of impact while the arms drop.
// Use the same eye approximation as the incoming trajectory check.
const inspection=[]
for(let f=243;f<=282;f++){
  const m=matrix(f,head)
  const eye=[0,1,2].map(i=>m[i+12]-1.785*m[i+4]-.045*m[i+8])
  const error=angle(forward(m),panePoint.map((x,i)=>x-eye[i]))
  assert.ok(error<1,'Visor lost the breach at '+f)
  inspection.push(error)
}
console.log('Peak visor offset to breach, frames 243–282',Math.max(...inspection).toFixed(3))
assert.ok(turns[110]<2&&turns[111]>2&&turns[112]>5,'Flinch missed the sound')
assert.ok(forward(matrix(113,head))[1]>forward(matrix(110,head))[1]+.17,'Expected chin tuck')
assert.ok(Math.max(...turns.slice(111))<11,'Abrupt helmet turn')
// The vent starts behind the visor. Constrain the shoulders and allow
// an off-axis look behind the glass during acquisition, then close the gap.
assert.ok(errors[127]<38&&errors[140]<30&&errors[150]<25&&errors[166]<24,'Lost shoulder turn')
const pursuit=errors.slice(127,182)
const meanOffset=pursuit.reduce((sum,error)=>sum+error,0)/pursuit.length
assert.ok(meanOffset<17.8,'Lost sustained tracking across the flight')
console.log('Mean visor offset in degrees, frames 127–181',meanOffset.toFixed(3))
// Keep the visor on the incoming rock through the overhead crossing.
const crossing=Math.max(...errors.slice(164,174))
assert.ok(crossing<9.25,'Lost the rock above the helmet')
console.log('Peak overhead offset in degrees, frames 164–173',crossing.toFixed(3))
const chest=joint('Spine2')
for(let f=111;f<=181;f++){
  const turn=angle(forward(matrix(110,chest)),forward(matrix(f,chest)))
  assert.ok(turn<27,'Torso took over the turn at '+f)
}
assert.ok(Math.max(...errors.slice(176))<4&&errors[181]<1,'Lost contact')
// Recover each bind pivot from the rigid inverse bind matrix in the suit GLB.
// The stream uses lab coordinates (+Y down, +Z reversed) in metres.
{
  const glb = readFileSync(new URL('../../studies/ashfall/astronaut.glb', import.meta.url))
  const jsonSize = glb.readUInt32LE(12)
  const doc = JSON.parse(glb.toString('utf8', 20, 20 + jsonSize))
  const skin = doc.skins[0]
  const accessor = doc.accessors[skin.inverseBindMatrices]
  const view = doc.bufferViews[accessor.bufferView]
  assert.equal(accessor.type, 'MAT4')
  assert.equal(accessor.componentType, 5126)
  assert.equal(accessor.count, names.length)
  const base = 28 + jsonSize + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  const axes = [0, 1, 2]
  for (const name of ['Hips', 'LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase']) {
    const i = joint(name)
    assert.equal(doc.nodes[skin.joints[i]].name, names[i])
    const offset = base + i * (view.byteStride ?? 64)
    const inv = Array.from({length: 16}, (_, k) => glb.readFloatLE(offset + k * 4))
    // Invert [R,t] at the origin using -RÃƒÂ¡Ã‚ÂµÃ¢â€šÂ¬t, then change axes.
    const pivot = axes.map(c => (c === 0 ? -1 : 1) *
      axes.reduce((sum, r) => sum + inv[4*c+r] * inv[12+r], 0))
    const position = m => axes.map(r =>
      axes.reduce((sum, c) => sum + m[4*c+r] * pivot[c], m[12+r]))
    const start = matrix(110, i)
    const origin = position(start)
    const hip = name === 'Hips'
    for (let f = 111; f <= (hip ? 181 : 197); f++) {
      const pose = matrix(f, i)
      const mm = 1000 * Math.hypot(...position(pose).map((v, k) => v - origin[k]))
      const trace = axes.reduce((sum, c) => sum +
        axes.reduce((dot, r) => dot + start[4*c+r] * pose[4*c+r], 0), 0)
      const degrees = Math.acos(Math.max(-1, Math.min(1, (trace-1)/2))) * 180 / Math.PI
      assert.ok(mm <= (hip ? 12 : 0.5) && degrees <= (hip ? 2.5 : 0.1),
        `${name} drift at frame ${f}: ${mm.toFixed(3)} mm, ${degrees.toFixed(3)} degrees`)
    }
  }
}
const boots=names.flatMap((name,i)=>/Foot|Toe/.test(name)?[i]:[])
assert.equal(boots.length,6)
if(process.argv[2]){
  const file=readFileSync(process.argv[2])
  assert.equal(file.length,binary.length)
  const old=new Float32Array(file.buffer,file.byteOffset,361*stride)
  for(let f=0;f<=360;f++){
    if (f>24&&f<100) continue
    const indices=f>=105&&f<=185?names.flatMap((name,i)=>/Leg|KneeGuard/.test(name)?[]:[i]):boots
    for(const i of indices){
      const start=f*stride+i*16
      assert.ok(matrix(f,i).every((x,k)=>Math.abs(x-old[start+k])<1e-7),names[i]+' changed at '+f)
    }
  }
  console.log('Upper body and pelvis match the previous take during the flinch and pursuit. Both initial and final boot placements preserved.')
}
console.log('Helmet axis to rock (degrees)',[111,127,140,150,166,170,176,181].map(f=>[f,+errors[f].toFixed(2)]))
