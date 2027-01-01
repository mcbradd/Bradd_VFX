// Rosso LOD0, metres, +Z forward. See tools/pack-rosso.py.
const {min,max,abs}=Math, stride=7
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)}
let geometry, pending, rainHits
// Rebuild geometry with tools/build-wheels.py, then pack Rosso with tools/pack-rosso.py.
const meshDigest='df3221d2cda08d8c651fcb08498d2fd3952d584dff1e140ede1dd005d7b8d5ed'
// The table only applies to an instance whose complete canonical mesh passed
// SHA-256. A fixture, unverified mesh or different count uses the grid.
const verifiedMeshes=new WeakSet(),contactTables=new WeakMap()
const roofRecipe='49a47a7c7f85c51f5a6ad5ef900ce6ad4adda799d5d50fd47dd499e6c9913bd3'
const roofDigest='c9574fd9932def52f68948b4205cdadcf0350c89a504821dd989263e8a57c027'
const roofData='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'
async function readRoofTable(encoded=roofData){
  if(!globalThis.crypto?.subtle)return null
  try{
    const raw=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
    if(raw.length!==2031)return null
    const hash=await crypto.subtle.digest('SHA-256',raw)
    if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==roofDigest)return null
    const faces=new Uint32Array(677)
    let missing=0
    for(let i=0,j=0;i<faces.length;i++,j+=3){
      const face=raw[j]|raw[j+1]<<8|raw[j+2]<<16
      if(face>210068)return null
      if(face===0)missing++
      faces[i]=face
    }
    return missing===106?faces:null
  }catch{return null}
}

async function verifyMesh(buffer){
  if(globalThis.crypto?.subtle){
    const hash=await crypto.subtle.digest('SHA-256',buffer)
    const digest=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
    if(digest!==meshDigest)throw Error('Rosso mesh mismatch')
    verifiedMeshes.add(buffer)
  }
  return buffer
}

// Reset the deadline as bytes arrive so a slow connection can still finish.
async function readMesh(path,compressed,limit=0){
  const controller=new AbortController()
  let timer
  function progress(){
    clearTimeout(timer)
    timer=setTimeout(()=>controller.abort(),15000)
  }
  progress()
  try{
    const response=await fetch(new URL(path,import.meta.url),{signal:controller.signal})
    if(!response.ok)throw Error('Rosso '+response.status)
    if(!response.body||typeof TransformStream==='undefined')return await response.arrayBuffer()
    const stream=response.body.pipeThrough(new TransformStream({
      transform(chunk,out){progress();out.enqueue(chunk)}
    }))
    const decoded=compressed?stream.pipeThrough(new DecompressionStream('gzip')):stream
    if(!limit)return await new Response(decoded).arrayBuffer()
    const reader=decoded.getReader(),data=new Uint8Array(limit)
    let offset=0
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      if(offset+value.length>limit){
        controller.abort()
        throw Error('Oversized Rosso stream')
      }
      data.set(value,offset)
      offset+=value.length
    }
    if(offset!==limit)throw Error('Incomplete Rosso stream')
    return data.buffer
  }finally{clearTimeout(timer)}
}

// R10A stores the body and four wheels as disjoint pairs of spans in
// the original vertex and triangle orders. Restore those exact orders
// before checking the existing digest or applying the car corrections.
const rossoLength=4295458
function restoreRosso(bytes){
  const invalid=()=>{throw Error('Invalid Rosso R10A stream')}
  if(bytes.byteLength!==rossoLength)invalid()
  const header=new DataView(bytes.buffer,bytes.byteOffset,176)
  const word=i=>header.getUint32(i*4,true)
  const count=word(1),n=word(2),literals=word(3)
  if(word(0)!==0x41303152||count!==212280||n!==630204||literals!==60499)invalid()

  function spans(field,total){
    const ranges=[]
    const groups=Array.from({length:5},(_,i)=>{
      const j=4+8*i+field
      const a=word(j),b=word(j+1),c=word(j+2),d=word(j+3)
      if(!(a<b&&b<=c&&c<d&&d<=total))invalid()
      ranges.push([a,b],[c,d])
      return {size:b-a+d-c,at:k=>k<b-a?a+k:c+(k-(b-a))}
    })
    let cursor=0
    for(const [start,end] of ranges.sort((a,b)=>a[0]-b[0])){
      if(start!==cursor)invalid()
      cursor=end
    }
    if(cursor!==total)invalid()
    return groups
  }
  const v=spans(0,count),f=spans(4,n/3)
  if(v[0].size!==106844||f[0].size!==127052||
     v[1].size!==26370||v[2].size!==26348||
     v[3].size!==v[1].size||v[4].size!==v[2].size||
     f.slice(1).some(group=>group.size!==20754))invalid()

  const buffer=new ArrayBuffer(8+4*n+14*count)
  new Uint32Array(buffer,0,2).set([count,n])
  const indices=new Uint32Array(buffer,8,n)
  const packed=new Int16Array(buffer,8+4*n)
  let offset=176
  function block(length){
    const start=offset
    offset+=length
    if(offset>bytes.length)invalid()
    return start
  }
  function value16(start,size,i){
    const code=bytes[start+i]|bytes[start+size+i]<<8
    return (code>>>1)^-(code&1)
  }
  function value32(start,size,i){
    const code=bytes[start+i]|bytes[start+size+i]<<8|bytes[start+size*2+i]<<16|bytes[start+size*3+i]<<24
    return (code>>>1)^-(code&1)
  }

  // A zero reference introduces a new row. The low bit on a back
  // reference mirrors the original x position and x normal together.
  const body=v[0],refs=block(2*body.size),rows=block(14*literals)
  const last=new Int16Array(7)
  let literal=0
  for(let i=0;i<body.size;i++){
    const ref=bytes[refs+i]|bytes[refs+body.size+i]<<8
    const dst=body.at(i)*7
    if(ref===0){
      if(literal>=literals)invalid()
      for(let k=0;k<7;k++){
        last[k]+=value16(rows+2*k*literals,literals,literal)
        packed[dst+k]=last[k]
      }
      literal++
    }else{
      const distance=ref>>>1
      if(!distance||distance>i)invalid()
      const src=body.at(i-distance)*7
      for(let k=0;k<7;k++)packed[dst+k]=packed[src+k]
      if(ref&1){
        packed[dst]*=-1
        packed[dst+3]*=-1
      }
    }
  }
  if(literal!==literals)invalid()

  const faces=f[0],tri=block(6*faces.size)
  let first=0
  for(let i=0;i<faces.size;i++){
    first+=value16(tri,faces.size,i)
    const second=first+value16(tri+2*faces.size,faces.size,i)
    const third=first+value16(tri+4*faces.size,faces.size,i)
    if(first<0||first>=body.size||second<0||second>=body.size||third<0||third>=body.size)invalid()
    const dst=faces.at(i)*3
    indices[dst]=body.at(first)
    indices[dst+1]=body.at(second)
    indices[dst+2]=body.at(third)
  }

  // The rear wheels store exact integer differences from the two front
  // wheels. The packed positions and normals stay signed 16-bit words.
  const wheels=v[1].size+v[2].size,corners=3*(f[1].size+f[2].size)
  const front=block(14*wheels),frontIndices=block(4*corners)
  const rear=block(14*wheels),rearIndices=block(4*corners)
  if(offset!==bytes.length)invalid()
  for(let k=0;k<7;k++){
    let current=0
    for(let i=0;i<wheels;i++){
      const side=i<v[1].size?1:2
      const row=side===1?i:i-v[1].size
      current+=value16(front+2*k*wheels,wheels,i)
      const other=current+value16(rear+2*k*wheels,wheels,i)
      packed[7*v[side].at(row)+k]=current
      packed[7*v[side+2].at(row)+k]=other
    }
  }
  for(let k=0;k<4;k++){
    const wheel=v[k+1]
    for(let i=0;i<wheel.size;i++){
      const dst=7*wheel.at(i)
      if(k>=2){
        packed[dst]+=25
        packed[dst+2]-=26700
      }
      if(k&1){
        packed[dst]*=-1
        packed[dst+3]*=-1
      }
      packed[dst+6]+=256*k
    }
  }
  let current=0
  for(let i=0;i<corners;i++){
    const side=i<3*f[1].size?1:2
    const row=side===1?i:i-3*f[1].size
    current+=value32(frontIndices,corners,i)
    const other=current+value32(rearIndices,corners,i)
    if(current<0||current>=v[side].size||other<0||other>=v[side+2].size)invalid()
    const face=Math.floor(row/3),corner=row%3
    indices[3*f[side].at(face)+corner]=v[side].at(current)
    indices[3*f[side+2].at(face)+corner]=v[side+2].at(other)
  }
  return buffer
}

