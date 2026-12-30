const layout={"file":15327556,"source":"13e7205c20cdfba18512b951b017b310cc844ded36c3b465a16e34419127f483","palette":["hips","waist","chest","neck","head","thigh-1","shin-1","ankle-1","upper-1","fore-1","bend-1","tip0:-1","tip1:-1","tip2:-1","tip3:-1","palm-1","fingers-1","thumb-1","thigh1","shin1","ankle1","upper1","fore1","bend1","tip0:1","tip1:1","tip2:1","tip3:1","palm1","fingers1","thumb1"],"points":91638,"corners":392280,"counts":[65752,59962,91638,91638,759,47953,392280],"bytes":6780428,"sizes":[1370535,3565520,2218979],"mesh":"f499b881a1e568bfdcf236223a2d97a96b1c003f6262d42a2d706643c9d53ef3","images":"e6db63fc09602c3bf1e563abe1909f3773fe93f27db74fc62662cee9124c297e"}
const attributes=['POSITION','NORMAL','TANGENT','TEXCOORD_0','JOINTS_0','WEIGHTS_0']
const widths=[3,3,4,2,4,4]
const types=[5126,5126,5126,5126,5121,5126]
const source=name=>new URL(name,import.meta.url)

function ensureCurrent(gl,current){
 if(gl.isContextLost()||current&&!current())throw Error('Context changed during suit load')
}

