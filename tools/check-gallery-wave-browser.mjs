import {chromium,firefox,webkit} from 'playwright'
import assert from 'node:assert/strict'
const [site,engine='chrome']=process.argv.slice(2)
const root=new URL('studies/',site)
const b=await ({chrome:chromium,firefox,webkit})[engine].launch(engine==='chrome'?{channel:engine}:{})
try{
 const p=await b.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(root+'site.css')
 const data=await p.evaluate(async base=>{
   const {waveAssets,loadWave}=await import('./wave.js')
   const results=[]
   for(const [name,spec] of Object.entries(waveAssets)){
     const remote=await loadWave(name,base,new AbortController().signal)
     const raw=await (await fetch(new URL(spec.wav,base))).arrayBuffer()
     const view=new Uint8Array(raw)
     if(raw.byteLength!==remote.byteLength||!new Uint8Array(remote).every((v,i)=>v===view[i]))throw Error('Wave data mismatch')
     const rates=[]
     for(const sampleRate of [32000,44100,48000]){
       const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext
       if(!Offline)break
       const ctx=new Offline(2,1024,sampleRate)
       const [a,b]=await Promise.all([raw,remote].map(x=>ctx.decodeAudioData(x.slice(0))))
       if(a.length!==b.length||b.numberOfChannels!==2||b.sampleRate!==sampleRate||Math.abs(a.length-spec.frames*sampleRate/32000)>=1)throw Error('Duration or format mismatch')
       for(let c=0;c<2;c++){
         const bytes=x=>{const arr=x.getChannelData(c);return new Uint32Array(arr.buffer,arr.byteOffset,arr.length)}
         const left=bytes(a),right=bytes(b)
         if(!left.every((v,i)=>v===right[i]))throw Error('Decoded channel mismatch at '+sampleRate)
       }
       rates.push([sampleRate,a.length])
     }
     const packet=new URL(spec.packet,base).href
     const requests=performance.getEntriesByType('resource').filter(r=>r.name===packet)
     results.push({name,rates,bytes:raw.byteLength,packet:requests.map(r=>r.decodedBodySize),wire:requests.map(r=>r.encodedBodySize),wavCount:performance.getEntriesByName(new URL(spec.wav,base).href).length,expected:spec.packedBytes})
   }
   return results
 },root.href)
 console.log(engine,JSON.stringify(data))
 assert.deepEqual(errors,[])
 for(const shot of data){
   assert.deepEqual(shot.packet,[shot.expected])
   assert.equal(shot.wavCount,1,'Unexpected WAV fallback')
   if(engine!=='webkit')assert.equal(shot.rates.length,3)
 }
}finally{await b.close()}