async function loadGeometry(){
  if(typeof DecompressionStream!=='undefined'&&typeof TransformStream!=='undefined'&&globalThis.crypto?.subtle){
    try{
      const data=await readMesh('./rosso.r10?v='+meshDigest.slice(0,12),true,rossoLength)
      return await verifyMesh(restoreRosso(new Uint8Array(data)))
    }catch(error){
      console.warn('Loading the previous compressed Rosso mesh',error)
    }
    try{
      const bytes=new Uint8Array(await readMesh('./rosso.bfx?v='+meshDigest.slice(0,12),true))
      const [count,n]=new Uint32Array(bytes.buffer,0,2)
      if(bytes.length!==8+n*4+count*14)throw Error('Invalid Rosso stream')
      const buffer=new ArrayBuffer(bytes.length)
      new Uint32Array(buffer,0,2).set([count,n])
      const indices=new Uint32Array(buffer,8,n)
      const base=8+n*4
      const packed=new Int16Array(buffer,base)
      // Reverse byte grouping and accumulate deltas modulo each field width.
      let index=0
      for(let i=0;i<n;i++){
        const j=8+i
        const code=bytes[j]|bytes[j+n]<<8|bytes[j+2*n]<<16|bytes[j+3*n]<<24
        index+=(code>>>1)^-(code&1)
        indices[i]=index
      }
      for(let k=0;k<7;k++){
        let value=0
        for(let i=0,j=base+2*k*count;i<count;i++,j++){
          const code=bytes[j]|bytes[j+count]<<8
          value+=(code>>>1)^-(code&1)
          packed[i*7+k]=value
        }
      }
      return await verifyMesh(buffer)
    }catch(error){
      console.warn('Loading the original Rosso mesh',error)
    }
  }
  return verifyMesh(await readMesh('./rosso.mesh?v='+meshDigest.slice(0,12),false))
}
// Main and inspection buffers must round every component in the same order.
function writeVertex(packed,i,vertices,materials,j){
  for(let k=0;k<3;k++){
    vertices[j+k]=packed[i+k]/10000
    vertices[j+k+3]=packed[i+k+3]/32767
  }
  // Recess the graphite intake vanes behind the painted nose.
  // Move each end as a unit so both 2 mm bevels keep their normals.
  if(packed[i+6]===3&&packed[i+2]>=19955&&packed[i+2]<=20485){
    const inset=packed[i+2]>20220?650:215
    vertices[j+2]=(packed[i+2]-inset)/10000
  }
  // The outer pair of central grille ribs crosses the same return.
  if(packed[i+6]===2&&abs(packed[i])>=5350&&abs(packed[i])<=5430&&
     packed[i+2]>=20270&&packed[i+2]<=20530&&packed[i+1]>2400)vertices[j+1]-=.065
  materials[j+6]=(packed[i+6]&0xffff)|0x10000
}
function expandVertices(packed){
  const vertices=new Float32Array(packed.length)
  const materials=new Uint32Array(vertices.buffer)
  for(let i=0;i<packed.length;i+=stride)writeVertex(packed,i,vertices,materials,i)
  return vertices
}

export function prepareCar(){
  return pending??=Promise.all([loadGeometry(),readRoofTable()])
    .then(([buffer,table])=>{
      const [count,n]=new Uint32Array(buffer,0,2)
      if(buffer.byteLength!==8+n*4+count*14)throw Error('Invalid Rosso mesh')
      const indices=new Uint32Array(buffer,8,n)
      const packed=new Int16Array(buffer,8+n*4)
      // Keep one decoded file backing both the triangle order and the
      // original signed-short records. Expanded floats are staging data.
      geometry={indices,packed,vertices:expandVertices(packed)}
      if(table&&verifiedMeshes.has(buffer))contactTables.set(geometry,table)
    }).catch(e=>{pending=null;throw e})
}
function assemble(){
  if(!geometry)throw Error('Rosso not prepared')
  return geometry.vertices?geometry:{...geometry,vertices:expandVertices(geometry.packed)}
}

export function roofContacts(count=512){
  if(count===512&&rainHits)return rainHits
  const {vertices:v,indices:idx}=assemble()
  // The second unsigned byte of the packed detail attribute is the part ID.
  const detail=new Uint8Array(v.buffer,v.byteOffset,v.byteLength)
  const table=count===512&&contactTables.get(geometry)
  const grid=32,cells=table?null:Array.from({length:grid*grid},()=>[])
  const candidate=[0]
  function fallback(){
    contactTables.delete(geometry)
    return roofContacts(count)
  }
  const gx=x=>min(grid-1,max(0,Math.floor((x+1.2)/2.4*grid)))
  const gz=z=>min(grid-1,max(0,Math.floor((z+2.5)/5.2*grid)))
  if(!table)for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*stride,b=idx[j+1]*stride,c=idx[j+2]*stride
    if(detail[a*4+25]>=14)continue
    const x1=gx(min(v[a],v[b],v[c])),x2=gx(max(v[a],v[b],v[c]))
    const z1=gz(min(v[a+2],v[b+2],v[c+2])),z2=gz(max(v[a+2],v[b+2],v[c+2]))
    for(let x=x1;x<=x2;x++)for(let z=z1;z<=z2;z++)cells[x+z*grid].push(j)
  }
  const hits=[]
  for(let n=1;hits.length<count&&n<=count*8;n++){
    const x=2.4*((n*.754877666)%1)-1.2,z=5.2*((n*.569840291)%1)-2.5
    let best=-1,normal
    if(table){
      if(n>table.length)return fallback()
      if(!table[n-1])continue
      candidate[0]=3*(table[n-1]-1)
    }
    for(const k of table?candidate:cells[gx(x)+gz(z)*grid]){
      const a=idx[k]*stride,b=idx[k+1]*stride,c=idx[k+2]*stride
      const dx=x-v[a],dz=z-v[a+2],bx=v[b]-v[a],bz=v[b+2]-v[a+2],cx=v[c]-v[a],cz=v[c+2]-v[a+2]
      const det=bx*cz-bz*cx
      if(abs(det)<1e-10)continue
      const u=(dx*cz-dz*cx)/det,w=(dz*bx-dx*bz)/det,t=1-u-w
      if(min(u,w,t)<0)continue
      const blend=i=>v[a+i]*t+v[b+i]*u+v[c+i]*w
      const y=blend(1)
      if(y<=best)continue
      best=y
      normal=unit([blend(3),blend(4),blend(5)])
      if(normal[1]<0)normal=normal.map(a=>-a)
    }
    if(table&&best===-1)return fallback()
    if(best>.25&&normal[1]>.31)hits.push({position:[x,best,z],normal})
    if(table&&hits.length===count&&n!==table.length)return fallback()
  }
  if(table&&hits.length!==count)return fallback()
  if(count===512){
    rainHits=hits
    if(geometry.uploaded)geometry.vertices=null
  }
  return hits
}

import {redlineDynamics} from './redline-motion.js?v=17'

