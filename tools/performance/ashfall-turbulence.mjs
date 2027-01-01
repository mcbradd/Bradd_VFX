// Compare the complete RGBA8 field against the last generator in meteor.js.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {noiseVolume,randomSequence} from '../../studies/ashfall/turbulence.js'
import {createMeteor} from '../../studies/ashfall/meteor.js'
const root=fileURLToPath(new URL('../../',import.meta.url))
const source=execFileSync('git',['show','3341a46:studies/ashfall/meteor.js'],{cwd:root}).toString()
const body=source.slice(source.indexOf('function randomSequence'),source.indexOf('function mantleRadius'))
const original=await import('data:text/javascript;base64,'+Buffer.from(body+'\nexport {noiseVolume,randomSequence}').toString('base64'))
for(const seed of [73,733,351,2048,903,604,5616]){
  const a=original.randomSequence(seed),b=randomSequence(seed)
  for(let i=0;i<10000;i++)assert.equal(a(),b())
}
const times=[[],[]],generators=[original.noiseVolume,noiseVolume]
let expected
for(let i=0;i<6;i++)for(const j of [i%2,1-i%2]){
  const start=performance.now()
  const bytes=generators[j]()
  times[j].push(Math.round(performance.now()-start))
  expected??=bytes
  assert.equal(bytes.length,1048576)
  assert.deepEqual(bytes,expected)
}
console.log({times,sha256:createHash('sha256').update(expected).digest('hex')})
let delivered
globalThis.self={postMessage({name,mesh},buffers){
  assert.equal(name,'turbulence')
  delivered=structuredClone(mesh,{transfer:buffers})
  assert.equal(mesh.byteLength,0)
}}
await import('../../studies/ashfall/mesh-worker.js')
self.onmessage({data:{name:'turbulence'}})
assert.deepEqual(delivered,expected)
globalThis.matchMedia=()=>({matches:false})
const field={}
const uploads=[]
const gl=new Proxy({
  isTexture:object=>object===field,isContextLost:()=>false,
  texImage3D(...args){uploads.push(args.at(-1))}
},{get:(obj,key)=>obj[key]??(()=>{})})
const api={gl,program(){},afterLinks(){}}
for(const result of [delivered,null,new Uint8Array(19)]){
  assert.equal(typeof await createMeteor(api,field,Promise.resolve(result)),'function')
  assert.deepEqual(uploads.at(-1),expected)
}
assert.equal(uploads[0],delivered)
await assert.rejects(createMeteor(api,{},Promise.resolve(delivered)),/context changed/)
gl.isContextLost=()=>true
await assert.rejects(createMeteor(api,field,Promise.resolve(delivered)),/context changed/)
assert.equal(uploads.length,3)
console.log('Exact generator, transfer, upload, fallback, malformed response and context loss checks passed')
