import assert from 'node:assert/strict'
import fs from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
const read=file=>fs.readFileSync(new URL(file,import.meta.url))
const src=read('../studies/wave.js').toString()
const {restore,loadWave,waveAssets}=await import('data:text/javascript;base64,'+Buffer.from(src+'\nexport {restore}').toString('base64'))
const sha=data=>createHash('sha256').update(data).digest('hex')
const base='https://example.invalid/studies/'
for(const [name,asset] of Object.entries(waveAssets)){
 const raw=read('../studies/'+name+'.wav')
 const packet=read('../studies/'+name+'.wgp')
 assert.equal(sha(raw),asset.sha)
 assert.equal(sha(packet),asset.packedSHA)
 const planes=gunzipSync(packet)
 const t=performance.now()
 assert.deepEqual(Buffer.from(restore(planes,asset)),raw)
 const cpu=performance.now()-t
 console.log(name,'bytes',raw.length,packet.length,'single cold inverse and check ms',cpu.toFixed(2))
 const changed=Buffer.from(planes)
 changed[changed.length-1]^=1
 const corrupt=gzipSync(changed)
 const altered=Buffer.from(raw)
 altered[altered.length-1]^=1
 const modes=['normal','missing','corrupt','tiny','oversize','wrong-source','wrong-wav','no-stream','abort','stalled-body','stalled-digest','stalled-fetch']
 const original={fetch:globalThis.fetch,stream:globalThis.DecompressionStream,timeout:globalThis.setTimeout,crypto:Object.getOwnPropertyDescriptor(globalThis,'crypto')}
 try{
   for(const mode of modes){
     const requests=[]
     const attempt=new AbortController()
     const stall=mode.startsWith('stalled-')
     if(stall)globalThis.setTimeout=(fn,ms,...args)=>original.timeout(fn,ms===7500?20:ms,...args)
     if(mode==='no-stream')globalThis.DecompressionStream=undefined
     if(mode==='stalled-digest'){
       const real=globalThis.crypto.subtle
       let first=true
       Object.defineProperty(globalThis,'crypto',{configurable:true,value:{subtle:{digest(...args){
         if(first){first=false;return new Promise(()=>{})}
         return real.digest(...args)
       }}}})
     }
     globalThis.fetch=async url=>{
       const packed=url.pathname.endsWith('.wgp')
       requests.push(packed?'packed':'wav')
       assert.equal(url.href,new URL(packed?asset.packet:asset.wav,base).href)
       if(!packed)return new Response(mode==='wrong-wav'?altered:raw)
       if(mode==='abort'){attempt.abort();throw Error('Cancelled')}
       if(mode==='missing'||mode==='wrong-wav')return new Response(null,{status:404})
       if(mode==='corrupt')return new Response(corrupt)
       if(mode==='tiny')return new Response(packet.subarray(0,17))
       if(mode==='oversize')return new Response(gzipSync(Buffer.concat([planes,Buffer.alloc(1)])))
       if(mode==='wrong-source')return new Response(read('../studies/'+(name==='ashfall'?'redline':'ashfall')+'.wgp'))
       if(mode==='stalled-body')return new Response(new ReadableStream({pull(){return new Promise(()=>{})}}))
       if(mode==='stalled-fetch')return new Promise(()=>{})
       return new Response(packet)
     }
     const result=loadWave(name,base,attempt.signal)
     if(mode==='abort'||mode==='wrong-wav')await assert.rejects(result,mode==='abort'?/cancelled/:/digest mismatch/)
     else assert.deepEqual(Buffer.from(await result),raw)
     assert.deepEqual(requests,mode==='no-stream'?['wav']:['normal','abort'].includes(mode)?['packed']:['packed','wav'])
     globalThis.setTimeout=original.timeout
     globalThis.DecompressionStream=original.stream
     Object.defineProperty(globalThis,'crypto',original.crypto)
   }
 }finally{
   globalThis.fetch=original.fetch
   globalThis.setTimeout=original.timeout
   globalThis.DecompressionStream=original.stream
   Object.defineProperty(globalThis,'crypto',original.crypto)
 }
 console.log(name,'passed',modes.length,'paths')
}
