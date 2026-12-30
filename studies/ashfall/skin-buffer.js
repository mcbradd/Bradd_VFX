// Interleaved indexed skin. Every binding is shared by the stage and studio.
export async function skinBuffer(gl,program){
 const r=await fetch(new URL('./pressure.bin?v=1',import.meta.url))
 if(!r.ok)throw Error('Missing pressure suit')
 const binary=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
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
