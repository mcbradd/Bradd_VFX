// Fixed layout emitted by fit-operator.py. Studio and game load the same
// rigged GLB. The film driver provides its 24 Hz palette and inverse binds.
export async function skinBuffer(gl,program,names){
 const response=await fetch(new URL('./astronaut.glb?v=1',import.meta.url))
 if(!response.ok)throw Error('Missing survival suit')
 const file=await response.arrayBuffer()
 const header=new Uint32Array(file,0,5)
 if(header[0]!==0x46546c67||header[1]!==2||header[2]!==file.byteLength)throw Error('Invalid astronaut GLB')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(file,20,header[3])))
 const start=28+header[3]
 const view=id=>{
   const b=doc.bufferViews[id]
   return new Uint8Array(file,start+(b.byteOffset||0),b.byteLength)
 }
 const prim=doc.meshes[0].primitives[0],material=doc.materials[prim.material]
 if(doc.skins[0].joints.some((node,i)=>doc.nodes[node].name!==names[i]&&doc.nodes[node].name!==names[i]+' stretch'))
   throw Error('Incompatible pressure suit skeleton')
 const textures=await Promise.all([material.pbrMetallicRoughness.baseColorTexture,material.normalTexture,material.occlusionTexture].map(async entry=>{
   const asset=doc.images[doc.textures[entry.index].source]
   const blob=new Blob([view(asset.bufferView)],{type:asset.mimeType})
   const image=await createImageBitmap(blob,{colorSpaceConversion:'none'})
   const t=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,t)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
   image.close()
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
   gl.generateMipmap(gl.TEXTURE_2D)
   return t
 }))
 const slots=['paint','bump','surface'].map(key=>gl.getUniformLocation(program,key))
 const element=doc.accessors[prim.indices]
 const bytes=view(element.bufferView)
 const indices=new Uint32Array(bytes.buffer,bytes.byteOffset,element.count)
 const attributes=['POSITION','NORMAL','TANGENT','TEXCOORD_0','JOINTS_0','WEIGHTS_0']
 function build(wire){
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   for(const [k,key] of attributes.entries()){
     const a=doc.accessors[prim.attributes[key]],data=view(a.bufferView)
     const size=Number(a.type.slice(-1))
     gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
     if(wire){
       const C=a.componentType===gl.FLOAT?Float32Array:Uint8Array
       const src=new C(data.buffer,data.byteOffset,a.count*size)
       const out=new C(element.count*size)
       for(let i=0;i<element.count;i++)for(let j=0;j<size;j++)out[i*size+j]=src[indices[i]*size+j]
       gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW)
     }else gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
     gl.enableVertexAttribArray(k)
     gl.vertexAttribPointer(k,size,a.componentType,false,0,0)
   }
   if(!wire){
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
     gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
   }
   gl.bindVertexArray(null)
   return vao
 }
 const solid=build(false)
 let wireMesh
 return wire=>{
   if(wire&&!wireMesh)wireMesh=build(true)
   for(let i=0;i<3;i++){
      gl.activeTexture(gl.TEXTURE0+i)
      gl.bindTexture(gl.TEXTURE_2D,textures[i])
      gl.uniform1i(slots[i],i)
   }
   gl.bindVertexArray(wire?wireMesh:solid)
   if(wire)gl.drawArrays(gl.TRIANGLES,0,element.count)
   else gl.drawElements(gl.TRIANGLES,element.count,gl.UNSIGNED_INT,0)
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE0)
 }
}
