import assert from 'node:assert/strict'
import fs from 'node:fs'
import { gzipSync,gunzipSync } from 'node:zlib'
import { skinBuffer } from '../../studies/ashfall/skin-buffer.js'

const directory=new URL('../../studies/ashfall/',import.meta.url)
const asset=fs.readFileSync(new URL('pressure.skp',directory))
const master=fs.readFileSync(process.argv[2]??new URL('pressure.bin',directory))
const source=gunzipSync(master)
const raw=gunzipSync(asset)
const [,points,count,colors]=new Uint32Array(source.buffer,source.byteOffset,4)
const offset=16+colors*16, end=offset+points*16
const words=new Uint32Array(source.buffer,source.byteOffset+offset,points*4)
const indices=new Uint32Array(source.buffer,source.byteOffset+end,count)
const legacyFetch=globalThis.fetch
const crypto=Object.getOwnPropertyDescriptor(globalThis,'crypto')
const cases=[]

function mock(){
 const uploads=[],draws=[]
 const gl={
   isContextLost:()=>false,isProgram:()=>true,
   ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,STATIC_DRAW:3,TRIANGLES:4,UNSIGNED_INT:5,
   createVertexArray:()=>({}),createBuffer:()=>({}),bindVertexArray(){},bindBuffer(){},
   bufferData:(target,bytes)=>uploads.push({target,bytes}),
   getUniformLocation:()=>7,enableVertexAttribArray(){},vertexAttribPointer(){},
   uniform4fv(location,swatches){
     assert.equal(location,7)
     assert(Buffer.from(swatches.buffer,swatches.byteOffset,swatches.byteLength).equals(source.subarray(16,offset)))
   },
   drawElements(...args){draws.push(args)},
   drawArrays(...args){draws.push(args)}
 }
 return {gl,uploads,draws}
}

function changed(index,value){
 const copy=Buffer.from(raw)
 copy[index]=value
 return gzipSync(copy)
}
async function check(name,choice,expected){
 const {gl,uploads,draws}=mock()
 if(name==='lost context')gl.isContextLost=()=>true
 if(name==='stale program')gl.isProgram=()=>false
 const requests=[]
 globalThis.fetch=async url=>{
   const file=url.pathname.split('/').pop()+url.search
   requests.push(file)
   if(file==='pressure.bin?v=1')return new Response(name==='bad legacy'?new Uint8Array([0]):master)
   assert.equal(file,'pressure.skp?v=1')
   if(choice===null)return new Response(null,{status:404})
   if(name==='fragmented'){
     let at=0
     return new Response(new ReadableStream({pull(controller){
       if(at===asset.length)return controller.close()
       const next=Math.min(asset.length,at+(at<17?1:8191))
       controller.enqueue(asset.subarray(at,next))
       at=next
     }}))
   }
   return new Response(choice)
 }
 if(name==='no crypto')Object.defineProperty(globalThis,'crypto',{value:undefined,configurable:true})
 try{
   if(expected==='reject'){
     await assert.rejects(skinBuffer(gl,{}))
     assert.equal(uploads.length,0)
   }else{
     const draw=await skinBuffer(gl,{})
     assert.equal(uploads.length,2)
     const [body,element]=uploads
     assert.equal(body.bytes.byteLength,points*16)
     assert.equal(element.bytes.byteLength,count*4)
     const records=new Uint32Array(body.bytes.buffer,body.bytes.byteOffset,points*4)
     for(let i=0;i<count;i++){
       const a=element.bytes[i]*4,b=indices[i]*4
       for(let k=0;k<4;k++)if(records[a+k]!==words[b+k])throw Error('Changed word at corner '+i)
     }
     draw(false)
     assert.deepEqual(draws[0],[gl.TRIANGLES,count,gl.UNSIGNED_INT,0])
     if(name==='round trip'){
       draw(true)
       draw(true)
       draw(false)
       assert.equal(uploads.length,3)
       assert.equal(uploads[2].bytes.length,count*4)
       assert.deepEqual(draws[1],[gl.TRIANGLES,0,count])
       assert.deepEqual(draws[2],draws[1])
       assert.deepEqual(draws[3],draws[0])
       for(let i=0;i<count;i++){
         for(let k=0;k<4;k++)if(uploads[2].bytes[i*4+k]!==words[indices[i]*4+k])throw Error('Wire mismatch '+i)
       }
     }
   }
   const path=name==='no crypto'?['pressure.bin?v=1']:(expected==='packed'||name==='lost context'||name==='stale program')?['pressure.skp?v=1']:['pressure.skp?v=1','pressure.bin?v=1']
   assert.deepEqual(requests,path,name)
   cases.push(name)
 }finally{
   if(crypto)Object.defineProperty(globalThis,'crypto',crypto)
   globalThis.fetch=legacyFetch
 }
}

await check('round trip',asset,'packed')
await check('fragmented',asset,'packed')
await check('missing',null,'legacy')
await check('truncated gzip',asset.subarray(0,-8),'legacy')
await check('truncated payload',gzipSync(raw.subarray(0,-1)),'legacy')
await check('oversized',gzipSync(Buffer.concat([raw,Buffer.alloc(1)])),'legacy')
await check('wrong header',changed(0,0),'legacy')
await check('changed swatch',changed(16,raw[16]^1),'legacy')
await check('changed vertex',changed(offset,raw[offset]^1),'legacy')
await check('invalid first distance',changed(end,1),'legacy')
await check('changed valid index',changed(end+5,4),'legacy')
await check('no crypto',asset,'legacy')
await check('lost context',asset,'reject')
await check('stale program',asset,'reject')
await check('bad legacy',null,'reject')
console.log('Verified',cases.length,'cases,',count,'corners,',points,'records and wire reuse')