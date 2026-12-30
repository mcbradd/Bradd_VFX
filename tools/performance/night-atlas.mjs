import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import legacy from '../../studies/redline-night.js?v=1'
import {nightDelta,nightCheck} from '../../studies/redline-night-delta.js?v=1'
import {decodeNight,nightMap} from '../../studies/redline-light.js?v=3'

const original=Buffer.from(legacy,'base64')
assert.equal(original.length,64*224*8)
assert.equal(Buffer.from(nightDelta,'base64').length,64*224*6)
const values=decodeNight(nightDelta,nightCheck)
assert.equal(values.length,64*224*4)
for(let i=0;i<values.length;i++)assert.equal(values[i],original.readUInt16LE(i*2),String(i))
for(const invalid of ['',nightDelta.slice(4),nightDelta+'AAAA','!'+nightDelta.slice(1)])
 assert.throws(()=>decodeNight(invalid,nightCheck))
assert.throws(()=>decodeNight(nightDelta,nightCheck^1),/checksum/)
for(const i of [0,63,64,64*32,64*224*3,nightDelta.length-1]){
 const changed=nightDelta.slice(0,i)+(nightDelta[i]==='A'?'B':'A')+nightDelta.slice(i+1)
 assert.throws(()=>decodeNight(changed,nightCheck),/checksum/)
}

// Exercise the actual upload call with a recording object and no graphics context.
const texture={}
const calls=[]
const gl={TEXTURE_2D:3553,RGBA16F:34842,RGBA:6408,HALF_FLOAT:5131,TEXTURE5:33989,TEXTURE1:33985,
 TEXTURE_WRAP_T:10243,CLAMP_TO_EDGE:33071,TEXTURE_MIN_FILTER:10241,LINEAR:9729,
 createTexture:()=>texture,activeTexture:unit=>calls.push(unit),
 bindTexture:(...args)=>calls.push(args),texImage2D:(...args)=>calls.push(args),
 texParameteri:(...args)=>calls.push(args)}
assert.equal(nightMap(gl),texture)
assert.deepEqual(calls,[gl.TEXTURE5,[gl.TEXTURE_2D,texture],
 [gl.TEXTURE_2D,0,gl.RGBA16F,64,224,0,gl.RGBA,gl.HALF_FLOAT,values],
 [gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
 [gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR],gl.TEXTURE1])
console.log('RGBA16F words verified',values.length,'SHA-256',createHash('sha256').update(original).digest('hex'))
for(const file of ['redline-night.js','redline-night-delta.js','redline-light.js']){
 const source=readFileSync(new URL('../../studies/'+file,import.meta.url))
 console.log(file,source.length,'bytes, gzip level 6',gzipSync(source,{level:6}).length)
}
