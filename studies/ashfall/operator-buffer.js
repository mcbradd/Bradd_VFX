const layout={"file":28247376,"source":"16e7916b449d6be15776123d928c079bb7972c565b18bbf174d3e77389a4345c","palette":["hips","waist","chest","neck","head","thighL","shinL","kneeL","footL","thighR","shinR","kneeR","footR","Helmet_Hose1_R","Helmet_Hose2_R","Helmet_Hose3_R","Helmet_Hose4_R","Helmet_Hose5_R","Helmet_Hose6_R","Helmet_Hose7_R","Helmet_Hose8_R","Helmet_Hose9_R","Helmet_Hose1_L","Helmet_Hose2_L","Helmet_Hose3_L","Helmet_Hose4_L","Helmet_Hose5_L","Helmet_Hose6_L","Helmet_Hose7_L","Helmet_Hose8_L","Helmet_Hose9_L","legFoldL_1_0","legFoldL_1_1","legFoldL_2_0","legFoldL_2_1","legFoldL_3_0","legFoldL_3_1","legFoldL_4_0","legFoldL_4_1","legFoldL_5_0","legFoldL_5_1","legFoldL_6_0","legFoldL_6_1","legFoldL_7_0","legFoldL_7_1","legFoldR_1_0","legFoldR_1_1","legFoldR_2_0","legFoldR_2_1","legFoldR_3_0","legFoldR_3_1","legFoldR_4_0","legFoldR_4_1","legFoldR_5_0","legFoldR_5_1","legFoldR_6_0","legFoldR_6_1","legFoldR_7_0","legFoldR_7_1","Lclavicle","Lupper","Lfore","Lcup","Lfold_01_0","Lfold_01_1","Lfold_02_0","Lfold_02_1","Lfold_03_0","Lfold_03_1","Lfold_04_0","Lfold_04_1","Lfold_05_0","Lfold_05_1","Lfold_06_0","Lfold_06_1","Lfold_07_0","Lfold_07_1","Lfold_08_0","Lfold_08_1","Lfold_09_0","Lfold_09_1","Lfold_10_0","Lfold_10_1","Lfold_11_0","Lfold_11_1","Ltwist1","Ltwist2","Ltwist3","Ltwist4","Lguard","Lhand","Lindex1","Lindex2","Lindex3","Lmiddle1","Lmiddle2","Lmiddle3","Lring1","Lring2","Lring3","Llittle1","Llittle2","Llittle3","Lthumb1","Lthumb2","Lthumb3","Rclavicle","Rupper","Rfore","Rcup","Rfold_01_0","Rfold_01_1","Rfold_02_0","Rfold_02_1","Rfold_03_0","Rfold_03_1","Rfold_04_0","Rfold_04_1","Rfold_05_0","Rfold_05_1","Rfold_06_0","Rfold_06_1","Rfold_07_0","Rfold_07_1","Rfold_08_0","Rfold_08_1","Rfold_09_0","Rfold_09_1","Rfold_10_0","Rfold_10_1","Rfold_11_0","Rfold_11_1","Rtwist1","Rtwist2","Rtwist3","Rtwist4","Rguard","Rhand","Rindex1","Rindex2","Rindex3","Rmiddle1","Rmiddle2","Rmiddle3","Rring1","Rring2","Rring3","Rlittle1","Rlittle2","Rlittle3","Rthumb1","Rthumb2","Rthumb3"],"points":205600,"corners":803796,"counts":[105321,157261,157261,157261,253,721,376943],"bytes":10534666,"sizes":[2207925,2962490,4047597],"mesh":"8555133850c2bc09818d28fd66b957db6da24caa05ad5f20224de7fd354b844c","images":"566c13bacd4dbcd2a8f6cb5a1b11ecda89ed3c226af21c50a84d707a859c8de6","helmet":[[118044,184512],[319356,7320],[330696,7320]],"mirror":[108922,157261,436740,620268]}
export const names=layout.palette
export const boneCount=layout.counts[4],weightCount=layout.counts[5]
export const tableBytes=(boneCount+weightCount)*16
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
   if(indexed){
     if(k===4){
       for(let i=0;i<count;i++)for(let j=0;j<4;j++)
         tables[4*i+j]=(table[i]>>>(j*8))&255
     }else tables.set(table,4*boneCount)
   }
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
   const b=ids[i*2]*4,w=(boneCount+ids[i*2+1])*4
   for(let j=0;j<4;j++){
     bones[i*4+j]=tables[b+j]
     weights[i*4+j]=tables[w+j]
   }
 }
 vertex.splice(4,1,bones,new Uint8Array(weights.buffer))
}

async function packed(names,controller,check,compact){
 if(names.length!==layout.palette.length||names.some((name,i)=>name!==layout.palette[i]))throw Error('Mismatched palette')
 const [geometry,images]=await Promise.all([
   download('./operator.geo?v=64301',layout.bytes,layout.mesh,controller,true,check).then(bytes=>restore(bytes,compact)),
   download('./operator.maps?v=64301',layout.sizes.reduce((a,b)=>a+b),layout.images,controller,false,check).then(bytes=>{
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
 const bytes=await download('./astronaut.glb?v=64301',layout.file,null,controller,false,check)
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