async function download(name,expected,sha,controller,compressed,check){
 const signal=controller.signal
 let timeout,reader
 const renew=()=>{
   clearTimeout(timeout)
   timeout=setTimeout(()=>controller.abort(),12000)
 }
 let rejectAbort
 const stop=()=>rejectAbort?.(Error('Interrupted suit download'))
 const untilAbort=promise=>new Promise((resolve,reject)=>{
   rejectAbort=reject
   promise.then(resolve,reject)
   if(signal.aborted)stop()
 })
 signal.addEventListener('abort',stop,{once:true})
 renew()
 try{
   check()
   const r=await untilAbort(fetch(source(name),{signal}))
   if(!r.ok||!r.body)throw Error('Missing suit data')
   check()
   renew()
   reader=(compressed?r.body.pipeThrough(new DecompressionStream('gzip')):r.body).getReader()
   const bytes=new Uint8Array(expected)
   let pos=0
   for(;;){
     const {done,value}=await untilAbort(reader.read())
     if(done)break
     if(value.byteLength>expected-pos)throw Error('Oversized suit data')
     if(value.byteLength)renew()
     bytes.set(value,pos)
     pos+=value.byteLength
   }
   if(pos!==expected)throw Error('Incomplete suit data')
   clearTimeout(timeout)
   if(sha){
     const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
     if(Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')!==sha)throw Error('Invalid suit data')
   }
   check()
   return bytes
 }catch(error){
   reader?.cancel().catch(()=>{})
   throw error
 }finally{
   clearTimeout(timeout)
   signal.removeEventListener('abort',stop)
 }
}

function restore(bytes){
 const header=new DataView(bytes.buffer,bytes.byteOffset,40)
 if(header.getUint32(0,true)!==0x41323353||header.getUint32(4,true)!==layout.points||
    header.getUint32(8,true)!==layout.corners||layout.counts.some((count,k)=>header.getUint32(12+4*k,true)!==count))
   throw Error('Mismatched suit geometry')
 let offset=40
 function words(rows,columns,mode){
   const output=new Uint32Array(rows*columns)
   for(let col=0;col<columns;col++){
     const a=offset,b=a+rows,c=b+rows,d=c+rows
     if(mode==='zig'){
       let prev=0
       for(let i=0,j=col;i<rows;i++,j+=columns){
         const v=bytes[a+i]|bytes[b+i]<<8|bytes[c+i]<<16|bytes[d+i]<<24
         prev=(prev+((v>>>1)^-(v&1)))|0
         output[j]=prev
       }
     }else if(mode==='xor'){
       let prev=0
       for(let i=0,j=col;i<rows;i++,j+=columns){
         prev^=bytes[a+i]|bytes[b+i]<<8|bytes[c+i]<<16|bytes[d+i]<<24
         output[j]=prev
       }
     }else{
       for(let i=0,j=col;i<rows;i++,j+=columns)
         output[j]=bytes[a+i]|bytes[b+i]<<8|bytes[c+i]<<16|bytes[d+i]<<24
     }
     offset+=rows*4
   }
   return output
 }
 function attribute(size,k){
   const rows=layout.points,count=layout.counts[k]
   const mode=(k===0||k===3)?'zig':'raw'
   if(count===rows)return new Uint8Array(words(rows,size,mode).buffer)
   const distance=offset
   offset+=rows*2
   const table=words(count,size,mode)
   const output=new Uint32Array(rows*size)
   let frontier=0
   for(let i=0,j=0;i<rows;i++,j+=size){
     const back=bytes[distance+i]|bytes[distance+rows+i]<<8
     if(back>frontier||(!back&&frontier===count))throw Error('Invalid suit dictionary')
     const from=(frontier-back)*size
     if(!back)frontier++
     output[j]=table[from]
     if(size>1){
       output[j+1]=table[from+1]
       output[j+2]=table[from+2]
       if(size===4)output[j+3]=table[from+3]
     }
   }
   if(frontier!==count)throw Error('Incomplete suit dictionary')
   return new Uint8Array(output.buffer)
 }
 const vertex=widths.map((size,i)=>attribute(i===4?1:size,i))
 const indices=words(layout.corners,1,'xor')
 if(offset!==bytes.byteLength)throw Error('Suit geometry layout changed')
 return {vertex,indices}
}

async function packed(names,controller,check){
 if(names.length!==layout.palette.length||names.some((name,i)=>name!==layout.palette[i]))throw Error('Mismatched palette')
 const [geometry,images]=await Promise.all([
   download('./operator.geo?v=2',layout.bytes,layout.mesh,controller,true,check).then(restore),
   download('./operator.maps?v=1',layout.sizes.reduce((a,b)=>a+b),layout.images,controller,false,check).then(bytes=>{
     let start=0
     return layout.sizes.map(size=>{
       const blob=new Blob([bytes.subarray(start,start+size)],{type:'image/jpeg'})
       start+=size
       return blob
     })
   })
 ])
 return {...geometry,images}
}

async function master(names,controller,check){
 const bytes=await download('./astronaut.glb?v=1',layout.file,null,controller,false,check)
 const file=bytes.buffer
 const header=new Uint32Array(file,0,5)
 if(header[0]!==0x46546c67||header[1]!==2||header[2]!==file.byteLength)throw Error('Invalid astronaut GLB')
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(file,20,header[3])))
 const start=28+header[3]
 const view=id=>{
   const b=doc.bufferViews[id]
   return new Uint8Array(file,start+(b.byteOffset||0),b.byteLength)
 }
 const prim=doc.meshes[0].primitives[0],material=doc.materials[prim.material]
 if(doc.skins[0].joints.length!==names.length||doc.skins[0].joints.some((node,i)=>doc.nodes[node].name!==names[i]&&doc.nodes[node].name!==names[i]+' stretch'))
   throw Error('Incompatible pressure suit skeleton')
 const images=[material.pbrMetallicRoughness.baseColorTexture,material.normalTexture,material.occlusionTexture].map(entry=>{
   const asset=doc.images[doc.textures[entry.index].source]
   return new Blob([view(asset.bufferView)],{type:asset.mimeType})
 })
 const vertex=attributes.map((key,i)=>{
   const a=doc.accessors[prim.attributes[key]]
   if(a.componentType!==types[i]||a.type!=='VEC'+widths[i])throw Error('Unsupported suit attribute')
   return view(a.bufferView)
 })
 const element=doc.accessors[prim.indices]
 const elementBytes=view(element.bufferView)
 const indices=new Uint32Array(elementBytes.buffer,elementBytes.byteOffset,element.count)
 return {vertex,indices,images}
}

