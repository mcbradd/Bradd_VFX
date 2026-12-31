const layout={"file":10282988,"source":"b7d37688dacc7f0f7fcdaf4c253b47aa2338472b69c8d040d7d8faa99dfe3f35","palette":["mixamorig:Hips","mixamorig:LeftUpLeg","mixamorig:LeftLeg","mixamorig:LeftFoot","mixamorig:LeftToeBase","mixamorig:LeftToe_End","mixamorig:RightUpLeg","mixamorig:RightLeg","mixamorig:RightFoot","mixamorig:RightToeBase","mixamorig:RightToe_End","mixamorig:Spine","mixamorig:Spine1","mixamorig:Spine2","mixamorig:LeftShoulder","mixamorig:LeftArm","mixamorig:LeftForeArm","mixamorig:LeftHand","mixamorig:LeftHandIndex1","mixamorig:LeftHandIndex2","mixamorig:LeftHandIndex3","mixamorig:LeftHandIndex4","mixamorig:LeftHandMiddle1","mixamorig:LeftHandMiddle2","mixamorig:LeftHandMiddle3","mixamorig:LeftHandMiddle4","mixamorig:LeftHandPinky1","mixamorig:LeftHandPinky2","mixamorig:LeftHandPinky3","mixamorig:LeftHandPinky4","mixamorig:LeftHandRing1","mixamorig:LeftHandRing2","mixamorig:LeftHandRing3","mixamorig:LeftHandRing4","mixamorig:LeftHandThumb1","mixamorig:LeftHandThumb2","mixamorig:LeftHandThumb3","mixamorig:LeftHandThumb4","mixamorig:Neck","mixamorig:Head","mixamorig:HeadTop_End","mixamorig:RightShoulder","mixamorig:RightArm","mixamorig:RightForeArm","mixamorig:RightHand","mixamorig:RightHandIndex1","mixamorig:RightHandIndex2","mixamorig:RightHandIndex3","mixamorig:RightHandIndex4","mixamorig:RightHandMiddle1","mixamorig:RightHandMiddle2","mixamorig:RightHandMiddle3","mixamorig:RightHandMiddle4","mixamorig:RightHandPinky1","mixamorig:RightHandPinky2","mixamorig:RightHandPinky3","mixamorig:RightHandPinky4","mixamorig:RightHandRing1","mixamorig:RightHandRing2","mixamorig:RightHandRing3","mixamorig:RightHandRing4","mixamorig:RightHandThumb1","mixamorig:RightHandThumb2","mixamorig:RightHandThumb3","mixamorig:RightHandThumb4","Breather_01","Breather_02","Breather_03","Breather_04","Breather_05","Breather_06","Breather_07","LeftElbowSleeve","LeftKneeGuard","RightElbowSleeve","RightKneeGuard"],"points":15466,"corners":74913,"counts":[12724,15466,15466,15466,556,7423,46205],"bytes":1165949,"sizes":[1655576,4556231,1857490],"mesh":"ca9ba99878f098fabfebee2d8720b54c6b9def438264c75fd96b168dd61841b9","images":"412184c61286e12f7e78641a120fd29a53c828c544659386e700e23139b0478d","helmet":[[0,8961]],"anchors":{"chest":[13],"head":[39],"hips":[0],"Lupper":[15,0.2716985,-1.3929458,0.0114804],"Lfore":[16,0.3252734,-1.2666621,0.0114804],"Lhand":[17,0.4103654,-0.9878572,-0.0917042],"Lindex2":[19,0.3869615,-0.8846409,-0.1385117],"Lindex3":[20,0.3774865,-0.8574001,-0.1373273],"Lmiddle2":[23,0.4097652,-0.8720389,-0.1175083],"Lmiddle3":[24,0.3953558,-0.838417,-0.1127052],"Lring2":[31,0.4271679,-0.8726391,-0.0863034],"Lring3":[32,0.4123738,-0.844189,-0.0794754],"Llittle2":[27,0.4385698,-0.8828408,-0.0580989],"Llittle3":[28,0.4264949,-0.8611063,-0.0520615],"Lthumb2":[35,0.3407542,-0.9572525,-0.1289102],"Lthumb3":[36,0.3270636,-0.9298715,-0.1426006],"Rupper":[42,-0.26405,-1.3929462,0.0114803],"Rfore":[43,-0.3176248,-1.2666626,0.0114803],"Rhand":[44,-0.4066559,-0.9820995,-0.0882627],"Rindex2":[46,-0.3922537,-0.8854843,-0.1386706],"Rindex3":[47,-0.3804157,-0.8570729,-0.136303],"Rmiddle2":[50,-0.4138572,-0.8722825,-0.1152669],"Rmiddle3":[51,-0.3994632,-0.8410955,-0.1092694],"Rring2":[58,-0.4306598,-0.8710821,-0.0834619],"Rring3":[59,-0.4168827,-0.8458242,-0.0765733],"Rlittle2":[54,-0.4372607,-0.8812838,-0.0546573],"Rlittle3":[55,-0.4240091,-0.8583944,-0.0474291],"Rthumb2":[62,-0.343046,-0.9520949,-0.128469],"Rthumb3":[63,-0.3283121,-0.9194702,-0.1442551]}}
export const names=layout.palette,anchors=layout.anchors
export const boneCount=layout.counts[4],weightCount=layout.counts[5]
// One 32-bit word per four joint indices. Align the weight table
// to a std140 vector so the expanded hand rig fits a 16 KiB block.
export const boneRows=Math.ceil(boneCount/4)
export const tableBytes=(boneRows+weightCount)*16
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

