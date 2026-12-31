// Check the delivered skin stream independently of the retargeter.
// Optional input is an earlier take.bin for the same 76-joint palette.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {names} from '../../studies/ashfall/operator-buffer.js'
import {flightPoint} from '../../studies/ashfall/flight-world.js'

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
assert.ok(turns[110]<2&&turns[111]>2&&turns[112]>5,'Flinch missed the sound')
assert.ok(forward(matrix(113,head))[1]>forward(matrix(110,head))[1]+.17,'Expected chin tuck')
assert.ok(Math.max(...turns.slice(111))<11,'Abrupt helmet turn')
assert.ok(errors[127]<55&&errors[140]<40&&errors[166]<34,'Lost shoulder turn')
assert.ok(Math.max(...errors.slice(176))<8&&errors[181]<2,'Lost contact')
const lower=names.flatMap((name,i)=>/Hips|Leg|Foot|Toe|KneeGuard/.test(name)?[i]:[])
assert.equal(lower.length,13)
if(process.argv[2]){
  const file=readFileSync(process.argv[2])
  assert.equal(file.length,binary.length)
  const old=new Float32Array(file.buffer,file.byteOffset,361*stride)
  for(let f=0;f<=360;f++){
    const indices=f<111||f>=193?names.keys():lower
    for(const i of indices){
      const start=f*stride+i*16
      assert.deepEqual(matrix(f,i),old.subarray(start,start+16),names[i]+' changed at '+f)
    }
  }
  console.log('Previous take matches through frame 110 and from 193. All 13 lower transforms identical throughout.')
}
console.log('Helmet axis to rock (degrees)',[111,127,140,150,166,170,176,181].map(f=>[f,+errors[f].toFixed(2)]))
