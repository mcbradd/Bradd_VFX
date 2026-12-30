// Pressure suit transport derived from the unchanged pressure.bin by
// tools/ashfall/pack-skin.py. Only vertex numbering changes. Each corner
// still fetches exactly the original sixteen bytes in its original order.
const packedDigest='2da615137e2d0a65c614f6b619a31a2e80e1bef98ae1a9a1746ff6b298b12542'
const originalDigest='047eb57b09adbe40561ef5e7a0812d60c4a3b07918f51528f363dc05de0910af'
const pointCount=109484,cornerCount=316596,colorCount=15
const headerSize=16+16*colorCount
const indexOffset=headerSize+pointCount*16
const unpackedSize=indexOffset+cornerCount*4
const packedSize=indexOffset+cornerCount*2

async function readSkin(name,size,signal){
 const r=await fetch(new URL(name,import.meta.url),{signal})
 if(!r.ok||!r.body)throw Error('Missing pressure suit')
 const reader=r.body.pipeThrough(new DecompressionStream('gzip')).getReader()
 const data=new Uint8Array(size)
 let at=0
 try{
   while(true){
     const {done,value}=await reader.read()
     if(done)break
     if(value.byteLength>size-at)throw Error('Oversized pressure suit')
     data.set(value,at)
     at+=value.byteLength
   }
   if(at!==size)throw Error('Incomplete pressure suit')
   return data
 }catch(error){
   reader.cancel().catch(()=>{})
   throw error
 }
}

function restoreSkin(data){
 const header=new DataView(data.buffer)
 if(header.getUint32(0,true)!==0x31504b53||
    header.getUint32(4,true)!==pointCount||
    header.getUint32(8,true)!==cornerCount||
    header.getUint32(12,true)!==colorCount)throw Error('Wrong packed pressure suit')
 const result=new Uint8Array(unpackedSize)
 result.set(data.subarray(0,headerSize))
 new DataView(result.buffer).setUint32(0,0x53554954,true)
 // Transpose four byte planes at a time. Write directly into the original
 // four-word record layout without creating a second array of vertices.
 const words=new Uint32Array(result.buffer,headerSize,pointCount*4)
 for(let lane=0;lane<4;lane++){
   const a=headerSize+lane*pointCount*4
   const b=a+pointCount,c=b+pointCount,d=c+pointCount
   for(let i=0,j=lane;i<pointCount;i++,j+=4){
     words[j]=data[a+i]|data[b+i]<<8|data[c+i]<<16|data[d+i]<<24
   }
 }
 const indices=new Uint32Array(result.buffer,indexOffset,cornerCount)
 let frontier=0
 for(let i=0;i<cornerCount;i++){
   const distance=data[indexOffset+i]|data[indexOffset+cornerCount+i]<<8
   if(distance>frontier||(!distance&&frontier===pointCount))throw Error('Invalid pressure suit index')
   indices[i]=frontier-distance
   if(!distance)frontier++
 }
 if(frontier!==pointCount)throw Error('Incomplete pressure suit indices')
 return result
}

async function checkedSkin(data,expected){
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
 const hex=Array.from(digest,value=>value.toString(16).padStart(2,'0')).join('')
 if(hex!==expected)throw Error('Incorrect pressure suit digest')
 return data.buffer
}

async function loadSkin(){
 if(globalThis.crypto?.subtle){
   const controller=new AbortController()
   const deadline=setTimeout(()=>controller.abort(),12000)
   try{
     const packed=await readSkin('./pressure.skp?v=1',packedSize,controller.signal)
     return await checkedSkin(restoreSkin(packed),packedDigest)
   }catch{
     // The original independent transport is still available to older
     // modules and whenever the compact stream cannot be verified.
   }finally{
     clearTimeout(deadline)
     controller.abort()
   }
 }
 const legacy=await readSkin('./pressure.bin?v=1',unpackedSize)
 return globalThis.crypto?.subtle?checkedSkin(legacy,originalDigest):legacy.buffer
}

// Interleaved indexed skin. Every binding is shared by the stage and studio.
export async function skinBuffer(gl,program){
 const binary=await loadSkin()
 if(gl.isContextLost()||!gl.isProgram(program))throw Error('Ashfall context changed during suit loading')
 const [magic,points,count,colors]=new Uint32Array(binary,0,4)
 const offset=16+colors*16, end=offset+points*16
 if(magic!==0x53554954||end+4*count!==binary.byteLength||colors>16)throw Error('Invalid suit data')
 const swatches=new Float32Array(binary,16,4*colors)
 const uniform=gl.getUniformLocation(program,'materials[0]')
 const verts=new Uint8Array(binary,offset,16*points),indices=new Uint32Array(binary,end,count)
 const build=(v,e)=>{
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW)
   const attrib=(k,n,type,off,norm=false)=>{
     gl.enableVertexAttribArray(k)
     gl.vertexAttribPointer(k,n,type,norm,16,off)
   }
   attrib(0,3,gl.SHORT,0)
   attrib(1,3,gl.BYTE,6,true)
   attrib(2,1,gl.UNSIGNED_BYTE,9)
   attrib(3,2,gl.UNSIGNED_BYTE,10)
   attrib(4,1,gl.UNSIGNED_SHORT,12,true)
   attrib(5,1,gl.UNSIGNED_BYTE,14,true)
   if(e){
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
     gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,e,gl.STATIC_DRAW)
   }
   gl.bindVertexArray(null)
   return vao
 }
 const solid=build(verts,indices)
 let mesh
 return wire=>{
   if(wire&&!mesh){
     // Only the topology diagnostic needs unique barycentric coordinates.
     const out=new Uint32Array(count*4),src=new Uint32Array(binary,offset,points*4)
     for(let i=0;i<count;i++){
       const j=indices[i]*4
       for(let k=0;k<4;k++)out[i*4+k]=src[j+k]
     }
     mesh=build(out)
   }
   gl.uniform4fv(uniform,swatches)
   gl.bindVertexArray(wire?mesh:solid)
   if(wire)gl.drawArrays(gl.TRIANGLES,0,count)
   else gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
   gl.bindVertexArray(null)
 }
}
