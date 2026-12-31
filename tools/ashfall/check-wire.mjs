import assert from 'node:assert/strict'
import fs from 'node:fs'
import {names,skinBuffer as after} from '../../studies/ashfall/operator-buffer.js'

const root=new URL('../../studies/ashfall/',import.meta.url)
const read=name=>fs.readFileSync(new URL(name,root))
const original=read('astronaut.glb')
const source=JSON.parse(original.toString('utf8',20,20+original.readUInt32LE(12)))
const prim=source.meshes[0].primitives[0]
function bytes(id){
 const a=source.accessors[id],v=source.bufferViews[a.bufferView]
 const start=28+original.readUInt32LE(12)+(v.byteOffset||0)
 return original.subarray(start,start+v.byteLength)
}
const attrs=Object.values(prim.attributes).map(bytes)
const indices=bytes(prim.indices)
const id=new Uint32Array(indices.buffer,indices.byteOffset,indices.byteLength/4)
const points=attrs[0].length/12,count=id.length
const widths=[12,12,16,8,4,16]
const shader=read('performer.js').toString()
assert.equal(shader.match(/gl_VertexID/g).length,1)
assert(shader.includes('bary[gl_VertexID%3]=1.'))
globalThis.createImageBitmap=async()=>({close(){}})
async function capture(fn,packed){
 const calls=[],uploads=[],draws=[],requests=[],scratch=new Set()
 let vao=0
 globalThis.fetch=async url=>{
  const name=url.pathname.split('/').at(-1)
  requests.push(name)
  if(!packed&&name.startsWith('operator.'))return new Response(null,{status:404})
  return new Response(read(name))
 }
 const gl={
  TEXTURE0:33984,TEXTURE_2D:3553,RGBA:6408,UNSIGNED_BYTE:5121,TEXTURE_MIN_FILTER:10241,
  LINEAR_MIPMAP_LINEAR:9987,ARRAY_BUFFER:34962,ELEMENT_ARRAY_BUFFER:34963,STATIC_DRAW:35044,
  FLOAT:5126,TRIANGLES:4,UNSIGNED_INT:5125,
  isContextLost:()=>false,getExtension:()=>null,createTexture:()=>({}),bindTexture(){},activeTexture(){},
  texImage2D(){},texParameteri(){},generateMipmap(){},getUniformLocation(_,name){return name},
  createVertexArray:()=>++vao,bindVertexArray(){},createBuffer:()=>({}),bindBuffer(){},
  bufferData(target,data,usage){
   assert.equal(usage,gl.STATIC_DRAW)
   if(uploads.length>=7)scratch.add(data.buffer)
   uploads.push({target,bytes:Buffer.from(new Uint8Array(data.buffer,data.byteOffset,data.byteLength))})
  },
  enableVertexAttribArray(k){calls.push(k)},vertexAttribPointer(...args){calls.push(args)},
  uniform1i(){},drawArrays(...args){draws.push(args)},drawElements(...args){draws.push(args)}
 }
 const draw=await fn(gl,{},names)
 assert.equal(uploads.length,7)
 draw(false)
 assert.equal(uploads.length,7)
 draw(true)
 const initial=uploads.length
 draw(true);draw(false)
 assert.equal(uploads.length,initial)
 assert.deepEqual(draws[0],draws[3])
 assert.deepEqual(draws[1],draws[2])
 // Test the isolated pressure helmet with both index buffers and the
 // depth pass. Each corner must belong to a part mounted on the head.
 const expected=new Uint8Array(count)
 for(const [name,,first,n,,,owner] of source.extras.parts){
   if(name.startsWith('Helmet_')&&owner==='head')expected.fill(1,first,first+n)
 }
 assert(expected.some(x=>x)&&expected.some(x=>!x))
 for(const [wire,depth] of [[false,false],[true,false],[false,true]]){
   const first=draws.length
   draw(wire,depth,true)
   const seen=new Uint8Array(count)
   for(const [mode,n,type,offset] of draws.slice(first)){
     assert(mode===4&&type===5125&&offset%12===0&&n%3===0&&offset/4+n<=count)
     for(let i=offset/4;i<offset/4+n;i++)seen[i]++
   }
   assert.deepEqual(seen,expected)
 }
 draw(false)
 assert.deepEqual(draws.at(-1),draws[0])
 assert.deepEqual(requests.sort(),packed?['operator.geo','operator.maps']:['astronaut.glb','operator.geo','operator.maps'])
 return {uploads,calls,draws,scratch:[...scratch].map(b=>b.byteLength)}
}
for(const packed of [true,false]){
 const trial=await capture(after,packed)
 assert.deepEqual(trial.uploads.slice(0,7).map(x=>x.bytes),[...attrs,indices])
 assert.equal(trial.uploads.length,14)
 assert.deepEqual(trial.calls.slice(0,12),trial.calls.slice(12))
 assert.deepEqual(trial.draws[0],[4,count,5125,0])
 assert.deepEqual(trial.draws[1],[4,count,5125,0])
 assert.equal(trial.uploads[13].target,34963)
 const index=trial.uploads[13].bytes
 const remapped=new Uint32Array(index.buffer,index.byteOffset,index.length/4)
 const slots=new Uint32Array(points*3)
 const ranks=[0,0,0]
 let span=0
 for(let i=0;i<count;i++){
  const key=id[i]*3+i%3
  assert(key<slots.length)
  if(!slots[key]){
   const corner=i%3
   slots[key]=3*ranks[corner]+corner+1
   ranks[corner]++
  }
  assert.equal(remapped[i],slots[key]-1)
  assert.equal(remapped[i]%3,i%3)
  span=Math.max(span,remapped[i]+1)
 }
 for(const [k,width] of widths.entries()){
  const ref=Buffer.alloc(count*width)
  for(let i=0;i<count;i++)attrs[k].copy(ref,i*width,id[i]*width,(id[i]+1)*width)
  const current=trial.uploads[7+k].bytes
  assert.equal(current.length,width*span)
  const rebuilt=Buffer.alloc(ref.length)
  for(let i=0;i<count;i++){
   const offset=remapped[i]*width
   current.copy(rebuilt,i*width,offset,offset+width)
  }
  assert(rebuilt.equals(ref),'Mismatch in attribute '+k)
 }
 const sum=items=>items.reduce((n,v)=>n+v.bytes.length,0)
 const solid=sum(trial.uploads.slice(0,7))
 const wire=sum(trial.uploads.slice(7))
 const oldWire=count*widths.reduce((n,w)=>n+w,0)
 const scratch=trial.scratch.reduce((n,v)=>n+v,0)+slots.byteLength
 const oldScratch=count*Math.max(...widths)
 const retained=packed?solid:original.length
 console.log({packed,points,count,ranks,span,unused:span-ranks.reduce((n,v)=>n+v,0),solid,oldWire,wire,oldScratch,scratch,oldLivePeak:retained+oldScratch,newLivePeak:retained+scratch,oldTotal:solid+oldWire,newTotal:solid+wire})
}
