async function meshStream(file,signal){
  const response=await fetch(new URL(file,import.meta.url),{signal})
  if(!response.ok)throw Error('Mesh unavailable')
  return response.body.pipeThrough(new DecompressionStream('gzip'))
}

async function unpack(file){
  return new Response(await meshStream(file)).arrayBuffer()
}

// The four streams share a revision and the first eight bytes of the
// original indexed mesh digest. Keep the fallback independent of these files.
async function pressureMesh(){
  const count=368417,triangles=531414,version=2
  const digest=[0x14,0x72,0x9c,0x23,0x32,0x90,0x22,0x91]
  const out=new Uint8Array(8+12*(count+triangles))
  const header=new Uint32Array(out.buffer,0,2)
  header[0]=count|0x80000000
  header[1]=triangles
  const cuts=[0,117100,208000,297500,count]
  const controller=new AbortController()
  async function readPart(i){
    const stream=await meshStream('pressure-'+i+'.repeat?v='+version,controller.signal)
    const reader=stream.getReader()
    const expected=[...out.subarray(0,8),version,i,...digest]
    let start=8+12*cuts[i],stride=12,lanes=12
    let end=8+12*cuts[i+1]
    let prefix=0,lane=0,dst=start
    function advance(){
      if(++lane===lanes&&i===3&&stride===12){
        start=end
        end=out.length
        lanes=2
        stride=4
        lane=0
      }
      dst=start+lane
    }
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      let j=0
      while(prefix<expected.length&&j<value.length){
        if(value[j++]!==expected[prefix++])throw Error('Mismatched suit part')
      }
      while(j<value.length){
        if(lane>=lanes)throw Error('Oversized suit part')
        const stop=Math.min(value.length,j+Math.ceil((end-dst)/stride))
        for(;j<stop;j++,dst+=stride)out[dst]=value[j]
        if(dst>=end)advance()
      }
    }
    if(lane!==lanes)throw Error('Incomplete suit part')
  }
  try{
    await Promise.all([0,1,2,3].map(readPart))
    restorePressure(out,count,triangles)
    header[0]=count
    return out.buffer
  }catch(error){
    controller.abort()
    throw error
  }
}

// A zero distance introduces the next vertex. Positive distances refer
// backwards. Restore the indices in their final slots, then use each
// first triangle's lowest corner to predict the new vertices.
function restorePressure(out,count,triangles){
  const indices=new Uint32Array(out.buffer,8+12*count,3*triangles)
  const positions=new Uint16Array(out.buffer,8,6*count)
  let frontier=0
  for(let i=0;i<indices.length;i++){
    const distance=indices[i]
    if(distance>frontier||(!distance&&frontier>=count))throw Error('Invalid suit index')
    indices[i]=frontier-distance
    if(!distance)frontier++
  }
  if(frontier!==count)throw Error('Incomplete suit geometry')
  frontier=0
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const last=Math.max(a,b,c)
    if(last<frontier)continue
    const first=Math.min(a,b,c)
    while(frontier<=last){
      const prior=first<frontier?first:frontier-1
      const pos=6*frontier,ref=6*prior
      // A reserved high bit marks an identical earlier position. The
      // normal and material fields still use the first triangle predictor.
      if(positions[pos+2]===0x8000){
        const low=positions[pos],middle=positions[pos+1]
        const distance=(low&255)|(middle<<8)|((low>>>8)<<16)
        if(middle>255||!distance||distance>frontier)throw Error('Invalid suit position')
        const source=pos-6*distance
        for(let k=0;k<3;k++)positions[pos+k]=positions[source+k]
      }else{
        if(positions[pos+2]&0x8000)throw Error('Invalid suit position marker')
        for(let k=0;k<3;k++){
          const code=positions[pos+k]
          positions[pos+k]=((code>>>1)^-(code&1))+(prior<0?0:positions[ref+k])
        }
      }
      const base=8+12*frontier,source=8+12*prior
      for(let k=6;k<12;k++){
        const code=out[base+k]
        out[base+k]=((code>>>1)^-(code&1))+(prior<0?0:out[source+k])
      }
      frontier++
    }
  }
}

// Quantized indexed surfaces for beauty. Expand the index stream only for
// inspection, where each triangle needs distinct barycentric coordinates.
export async function prepareMesh(name){
  const bytes=await (name==='pressure'
    ?pressureMesh().catch(()=>unpack('pressure.mesh?v=7'))
    :unpack(name+'.mesh?v=1'))
  const [header,triangles]=new Uint32Array(bytes,0,2)
  const count=header&0x7fffffff
  if(bytes.byteLength!==8+12*(count+triangles))throw Error('Incomplete mesh')
  const vertices=new Uint8Array(bytes,8,count*12),indices=new Uint32Array(bytes,8+count*12)
  if(header>>>31){
    // Restore byte deltas and signed index offsets in place before upload.
    for(let i=12;i<vertices.length;i++)vertices[i]+=vertices[i-12]
    for(let i=1;i<indices.length;i++)indices[i]+=indices[i-1]
  }
  // Pressure stores the glass first. Compute its boundary once in index
  // units so indexed and expanded inspection geometry share the same split.
  let glassEnd=0
  if(name==='pressure'){
    while(glassEnd<indices.length&&(vertices[indices[glassEnd]*12+9]&15)===1)glassEnd+=3
  }
  return gl=>uploadMesh(gl,vertices,indices,glassEnd)
}

