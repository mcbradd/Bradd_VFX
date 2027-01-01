export const waveAssets={"ashfall":{"wav":"ashfall.wav?v=4","packet":"ashfall.wgp?v=624635f597c76e25b9b9fbae5918ef2c1a51305b79d629172bb80825db6e2387","bytes":1925602,"packedBytes":1117258,"header":270,"frames":481333,"order":2,"zig":1,"sha":"ccd30ef497dd41d0ebd26e108cdd529ba010171e5aabea9df8f439921dcc3c1d","packedSHA":"624635f597c76e25b9b9fbae5918ef2c1a51305b79d629172bb80825db6e2387"},"redline":{"wav":"redline.wav?v=2","packet":"redline.wgp?v=58978d7979b451c644d917026eed635495ef6c26fe9d64c49edf2a9140fad176","bytes":1925376,"packedBytes":1675686,"header":44,"frames":481333,"order":1,"zig":0,"sha":"7fdfc5de77dea066bfaec802f519f1b6dc11b7ce4ed2e0d32e082c8ed8441be8","packedSHA":"58978d7979b451c644d917026eed635495ef6c26fe9d64c49edf2a9140fad176"},"undertow":{"wav":"undertow.wav?v=1","packet":"undertow.wgp?v=8e300723f18bb642975e8ccbba608675c3e42b26ba196b9d6ff205074c72834f","bytes":1920044,"packedBytes":946928,"header":44,"frames":480000,"order":2,"zig":1,"sha":"6f9b4154ea158c6f75065bb46f514bb2428aa2f0438aab97a409d22b347e15d7","packedSHA":"8e300723f18bb642975e8ccbba608675c3e42b26ba196b9d6ff205074c72834f"}}

function bounded(promise,signal){
 return new Promise((resolve,reject)=>{
   const abort=()=>reject(Error('Gallery audio cancelled'))
   signal.addEventListener('abort',abort,{once:true})
   promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort))
   if(signal.aborted)abort()
 })
}

function restore(data,asset){
 const {frames,bytes,header,order,zig}=asset
 if(data.byteLength!==bytes||header+4*frames!==bytes||header<44||header%2||
    (order!==1&&order!==2)||data[0]!==82||data[1]!==73||data[2]!==70||data[3]!==70)
   throw Error('Invalid gallery audio packet')
 const result=new Uint8Array(bytes)
 result.set(data.subarray(0,header))
 const out=new DataView(result.buffer)
 const lo=header,hi=header+frames,sideLo=hi+frames,sideHi=sideLo+frames
 let dm=0,ds=0,m=0,s=0
 for(let i=0,j=header;i<frames;i++,j+=4){
   let a=data[lo+i]|data[hi+i]<<8,b=data[sideLo+i]|data[sideHi+i]<<8
   if(zig){
     a=(a>>>1)^-(a&1)
     b=(b>>>1)^-(b&1)
   }
   if(order===2){
     dm=(dm+a)&65535
     ds=(ds+b)&65535
     a=dm;b=ds
   }
   m=(m+a)&65535
   s=(s+b)&65535
   const left=m-((s<<16)>>17)
   out.setUint16(j,left,true)
   out.setUint16(j+2,left+s,true)
 }
 return result.buffer
}

async function verify(data,asset){
 if(data.byteLength!==asset.bytes)throw Error('Unexpected gallery WAV length')
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
 const actual=Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')
 if(actual!==asset.sha)throw Error('Gallery WAV digest mismatch')
 return data
}

async function readWave(stream,size,signal){
 const reader=stream.getReader(),data=new Uint8Array(size)
 let offset=0
 const stop=()=>{reader.cancel().catch(()=>{})}
 signal.addEventListener('abort',stop,{once:true})
 try{
   while(!signal.aborted){
     const {done,value}=await reader.read()
     if(done)break
     if(value.byteLength>size-offset)throw Error('Oversized gallery audio')
     data.set(value,offset);offset+=value.byteLength
   }
   if(signal.aborted||offset!==size)throw Error('Incomplete gallery audio')
   return data
 }catch(error){
   stop()
   throw error
 }finally{signal.removeEventListener('abort',stop)}
}

export async function loadWave(name,base,signal){
 const asset=waveAssets[name]
 if(!asset)throw Error('Unknown gallery soundtrack')
 if(!globalThis.crypto?.subtle)throw Error('Gallery audio verification unavailable')
 const check=()=>{if(signal.aborted)throw Error('Gallery audio cancelled')}
 check()
 if(globalThis.DecompressionStream){
   const controller=new AbortController()
   const stop=()=>controller.abort()
   signal.addEventListener('abort',stop,{once:true})
   const timer=setTimeout(stop,7500)
   try{
     const response=await bounded(fetch(new URL(asset.packet,base),{signal:controller.signal}),controller.signal)
     if(!response.ok||!response.body)throw Error('Missing gallery packet')
     const inflated=response.body.pipeThrough(new DecompressionStream('gzip'))
     const bytes=await bounded(readWave(inflated,asset.bytes,controller.signal),controller.signal)
     const result=await bounded(verify(restore(bytes,asset),asset),controller.signal)
     check()
     if(controller.signal.aborted)throw Error('Expired gallery audio')
     return result
   }catch(error){check()}
   finally{
     clearTimeout(timer)
     signal.removeEventListener('abort',stop)
     stop()
   }
 }
 check()
 const response=await bounded(fetch(new URL(asset.wav,base),{signal}),signal)
 if(!response.ok||!response.body)throw Error('Missing original gallery audio')
 const bytes=await bounded(readWave(response.body,asset.bytes,signal),signal)
 check()
 const result=await bounded(verify(bytes.buffer,asset),signal)
 check()
 return result
}