export async function skinBuffer(gl,program,names,current){
 let model,controller,invalid=false
 const check=()=>{
   if(invalid)throw Error('Context changed during suit load')
   ensureCurrent(gl,current)
 }
 const lost=()=>{
   invalid=true
   controller?.abort()
 }
 gl.canvas?.addEventListener('webglcontextlost',lost)
 const textures=[]
 let failed=false
 try{
   if(globalThis.crypto?.subtle&&globalThis.DecompressionStream){
     controller=new AbortController()
     try{model=await packed(names,controller,check)}catch{}
     finally{controller.abort()}
   }
   check()
   if(!model){
     controller=new AbortController()
     try{model=await master(names,controller,check)}
     finally{controller.abort()}
   }
   check()
   await Promise.all(model.images.map(async(blob,i)=>{
     let image
     try{
       image=await createImageBitmap(blob,{colorSpaceConversion:'none'})
       if(failed)return
       check()
       const t=gl.createTexture()
       if(!t)throw Error('Missing suit texture')
       textures[i]=t
       gl.bindTexture(gl.TEXTURE_2D,t)
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
       gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
       gl.generateMipmap(gl.TEXTURE_2D)
     }catch(error){
       failed=true
       throw error
     }finally{image?.close()}
   }))
   check()
 }catch(error){
   if(!invalid&&!gl.isContextLost()&&(!current||current())){
     for(const t of textures)if(t)gl.deleteTexture(t)
   }
   invalid=true
   throw error
 }finally{
   gl.canvas?.removeEventListener('webglcontextlost',lost)
 }
 const slots=['paint','bump','surface'].map(key=>gl.getUniformLocation(program,key))
 const count=model.indices.length
 function build(wire){
   const {vertex,indices}=model
   let elements=indices,remap,scratch
   if(wire){
     // Reuse only the same source point at the same triangle corner.
     // Zero means unseen. Keep the low corner digit for gl_VertexID % 3.
     const next=[0,1,2]
     const points=vertex[0].byteLength/12
     remap=new Uint32Array(3*points)
     elements=new Uint32Array(count)
     let span=0
     for(let i=0;i<count;i++){
       const corner=i%3,key=indices[i]*3+corner
       if(key>=remap.length)throw Error('Invalid suit wire index')
       if(!remap[key]){
         const id=next[corner]
         next[corner]+=3
         remap[key]=id+1
         span=Math.max(span,id+1)
       }
       elements[i]=remap[key]-1
     }
     // One scratch plane for all attributes, including packed joint bytes.
     scratch=new Uint32Array(span*4)
   }
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   for(const [k,data] of vertex.entries()){
     const size=widths[k],type=types[k]
     gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
     if(wire){
       const words=k===4?1:size
       const src=new Uint32Array(data.buffer,data.byteOffset,data.byteLength/4)
       const out=scratch.subarray(0,scratch.length/4*words)
       for(let key=0;key<remap.length;key++){
         const slot=remap[key]
         if(!slot)continue
         const from=Math.floor(key/3)*words,to=(slot-1)*words
         for(let j=0;j<words;j++)out[to+j]=src[from+j]
       }
       gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW)
     }else gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
     gl.enableVertexAttribArray(k)
     gl.vertexAttribPointer(k,size,type,false,0,0)
   }
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,gl.STATIC_DRAW)
   gl.bindVertexArray(null)
   return vao
 }
 const solid=build(false)
 model.images=null
 let wireMesh
 return wire=>{
   if(wire&&!wireMesh){
     wireMesh=build(true)
     model=null
   }
   for(let i=0;i<3;i++){
      gl.activeTexture(gl.TEXTURE0+i)
      gl.bindTexture(gl.TEXTURE_2D,textures[i])
      gl.uniform1i(slots[i],i)
   }
   gl.bindVertexArray(wire?wireMesh:solid)
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE0)
 }
}