// Integrate effective horizontal acceleration in body axes at 60 Hz.
// A prefix integral lets each overlapping population replay from birth
// without any frame-to-frame simulation state. z,w encode yaw terms.
const impulse=[[0,0,0,0]]
function integrated(t){
  const f=Math.max(0,t)*60,i=Math.floor(f)
  while(impulse.length<=i+1){
    const previous=impulse.at(-1)
    const {side,forward,rate,alpha,lateral,longitudinal}=redlineDynamics((impulse.length-.5)/60)
    const drag=.065*Math.hypot(side,forward)
    const force=[-lateral-drag*side,-longitudinal-drag*forward,-alpha,rate*rate]
    impulse.push(previous.map((v,j)=>v+force[j]/60))
  }
  return impulse[i].map((v,j)=>v+(impulse[i+1][j]-v)*(f-i))
}

const carVertex=`
layout(location=0) in vec3 carPoint;
layout(location=1) in vec3 carNormal;
layout(location=2) in vec4 carDetail;
out vec3 autoWorld,autoNormal,autoRaw,autoEdge;
out vec2 autoMask;
flat out int autoFinish,autoPart;
void main(){
 autoFinish=int(carDetail.x);
 autoPart=int(carDetail.y);
 autoMask=carDetail.zw;
 autoRaw=carPoint;
 vec3 p=carPoint,nm=carNormal;
 // Extend the flexible lip to maintain the modeled 8 mm road gap.
 if(autoPart==10&&p.y<.01)p.y+=(.008-carToWorld(p).y)/carBasis()[1].y;
 if(autoPart>=14){
   int axle=(autoPart-14)%4;
   vec3 pivot=wheelHub(axle);
   p-=pivot;
   if(autoFinish==17||autoFinish==18){
     // Close the 2 mm running gaps. Opposed pistons leave the bridge fixed.
     p.x+=sign(pivot.x)*(autoFinish==17?-.002:.002)*smoothstep(0.,.08,padLoad[axle]);
   }
   if(autoPart<18){
     mat2 roll=turn(wheelSpin[axle]);
     p.yz=roll*p.yz;
     nm.yz=roll*nm.yz;
   }
   if(axle<2){
     mat2 pivotYaw=turn(wheelSteer[axle]);
     p.zx=pivotYaw*p.zx;
     nm.zx=pivotYaw*nm.zx;
   }
   p+=pivot;
 }
 int i=gl_VertexID%3;
 autoEdge=vec3(i==0,i==1,i==2);
 autoWorld=autoPart>=14?axleToWorld(p):carToWorld(p);
 autoNormal=(autoPart>=14?axleBasis():carBasis())*nm;
 gl_Position=project(autoWorld);
}`
const carFragment=`
in vec3 autoWorld,autoNormal,autoRaw,autoEdge;
in vec2 autoMask;
flat in int autoFinish,autoPart;
out vec4 pixel;

uniform highp sampler2D bodyDepth;
// Opposing depth taps cancel the first derivative on a sloped panel.
// Reject discontinuities wider than a wheel recess, including the sky.
float eyeDistance(vec2 p){return .06/(1.000125-textureLod(bodyDepth,clamp(p,vec2(.0001),vec2(.9999)),0.).r);}
float cavity(vec2 uv,vec2 delta,float z){
 float a=z-eyeDistance(uv+delta),b=z-eyeDistance(uv-delta);
 float close=1.-smoothstep(.064,.23,max(abs(a),abs(b)));
 return close*smoothstep(.004,.075,a+b);
}

// One diffuse bounce from a wet patch facing the shaded point.
// Evaluate the nearest bay, the headlamp footprint and the brake spill
// on the same moving chassis and stationary apron as the road shader.
vec3 apronBounce(vec3 p,vec3 normal){
 vec3 patchPos=vec3(p.x,0.,p.z)+vec3(normal.x,0.,normal.z)*(.24+.63*p.y);
 vec3 q=worldToCar(patchPos);
 float gap=abs(dot(patchPos,apronNormal)-apronOffset)*.90;
 float bay=bayLight(patchPos.x)*(.35+energy)/(1.+.032*gap*gap);
 float tail=exp(-sq((q.z+2.47)*1.42)-sq((abs(q.x)-.77)*2.));
 float beam=exp(-sq((q.z-2.8)*1.22)-sq((abs(q.x)-.76)*2.));
 vec3 flux=vec3(1.,.028,.045)*(.072*bay+.098*tail*brake)+vec3(.66,.83,1.)*.069*beam*lamp;
 float wet=.52+.48*n(patchPos*vec3(3.,1.,4.));
 return flux*wet*sq(.5-.5*normal.y)/(1.+2.4*p.y*p.y);
}
uniform vec4 runoffA,runoffB;

// Use body-space volumes so no UV seam or change of projection axis
// can redirect water. The normal removes motion through the panel.
vec3 runner(vec3 p,vec3 normal,vec4 drive,float age,float footprint){
 vec2 travel=drive.xy+drive.z*vec2(p.z-.21,-p.x)+drive.w*(p.xz-vec2(0.,.21));
 vec3 impulse=vec3(travel.x,-9.81*age,travel.y)*carBasis();
 vec3 drift=impulse-normal*dot(normal,impulse);
 float run=length(drift);
 vec3 axis=drift/max(.001,run);
 vec3 local=p-.009*drift;
 local+=.0037*sin(local.yzx*73.+local.zxy*51.);
 vec3 grid=local*25.;
 vec3 cell=floor(grid);
 float seed=1200000.+dot(cell,vec3(1.,137.,18359.));
 vec3 q=fract(grid)-.5+.42*(vec3(hash(seed),hash(seed+8.),hash(seed+13.))-.5);
 float r=.077+.074*hash(seed+25.);
 float variance=r*r+.12*sq(footprint*25.);
 float along=dot(q,axis);
 vec3 radial=q-axis*along;
 float trail=smoothstep(.3,3.,run);
 float cap=exp(-dot(q,q)/variance);
 float wake=exp(-(2.6*dot(radial,radial)+.64*sq(along+.125))/variance);
 float gain=smoothstep(0.,.19+.27*hash(seed+71.),age)*(1.-smoothstep(.54+.26*hash(seed+57.),1.,age))*r*r/variance;
 return vec3(cap,wake*trail,q.y*cap/r)*gain;
}
// A Gaussian meniscus has a signed surface gradient. Work in metres
// before projecting to the panel tangent plane. The wheel and fixed
// brake hardware have separate material frames under the same steering.
vec3 rainCoat(vec3 p,vec3 N,float access,float filmLoad,out float water,float footprint,bool closeUp){
 vec3 normal=N*carBasis();
 bool chassis=autoPart<14;
 vec3 a=vec3(0.),b=vec3(0.);
 // Keep a moving runnel even on narrow screens. Reflections retain
 // subpixel coverage without paying for both moving gradients.
 if(chassis&&mirrored==0){
   a=runner(p,normal,runoffA,fract(time),footprint);
   if(closeUp)b=runner(p+vec3(.053,.017,.081),normal,runoffB,fract(time+.5),footprint);
 }
 vec3 drops=a+b;
 // Small pinned beads share the same material coordinates at every angle.
 vec3 grid=p*79.+.26*sin(p.yzx*132.+p.zxy*93.);
 vec3 q=fract(grid)-.5;
 float seed=9000000.+dot(floor(grid),vec3(1.,211.,35027.));
 q+=.57*(vec3(hash(seed),hash(seed+19.),hash(seed+87.))-.5);
 float variance=.038+.09*sq(footprint*79.);
 float bead=.038/variance*exp(-dot(q,q)/variance);
 float wet=sat(amount)*access*(.50+.50*smoothstep(-.34,.38,N.y));
 float pinned=bead*(.55+.65*hash(seed+16.));
 water=sat(wet*(filmLoad+1.48*pinned+1.53*drops.x+.87*drops.y));
 vec3 slope=q*pinned*3.25;
 if(chassis&&mirrored==0){
   // Surface gradient of the moving thickness in the screen tangent basis.
   vec3 dx=dFdx(p),dy=dFdy(p);
   vec3 sx=cross(dy,normal),sy=cross(normal,dx);
   float det=dot(dx,sx);
   float height=.0026*drops.x+.0012*drops.y;
   vec3 grad=dFdx(height)*sx+dFdy(height)*sy;
   slope-=sign(det)*grad/max(abs(det),1.e-8);
 }
 if(!chassis){
   int wheel=(autoPart-14)%4;
   if(autoPart<18)slope.yz=turn(wheelSpin[wheel])*slope.yz;
   if(wheel<2)slope.zx=turn(wheelSteer[wheel])*slope.zx;
 }
 vec3 perturb=(chassis?carBasis():axleBasis())*slope;
 float strength=autoFinish==4?1.:autoFinish==1?.52:.78;
 return normalize(N+wet*strength*(perturb-N*dot(perturb,N)));
}
// Analytic normal map in body metres. Differentiate a rounded valley
// across each joint, with a wider, shallower response below pixel size.
vec3 jointNormal(vec3 normal,vec3 gradient,float d,float width,inout float shadow){
 vec3 g=carBasis()*gradient;
 g-=normal*dot(normal,g);
 float w=sqrt(.0032*.0032+.16*width*width);
 float u=d/w;
 float bell=exp(-.5*u*u);
 float coverage=.0032/w;
 shadow*=1.-.44*coverage*bell;
 return normalize(normal-g*(.82*u*bell*coverage*coverage));
}
vec3 coachwork(vec3 normal,inout float shadow){
 float x=abs(autoRaw.x),y=autoRaw.y,z=autoRaw.z;
 // The rear joint goes over the roof and rolls down into the sill.
 // The front one meets the windshield surround and front wheel opening.
 float a=clamp((x-.56)/.53,0.,1.);
 float b=clamp((x-.52)/.54,0.,1.);
 float rear=z+.333-.067*smoothstep(.56,1.09,x);
 float front=z-.796-.154*smoothstep(.52,1.06,x);
 float dr=-.402*a*(1.-a)/.53;
 float df=-.924*b*(1.-b)/.54;
 float wr=fwidth(rear),wf=fwidth(front);
 if(autoFinish==1&&autoPart==2&&y>.49){
   normal=jointNormal(normal,vec3(sign(autoRaw.x)*dr,0.,1.),rear,wr,shadow);
   if(x>.48)normal=jointNormal(normal,vec3(sign(autoRaw.x)*df,0.,1.),front,wf,shadow);
 }
 return normal;
}
uniform sampler2D livery;
vec3 printAt(vec2 p,vec2 center,vec2 size,vec2 tile,float rows){
 vec2 uv=(p-center)/size*vec2(1.,-1.)+.5;
 vec2 scale=vec2(.5,rows*.125);
 vec2 coord=tile*vec2(.5,.125)+uv*scale;
 vec2 dx=dFdx(coord),dy=dFdy(coord);
 if(any(greaterThan(abs(uv-.5),vec2(.5))))return vec3(0.);
 return textureGrad(livery,coord,dx,dy).rgb;
}
vec3 markings(vec3 paint,vec3 N,vec3 V,float water){
 vec3 p=autoRaw;
 float x=abs(p.x),s=sign(p.x);
 vec2 side=vec2(-s*p.z,p.y);
 vec3 ink=vec3(0.);
 bool badge=false;
 // Only print the outside of each panel. The thin intake returns are
 // visible from the other side through the opening.
 float outside=s*dot(V,carBasis()[0]);
 if(autoPart==2){
   if(x<.36&&p.z>1.32&&p.y>.27){
     // Project along the slope of the bonnet, above the low splitter.
     vec2 hood=vec2(p.x,.51*p.y-.86*p.z);
     ink=printAt(hood,vec2(0.,-1.393),vec2(.475),vec2(0.,0.),4.);
     ink+=printAt(hood,vec2(0.,-1.719),vec2(.419,.15),vec2(1.,4.),1.);
     // Keep the crest cutoff in the same projection as the lettering.
     if(hood.y< -1.802){
       badge=true;
       ink=printAt(hood,vec2(0.,-1.878),vec2(.122,.134),vec2(1.,0.),4.);
     }
   }else if(x>.86&&outside>0.){
     ink=printAt(side,vec2(-s*.674,.541),vec2(.325),vec2(0.,0.),4.);
     ink+=printAt(side,vec2(-s*.062,.592),vec2(.527,.117),vec2(0.,4.),1.);
     ink+=printAt(side,vec2(s*.617,.642),vec2(.405,.099),vec2(0.,5.),1.);
     ink+=printAt(side,vec2(-s*2.002,.308),vec2(.292,.074),vec2(1.,5.),1.);
     if(p.z< -1.78){
       badge=true;
       ink=printAt(side,vec2(s*1.955,.482),vec2(.241,.064),vec2(0.,7.),1.);
     }
     if(p.z>1.76&&p.y>.42){
       badge=true;
       ink=printAt(side,vec2(-s*1.963,.535),vec2(.102,.114),vec2(1.,0.),4.);
     }
   }
 }else if(autoPart==3){
   if(x>.98&&p.y>.77&&outside>0.){
     ink=printAt(side,vec2(s*2.094,.935),vec2(.145),vec2(1.,0.),4.);
   }else if(p.y>1.02&&p.z< -1.83){
     ink=printAt(vec2(-p.x,p.z),vec2(0.,-2.044),vec2(1.56,.234),vec2(1.,4.),1.);
   }else if(p.z< -2.08&&p.y>.39&&x<.49){
     badge=true;
     ink=printAt(vec2(-p.x,p.y),vec2(0.,.696),vec2(.531,.081),vec2(0.,6.),1.);
   }
 }
 // Taper the paired pinstripes at both ends of the bonnet.
 float lineX=x-.266-.024*(2.-p.z);
 float aa=clamp(fwidth(lineX),.0006,.025);
 if(autoPart==2&&p.y>.38&&p.z>1.36&&p.z<2.31){
   float width=smoothstep(1.36,1.55,p.z)*(1.-smoothstep(2.05,2.31,p.z));
   ink.b+=clamp(.5+(.016*width-abs(lineX))/aa,0.,1.)*min(1.,.032*width/aa);
   ink.r+=clamp(.5+(.004*width-abs(lineX-.032))/aa,0.,1.)*min(1.,.008*width/aa);
 }
 float coverage=min(1.,dot(ink,vec3(1.)));
 float relief=ink.b+.5*ink.r;
 vec3 tx=dFdx(autoWorld),ty=dFdy(autoWorld);
 vec3 slope=dFdx(relief)*cross(ty,N)+dFdy(relief)*cross(N,tx);
 if(coverage<.002)return paint;
 ink/=coverage;
 if(badge)N=normalize(N-.0016*slope/max(.000001,abs(dot(tx,cross(ty,N)))));
 float rough=badge?.175:.49-.14*water;
 vec3 pigment=ink.r*vec3(.79,.765,.68)+ink.g*vec3(.009,.012,.021)+ink.b*vec3(.94,.46,.045);
 vec3 f0=vec3(.028);
 if(badge){
   f0=ink.b*vec3(.94,.56,.17)+ink.r*vec3(.74,.78,.85)+ink.g*.048;
   pigment=ink.g*vec3(.012,.019,.036);
 }
 vec3 R=reflect(-V,N);
 vec3 spec=envBRDF(f0,rough,sat(dot(N,V)));
 vec3 c=pigment*skyIrradiance(N)*(1.-spec)+spec*(skyRadiance(R,rough)+panels(autoWorld,R)*.5);
 c+=serviceLight(pigment,f0,rough,N,V,normalize(vec3(.48,.85,.36)));
 c+=serviceLight(pigment,f0,rough,N,V,normalize(vec3(-.62,.65,.49)));
 c+=serviceLight(pigment,f0,rough,N,V,normalize(vec3(s,.26,-.32)));
 if(badge)c+=spec*(.32+2.6*exp(-sq((R.y-.43)*10.))+.75*sat(R.x));
 else{
   // Diffuse the reflected strips across the satin film. Preserve the
   // panel falloff and the wet road bounce along the lower skirts.
   c+=spec*vec3(.65,.74,.9)*exp(-sq((R.y-.33)/.24));
   c*=.58+.42*smoothstep(.09,.56,autoWorld.y);
 }
 return mix(paint,c,coverage);
}
// A jittered, impact-shaped stain with a tapered tail. Coordinates are
// measured on the car, so the dirt survives camera motion and reflection.
float splat(vec2 uv,float density,float seed,float elongation){
 vec2 cell=floor(uv);
 float id=seed+dot(cell,vec2(1.,523.));
 vec2 q=fract(uv)-.5+.48*(vec2(hash(id+13.),hash(id+83.))-.5);
 float radius=.042+.158*sq(hash(id+49.));
 q.y+=q.x*.25*(hash(id+39.)-.5);
 q.x/=1.+elongation*smoothstep(-.08,.15,q.x);
 float edge=length(q)+.017*sin(43.*q.y+17.*q.x);
 float aa=clamp(.38*length(fwidth(uv)),.02,.33);
 return (1.-smoothstep(radius-aa,radius+aa,edge))*min(1.,radius/aa)*
        smoothstep(0.,.1,density-hash(id+2.));
}

// Wet track residue. The channels hold silt, oil, exposed primer and soot.
vec4 roadWear(vec3 p,float pixelSize,float joint){
 float x=abs(p.x),y=p.y,z=p.z;
 float side=smoothstep(.62,1.04,x);
 float front=smoothstep(1.55,2.38,z);
 float rear=smoothstep(1.6,2.16,-z);
 float low=1.-smoothstep(.07,.58,y);
 float gap=abs(z)-wheelStation.y;
 float arch=exp(-sq((length(vec2(gap,y-wheelRadius))-.46)*15.))*side;
 // The leading tire casts a fan onto the door and the rear tire dirties
 // the tail. Backwash from the diffuser reaches the rear fascia.
 float behind=(z< -wheelStation.y?-wheelStation.y:wheelStation.y)-z;
 float fan=side*smoothstep(.32,.52,behind)*(1.-smoothstep(.55,1.57,behind));
 float height=.31+.26*(behind-.46);
 fan*=1.-smoothstep(height-.14,height+.24,y);
 float zone=sat(low*(.61+.24*rear)+.84*fan+.58*arch+.125*front+.19*rear);
 float coarse=n(p*vec3(10.,14.,8.));
 float fine=n(p*vec3(101.,137.,89.));
 float clumps=.54*coarse+.29*n(p*33.+6.)+.17*fine;
 // Lengthen thrown droplets rearwards. Change the seed across the car.
 vec2 plane=vec2(-z+.81*p.x,y+.23*z-.14*p.x);
 vec2 drift=plane+vec2(.004,.003)*(fine-.5);
 float streak=n(vec3(plane*vec2(6.,112.),p.x*7.));
 float splash=splat(drift*vec2(14.,26.),zone*.86,350000.,1.5);
 float specks=splat(plane*vec2(51.,68.),zone,750000.,.43);
 float fade=1.-smoothstep(.006,.024,pixelSize);
 float runoff=n(vec3(p.x*49.,y*3.,z*72.));
 float film=smoothstep(.38,.79,clumps+.23*(streak-.5)+.2*(runoff-.5)+.17*zone);
 float mud=zone*(.058+.53*film)+(.71*splash+.91*specks)*fade;
 mud+=.36*low*smoothstep(.57,.82,streak)*clumps;
 // Greasy deposits collect low and streak away from wheel openings.
 float oil=zone*smoothstep(.56,.81,.57*streak+.25*fine+.18*coarse);
 float soot=sat(.42*arch+rear*.42+1.6*(1.-joint)+.38*low)*(.32+.94*clumps);
 // Chips on impact faces and rubbed edges. Long scuffs run along the sill.
 float chips=splat(vec2(p.x+.56*z,y-.48*z)*57.,front*.43+arch*.42,1250000.,.24);
 float scuff=smoothstep(.71,.91,n(vec3(p.x*18.,(y+.033*z)*216.,z*4.5)));
 float wear=chips*.74+scuff*low*side*smoothstep(.4,.67,clumps);
 return clamp(vec4(mud,oil,wear*fade,soot),0.,1.);
}

void main(){
 // Paint the narrow ridge only as far as the wing's leading contact.
 int m=autoFinish;
 if(autoPart==5&&abs(autoRaw.x)<.0055&&autoRaw.y>1.04&&autoRaw.z> -1.903)m=1;
 if(pass==5){pixel=vec4(1.,float(m),float(autoPart),255.)/255.;return;}
 if(pass==6){pixel=vec4(0.,0.,0.,1.);return;}
 vec3 V=normalize(camera()-autoWorld);
 vec3 N=normalize(autoNormal);
 if(dot(N,V)<0.)N=-N;
 float ao=.62+.38*smoothstep(0.,.34,autoWorld.y);
 float key=sat(dot(N,normalize(vec3(.42,.87,.38))));
 if(pass==4){
   vec3 e=smoothstep(vec3(.0),max(vec3(.0001),fwidth(autoEdge))*.69,autoEdge);
   vec3 wire=mix(vec3(.094,.5,.61),vec3(.016,.028,.051)*(.42+key),min(e.x,min(e.y,e.z)));
   pixel=vec4(film(wire),1.);return;
 }
 if(before()){
   float filling=.12+.71*key+.16*sat(N.y)+.067*pow(1.-sat(dot(N,V)),3.);
   pixel=vec4(film(vec3(.39,.423,.443)*filling*(.23+.77*ao)),1.);return;
 }

 bool glass=m==4;
 float water=0.;
 float footprint=min(.05,length(fwidth(autoRaw)));
 bool closeUp=resolution.x>=900.&&mirrored==0;
 float resolved=1.-smoothstep(.0018,.008,footprint);
 vec3 enamel=N;
 float flakes=.5;
 if(m==1&&closeUp){
   // Stamped undulation and smaller orange peel, attenuated below a pixel.
   vec3 p=autoRaw;
   vec3 bump=vec3(n(p*39.),n(p.zxy*43.+12.),n(p.yzx*37.+41.))-.5;
   flakes=n(p*243.);
   bump=.004*bump+.003*resolved*(vec3(flakes,n(p.yzx*198.),n(p.zxy*210.))-.5);
   bump=carBasis()*bump;
   enamel=normalize(N+bump-N*dot(N,bump));
 }
 float jointShade=1.;
 enamel=coachwork(enamel,jointShade);
 // Lenses, pigments and conductors share the same world-space probe.
 // autoRaw remains attached to the rotor even when the carrier steers.
 bool rolling=autoPart>=14&&autoPart<18;
 bool fixedBrake=autoPart>=18;
 int wheel=max(0,autoPart-14)%4;
 vec2 q=autoRaw.yz-wheelHub(wheel).yz;
 float r=length(q);
 bool powder=rolling&&(m==14||m==3||(m==9&&r>.086));
 bool ceramic=m==15;
 bool yellow=m==13;
 bool rubber=m==10;
 bool lensCover=m==5||m==8;
 bool pad=m==17||m==18;
 bool carbon=m==7;
 float dirt=n(autoRaw*vec3(9.,28.,8.));
 // Spray reaches the inside of the barrel, but the spokes shield the
 // brake pack. Hot friction faces dry faster than the wheel and tire.
 float access=glass?1.16:m==2?.56:m==3?.81:1.;
 if(rolling||fixedBrake){
   float shelter=smoothstep(.012,.15,(wheel<2?1.078:1.0805)-abs(autoRaw.x));
   access=(1.-.43*shelter)*(1.-.64*discHeat[wheel]);
   if(rubber)access=1.;
 }
 float load=(rubber||powder?.59:ceramic||pad||yellow?.31:carbon||lensCover?.22:.105)*(.58+.89*dirt);
 N=rainCoat(autoRaw,enamel,access,load,water,footprint,closeUp);
 float up=sat(N.y*.5+.5);
 float fill=.16+.84*smoothstep(.015,.47,autoWorld.y);
 bool exposed=autoPart<14&&!glass&&!lensCover&&m!=6;
 vec4 residue=vec4(0.);
 if(exposed){
   residue=roadWear(autoRaw,footprint,jointShade);
   // Shield the recessed air channels. Rain cuts paths through old dust
   // but leaves the deposits baked onto the leading lips.
   float dirtAccess=m==2?.18:m==3?.34:m==7?.53:1.;
   float wash=1.-.45*water;
   residue.xz*=dirtAccess;
   residue.x*=wash*(.68+.32*smoothstep(.43,.98,abs(autoRaw.x)));
   // Recover a filtered surface gradient for the wet dirt ridges.
   vec3 dx=dFdx(autoWorld),dy=dFdy(autoWorld);
   float thickness=.0014*residue.x-.00052*residue.z;
   vec3 gradient=dFdx(thickness)*cross(dy,N)+dFdy(thickness)*cross(N,dx);
   N=normalize(N-gradient/max(.000003,abs(dot(dx,cross(dy,N)))));
 }
 float spray=(1.-smoothstep(.075,.38,autoRaw.y+.064*dirt))*smoothstep(.66,.99,abs(autoRaw.x));
 vec3 base=vec3(.012,.013,.016),f0=vec3(.04);
 float rough=.52;
 bool spine=m==7&&(autoPart==5||(autoPart==3&&abs(autoRaw.x)<.056&&autoRaw.y>.74));
 bool duct=autoPart==11||(autoPart==4&&m==7&&abs(autoRaw.z)<.92);
 bool bucket=autoPart==0&&m==3&&autoRaw.z>2.01&&autoRaw.y>.28;
 if(carbon||duct||bucket){
   float weave=sin(580.*autoRaw.z+410.*autoRaw.y)*sin(556.*autoRaw.x-410.*autoRaw.y);
   base=vec3(.034,.039,.049)*(1.+.24*weave*resolved);
   if(m==2)base*=.27;
   f0=vec3(.043);
   rough=.315+.14*dirt-.043*weave*resolved;
   fill=max(fill,.65);
 }else if(m==1){
   // Deep transparent red over metallic ground. At grazing incidence
   // the longer path through the tint absorbs more of the substrate.
   float face=sat(dot(enamel,V));
   // Snell path in the tinted binder, including the return trip.
   float path=inversesqrt(.556+.444*face*face);
   base=vec3(.24,.0012,.0026)*exp(-vec3(1.42,2.14,1.97)*(path-1.));
   rough=.129+.041*dirt+.185*spray;
 }else if(glass||lensCover){
   // The recessed LED sits behind a polished dielectric cover.
   base=m==5?vec3(.24,.28,.32):m==8?vec3(.07,.001,.003):vec3(.002,.004,.007);
   f0=vec3(lensCover?.047:.042);
   rough=lensCover?.104:.079;
   if(glass)base*=vec3(.64,.83,1.);
 }else if(powder||yellow){
   // Dielectric thermoset and clear enamel. Filter sub-pixel orange peel.
   float grain=(n(autoRaw*286.)-.5)*(1.-smoothstep(.001,.005,footprint));
   base=yellow?vec3(.95,.68,.003):vec3(.023,.025,.028);
   rough=(yellow?.235:.46)+.14*grain;
 }else if(ceramic){
   // Carbon-ceramic matrix with a polished annular pad sweep. The broad
   // mottling survives at distance, the fine scoring fades before aliasing.
   float sweep=smoothstep(.157,.18,r)*(1.-smoothstep(.245,.253,r));
   float matrix=n(autoRaw*96.)-.5;
   float score=sin(r*1870.)*resolved;
   base=vec3(.078,.075,.07)*(1.+.48*matrix+.13*score);
   rough=.68-.28*sweep+.16*matrix+.06*score;
 }else if(rubber){
   base=vec3(.017,.018,.021);
   // Mold release wears away along the shoulder. Water and dust
   // are applied later, including over the outer contact patch.
   float shoulder=smoothstep(.316,.372,r);
   rough=.63+.17*shoulder+.053*dirt;
 }else if(pad){
   base=vec3(.051,.042,.039);
   rough=.69;
 }else if(m==2){
   base=vec3(.012,.013,.016);
   rough=.47+.1*dirt;
 }else if(m==9||m==16||m==19||m==6||m==11){
   base=vec3(0.);
   f0=m==9?vec3(.54,.55,.57):m==16||m==19?vec3(.11,.12,.14):vec3(.63,.27,.08);
   rough=m==9?.29:.42;
 }else if(m==3||m==12){
   float weave=sin(580.*autoRaw.x+410.*autoRaw.z)*sin(556.*autoRaw.y-410.*autoRaw.z);
   base=vec3(.034,.036,.043)*(1.+.27*weave*resolved);
   rough=.35+.13*dirt;
 }
 // The rough mineral film scatters the clearcoat reflection. A wet
 // oil streak has a much narrower reflection than the surrounding grit.
 rough=mix(rough,.72-.19*amount,residue.x);
 rough=mix(rough,.102,residue.y);
 // Thin continuous film tightens the substrate lobe. Preserve the
 // conductor underneath and put the water reflection above the inks.
 rough=mix(rough,min(rough,rubber?.40:ceramic||pad?.28:.135),water);
 base*=1.-water*(rubber||pad?.38:glass||lensCover?.03:.13);
 vec3 R=reflect(-V,N);
 float nv=sat(dot(N,V));
 vec3 spec=envBRDF(f0,rough,nv);
 vec3 env=skyRadiance(R,rough)+panels(autoWorld,R)*(1.-.64*rough);
 float stripWidth=.035+.34*rough*rough;
 vec3 strips=vec3(1.,.83,.73)*(.14+.86*sq(R.z))*
   (exp(-sq((R.y-.36)/stripWidth))+.52*exp(-sq((R.y-.73)/stripWidth)))*(.09/stripWidth);
 // Two narrow luminous rails and the broad garage opening reflected
 // in the polished clearcoat. Filter their edges by the pixel footprint.
 float filterWidth=clamp(.5*fwidth(reflect(-V,enamel).y),.002,.055);
 if(m==1){
   vec3 ray=reflect(-V,enamel);
   float w=.008+filterWidth+.10*rough*rough;
   float rail=ray.y-.315+.058*ray.x+.025*autoWorld.y;
   float line=exp(-sq(rail/w))+.24*exp(-sq((rail-.056)/w));
   float opening=smoothstep(.46-w,.46+w,ray.y)*(1.-smoothstep(.49,.78,ray.y));
   // Limit the reflected sources to their spans along the service bay.
   float sideWindow=smoothstep(.19,.62,abs(ray.x))*(1.-smoothstep(.57,.94,abs(ray.z)));
   float overhead=smoothstep(-.38,.29,ray.z);
   strips=vec3(.78,.9,1.)*(line*.05/w*sideWindow+opening*1.21*overhead);
   strips+=vec3(1.,.07,.035)*1.15*exp(-sq((ray.y-.08+.14*ray.z)/(.026+w)))
           *smoothstep(-.16,.5,-ray.x);
 }
 vec3 c=(1.-spec)*base*skyIrradiance(N)+spec*(env+strips);
 vec3 keyDir=normalize(vec3(.45,.79,.41));
 vec3 edgeDir=normalize(vec3(-.63,.53,.56));
 c+=vec3(1.48,1.37,1.29)*serviceLight(base,f0,rough,N,V,keyDir);
 c+=vec3(.79,1.075,1.49)*serviceLight(base,f0,rough,N,V,edgeDir);
 c+=vec3(.68,.78,.94)*serviceLight(base,f0,rough,N,V,normalize(vec3(.21,.72,-.66)));
 if(m==1){
   // Broad, tinted flake lobe below the neutral dielectric reflection.
   // Keep the flake normals beneath the water and clearcoat interfaces.
   vec3 metal=vec3(.32,.004,.002)*(1.+.38*resolved*(flakes-.5));
   vec3 reflected=reflect(-V,enamel);
   float visibility=sq(1.-spec.r)*(1.-.7*spray);
   vec3 ground=metal*(.32*skyRadiance(reflected,.34)+.085*strips);
   ground+=serviceLight(vec3(0.),metal,.37,enamel,V,keyDir);
   ground+=.72*serviceLight(vec3(0.),metal,.41,enamel,V,edgeDir);
   ground+=.57*serviceLight(vec3(0.),metal,.41,enamel,V,normalize(vec3(.21,.72,-.66)));
   c+=ground*visibility;
 }
 // The probe has a black lower hemisphere. Supply the missing diffuse
 // ground return from the wet apron, including under the wing.
 vec3 groundLight=apronBounce(autoWorld,N)+vec3(.022,.024,.028)*sat(-N.y)*fill;
 c+=groundLight*(base*(1.-spec)+spec);
 // Low service lights on both sides of the lane graze the wheel bevels.
 // The body shadow and the barrel restrict their reach into each wheel.
 vec3 sideDir=normalize(vec3(1.,.31,-.27));
 vec3 low=serviceLight(base,f0,rough,N,V,sideDir)
         +serviceLight(base,f0,rough,N,V,sideDir*vec3(-1.,1.,1.));
 float lowReach=1.-smoothstep(.58,1.08,autoWorld.y);
 // The inboard friction surface sits behind the carrier and spokes.
 float sideAccess=duct?1.:ceramic?.36:rolling||fixedBrake?1.:.32;
 c+=vec3(1.33,1.41,1.57)*low*lowReach*sideAccess;
 if(spine||duct||bucket){
   // Broad side softboxes reflected in the clear resin of the aero parts.
   vec3 rim=normalize(vec3(sign(autoRaw.x),.42,-.31));
   c+=vec3(.81,.93,1.08)*serviceLight(base,f0,rough,N,V,rim);
   c+=spec*vec3(.22,.27,.32)*exp(-sq((R.y-.18)/.27));
   float enclosure=spine?.64:autoPart==11?.70:duct?.27:.20;
   if(autoPart==11){
     float window=smoothstep(-.18,.24,autoRaw.z)*(1.-smoothstep(.45,.88,autoRaw.z));
     c+=vec3(.058,.071,.09)*window*(.28+.72*nv);
   }
   c*=enclosure;
 }
 if(rolling||fixedBrake){
   // Hemisphere visible through the barrel mouth. Close down near its
   // wall, under the fender and inside the hat. Keep the outer lip exposed.
   float depth=(wheel<2?1.078:1.0805)-abs(autoRaw.x);
   float inset=smoothstep(.028,.146,depth);
   float opening=.291-max(0.,r-.023);
   float aperture=sq(max(.012,opening))/(sq(max(.012,opening))+sq(max(.001,depth)));
   float visibility=mix(1.,.14+.59*aperture,inset);
   visibility*=1.-.47*inset*smoothstep(.43,.69,autoWorld.y);
   if(m==3)visibility*=.48;
   if(m==16||m==19)visibility*=.66;
   if(ceramic||yellow||m==16){
     // Soft shadows from five bifurcated spokes. Transform the stationary
     // caliper into wheel space so the shadows travel over its paint.
     vec2 local=rolling?q:turn(-wheelSpin[wheel])*q;
     float angle=mod(atan(local.y,local.x+.000001)+.628319,1.256637)-.628319;
     float fork=max(0.,.46*(r-.124));
     float gap=abs(abs(sin(angle))*r-fork);
     float blur=.014+.29*depth+footprint;
     visibility*=mix(.57,1.,smoothstep(.004,blur,gap));
   }
   c*=visibility;
   if(ceramic){
     float row=round((r-.156)/.021);
     float a=atan(q.y,q.x)+row*.044;
     float hole=length(vec2(r-(.156+.021*row),r*(mod(a+.1122,.2244)-.1122)));
     float aa=clamp(.35*footprint,.0004,.008);
     float pit=(1.-smoothstep(.004-aa,.004+aa,hole))*step(0.,row)*step(row,4.);
     c*=1.-.91*pit*(1.-smoothstep(.008,.023,footprint));
     // Only very hot material emits visibly. Effects retains the full heat map.
     float hot=smoothstep(.62,1.,discHeat[wheel]);
     c+=vec3(.13,.012,.001)*hot*hot*smoothstep(.169,.19,r)*(1.-smoothstep(.24,.253,r));
   }
 }
 if(lensCover){
   vec3 source=m==5?vec3(.68,.87,1.)*(.88+lamp*5.6):vec3(1.,.008,.023)*(.82+4.5*brake);
   // Keep the dielectric return. Emit through the cover, with a longer
   // path through the diffuser at grazing angles and under a bead.
   c+=source*(1.-spec)*(.50+.50*nv)*(1.-.36*water);
 }
 if(m==1||glass){
   float filmNoise=n(autoRaw*vec3(7.,21.,9.))-.5;
   c*=1.+(glass?.16:.035)*filmNoise;
   // Cool wet pavement return on the lower flanks.
   c+=vec3(.007,.009,.014)*(1.-up)*ao;
 }
 // Apply before transparent spray, so the depth field cannot draw
 // body details over a dense plume. Skip the virtual mirror camera.
 if(mirrored==0&&pass==0&&m!=5&&m!=8){
   vec2 uv=gl_FragCoord.xy/resolution;
   float z=.06/(1.000125-gl_FragCoord.z);
   vec2 stepUV=clamp(.037*resolution.y*lens()/z,1.6,8.)/resolution;
   vec2 diag=stepUV*.71;
   float occlusion=cavity(uv,vec2(stepUV.x,0.),z)+cavity(uv,vec2(0.,stepUV.y),z)
                  +cavity(uv,diag,z)+cavity(uv,vec2(diag.x,-diag.y),z);
   c*=1.-.075*occlusion;
 }
 c*=fill;
 if((m==1&&autoPart==2)||((m==1||m==2)&&autoPart==3))c=markings(c,N,V,water);
 // Residue crosses paint, vinyl and carbon continuously. Keep the
 // metallic return under the grime, then add the fresh wet highlights.
 if(exposed){
   float wet=sat(amount)*(.36+.64*dirt);
   float grit=n(autoRaw*173.);
   vec3 silt=mix(vec3(.088,.057,.034),vec3(.29,.207,.135),grit);
   vec3 bounce=.14+skyIrradiance(N)*.55+.27*key+.15*abs(N.x);
   c*=1.-.72*residue.w;
   c=mix(c,silt*bounce*(1.-.56*wet)+wet*.013*env,residue.x);
   vec3 grease=vec3(.009,.008,.007)+(.035+.09*sq(1.-nv))*env;
   c=mix(c,grease,.87*residue.y);
   c=mix(c,vec3(.24,.216,.188)*bounce+.086*env,residue.z);
 }else if(powder||rubber||yellow){
   // Use unrotated wheel coordinates to keep brake dust on the spokes.
   float dust=.57*n(autoRaw*38.)+.43*n(autoRaw*121.);
   float deposit=smoothstep(.32,.78,dust);
   float edge=smoothstep(.32,.395,r);
   vec3 powderColor=mix(vec3(.034,.025,.019),vec3(.106,.079,.056),edge);
   c=mix(c,powderColor*(.39+.56*up),deposit*(yellow?.21:rubber?.65:.49));
 }
 // The outer interface covers decals and dirt as well as bare surfaces.
 // Use the already filtered return for small, rough or mirrored samples.
 if(amount>0.){
   float fw=.02037+.97963*pow(1.-nv,5.);
   vec3 surface=env+strips;
   vec3 through=c*(1.-fw);
   if(closeUp&&(m==1||glass||carbon||lensCover)){
     vec3 transmitted=refract(-V,N,.75019);
     vec3 returned=refract(reflect(transmitted,enamel),-N,1.333);
     if(dot(returned,returned)>.01){
       vec3 under=skyRadiance(returned,rough)+panels(autoWorld+.002*transmitted,returned);
       through=mix(through,.96*through+.04*(1.-fw)*under,sat(10.*length(N-enamel)));
     }
     if(rough>.15)surface=skyRadiance(R,.12)+panels(autoWorld,R)+strips;
   }
   vec3 wetSpec=serviceLight(vec3(0.),vec3(.02037),.11,N,V,normalize(vec3(-.45,.74,.5)));
   vec3 coat=fw*surface+vec3(.74,.88,1.)*wetSpec*1.56;
   c=mix(c,through+coat*fill*access,water);
 }
 c*=jointShade;
 if(pass==2)c=.12*c+vec3(.26,.52,1.)*water*(rolling?.62:2.3);
 if(pass==2&&autoPart>=14){
   int wheel=(autoPart-14)%4;
   if(m==13||m==17||m==18)c+=vec3(1.,.75,.005)*padLoad[wheel]*energy;
   if(m==15)c+=vec3(1.,.12,.01)*discHeat[wheel]*energy;
 }
 pixel=vec4(film(c),1.);
}`

