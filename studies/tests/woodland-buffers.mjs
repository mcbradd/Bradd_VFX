// The renderer narrows each index stream in its own range of the decoded mesh.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

for(const key of [20,90,180]) {
  const dir=new URL('../realtime/data/forest-delivery/'+key+'/',import.meta.url)
  const {objects}=JSON.parse(await readFile(new URL('shot.json',dir),'utf8'))
  const mesh=await readFile(new URL('mesh.bin',dir))
  const ranges=[]
  function stream([start,count],stride) {
    const end=start+count*stride
    assert(start>=0&&end<=mesh.length)
    ranges.push([start,end])
  }
  for(const part of objects) {
    stream(part.vertices,4)
    stream(part.uv,2)
    stream(part.triangles,4)
    if(part.morph)stream(part.morph.offset,4)
    if(part.skin) {
      stream(part.skin.nodes,4)
      stream(part.skin.near,1)
      stream(part.skin.weights,1)
      stream(part.skin.poses,4)
    }
    const [start,count]=part.triangles
    const vertices=part.vertices[1]/3
    for(let i=0;i<count;i++)assert(mesh.readUInt32LE(start+4*i)<vertices,part.name)
  }
  ranges.sort((a,b)=>a[0]-b[0])
  for(let i=1;i<ranges.length;i++)assert(ranges[i-1][1]<=ranges[i][0],'Overlapping streams in shot '+key)
  console.log(key,objects.length,'meshes,',ranges.length,'independent streams')
}
