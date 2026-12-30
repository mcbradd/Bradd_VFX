import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import zlib from 'node:zlib'
import {createHash,webcrypto} from 'node:crypto'
import assert from 'node:assert/strict'

const root=path.dirname(fileURLToPath(import.meta.url))
const [folder=path.resolve(root,'../../studies/models'),mesh=path.join(folder,'pressure.mesh')]=process.argv.slice(2)
const {prepareMesh}=await import(pathToFileURL(path.resolve(folder,'loader.js')))
const expected='14729c233290229173b42570702e0451e4452f81e34e80f8995b1f588c5a6d06'
const files=Array.from({length:4},(_,i)=>fs.readFileSync(path.join(folder,'pressure-'+i+'.repeat')))
const original=fs.readFileSync(mesh)
const plain=files.map(data=>zlib.gunzipSync(data))
const cuts=[0,117100,208000,297500,368417]
const topology=18+12*(cuts[4]-cuts[3])
const nameOf=i=>'pressure-'+i+'.repeat'
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const check=payload=>zlib.gzipSync(payload,{level:1})
const results=[]

async function test(name,{part=-1,modify,missing=false,broken=false,split=false,unexpected=false,fail=false}={}){
  const calls=[]
  let result
  globalThis.fetch=async url=>{
    const file=url.pathname.split('/').pop()
    const fallback=file==='pressure.mesh'
    const i=fallback?-1:Number(file.split('-')[1].split('.')[0])
    assert.equal(file,fallback?'pressure.mesh':nameOf(i))
    assert.equal(url.search,fallback?'?v=7':'?v=2')
    calls.push(file)
    if(fallback)return fail?new Response(null,{status:404}):new Response(original)
    if(part===i&&missing)return new Response(null,{status:404})
    let data=files[i]
    if(part===i&&modify)data=check(modify(Buffer.from(plain[i])))
    if(part===i&&broken){
      data=Buffer.from(data)
      data[data.length-8]^=1
    }
    if(!split)return new Response(data)
    let pos=0
    return new Response(new ReadableStream({pull(controller){
      if(pos===data.length)return controller.close()
      const end=Math.min(data.length,pos+(pos<24?1:65521))
      controller.enqueue(data.subarray(pos,end))
      pos=end
    }}))
  }
  if(fail)await assert.rejects(prepareMesh('pressure'))
  else{
    const upload=await prepareMesh('pressure')
    const buffers=[]
    const mock=new Proxy({bufferData:(target,bytes)=>buffers.push(bytes)},{get:(o,k)=>o[k]??(()=>{})})
    upload(mock)
    assert.deepEqual(buffers.map(b=>b.byteLength),[368417*12,531414*12])
    assert.equal(buffers[0].buffer,buffers[1].buffer)
    const bytes=new Uint8Array(buffers[0].buffer,8,10797972)
    assert.equal(hash(bytes)===expected,!unexpected,name)
    result=bytes
  }
  assert.deepEqual(calls.slice(0,4),files.map((_,i)=>nameOf(i)))
  assert.equal(calls.filter(f=>f==='pressure.mesh').length,part<0||unexpected?0:1,name)
  results.push(name)
  return result
}
const meshBytes=await test('normal')
await test('fragmented',{split:true})
for(let i=0;i<4;i++){
  await test('missing '+i,{part:i,missing:true})
  await test('wrong stream '+i,{part:i,modify:()=>plain[(i+1)%4]})
  await test('truncated '+i,{part:i,modify:data=>data.subarray(0,-1)})
  await test('oversized '+i,{part:i,modify:data=>Buffer.concat([data,Buffer.from([0])])})
  await test('bad CRC '+i,{part:i,broken:true})
}
for(const byte of [0,4,8,9,10,17]){
  await test('header '+byte,{part:0,modify:data=>{data[byte]^=1;return data}})
}
for(const [name,offset,value] of [['bad first index',topology,1],['frontier deficit',topology+3,0],['overflow',topology+531414*3,255]]){
  await test(name,{part:3,modify:data=>{data[offset]=value;return data}})
}
for(const [name,distance,marker,extra] of [['zero',0,128,0],['future',1,128,0],['large',65536,128,0],['marker',1,192,0],['middle high byte',1,128,1]]){
  await test(name,{part:0,modify:data=>{
    const step=cuts[1]
    for(let i=0;i<6;i++)data[18+i*step]=0
    data[18]=distance&255
    data[18+step]=distance>>>16
    data[18+2*step]=(distance>>>8)&255
    data[18+3*step]=extra
    data[18+5*step]=marker
    return data
  }})
}
await test('missing topology',{part:3,modify:data=>data.subarray(0,topology)})
await test('missing index lane',{part:3,modify:data=>data.subarray(0,topology+531414*3)})
await test('both sources unavailable',{part:1,missing:true,fail:true})
// This is an intentional negative control. The header carries a version
// fingerprint. It cannot authenticate altered residuals with a fresh gzip CRC.
await test('valid gzip with altered normal',{part:0,modify:data=>{
  data[18+6*cuts[1]]^=2
  return data
},unexpected:true})
console.log('Passed',results.length,'cases, including the intentional valid-CRC mutation')
if(process.env.ASH_HASH_COST==='1'){
  const times=[]
  for(let i=0;i<6;i++){
    const start=performance.now()
    const value=Buffer.from(await webcrypto.subtle.digest('SHA-256',meshBytes)).toString('hex')
    assert.equal(value,expected)
    if(i>0)times.push(performance.now()-start)
  }
  times.sort((a,b)=>a-b)
  console.log('Node message digest only, ms',times,'median',times[2])
}