// A single mipmapped set of coverage masks. Red = ivory, green = graphite,
// blue = gold. The fragment shader lights these inks and metals separately.
function liveryAtlas(gl){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=1024
  const c=sheet.getContext('2d',{alpha:false})
  const ivory='#f00',dark='#0f0',gold='#00f'
  function path(color,d){
    c.fillStyle=color
    c.fill(new Path2D(d))
  }
  function disc(x,y,r,color){
    c.beginPath()
    c.arc(x,y,r,0,2*Math.PI)
    c.fillStyle=color
    c.fill()
  }
  function word(label,x,y,w,h,color,italic=true){
    c.save()
    c.font='900 120px "Arial Black",Arial,sans-serif'
    const m=c.measureText(label)
    c.translate(x,y+h)
    c.scale(w/m.width,h/m.actualBoundingBoxAscent)
    if(italic)c.transform(1,0,-.165,1,0,0)
    c.fillStyle=color
    c.fillText(label,0,0)
    c.restore()
  }
  // No. 27, a cut stencil in an ivory roundel with a double keyline.
  disc(256,256,246,gold)
  disc(256,256,237,dark)
  disc(256,256,221,ivory)
  c.save()
  c.translate(20,21)
  c.scale(.91,.91)
  path(dark,'M103 219 L117 158 151 129 H263 L288 158 266 248 238 272 166 298 160 321 H251 L237 381 H73 L96 276 125 249 201 222 208 189 H173 L165 219Z')
  path(dark,'M308 129 H457 L443 190 326 381 H248 L375 190 H294Z')
  c.restore()
  // Voltara: a split V in a shield, inset enamel and stepped metal lip.
  c.save()
  c.translate(512,0)
  const shield='M36 66 Q256 -4 476 66 L443 274 Q424 391 256 494 Q88 391 69 274Z'
  for(const [k,col] of [[1,dark],[.962,gold],[.862,dark]]){
    c.save()
    c.translate(256,240)
    c.scale(k,k)
    c.translate(-256,-240)
    path(col,shield)
    c.restore()
  }
  path(gold,'M101 139 L180 148 256 280 336 148 414 139 256 393Z')
  path(ivory,'M195 113 H317 L256 222Z')
  c.restore()
  // Sponsor lockups. Each uses a distinct silhouette at racing distance.
  c.save()
  c.translate(0,512)
  path(gold,'M14 104 L61 22 H109 L63 104Z M78 104 L125 22 H166 L120 104Z')
  word('KYNEX',168,21,321,84,ivory)
  c.translate(0,128)
  disc(72,64,55,ivory)
  disc(72,64,32,'#000')
  path(gold,'M3 101 L146 11 121 52 27 112Z')
  word('ORVEX',152,26,342,76,ivory,false)
  c.translate(0,128)
  path(ivory,'M12 25 H63 L85 61 111 25 H158 L85 111Z')
  word('VOLTARA',171,31,320,65,ivory,false)
  c.translate(0,128)
  word('V12',25,18,228,91,ivory)
  path(gold,'M265 107 L303 20 H492 L454 107Z')
  word('R',322,35,98,57,dark)
  c.restore()
  c.save()
  c.translate(512,512)
  word('VOLTARA',13,29,486,71,ivory,false)
  c.translate(0,128)
  path(gold,'M12 62 L45 10 H112 L146 62 112 116 H45Z')
  path(dark,'M46 62 L63 39 H97 L112 62 97 86 H63Z')
  word('HEXAFLUX',162,32,326,64,ivory)
  c.restore()
  const texture=gl.createTexture()
  gl.activeTexture(gl.TEXTURE6)
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet)
  gl.generateMipmap(gl.TEXTURE_2D)
  const ext=gl.getExtension('EXT_texture_filter_anisotropic')
  if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.activeTexture(gl.TEXTURE1)
  return texture
}

