import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {decodePacked} from '../realtime/packed.js'

const data=new URL('../realtime/data/salt-circuit/',import.meta.url)
const load=path=>readFile(new URL(path,data))
function validate(source,start,count,vertices){
  assert(vertices<=65535 && count%3===0)
  for(let i=0;i<count;i++)assert(source.readUInt32LE(start+4*i)<vertices)
}
for(const name of ['flats','pilot']){
  const path='station/'+name+'/surface'
  const {objects}=JSON.parse(await load(path+'.json'))
  const source=await load(path+'.bin'),packed=await load(path+'.bfx')
  assert(source.equals(Buffer.from(await decodePacked(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.length)))))
  const ranges=[]
  for(const part of objects){
    validate(source,...part.index,part.pos[1]/3)
    for(const [[start,n],stride] of [[part.pos,4],[part.uv,2],[part.index,4]]){
      assert(start>=0&&start+n*stride<=source.length)
      ranges.push([start,start+n*stride])
    }
  }
  ranges.sort((a,b)=>a[0]-b[0])
  for(let i=1;i<ranges.length;i++)assert(ranges[i-1][1]<=ranges[i][0])
  console.log(name,objects.length,'independent meshes')
}
for(const file of ['pixal.glb','pixal-webp.glb']){
  const bytes=await load('sim/'+file),size=bytes.readUInt32LE(12)
  const {meshes,accessors,bufferViews}=JSON.parse(bytes.subarray(20,20+size))
  const primitive=meshes[0].primitives[0],index=accessors[primitive.indices]
  assert.equal(index.componentType,5125)
  const view=bufferViews[index.bufferView]
  assert.equal(view.byteLength,index.count*4)
  validate(bytes,28+size+view.byteOffset,index.count,accessors[primitive.attributes.POSITION].count)
  console.log(file,index.count,'valid indices')
}
