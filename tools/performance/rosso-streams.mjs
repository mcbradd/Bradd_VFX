import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync,gunzipSync} from 'node:zlib'

const base=new URL('../../studies/',import.meta.url)
const read=name=>readFileSync(new URL(name,base))
const source=read('redline-car.js').toString('utf8')
const carURL=read('redline.js').toString('utf8').match(/redline-car\.js\?v=\d+/)?.[0]
assert(carURL,'The Redline entry must version its car module')
const expectedContacts='d51edc8507d06bf05f260923ae44ab647a5dafdc932b401a8d6e37e182dd0cf8'
const mesh=read('rosso.mesh'),r10=read('rosso.r10'),legacy=read('rosso.bfx')
const originalDigest=createHash('sha256').update(mesh).digest('hex')
assert.equal(originalDigest,'df3221d2cda08d8c651fcb08498d2fd3952d584dff1e140ede1dd005d7b8d5ed')
const data=gunzipSync(r10)
const decoder=source.slice(0,source.indexOf('async function loadGeometry()'))+'\nexport {restoreRosso}'
const {restoreRosso}=await import('data:text/javascript;base64,'+Buffer.from(decoder).toString('base64'))
assert.deepEqual(Buffer.from(restoreRosso(data)),mesh)

// Changes to a valid stream can evade shape checks. Verify that the
// original mesh digest is still enforced before the car is assembled.
const changed=(off,value)=>{
 const bytes=Buffer.from(data)
 bytes.writeUInt32LE(value,off)
 return gzipSync(bytes)
}
const mutations={
 header:changed(0,0),
 overlap:changed(20,103379),
 backref:changed(176,2),
 index:changed(176+106844*2+60499*14,65535),
 wrongBytes:changed(176+106844*2+23,0xffffffff),
 extra:gzipSync(Buffer.concat([data,Buffer.from([1])])),
 truncated:gzipSync(data.subarray(0,-1)),
 broken:r10.subarray(0,45)
}
const scenarios=['candidate','missing','fallback','unsupported','nohash','retry',...Object.keys(mutations)]
const originFetch=globalThis.fetch
const originStream=globalThis.DecompressionStream
const originCrypto=Object.getOwnPropertyDescriptor(globalThis,'crypto')
let reference
try{
 for(const mode of scenarios){
  const requested=[]
  const messages=[]
  const warn=console.warn
  console.warn=(...args)=>messages.push(String(args[0]))
  globalThis.DecompressionStream=mode==='unsupported'?undefined:originStream
  if(mode==='nohash')Object.defineProperty(globalThis,'crypto',{value:{},configurable:true})
  else Object.defineProperty(globalThis,'crypto',originCrypto)
  let fail=mode==='retry'
  globalThis.fetch=async(url,{signal})=>{
    const name=url.pathname.split('/').at(-1)
    assert.equal(url.search,'?v='+originalDigest.slice(0,12))
    requested.push(name)
    if(fail||name==='rosso.r10'&&['missing','fallback'].includes(mode)||name==='rosso.bfx'&&mode==='fallback')
      return new Response('',{status:404})
    const bytes=name==='rosso.r10'?(mutations[mode]??r10):name==='rosso.bfx'?legacy:mesh
    let offset=0
    return new Response(new ReadableStream({pull(controller){
      if(signal.aborted)return controller.error(new Error('Canceled'))
      if(offset===bytes.length)return controller.close()
      const next=offset<12?1:8191
      const chunk=bytes.subarray(offset,offset+next)
      offset+=chunk.length
      controller.enqueue(chunk)
    }}))
  }
  try{
    // The unmodified module is imported with a fresh cache key per scenario.
    const car=await import(new URL(carURL+'&test='+mode,base))
    if(fail){
      await assert.rejects(car.prepareCar(),/Rosso 404/)
      fail=false
      requested.length=0
    }
    const request=car.prepareCar()
    assert.equal(car.prepareCar(),request)
    await request
    await car.prepareCar()
    const contacts=car.roofContacts(512)
    assert.equal(contacts.length,512)
    const hits=createHash('sha256').update(JSON.stringify(contacts)).digest('hex')
    assert.equal(hits,expectedContacts,'Roof contact drift in '+mode)
    reference??=hits
    assert.equal(hits,reference)
    const sequence=['candidate','retry'].includes(mode)?['rosso.r10']:
      ['unsupported','nohash'].includes(mode)?['rosso.mesh']:
        mode==='fallback'?['rosso.r10','rosso.bfx','rosso.mesh']:['rosso.r10','rosso.bfx']
    assert.deepEqual(requested,sequence)
    console.log(mode,sequence.join(' → '),'contacts',contacts.length)
  }finally{console.warn=warn}
 }
}finally{
 globalThis.fetch=originFetch
 globalThis.DecompressionStream=originStream
 Object.defineProperty(globalThis,'crypto',originCrypto)
}
console.log('Verified all mesh bytes',originalDigest,'and all roof contacts',reference)