// The wire shader reads gl_VertexID % 3 for its barycentric basis.
// Each triangle needs each basis vector once. The edge minimum is symmetric,
// so prefer assignments that already exist for the same source vertex.
// Triangle order, winding and all fetched attributes stay unchanged.
function wireGeometry({packed,indices}){
  const slots=new Uint32Array(packed.length/stride*3)
  const next=[0,1,2]
  const order=new Uint32Array(indices.length)
  function assign(key,color){
    const i=key+color
    if(!slots[i]){
      slots[i]=next[color]+1
      next[color]+=3
    }
    return slots[i]-1
  }
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3
    let best=-1,x=0,y=1
    for(let i=0;i<3&&best<3;i++){
      for(let k=0;k<3;k++){
        if(k===i)continue
        const score=Number(!!slots[a+i])+Number(!!slots[b+k])+Number(!!slots[c+3-i-k])
        if(score>best){best=score;x=i;y=k}
      }
    }
    order[j]=assign(a,x)
    order[j+1]=assign(b,y)
    order[j+2]=assign(c,3-x-y)
  }
  const mesh=new Uint32Array((Math.max(...next)-2)*stride)
  const floats=new Float32Array(mesh.buffer)
  for(let i=0;i<slots.length;i++){
    if(!slots[i])continue
    const from=Math.floor(i/3)*stride,to=(slots[i]-1)*stride
    writeVertex(packed,from,floats,mesh,to)
  }
  return {vertices:mesh,indices:order}
}

