import fs from 'node:fs'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import * as trial from '../../studies/models/loader.js'
const folder=new URL('../../studies/models/',import.meta.url)
const files=new Map()
globalThis.fetch=async url=>{
  const name=url.pathname.split('/').pop()
  if(!files.has(name))files.set(name,fs.readFileSync(new URL(name,folder)))
  return new Response(files.get(name))
}
const gl={
  ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,TRIANGLES:4,UNSIGNED_INT:5125,
  createBuffer(){return {}},
  createVertexArray(){return {attrs:[]}},
  bindVertexArray(vao){this.vao=vao},
  bindBuffer(type,buffer){if(type===1)this.vertex=buffer;else this.vao.element=buffer},
  bufferData(type,data){(type===1?this.vertex:this.vao.element).data=data},
  vertexAttribPointer(...args){this.vao.attrs.push(args);this.vao.vertex=this.vertex},
  enableVertexAttribArray(){},enable(){},depthFunc(){},
  drawElements(mode,count,type,offset){this.draws.push({vao:this.vao,mode,count,type,offset})},
  drawArrays(mode,first,count){this.draws.push({vao:this.vao,mode,count,first})}
}
async function run(module){
  const context={...gl,draws:[]}
  const upload=await module.prepareMesh('pressure')
  const draw=upload(context)
  for(const pass of [0,4,4,0])for(const section of ['glass','body'])draw(context,false,pass,section)
  assert.equal(context.draws.length,8)
  return context.draws
}
const b=await run(trial)
const source=b[0].vao.vertex.data,indices=b[0].vao.element.data
const mesh=b[2].vao.vertex.data,order=b[2].vao.element.data
assert.equal(crypto.createHash('sha256').update(source).update(indices).digest('hex'),
  '14729c233290229173b42570702e0451e4452f81e34e80f8995b1f588c5a6d06')
assert.equal(indices.length,1594242)
assert.equal(order.length,indices.length)
assert.deepEqual(b[0].vao.attrs,b[2].vao.attrs)
assert.notEqual(b[0].vao,b[2].vao)
for(let i=0;i<8;i++){
  assert.equal(b[i].vao,b[i>=2&&i<6?2:0].vao)
  assert.equal(b[i].count,i%2?1553160:41082)
  assert.equal(b[i].mode,gl.TRIANGLES)
  assert.equal(b[i].type,gl.UNSIGNED_INT)
  assert.equal(b[i].offset,i%2?164328:0)
}
const ref=new Uint32Array(source.buffer,source.byteOffset,source.byteLength/4)

const permutationCounts=[0,0,0,0,0,0]
for(let i=0;i<indices.length;i++){
  const slot=order[i]
  assert(slot<mesh.length/3)
  for(let k=0;k<3;k++){
    assert.equal(mesh[slot*3+k],ref[indices[i]*3+k])

  }
  if(i%3===0){
    const x=slot%3,y=order[i+1]%3,z=order[i+2]%3
    assert.equal((1<<x)|(1<<y)|(1<<z),7)
    permutationCounts[x*2+Number(y>z)]++
  }
}
assert(permutationCounts.every(n=>n>0))
assert(mesh.byteLength+order.byteLength<indices.length*12)
console.log({corners:indices.length,permutations:permutationCounts,
  saved:indices.length*12-mesh.byteLength-order.byteLength})
