import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const base=new URL('../../studies/ashfall/',import.meta.url)
const trial=base
const read=(name,root=base)=>fs.readFileSync(new URL(name,root))
const hash=data=>createHash('sha256').update(data).digest('hex')
const {createPerformer}=await import(new URL('performer.js',trial))
const {runtime}=await import(new URL('runtime.js',trial))
const {names,tableBytes,boneCount,weightCount}=await import(new URL('operator-buffer.js?v=64513',trial))
const glb=read('astronaut.glb'),offset=glb.readUInt32LE(12)
const doc=JSON.parse(glb.toString('utf8',20,20+offset))
const prim=doc.meshes[0].primitives[0]
const bytes=index=>{
 const view=doc.bufferViews[doc.accessors[index].bufferView]
 const pos=offset+28+(view.byteOffset||0)
 return glb.subarray(pos,pos+view.byteLength)
}
const poseBytes=doc.skins[0].joints.length*64
const attrs=Object.values(prim.attributes).map(bytes)
const indices=bytes(prim.indices),corners=new Uint32Array(indices.buffer,indices.byteOffset,indices.length/4)
const layout=JSON.parse(read('operator-buffer.js',trial).toString().split('\n')[0].slice(13))
const poses=JSON.parse(read('pose.json')),take=read('take.bin'),loops=read('operator.loops')
const header=JSON.parse(read('operator-buffer.js').toString().split('\n')[0].slice(13))
assert.deepEqual(layout,header)
assert.equal(layout.source,hash(glb))
assert.equal(tableBytes,16*(Math.ceil(header.counts[4]/4)+header.counts[5]))
assert.ok(tableBytes>0&&tableBytes<layout.points*16)
assert.ok(poseBytes<=16384)
assert.equal(names.length,76)
assert.equal(poses.length,361)
const loaded=new Map()
globalThis.matchMedia=()=>({matches:false})
globalThis.createImageBitmap=async()=>({close(){}})
function mock(mode){
 const programs=[],draws=[],uploads=[],binding=new Map(),buffers=new Map(),textures=[]
 let vao,p,framebuffer
 const gl=new Proxy({
  MAX_UNIFORM_BLOCK_SIZE:1,MAX_VERTEX_UNIFORM_BLOCKS:2,MAX_UNIFORM_BUFFER_BINDINGS:3,
  ARRAY_BUFFER:4,UNIFORM_BUFFER:5,ELEMENT_ARRAY_BUFFER:6,UNSIGNED_SHORT:7,
  LINK_STATUS:8,INVALID_INDEX:0xffffffff,FRAMEBUFFER_COMPLETE:9,UNIFORM_BLOCK_DATA_SIZE:10,
  BUFFER_SIZE:11,FLOAT:5126,UNSIGNED_BYTE:5121,UNSIGNED_INT:5125,TRIANGLES:4,
  drawingBufferWidth:1920,drawingBufferHeight:1080,canvas:new EventTarget(),
  isContextLost:()=>false,getExtension:()=>null,
  getParameter:k=>k===1?(mode==='limit'?tableBytes-1:mode==='minimum'?16384:Math.max(tableBytes,16384)):k===2?12:24,
  checkFramebufferStatus:()=>9,
  createProgram(){const obj={stages:[],blocks:new Map()};programs.push(obj);return obj},
  createShader:()=>({}),shaderSource:(s,text)=>s.src=text,attachShader:(p,s)=>p.stages.push(s.src),
  getProgramParameter:p=>!(mode==='link'&&p.stages[0].includes('SkinTables')),
  deleteProgram:p=>p.discarded=true,
  getUniformBlockIndex:(p,k)=>k==='Take'?0:mode==='invalid'?0xffffffff:1,
  getActiveUniformBlockParameter:()=>mode==='size'?tableBytes+16:tableBytes,
  uniformBlockBinding:(p,index,slot)=>p.blocks.set(index,slot),
  getUniformLocation:(_,key)=>key,
  useProgram:program=>{p=program},
  createBuffer:()=>({}),
  deleteBuffer:buffer=>{buffer.deleted=true},
  bindBuffer:(target,buffer)=>{buffers.set(target,buffer);if(target===6)vao.index=buffer},
  bufferData:(target,data)=>{
    const object=buffers.get(target)
    object.bytes=typeof data==='number'?Buffer.alloc(data):Buffer.from(new Uint8Array(data.buffer,data.byteOffset,data.byteLength))
    uploads.push({target,object})
  },
  bufferSubData:(target,off,data,begin,n)=>{
    const object=buffers.get(target)
    Buffer.from(data.buffer,data.byteOffset+begin*4,n*4).copy(object.bytes,off)
  },
  getBufferParameter:target=>mode==='allocation'?0:buffers.get(target).bytes.length,
  bindBufferBase:(target,index,buffer)=>{binding.set(index,buffer);buffers.set(target,buffer)},
  createVertexArray:()=>({attributes:[]}),bindVertexArray:v=>{vao=v},
  vertexAttribPointer:(k,size,type,normalized,stride,off)=>vao.attributes[k]={size,type,normalized,stride,off,buffer:buffers.get(4)},
  vertexAttribIPointer:(k,size,type,stride,off)=>vao.attributes[k]={size,type,stride,off,integer:true,buffer:buffers.get(4)},
  bindFramebuffer:(_,f)=>{framebuffer=f},
  drawElements:(kind,count,type,offset)=>{
    assert.equal(kind,4);assert.equal(type,5125)
    assert.equal(p.blocks.get(0),0)
    const skin=!!p.stages[0].includes('SkinTables')
    assert.equal(!!binding.get(1),skin)
    if(skin)assert.equal(p.blocks.get(1),1)
    draws.push({count,offset,vao,p,skin,depth:!!framebuffer,table:binding.get(1)?.bytes,pose:Buffer.from(binding.get(0).bytes)})
  }
 },{get:(o,k)=>k in o?o[k]:k.startsWith('create')?()=>({}):()=>{}})
 return {gl,programs,draws,uploads,binding}
}
function validate(draw,wire,studio){
 const {vao,skin,table}=draw
 const attributes=vao.attributes
 const arr=attributes.map(a=>a.buffer.bytes)
 const idData=vao.index.bytes
 const id=new Uint32Array(idData.buffer,idData.byteOffset,idData.length/4)
 assert.equal(id.length,corners.length)
 assert.equal(attributes[4].integer,skin?true:undefined)
 assert.equal(attributes[4].type,skin?7:5121)
 assert.equal(attributes[4].size,skin?2:4)
 assert.equal(!!attributes[5],!skin)
 assert.equal(!!attributes[6],wire&&studio)
 if(!wire)assert.ok(idData.equals(indices))
 const width=[12,12,16,8,4,16]
 const count=arr[0].length/12
 let checked=0
 const slots=new Uint32Array(count)
 const check=(point,slot)=>{
   for(let k=0;k<(skin?4:6);k++){
     const a=arr[k],b=attrs[k],len=width[k]
     for(let j=0;j<len;j++)if(a[slot*len+j]!==b[point*len+j])throw Error('Attribute mismatch '+k)
   }
   if(skin){
     const j=arr[4].readUInt16LE(slot*4),w=arr[4].readUInt16LE(slot*4+2)
     if(j>=boneCount||w>=weightCount)throw Error('Dictionary range')
     for(let c=0;c<4;c++){
       if(table[j*4+c]!==attrs[4][point*4+c])throw Error('Joint mismatch')
       if(table.readUInt32LE((Math.ceil(boneCount/4)+w)*16+c*4)!==attrs[5].readUInt32LE(point*16+c*4))throw Error('Weight mismatch')
     }
   }
   checked++
 }
 if(!wire)for(let point=0;point<count;point++)check(point,point)
 for(let i=0;i<id.length;i++){
   const slot=id[i],point=corners[i]
   if(!wire)continue
   if(slot%3!==i%3||slot>=count)throw Error('Corner residue')
   if(studio&&arr[6][slot]!==Number(!(loops[Math.floor(i/3)]&(1<<(i%3)))))throw Error('Hidden edge')
   if(!slots[slot]){check(point,slot);slots[slot]=point+1}
   if(slots[slot]!==point+1)throw Error('Corner identity')
 }
 const size=arr.reduce((n,b)=>n+b.length,0)+idData.length
 return {count,checked,size}
}
const results={}
for(const mode of ['gallery','studio','minimum','master','limit','link','invalid','size','allocation','missingCrypto','missingStream','corrupt','restore']){
 const studio=mode!=='gallery'
 const state=mock(mode)
 const {gl,draws,programs,binding}=state
 let live=true
 const fetches=[]
 const crypto=Object.getOwnPropertyDescriptor(globalThis,'crypto'),stream=globalThis.DecompressionStream
 if(mode==='missingCrypto')Object.defineProperty(globalThis,'crypto',{configurable:true,value:null})
 if(mode==='missingStream')globalThis.DecompressionStream=undefined
 globalThis.fetch=async url=>{
   const name=new URL(url).pathname.split('/').at(-1)
   fetches.push(name)
   if(mode==='master'&&name==='operator.geo')return new Response(null,{status:404})
   if(mode==='corrupt'&&name==='operator.geo')return new Response(new Uint8Array(22))
   if(!loaded.has(name))loaded.set(name,read(name))
   return new Response(loaded.get(name))
 }
 const api=runtime(gl,null,studio)
 const render=await createPerformer(api,poses,studio)
 api.finishLinks()
 if(mode==='missingCrypto')Object.defineProperty(globalThis,'crypto',crypto)
 if(mode==='missingStream')globalThis.DecompressionStream=stream
 const compact=['gallery','studio','restore'].includes(mode)
 assert.equal(programs.filter(p=>!p.discarded).length,2)
 assert.equal(programs.filter(p=>!p.discarded)[0].stages[0].includes('SkinTables'),compact)
 const update=(frame,pass,helmetOnly=false,lightAngle=0)=>{
   const first=draws.length
   render({frame,pass,helmetOnly,lightAngle})
   assert.equal(binding.get(0),null)
   assert.ok(!binding.get(1))
   const result=draws.slice(first)
   for(const draw of result){
     assert.equal(draw.skin,compact)
     assert.ok(draw.pose.equals(take.subarray(frame*poseBytes,(frame+1)*poseBytes)))
   }
   return result
 }
 const solid=update(0,0)
 assert.equal(solid.length,2)
 assert.equal(solid[0].depth,true)
 assert.equal(solid[0].vao,solid[1].vao)
 const a=validate(solid[0],false,studio)
 assert.equal(a.count,layout.points)
 const wire=update(0,4)
 assert.equal(wire.length,1)
 const b=validate(wire[0],true,studio)
 assert.notEqual(wire[0].vao,solid[0].vao)
 assert.equal(update(0,5)[0].vao,wire[0].vao)
 assert.equal(update(0,6)[0].vao,solid[0].vao)
 assert.equal(update(0,6,false,1).length,2)
 const helmet=update(360,5,true)
 assert.equal(helmet.length,layout.helmet.length*2)
 for(const part of [helmet.slice(0,layout.helmet.length),helmet.slice(layout.helmet.length)]){
   assert.deepEqual(part.map(d=>[d.offset/4,d.count]),layout.helmet)
 }
 assert.equal(helmet[0].vao,solid[0].vao)
 assert.equal(helmet[layout.helmet.length].vao,wire[0].vao)
 assert.equal(update(360,0,false).length,2)
 if(compact){
   assert.equal(solid[0].table.length,tableBytes)
   assert.equal(solid[0].table,wire[0].table)
   assert.ok(!fetches.includes('astronaut.glb'))
   for(let frame=0;frame<361;frame++){
     const point=render.point(frame,'hips',0,-1.02,0)
     assert.ok(point.every(Number.isFinite))
     update(frame,frame%7)
   }
 }
 if(['master','missingStream','missingCrypto','corrupt'].includes(mode))assert.ok(fetches.includes('astronaut.glb'))
 const cost={solid:a.size,wire:b.size,table:compact?tableBytes:0,wireSpan:b.count,wireSlots:b.checked}
 results[mode]=cost
 console.log(mode,JSON.stringify(cost))
}
for(const mode of ['gallery','studio']){
 const {solid,wire,table,wireSpan}=results[mode]
 console.log(mode,'solid savings',layout.points*16-table,'wire savings',wireSpan*16,'combined savings',(layout.points+wireSpan)*16-table)
}
const {gl,draws,uploads}=mock('gallery')
const fresh=globalThis.fetch
let interrupted=false
globalThis.fetch=async url=>{
 const response=await fresh(url)
 if(new URL(url).pathname.endsWith('/operator.geo')){
   interrupted=true
   gl.canvas.dispatchEvent(new Event('webglcontextlost'))
 }
 return response
}
await assert.rejects(createPerformer(runtime(gl),poses),/Context changed|abort|Interrupted/i)
await new Promise(resolve=>setImmediate(resolve))
assert.ok(interrupted)
assert.equal(draws.length,0)
assert.equal(uploads.length,0)
globalThis.fetch=fresh
const recovered=await createPerformer(runtime(gl),poses)
recovered({frame:360,pass:5})
assert.equal(draws.length,2)
assert.equal(draws[0].table.length,tableBytes)
assert.equal(draws[1].skin,true)
console.log('Interrupted load rejected and same-context recreation passed')