function restore(bytes,compact=false){
 compact=compact&&boneCount<layout.points&&weightCount<layout.points&&boneCount<=65536&&weightCount<=65536
 const ids=compact?new Uint16Array(layout.points*2):null
 const tables=compact?new Uint32Array(tableBytes/4):null
 const header=new DataView(bytes.buffer,bytes.byteOffset,40)
 const mirror=layout.mirror
 const [start,points,first,corners]=mirror??[0,layout.points,0,layout.corners]
 if(mirror&&(!Array.isArray(mirror)||mirror.length!==4||!mirror.every(Number.isSafeInteger)||
    start<0||first<0||start>=points||first>=corners||first%3||corners%3||
    2*points-start!==layout.points||2*corners-first!==layout.corners))
   throw Error('Invalid suit mirror span')
 if(header.getUint32(0,true)!==(mirror?0x41313453:0x42313453)||header.getUint32(4,true)!==layout.points||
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
     }else{
       for(let i=0,j=col;i<rows;i++,j+=columns)
         output[j]=bytes[a+i]|bytes[b+i]<<8|bytes[c+i]<<16|bytes[d+i]<<24
     }
     offset+=rows*4
   }
   return output
 }
 function vector(size){
   const rows=points
   const result=new Uint32Array(layout.points*size)
   const floats=new Float32Array(result.buffer)
   const rounded=new Float32Array(1),bits=new Uint32Array(rounded.buffer)
   const plane=rows*3
   function mantissa(i){
     const value=bytes[i]|bytes[i+rows]<<8|bytes[i+2*rows]<<16
     if(value>=0x800000)throw Error('Invalid suit vector mantissa')
     return value
   }
   for(let i=0,j=0;i<rows;i++,j+=size){
     let axis=0,largest=-1
     for(let col=0;col<3;col++){
       const at=offset+col*2*rows+i
       const code=bytes[at]|bytes[at+rows]<<8
       if(code>511||(code&255)===255)throw Error('Invalid suit vector prefix')
       result[j+col]=code<<23
       if((code&255)>largest){axis=col;largest=code&255}
     }
     const a=j+(axis+1)%3,b=j+(axis+2)%3
     const start=offset+6*rows+i
     result[a]|=mantissa(start+plane)
     result[b]|=mantissa(start+2*plane)
     // Use the packer's operation order. The correction recovers every
     // mantissa bit, even on vectors that are not exactly unit length.
     const x=floats[a],y=floats[b]
     const rest=Math.max(0,Math.min(1,(1-x*x)-y*y))
     let p=1
     for(let k=0;k<5;k++)p=.5*(p+rest/p)
     rounded[0]=p
     const code=mantissa(start)
     const delta=(code>>>1)^-(code&1)
     result[j+axis]|=(bits[0]+delta)&0x7fffff
   }
   offset+=15*rows
   if(size===4){
     for(let i=0;i<rows;i++)
       result[i*4+3]=0x3f800000|(((bytes[offset+(i>>3)]>>>(i&7))&1)<<31)
     offset+=Math.ceil(rows/8)
   }
   return new Uint8Array(result.buffer)
 }
 function elements(){
   const total=corners,compact=layout.counts[6],flags=offset
   offset+=total/3
   const output=new Uint32Array(layout.corners)
   let last=0,k=0
   for(let i=0;i<total;i+=3){
     const code=bytes[flags+i/3]
     if(code>63||(!i&&code))throw Error('Invalid suit triangle reference')
     for(let j=0;j<3;j++){
       const prev=(code>>>(j*2))&3
       if(prev)last=output[i-4+prev]
       else{
         if(k>=compact)throw Error('Overflow suit indices')
         const v=bytes[offset+k]|bytes[offset+k+compact]<<8|bytes[offset+k+2*compact]<<16|bytes[offset+k+3*compact]<<24
         last=(last+((v>>>1)^-(v&1)))>>>0
         k++
       }
       if(last>=points||mirror&&i>=first&&last<start)throw Error('Invalid suit vertex index')
       output[i+j]=last
     }
   }
   if(k!==compact)throw Error('Incomplete suit indices')
   offset+=4*compact
   if(mirror)for(let i=first,j=corners;i<corners;i+=3,j+=3){
     output[j]=output[i+2]+points-start
     output[j+1]=output[i+1]+points-start
     output[j+2]=output[i]+points-start
   }
   return output
 }
 function attribute(size,k){
   if(k===1||k===2)return vector(size)
   const rows=k<3?points:layout.points,count=layout.counts[k]
   const mode=(k===0||k===3)?'zig':'raw'
   if(count===rows){
     const table=words(rows,size,mode)
     if(!mirror||k!==0)return new Uint8Array(table.buffer)
     const output=new Uint32Array(layout.points*size)
     output.set(table)
     return new Uint8Array(output.buffer)
   }
   const distance=offset
   offset+=rows*2
   const table=words(count,size,mode)
   const indexed=compact&&k>=4
   const output=indexed?null:new Uint32Array(layout.points*size)
   if(indexed)tables.set(table,k===4?0:4*boneRows)
   let frontier=0
   for(let i=0,j=0;i<rows;i++,j+=size){
     const back=bytes[distance+i]|bytes[distance+rows+i]<<8
     if(back>frontier||(!back&&frontier===count))throw Error('Invalid suit dictionary')
     const from=(frontier-back)*size
     if(!back)frontier++
     if(indexed){
       ids[i*2+k-4]=from/size
       continue
     }
     output[j]=table[from]
     if(size>1){
       output[j+1]=table[from+1]
       if(size>2)output[j+2]=table[from+2]
       if(size===4)output[j+3]=table[from+3]
     }
   }
   if(frontier!==count)throw Error('Incomplete suit dictionary')
   if(indexed)return
   return new Uint8Array(output.buffer)
 }
 const vertex=widths.map((size,i)=>attribute(i===4?1:size,i))
 if(mirror)for(let k=0;k<3;k++){
   const size=widths[k],data=new Uint32Array(vertex[k].buffer)
   data.copyWithin(points*size,start*size,points*size)
   for(let i=points*size;i<data.length;i+=size){
     if(k===0||data[i]!==0)data[i]^=0x80000000
     if(k===2)data[i+3]^=0x80000000
   }
 }
 if(compact)vertex.splice(4,2,ids)
 const indices=elements()
 if(offset!==bytes.byteLength)throw Error('Suit geometry layout changed')
 return {vertex,indices,tables}
}

