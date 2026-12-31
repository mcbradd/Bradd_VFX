// node tools/ashfall/ash/pack.mjs [--check]
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {decodeWind} from '../../../studies/ashfall/wind-codec.js'

const directory=new URL('../../../studies/ashfall/',import.meta.url)
for(const name of ['ash','weather']){
 const raw=readFileSync(new URL(name+'.bin',directory))
 const target=new URL(name+'.wind',directory)
 const frames=raw.readUInt32LE(12)
 const stride=(raw.length-32)/frames
 const deltas=Buffer.alloc(raw.length)
 raw.copy(deltas,0,0,32)
 let pos=32
 for(let c=0;c<4;c++){
   for(let i=32+c;i<raw.length;i+=4){
     deltas[pos++]=raw[i]-(i>=32+stride?raw[i-stride]:0)
   }
 }
 assert.equal(pos,raw.length)
 const packed=process.argv.includes('--check')?readFileSync(target):gzipSync(deltas,{level:9})
 const restored=Buffer.from(decodeWind(gunzipSync(packed)))
 assert.ok(raw.equals(restored),'Wind cache does not match '+name)
 if(!process.argv.includes('--check'))writeFileSync(target,packed)
 console.log(name,raw.length,'->',packed.length,'bytes. Restored exactly.')
}