export function carLayer(gl,scene,lighting,probe){
  let main,wire,atlas

  function upload({vertices:buffer,indices}){
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW)
    for(const [i,size,type,start] of [[0,3,gl.FLOAT,0],[1,3,gl.FLOAT,12],[2,4,gl.UNSIGNED_BYTE,24]]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,size,type,false,stride*4,start)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER,null)
    return vao
  }
  function prepare(){
    if(main)return
    atlas=liveryAtlas(gl)
    main=upload(assemble())
    geometry.uploaded=true
    if(rainHits)geometry.vertices=null
    gl.bindVertexArray(null)
  }
  function draw(gl,small,pass,u,m){
      if(u.runoffA && m){
        const t=m.shotTime,now=integrated(t)
        for(const [location,offset] of [[u.runoffA,0],[u.runoffB,.5]]){
          const start=integrated(Math.floor(t+offset)-offset)
          gl.uniform4fv(location,now.map((v,i)=>m.directed?v-start[i]:0))
        }
      }
      if(!main)prepare()
      if(u.livery){
        gl.activeTexture(gl.TEXTURE6)
        gl.bindTexture(gl.TEXTURE_2D,atlas)
        gl.uniform1i(u.livery,6)
        gl.activeTexture(gl.TEXTURE1)
      }
      if(u.bodyDepth){
        gl.activeTexture(gl.TEXTURE4)
        gl.bindTexture(gl.TEXTURE_2D,m.opaqueDepth||probe)
        gl.uniform1i(u.bodyDepth,4)
        gl.activeTexture(gl.TEXTURE1)
      }
      const {indices}=geometry
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
      if(pass===4&&!wire)wire=upload(wireGeometry(geometry))
      gl.bindVertexArray(pass===4?wire:main)
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0)
      gl.bindVertexArray(null)
      if(u.bodyDepth){
        gl.activeTexture(gl.TEXTURE4)
        gl.bindTexture(gl.TEXTURE_2D,null)
        gl.activeTexture(gl.TEXTURE1)
      }
  }
  return {vertex:scene+carVertex,reflect:true,prepare,fragment:scene+lighting+carFragment,draw}
}