function expandSkin(model){
 const {vertex,tables}=model
 const ids=vertex[4],bones=new Uint8Array(layout.points*4),weights=new Uint32Array(layout.points*4)
 for(let i=0;i<layout.points;i++){
   const b=tables[ids[i*2]],w=(boneRows+ids[i*2+1])*4
   for(let j=0;j<4;j++){
     bones[i*4+j]=(b>>>(j*8))&255
     weights[i*4+j]=tables[w+j]
   }
 }
 vertex.splice(4,1,bones,new Uint8Array(weights.buffer))
}

async function packed(names,controller,check,compact){
 if(names.length!==layout.palette.length||names.some((name,i)=>name!==layout.palette[i]))throw Error('Mismatched palette')
 const [geometry,images]=await Promise.all([
   download('./operator.geo?v=64551',layout.bytes,layout.mesh,controller,true,check).then(bytes=>restore(bytes,compact)),
   download('./operator.maps?v=64501',layout.sizes.reduce((a,b)=>a+b),layout.images,controller,false,check).then(bytes=>{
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
 const bytes=await download('./astronaut.glb?v=64551',layout.file,null,controller,false,check)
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

export async function skinBuffer(gl,program,names,current,edges=null,select=null){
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
     try{model=await packed(names,controller,check,!!select)}catch{}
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
       const af=gl.getExtension('EXT_texture_filter_anisotropic')
       if(af)gl.texParameterf(gl.TEXTURE_2D,af.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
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
 if(select){
   const selected=select(model.tables)
   program=selected.program
   if(model.tables&&!selected.compact)expandSkin(model)
   model.tables=null
 }
 const slots=['paint','bump','surface'].map(key=>gl.getUniformLocation(program,key))
 const count=model.indices.length
 if(edges&&edges.length*3!==count)throw Error('Mismatched source topology')
 const variants=edges?6:3
 function build(wire){
   const {vertex,indices}=model
   let elements=indices,remap,scratch
   if(wire){
     // Reuse only the same source point at the same triangle corner.
     // Zero means unseen. Keep the low corner digit for gl_VertexID % 3.
     const next=[0,1,2]
     const points=vertex[0].byteLength/12
     remap=new Uint32Array(variants*points)
     elements=new Uint32Array(count)
     let span=0
     for(let i=0;i<count;i++){
       const corner=i%3
       // Split a shared corner only if its opposite edge changes visibility.
       const skip=edges&&!(edges[(i/3)|0]&(1<<corner))
       const key=indices[i]*variants+corner+(skip?3:0)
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
         const from=Math.floor(key/variants)*words,to=(slot-1)*words
         for(let j=0;j<words;j++)out[to+j]=src[from+j]
       }
       gl.bufferData(gl.ARRAY_BUFFER,out,gl.STATIC_DRAW)
     }else gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
     gl.enableVertexAttribArray(k)
     if(k===4&&vertex.length===5)gl.vertexAttribIPointer(k,2,gl.UNSIGNED_SHORT,0,0)
     else gl.vertexAttribPointer(k,size,type,false,0,0)
   }
   if(wire&&edges){
     const hidden=new Uint8Array(scratch.length/4)
     for(let k=0;k<remap.length;k++)if(remap[k])hidden[remap[k]-1]=k%6>=3?1:0
     gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
     gl.bufferData(gl.ARRAY_BUFFER,hidden,gl.STATIC_DRAW)
     gl.enableVertexAttribArray(6)
     gl.vertexAttribPointer(6,1,gl.UNSIGNED_BYTE,false,0,0)
   }
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,gl.STATIC_DRAW)
   gl.bindVertexArray(null)
   return vao
 }
 const solid=build(false)
 model.images=null
 let wireMesh
 return (wire,depthOnly=false,helmetOnly=false)=>{
   if(wire&&!wireMesh){
     wireMesh=build(true)
     model=null
   }
   if(!depthOnly)for(let i=0;i<3;i++){
      gl.activeTexture(gl.TEXTURE0+i)
      gl.bindTexture(gl.TEXTURE_2D,textures[i])
      gl.uniform1i(slots[i],i)
   }
   gl.bindVertexArray(wire?wireMesh:solid)
   if(helmetOnly){
     for(const [first,length] of layout.helmet)gl.drawElements(gl.TRIANGLES,length,gl.UNSIGNED_INT,first*4)
   }else gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE0)
 }
}