// Older cached scene modules can still request this entry point on Pages.
export async function loadMesh(gl,name){
  const upload=await prepareMesh(name)
  return upload(gl)
}

// Each triangle needs one of each edge basis. Their minimum is symmetric.
// Reuse an existing record where possible without moving any corner.
function pressureWire(vertices,indices){
  const slots=new Uint32Array(vertices.length/4)
  const next=[0,1,2]
  const order=new Uint32Array(indices.length)
  function assign(key,color){
    const slot=key+color
    if(!slots[slot]){
      slots[slot]=next[color]+1
      next[color]+=3
    }
    return slots[slot]-1
  }
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3
    let score=-1,x=0,y=1
    for(let i=0;i<3&&score<3;i++){
      for(let k=0;k<3;k++){
        if(i===k)continue
        const reuse=Number(!!slots[a+i])+Number(!!slots[b+k])+Number(!!slots[c+3-i-k])
        if(reuse>score){score=reuse;x=i;y=k}
      }
    }
    order[j]=assign(a,x)
    order[j+1]=assign(b,y)
    order[j+2]=assign(c,3-x-y)
  }
  const original=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.byteLength/4)
  const packed=new Uint32Array((Math.max(...next)-2)*3)
  for(let i=0;i<slots.length;i++){
    if(!slots[i])continue
    const from=i-i%3,to=(slots[i]-1)*3
    packed[to]=original[from]
    packed[to+1]=original[from+1]
    packed[to+2]=original[from+2]
  }
  return {vertices:packed,indices:order}
}

function uploadMesh(gl,vertices,indices,glassEnd){
  function bind(data){
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    for(const [i,size,type,normalized,start] of [
      [0,3,gl.SHORT,false,0],[1,3,gl.BYTE,true,6],[2,1,gl.UNSIGNED_BYTE,false,9],[3,1,gl.UNSIGNED_BYTE,true,10],
      [4,1,gl.UNSIGNED_BYTE,true,11]
    ]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,size,type,normalized,12,start)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,null)
    return vao
  }
  const normal=bind(vertices)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  let inspection
  return (gl,small,pass,section)=>{
    const first=section==='body'?glassEnd:0
    const count=section==='glass'?glassEnd:indices.length-first
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LESS)
    if(pass===4){
      if(!inspection&&glassEnd){
        const wire=pressureWire(vertices,indices)
        inspection=bind(wire.vertices)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,wire.indices,gl.STATIC_DRAW)
      }
      if(!inspection){
        const buffer=new Uint32Array(indices.length*3)
        const xyz=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.byteLength/4)
        for(let i=0;i<indices.length;i++){
          const j=indices[i]*3
          buffer[i*3]=xyz[j]
          buffer[i*3+1]=xyz[j+1]
          buffer[i*3+2]=xyz[j+2]
        }
        inspection=bind(buffer)
      }
      gl.bindVertexArray(inspection)
      if(glassEnd)gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,first*indices.BYTES_PER_ELEMENT)
      else gl.drawArrays(gl.TRIANGLES,first,count)
    }else{
      gl.bindVertexArray(normal)
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,first*indices.BYTES_PER_ELEMENT)
    }
    gl.bindVertexArray(null)
  }
}

export const hardware=`
layout(location=0) in vec3 xyz;
layout(location=1) in vec3 direction;
layout(location=2) in float finish;
layout(location=3) in float contact;
#ifdef PRESSURE
layout(location=4) in float exposed;
out float wearMask;
uniform bool castShadow;
void pose(vec3 p,vec3 n,int joint,out vec3 point,out vec3 normal);
#endif
out vec3 pos,raw,norm,edge;
out float ao;
flat out int part;
vec3 orient(vec3 p,float weight);
vec4 project(vec3 p);
void main(){
 #ifdef PRESSURE
 wearMask=exposed;
 raw=xyz/2048.;
 #else
 raw=xyz/8192.;
 #endif
 part=int(finish)%16;
 int joint=int(finish)/16;
 float weight=joint==0?0.:joint==1?1.:smoothstep(-1.126,-.235,raw.y);
 #ifdef PRESSURE
 // Round the rear crown and pad the lower sleeves in object space.
 if(joint==1){
   float dome=smoothstep(.18,.76,raw.y)*(1.-smoothstep(-.61,.31,raw.z));
   raw.x*=1.+.006*dome;
   raw.z-=.006*dome;
 }
 if(joint==5||joint==8){
   float pad=smoothstep(-5.4,-4.38,raw.y)*(1.-smoothstep(-4.3,-3.6,raw.y));
   raw.x+=sign(raw.x)*.014*pad;
 }
 if(joint>=3){
   pose(raw,direction,joint,pos,norm);
 }else
 #endif
 {
   pos=orient(raw,weight);
   norm=orient(direction,weight);
 }
 ao=contact;
 int k=gl_VertexID%3;
 edge=vec3(k==0,k==1,k==2);
 #ifdef PRESSURE
 if(castShadow)gl_Position=vec4(lightSpace(pos),1.);
 else
 #endif
 gl_Position=project(pos);
}`
export const metalInputs=`
in vec3 pos,raw,norm,edge;
in float ao;
flat in int part;
vec3 wire(float key){
 vec3 e=smoothstep(vec3(0.),max(vec3(.0001),fwidth(edge))*.72,edge);
 return mix(vec3(.094,.5,.61),vec3(.016,.028,.051)*(.42+key),min(e.x,min(e.y,e.z)));
}`
