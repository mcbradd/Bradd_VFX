import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
const read=name=>fs.readFileSync(new URL('../../studies/ashfall/'+name,import.meta.url))
const raw=read('take.bin'),packed=read('take.atk')
const text=read('performer.js').toString()
const source=text.slice(text.indexOf('const takeSHA='),text.indexOf('export async function createPerformer'))+
 '\nexport {restoreTake,loadTake,verifyTake,takeSHA,takePackedSHA,takePayload,takeRows,takeColumns}'
const decode=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
const report={digest:decode.takeSHA,packed:decode.takePackedSHA,version:decode.takeSHA,
  payload:decode.takePayload,frames:decode.takeRows,columns:decode.takeColumns}
const sha=data=>createHash('sha256').update(data).digest('hex')
assert.equal(sha(raw),report.digest)
assert.equal(sha(packed),report.packed)
const payload=gunzipSync(packed)
assert.equal(payload.length,report.payload)
const checkRaw=data=>assert.deepEqual(Buffer.from(data),raw)
checkRaw(decode.restoreTake(payload))
const changed=Buffer.from(payload)
const put=(off,word)=>changed.writeUInt16LE(word,off)
put(16,report.frames)
assert.throws(()=>decode.restoreTake(changed),/frame/)
put(16,0)
put(16+361*2,report.columns)
assert.throws(()=>decode.restoreTake(changed),/dictionary/)
assert.throws(()=>decode.restoreTake(payload.subarray(0,-1)),/header/)
const altered=Buffer.from(payload)
altered[altered.length-1]^=1
await assert.rejects(decode.verifyTake(decode.restoreTake(altered),report.digest),/digest/)
const saved={fetch:globalThis.fetch,crypto:Object.getOwnPropertyDescriptor(globalThis,'crypto'),stream:globalThis.DecompressionStream}
const base='https://example.invalid/studies/ashfall/performer.js'
const modes=['packed','missing','bad-header','short','long','bad-raw','no-stream','no-crypto','abort','loss','stall','stall-raw']
const normalTimeout=globalThis.setTimeout
try{
 for(const mode of modes){
  const controller=new AbortController(),requests=[]
  globalThis.DecompressionStream=saved.stream
  Object.defineProperty(globalThis,'crypto',saved.crypto)
  const check=()=>{if(controller.signal.aborted)throw Error('Context changed')}
  if(mode==='no-stream')globalThis.DecompressionStream=undefined
  if(mode==='no-crypto')Object.defineProperty(globalThis,'crypto',{value:null,configurable:true})
  globalThis.setTimeout=(fn,ms,...args)=>normalTimeout(fn,ms===12000?20:ms,...args)
  globalThis.fetch=async(url,{signal})=>{
   const isPacked=url.pathname.endsWith('take.atk')
   requests.push(isPacked?'packed':'raw')
   assert.equal(url.search,'?v='+(isPacked?report.packed:report.version))
   if(isPacked&&mode==='missing')return new Response('',{status:404})
   if(isPacked&&mode==='abort')throw Error('Aborted')
   if(isPacked&&mode==='loss')controller.abort()
   if(isPacked&&mode==='stall'||mode==='stall-raw'){
    return new Response(new ReadableStream({start(c){
     c.enqueue(new Uint8Array(17))
     signal.addEventListener('abort',()=>c.error(Error('idle timeout')),{once:true})
    }}))
   }
   let bytes=Buffer.from(isPacked?packed:raw)
   if(isPacked&&mode==='bad-header'||mode==='bad-raw')bytes[8]^=1
   if(isPacked&&mode==='short')bytes=bytes.subarray(0,-1)
   if(isPacked&&mode==='long')bytes=Buffer.concat([bytes,Buffer.alloc(1)])
   let pos=0
   return new Response(new ReadableStream({pull(c){
    if(signal.aborted){c.error(Error('aborted'));return}
    if(pos===bytes.length){c.close();return}
    const end=Math.min(bytes.length,pos+(pos<17?1:8191))
    c.enqueue(bytes.subarray(pos,end))
    pos=end
   }}))
  }
  const result=decode.loadTake(base,controller.signal,check)
  if(mode==='stall-raw')await assert.rejects(result,/idle timeout/)
  else if(mode==='bad-raw'||mode==='loss')await assert.rejects(result,mode==='loss'?/Context changed/:/digest/)
  else checkRaw(await result)
  assert.deepEqual(requests,['no-stream','no-crypto'].includes(mode)?['raw']:['packed','loss'].includes(mode)?['packed']:['packed','raw'])
 }
}finally{
 globalThis.fetch=saved.fetch
 globalThis.setTimeout=normalTimeout
 globalThis.DecompressionStream=saved.stream
 Object.defineProperty(globalThis,'crypto',saved.crypto)
}
console.log('Verified all',raw.length/4,'words, guarded corruption and',modes.length,'loader paths')
