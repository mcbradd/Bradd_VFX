import {contactLace,retreatFoam} from '../principles/water.mjs?v=49517878646060'
import {surf} from './surf.js?v=stone1'
import {shower} from './shower.js?v=idle39'
import {shoreline,wetness} from './wetness.js?v=253976785847880'
import {stoneMaterial,stonePalette} from './stone.js?v=249543444518310'
import {sunlight} from './sunlight.js?v=prewarm1'
import {T,V,rand,world,scene,fx,mesh,model,prop,environment,key,shader,finish,mat} from './common.js'
import {entry} from './entry.js?v=91394811150735'

async function bottom(loader){
 const maps=await Promise.all(['base','normal','orm'].map(async tag=>{
  const tex=await loader.loadAsync('assets/tide/sand-'+tag+'.jpg')
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(20,20);tex.anisotropy=4
  return tex
 }))
 maps[0].colorSpace=T.SRGBColorSpace
 const bed=new T.PlaneGeometry(36,36)
 bed.rotateX(-Math.PI/2)
 return mesh(bed,mat(0xffffff,0,1,{map:maps[0],normalMap:maps[1],aoMap:maps[2],roughnessMap:maps[2]}),0,-.8,0)
}

async function cache(url,length,write,signal){
 const response=await fetch(url,{signal})
 if(!response.ok)throw Error('Missing tide cache')
 // A host may already have unpacked a gzip response. Inspect only the
 // first chunk and stream directly into the final allocation.
 const [probe,body]=response.body.tee()
 const header=probe.getReader()
 const signature=new Uint8Array(2)
 let count=0
 while(count<2){
  const {value,done}=await header.read()
  if(done)throw Error('Empty tide cache')
  const bytes=value.subarray(0,2-count)
  signature.set(bytes,count)
  count+=bytes.length
 }
 header.cancel()
 const packed=signature[0]===31&&signature[1]===139
 const stream=packed?body.pipeThrough(new DecompressionStream('gzip')):body
 const reader=stream.getReader()
 const data=write?null:new Uint8Array(length)
 let offset=0
 while(true){
  const {value,done}=await reader.read()
  if(done)break
  if(offset+value.length>length)throw Error('Oversized tide cache')
  if(write)write(value)
  else data.set(value,offset)
  offset+=value.length
 }
 if(offset!==length)throw Error('Invalid tide cache')
 return data
}
// tools/bake-coastal-light.py prefilters the HDR into the same six roughness
// levels as Three's PMREMGenerator, avoiding a synchronous GPU bake on entry.
async function coastalLight(){
 try{
  const count=524160 // six faces, 256 down through 8 pixels
  const bytes=await cache('assets/coastal-light.gz',count*6)
  const rgba=new Uint16Array(count*4)
  let r=0,g=0,b=0
  for(let i=0,j=0;i<count;i++,j+=4){
   r+=bytes[i]|bytes[i+count]<<8
   g+=bytes[i+2*count]|bytes[i+3*count]<<8
   b+=bytes[i+4*count]|bytes[i+5*count]<<8
   rgba[j]=(r+g)<<3;rgba[j+1]=g<<3;rgba[j+2]=(b+g)<<3;rgba[j+3]=0x3c00
  }
  let start=0
  const faces=Array.from({length:6},()=>{
   const mipmaps=[]
   for(let width=256;width>=8;width>>=1){
    const end=start+width*width*4
    mipmaps.push({width,height:width,data:rgba.subarray(start,end)})
    start=end
   }
   return {width:256,height:256,mipmaps}
  })
  // The compressed cube loader accepts explicit RGBA half-float mip chains.
  const light=new T.CompressedCubeTexture(faces,T.RGBAFormat,T.HalfFloatType)
  light.colorSpace=T.LinearSRGBColorSpace
  light.isPMREMTexture=true
  light.needsUpdate=true
  scene.environment=scene.background=light
  scene.environmentIntensity=.56;scene.backgroundIntensity=.66
  scene.backgroundRotation.y=scene.environmentRotation.y=1.25
 }catch{await environment('coastal_rocks',.56,.66,1.25)}
}
// Restore modulo-256 differences in place. The first sample of each
// sequence is absolute. Impulses are stored verbatim between the fields.
function restoreFrames(bytes,stride){
 for(let i=stride;i<216*stride;i++)bytes[i]+=bytes[i-stride]
}
// Copy each plane into its final channel as gzip produces it. A sparse
// plane starts with a bit per cell, then frame-major bytes for active cells.
function fieldWriter(sections){
 let section=0,offset=0
 return bytes=>{
  for(let start=0;start<bytes.length;){
   const part=sections[section]
   const count=Math.min(part.length-offset,bytes.length-start)
   const slice=bytes.subarray(start,start+count)
   part.write(slice,offset)
   offset+=count
   start+=count
   if(offset===part.length){section++;offset=0}
  }
 }
}
function plane(data,start,stride,length,lanes=1){
 return {length,write(bytes,offset){
  if(stride===1)data.set(bytes,start+offset)
  else if(lanes===1){
   const frame=32768
   for(let j=0,k=start+offset*stride;j<bytes.length;j++,k+=stride)
    data[k]=bytes[j]+(k>=frame?data[k-frame]:0)
  }else{
   for(let j=0;j<bytes.length;j++){
    const i=offset+j
    const k=start+(i>>1)*stride+(i&1)
    data[k]=bytes[j]+(k>=16384?data[k-16384]:0)
   }
  }
 }}
}
function sparse(data,start,stride,cells,active){
 const mask=new Uint8Array(cells>>3),positions=new Uint16Array(active)
 let frame=0,index=0
 return {length:mask.length+216*active,write(bytes,offset){
  let j=0
  if(offset<mask.length){
   j=Math.min(bytes.length,mask.length-offset)
   mask.set(bytes.subarray(0,j),offset)
   if(offset+j<mask.length)return
   let count=0
   for(let i=0;i<cells;i++)if(mask[i>>3]&(1<<(i&7))){
    if(count>=active)throw Error('Invalid tide mask')
    positions[count++]=i
   }
   if(count!==active)throw Error('Invalid tide mask')
  }
  for(;j<bytes.length;j++){
   const k=start+(frame*cells+positions[index])*stride
   data[k]=bytes[j]+(frame?data[k-cells*stride]:0)
   if(++index===active){index=0;frame++}
  }
 }}
}
function restoreUV(data,uvStart,drift){
 const size=8192
 // Expand omitted zero maps backward so the next residual is never overwritten.
 let source=uvStart+408*size
 for(let frame=215;frame>=0;frame--)for(let k=1;k>=0;k--){
  const dest=uvStart+(2*frame+k)*size
  if((frame+9*k)%18===0)data.fill(0,dest,dest+size)
  else{
   source-=size
   data.copyWithin(dest,source,source+size)
  }
 }
 if(source!==uvStart)throw Error('Invalid tide UV count')
 // Both components use the same quantized velocity correction. The only
 // nonzero initial map is absolute. Each reset starts a new trajectory.
 const step=Int8Array.from({length:256},(_,i)=>Math.floor((38*(i-128)+67)/135))
 for(let frame=1;frame<216;frame++)for(let k=0;k<2;k++){
  if((frame+9*k)%18===0)continue
  const base=uvStart+(2*frame+k)*size
  for(let i=0,j=base,d=frame*16384;i<size;i+=2,j+=2,d+=4){
   data[j]+=data[j-2*size]-step[drift[d]]
   data[j+1]+=data[j+1-2*size]-step[drift[d+1]]
  }
 }
}
async function originalFields(stride,uvStart){
 const [original,full]=await Promise.all([
  cache('reef-delta.gz',uvStart+432*8192),cache('drift-delta.gz',216*16384)
 ])
 restoreFrames(original,stride)
 restoreFrames(full,16384)
 for(let base=uvStart;base<original.length;base+=8192){
  for(let i=base+128;i<base+8192;i++)original[i]+=original[i-128]
 }
 return [original,full]
}

async function verifyField(bytes,expected){
 const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes)
 const actual=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
 if(actual!==expected)throw Error('Restored Tide field mismatch')
}

async function tideFields(stride,uvStart){
 if(!globalThis.crypto?.subtle)return originalFields(stride,uvStart)
 const data=new Uint8Array(uvStart+432*8192),drift=new Uint8Array(216*16384)
 const controller=new AbortController(),signal=controller.signal
 const height=216*stride/2
 const reef=fieldWriter([
  plane(data,0,2,height),sparse(data,1,2,16384,7007),
  plane(data,216*stride,1,125*stride/2),plane(data,uvStart,1,408*8192)
 ])
 const current=fieldWriter([
  plane(drift,0,4,216*8192,2),sparse(drift,2,4,4096,3348),sparse(drift,3,4,4096,2632)
 ])
 try{
  await Promise.all([
   cache('reef-fields-a4e91d5150f5.gz',10444840,reef,signal),
   cache('drift-fields-c0c3666e15df.gz',3062176,current,signal)
  ])
  restoreUV(data,uvStart,drift)
  await Promise.all([
   verifyField(data,'d30b62f1dcb77485b7ce3fca184f9c981b60babab3621f59d6d4074bba9318a7'),
   verifyField(drift,'e35ad9df1360caeab8d88c8030906b5556dcc17b28964f18c47316716b2dd1c8')
  ])
  return [data,drift]
 }catch{
  controller.abort()
  // Keep old releases and the recovery path independent of the new files.
  return originalFields(stride,uvStart)
 }
}

async function tide(){
 const stride=128*128*2
 const uvStart=216*stride+125*stride/2
 const [data,drift]=await tideFields(stride,uvStart)
 const liquid=new Uint8Array(16384),column=new T.DataTexture(liquid,64,64,T.RGBAFormat)
 column.minFilter=column.magFilter=T.LinearFilter
 const frame=new Float32Array(stride)
 // The six drainage frames and rates are shared by every texel.
 const previous=new Int32Array(6),following=new Int32Array(6)
 const foamAge=new Float64Array(6),drainage=new Float64Array(6)
 const midFall=new Float64Array(6),fastFall=new Float64Array(6)
 for(let k=1;k<=6;k++)foamAge[k-1]=1-k/7
 const pulses=new Int8Array(data.buffer,216*stride,125*stride/2)
 const uv=new Int8Array(data.buffer,uvStart)
 const tracks=new Uint8Array(64*64*4)
 const current=new T.DataTexture(tracks,64,64,T.RGBAFormat)
 current.minFilter=current.magFilter=T.LinearFilter
 if(uv.length!==216*64*64*4)throw Error('Invalid tide cache')
 const packed=new Uint8Array(stride*2)
 const wash=new Uint8Array(stride*2)
 const residue=new T.DataTexture(wash,128,128,T.RGBAFormat)
 residue.minFilter=residue.magFilter=T.LinearFilter
 const map=new T.DataTexture(packed,128,128,T.RGBAFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 function interpolate(a,b,c,d,w){
  return b+.5*w*(c-a+w*(2*a-5*b+4*c-d+w*(3*(b-c)+d-a)))
 }
 function sample(j,i,w){
  return interpolate(data[(i+215)%216*stride+j],data[i%216*stride+j],
    data[(i+1)%216*stride+j],data[(i+2)%216*stride+j],w)
 }
 let level=1,phase=0
 function surface(x,z){
  const u=T.MathUtils.clamp(63.5+12.8*x,0,126.99),v=T.MathUtils.clamp(63.5+12.8*z,0,126.99)
  const j=2*((u|0)+128*(v|0)),lerp=T.MathUtils.lerp
  const h=lerp(lerp(frame[j],frame[j+2],u%1),lerp(frame[j+256],frame[j+258],u%1),v%1)
  return level*((h-128)/450+.009*Math.sin(5*x+9*z-17*phase+Math.sin(4*x-3*phase))+.005*Math.sin(-13*x+7*z-23*phase))
 }
 function deposit(x,z,dx,dz,width,age,power){
  const u=63.5+12.8*(x+.24*age*dx),v=63.5+12.8*(z+.24*age*dz)
  const span=width*6.4+age*1.4,r=span+4
  const amount=Math.min(235,850*power)*Math.min(1,age*9)*Math.exp(-2.2*age)
  for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(127,v+r);j++)
   for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(127,u+r);i++){
    const a=((i-u)*dx+(j-v)*dz)/(1.6+age*2),b=((i-u)*dz-(j-v)*dx)/span
    const h=amount*Math.max(0,1-a*a-b*b)
    const k=4*(i+j*128)+1,l=4*((i>>1)+(j>>1)*64)+2
    packed[k]=Math.max(packed[k],h);liquid[l]=Math.max(liquid[l],h)
   }
 }
 function update(t,events,gain,shelf){
  level=gain;phase=t*Math.PI/9
  const f=t*12,i=Math.floor(f),a=i%216*stride,b=(i+1)%216*stride,w=f-i
  const prior=(i+215)%216*stride,later=(i+2)%216*stride
  for(let j=0;j<16384;j++)liquid[j]=Math.round(drift[a/2+j]*(1-w)+drift[b/2+j]*w)
  column.needsUpdate=true
  for(let j=0;j<stride;j+=2){
   frame[j]=interpolate(data[prior+j],data[a+j],data[b+j],data[later+j],w)
   frame[j+1]=Math.round(data[a+j+1]*(1-w)+data[b+j+1]*w)
  }
  events.forEach(({age},index)=>{
   if(age<0||age>=2)return
   const phase=age*12,first=Math.floor(phase),weight=phase-first
   const n=stride/2,offset=n*(25*index+first)
   for(let j=0;j<n;j++){
    const dh=pulses[offset+j]*(1-weight)+pulses[offset+j+n]*weight
    frame[j*2]=T.MathUtils.clamp(frame[j*2]+dh,0,255)
   }
  })
  for(let k=0;k<2;k++){
   const base=(i%216*2+k)*8192
   const next=((i+1)%216*2+k)*8192
   const blend=(i+1+9*k)%18===0?0:w
   for(let j=0;j<8192;j++){
    tracks[4*(j>>1)+k*2+(j&1)]=Math.round(128+uv[base+j]*(1-blend)+uv[next+j]*blend)
   }
  }
  current.needsUpdate=true
  for(let k=1;k<=6;k++){
   const old=(216+i-3*k)%216
   previous[k-1]=old*stride
   following[k-1]=(old+1)%216*stride
   drainage[k-1]=k*k/level
   midFall[k-1]=3.6*drainage[k-1]
   fastFall[k-1]=6.2*drainage[k-1]
  }
  // Foam drains on a shorter clock than moisture in the rock.
  for(let j=0;j<stride;j+=2){
   const h=T.MathUtils.clamp(frame[j],0,255),o=j*2
   // The blue channel holds submillimetre residuals for slow-motion playback.
   packed[o]=Math.floor(h);packed[o+1]=frame[j+1]
   packed[o+2]=Math.round(255*(h-packed[o]))
   let high=h,air=frame[j+1],peak=h,slow=0,mid=0,fast=0
   for(let k=1;k<=6;k++){
    const r=previous[k-1]+j,n=following[k-1]+j
    const past=data[r]*(1-w)+data[n]*w
    high=Math.max(high,past-k*4)
    peak=Math.max(peak,past)
    air=Math.max(air,(data[r+1]*(1-w)+data[n+1]*w)*foamAge[k-1])
    // Heights reached by three drainage rates. The squared age is
    // gravitational fall with increasing resistance on shallow ledges.
    slow=Math.max(slow,past-drainage[k-1])
    mid=Math.max(mid,past-midFall[k-1])
    fast=Math.max(fast,past-fastFall[k-1])
   }
   // The red channel of the shore atlas holds the surveyed upper surface.
   // Use its height to confine the wash to actual ledges, independent of orbit.
   const retreat=shelf?retreatFoam((h-128)*gain/450,(peak-128)*gain/450,shelf[o]*2/255-.8,gain):0
   packed[o+1]=Math.max(packed[o+1],Math.round(255*retreat))
   wash[o]=slow;wash[o+1]=mid;wash[o+2]=fast
   wash[o+3]=Math.min(255,Math.max(air,255*retreat)+.65*(peak-h))
   packed[o+3]=high
  }
  residue.needsUpdate=map.needsUpdate=true
 }
 // Historical samples use the same interpolation and superposed impacts
 // as the displaced mesh. No dependence on how often the browser drew.
 function elevation(j,i,w,events){
  let h=sample(j,i,w)
  if(events)for(let k=0;k<events.length;k++){
   const f=events[k].age*12
   if(f<0||f>=24)continue
   const offset=(25*k+Math.floor(f))*16384+(j>>1)
   h=T.MathUtils.clamp(h+T.MathUtils.lerp(pulses[offset],pulses[offset+16384],f%1),0,255)
  }
  return h
 }
 // Split sin(x+z) across the axes. A seek evaluates hundreds of rows
 // without paying for three trigonometric functions per texel.
 const wind=new Float32Array(128*4),rows=new Float32Array(128*4)
 for(let i=0;i<128;i++){
  const z=(i-63.5)/12.8
  rows.set([Math.cos(9*z),Math.sin(9*z),Math.cos(7*z),Math.sin(7*z)],4*i)
 }
 function record(t,g,events,bytes,offset){
  const f=t*12,i=Math.floor(f),w=f-i,phase=t*Math.PI/9
  const base=Math.round(f)%216*stride,aligned=Math.abs(f-Math.round(f))<1e-7
  for(let j=0;j<128;j++){
   const x=(j-63.5)/12.8,a=5*x-17*phase+Math.sin(4*x-3*phase),b=-13*x-23*phase
   wind[4*j]=.009*Math.sin(a);wind[4*j+1]=.009*Math.cos(a)
   wind[4*j+2]=.005*Math.sin(b);wind[4*j+3]=.005*Math.cos(b)
  }
  const strike=events.findIndex(e=>e.age>=0&&e.age<2)
  const overlap=strike>=0&&events[strike+1]?.age>=0
  const age=strike<0?0:events[strike].age*12,first=(strike*25+Math.floor(age))*16384
  const scale=g*255/2.56
  for(let z=0,k=0;z<512;z+=4){
   const a=rows[z],b=rows[z+1],c=rows[z+2],d=rows[z+3]
   for(let x=0;x<512;x+=4,k++){
    let h=aligned?data[base+2*k]:sample(2*k,i,w)
    if(overlap)h=elevation(2*k,i,w,events)
    else if(strike>=0)h=T.MathUtils.clamp(h+T.MathUtils.lerp(pulses[first+k],pulses[first+k+16384],age%1),0,255)
    const fine=a*wind[x]+b*wind[x+1]+c*wind[x+2]+d*wind[x+3]
    bytes[offset+4*k]=T.MathUtils.clamp(Math.round(scale*((h-128)/450+fine)+127.5),0,255)
   }
  }
 }
 function contact(t,x,z,events){
  const u=T.MathUtils.clamp(63.5+x*12.8,0,126.99),v=T.MathUtils.clamp(63.5+z*12.8,0,126.99)
  const f=t*12,i=Math.floor(f)
  const j=2*(Math.floor(u)+128*Math.floor(v))
  const at=k=>elevation(k,i,f-i,events)
  const row=k=>T.MathUtils.lerp(at(k),at(k+2),u%1)
  const phase=t*Math.PI/9
  return (T.MathUtils.lerp(row(j),row(j+256),v%1)-128)/450
   +.009*Math.sin(5*x+9*z-17*phase+Math.sin(4*x-3*phase))+.005*Math.sin(-13*x+7*z-23*phase)
 }
 return {map,residue,current,update,contact,record,deposit,liquid,column,surface}
}

// Replay crest launches from measured run-up, independent of playback rate.
function whitewater(bursts,mobile){
 const limit=mobile?160:340
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,3),
  mat(0xc5dee3,0,.13,{transparent:true,opacity:.72,depthWrite:false}),limit)
 const dummy=new T.Object3D()
 const seeds=Array.from({length:97},()=>[rand(),rand(),rand(),rand()])
 drops.frustumCulled=false;drops.instanceMatrix.setUsage(T.DynamicDrawUsage);fx.add(drops)
 return (t,g,visit)=>{
  let count=0
  for(const [f,x,z,h,strength] of bursts){
   const age=(18+t-f/12)%18
   if(age>.68)continue
   const speed=Math.min(3.3,strength*.018*g)
   for(let j=0;j<Math.min(14,speed*7)&&count<limit;j++){
    const [a,b,c,d]=seeds[(f+j+Math.round(64+x*13))%97]
    const u=age-.102*a
    const vy=speed*(.38+b*.62)
    const height=u*(vy-4.905*u)
    if(u<=0||height<=0)continue
    const r=(.04+u*speed*.51)*c
    const dx=Math.sin(d*6.28),dz=Math.cos(d*6.28),y=g*h/450+height
    const size=(.003+.009*a*a)*Math.min(1,height*20)
    if(visit){
     const v=speed*.51*c
     visit(x+r*dx,y,z+r*dz,v*dx,vy-9.81*u,v*dz,size,u)
     count++
     continue
    }
    dummy.position.set(x+r*dx,y,z+r*dz)
    dummy.scale.set(size,size*(1+Math.abs(vy-9.81*u)*.56),size)
    dummy.updateMatrix();drops.setMatrixAt(count++,dummy.matrix)
   }
  }
  if(!visit){drops.count=count;drops.visible=count>0;drops.instanceMatrix.needsUpdate=true}
 }
}

function seaState(elapsed,g,k,reef,flow){
  const shift=s=>{
   const a=Math.max(0,s-18)
   return (1-Math.exp(-a*.4))*(.6*Math.sin(a*.39)+.36*Math.sin(a*.91))
  }
  const t=elapsed<0?elapsed+18:elapsed%18,sea=(t+shift(elapsed)+18)%18
  // Keep the preview take frame-accurate. Let later sets wax and wane
  // continuously, including at wrap. Each stone samples its own entry time.
  const intensity=s=>{
   const a=Math.max(0,s-18)
   return g*(k===1?2.2:1.35)*(1+.158*Math.sin(.424*a)+.083*Math.sin(.872*a))
  }
  const cycle=Math.max(0,Math.round((elapsed-t)/18))
  const events=k===3?reef.events.map(([start,x,z,r,seed])=>{
   const at=start+(start>15?.23:.57)*Math.sin(cycle*(1.7+4*seed))
   const moment=18*cycle+at
   return {x,z,r,seed,age:t-at,y:intensity(moment)*flow.contact(at+shift(moment),x,z)}
  }):[]
  return {sea,level:intensity(elapsed),events}
}

// Snapshot each native program once, including earlier variants that are no
// longer current on their material. No cloned material acquires a cache entry.
async function waitForPrograms(renderer,ext){
 const gl=renderer.getContext()
 const pending=renderer.info.programs.map(entry=>entry.program)
 if(!pending.length||pending.some(p=>!p))throw Error('Missing Tide shader program')
 let reset=false
 const lost=()=>{reset=true}
 gl.canvas.addEventListener('webglcontextlost',lost)
 try{
  while(pending.length){
   if(reset||gl.isContextLost())throw Error('Tide shader context lost')
   for(let i=pending.length-1;i>=0;i--){
    const program=pending[i]
    if(!gl.getProgramParameter(program,ext.COMPLETION_STATUS_KHR))continue
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Tide shader link failed')
    pending.splice(i,1)
   }
   if(pending.length)await new Promise(resolve=>setTimeout(resolve,10))
  }
  if(reset||gl.isContextLost())throw Error('Tide shader context lost')
 }finally{gl.canvas.removeEventListener('webglcontextlost',lost)}
}

async function mineral(loader){
 const request=window.tideMineral
 delete window.tideMineral
 try{
  const tile=await request
  if(tile instanceof Uint8Array&&tile.length===768*768*4){
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',tile))
   if(Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('')==='19651bb95d9163aba28f36d5267379a8370047016b72eac12709042864e102b9'){
    const map=new T.DataTexture(tile,768,768)
    map.flipY=true
    map.generateMipmaps=true
    map.minFilter=T.LinearMipmapLinearFilter
    map.magFilter=T.LinearFilter
    map.unpackAlignment=4
    map.needsUpdate=true
    return map
   }
  }
 }catch{}
 return loader.loadAsync('assets/tide/grain.webp')
}

export async function prepare(){
 const loader=new T.TextureLoader()
 const foam=loader.loadAsync('spume.webp').catch(()=>loader.loadAsync('spume.png'))
 const assets=await Promise.all([
  coastalLight(),model('tide/blade'),model('tide/shelf'),tide(),
  fetch('reef.json?v=6').then(r=>r.json()),loader.loadAsync('shore.png'),foam,
  model('tide/chip'),bottom(loader),mineral(loader)
 ])
 return {loader,assets}
}

const field=`
 uniform float clock,gain,kind,heading;
 uniform vec4 strike;
 uniform sampler2D tideMap;
 vec2 field(vec2 p){
  float t=clock*.34906585;
  vec3 data=texture2D(tideMap,p*.1+.5).rgb;
  float blend=smoothstep(3.65,4.9,max(abs(p.x),abs(p.y)));
  float sea=.069*sin(2.3*p.y-11.*t+.6*p.x)+.036*sin(3.4*p.y-15.*t-1.2*p.x);
  float h=mix((data.r*255.+data.b-128.)/450.,sea,blend);
  float foam=data.g*(1.-blend);
  h+=.009*sin(dot(p,vec2(5.,9.))-17.*t+sin(p.x*4.-t*3.))+.005*sin(dot(p,vec2(-13.,7.))-23.*t);
  if(kind==3. && strike.z>=0. && strike.z<1.2 && distance(p,strike.xy)<1.7){
   float age=strike.z;
   vec2 axis=vec2(cos(heading),sin(heading));
   vec2 q=p-strike.xy-axis*.16*age;
   float d=length(q)+.018*sin(q.x*13.+heading)*sin(q.y*17.);
   float lobe=dot(axis,q)/(.08+d);
   float theta=atan(q.y,q.x+.0001);
   float teeth=.68*sin((3.+floor(heading))*theta+heading)+.42*cos(3.*theta-2.*heading);
   teeth+=.31*sin(13.*theta+sin(11.*theta+heading));
   float edge=d-strike.w-.47*age-.026*teeth;
   float jet=exp(-86.*(age-.32)*(age-.32)-105.*d*d);
   float energy=smoothstep(0.,.055,age)*exp(-5.9*age)*strike.w*(1.+.39*lobe);
   h+=energy*((.83+.44*teeth)*exp(-185.*edge*edge)-1.48*cos(15.*age)*exp(-64.*d*d))+jet*strike.w*1.04;
   foam+=energy*3.4*(1.+.64*teeth)*exp(-28.*edge*edge);
   foam+=strike.w*2.6*smoothstep(0.,.16,age)*exp(-1.9*age-9.*d*d);
  }
  return vec2(h*gain,foam);
 }`
const waves='varying vec3 wp; varying vec4 clip;\n'+field

function parallelCompiler(renderer){
 const ext=renderer.extensions.has('KHR_parallel_shader_compile')&&renderer.extensions.get('KHR_parallel_shader_compile')
 if(ext&&T.REVISION==='188'&&Array.isArray(renderer.info.programs)&&
    renderer.getRenderTarget()===null&&renderer.clippingPlanes.length===0)return ext
}

// Submit the actual private receiver while the asset requests are in flight.
// Its shader depends only on the field source and the receiver target.
export function prewarm(renderer){
 const gl=renderer.getContext()
 if(!parallelCompiler(renderer)||renderer.info.programs.length||gl.isContextLost())return null
 const mobile=matchMedia('(pointer: coarse)').matches
 const receiver=sunlight(mobile,waves,{})
 let lost=false,adopted=false
 const invalidate=()=>{lost=true}
 gl.canvas.addEventListener('webglcontextlost',invalidate)
 const dispose=()=>{
  gl.canvas.removeEventListener('webglcontextlost',invalidate)
  if(!adopted)receiver.dispose()
 }
 try{
  receiver.submit(renderer)
  const program=renderer.info.programs[0]?.program
  return {dispose,adopt(target,coarse,uniforms){
   if(lost||gl.isContextLost()||target!==renderer||coarse!==mobile||!program||
      renderer.info.programs.length!==1||renderer.info.programs[0].program!==program)return null
   receiver.bind(uniforms)
   adopted=true
   return {receiver,program}
  }}
 }catch(error){
  dispose()
  if(!gl.isContextLost())throw error
  return null
 }
}

export async function build(renderer,prepared,early){
 const {loader,assets}=prepared??await prepare()
 const [,a,b,flow,reef,coast,spume,chip,bed,grain]=assets
 // Downsample the baked shoreline once at the solver's texel centers.
 const atlas=document.createElement('canvas')
 atlas.width=atlas.height=128
 const raster=atlas.getContext('2d',{willReadFrequently:true})
 raster.drawImage(coast.image,0,0,128,128)
 const shelf=raster.getImageData(0,0,128,128).data
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.anisotropy=4
 coast.flipY=false
 spume.wrapS=spume.wrapT=T.RepeatWrapping
 spume.anisotropy=4
 // Keep the lighting cube separate. Sample the visible coast directly,
 // avoiding a low-resolution environment cubemap on the skyline.
 const sky=new T.Mesh(new T.SphereGeometry(80,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{coastMap:{value:null},rotation:{value:new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationY(-scene.backgroundRotation.y))}},
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
  fragmentShader:`#include <common>
  uniform sampler2D coastMap;
  uniform mat3 rotation;
  varying vec3 ray;
  void main(){
   vec2 uv=equirectUv(rotation*normalize(ray));
   uv.y=clamp((uv.y-.375)/.375,.001,.999);
   gl_FragColor=vec4(textureLod(coastMap,uv,0.).rgb*(6.*.66),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 sky.visible=false
 sky.frustumCulled=false
 scene.add(sky)
 // The camera sees only a fraction of the panorama. Match its angular
 // sampling to the drawing buffer, after the view settles on the skyline.
 let requested=0,loaded=0,timer,transfer
 const coastMap=sky.material.uniforms.coastMap
 function releaseCoast(){
  coastMap.value?.image.close?.()
  coastMap.value?.dispose()
  coastMap.value=null
  sky.visible=false
  loaded=0
 }
 function coastDetail(camera,pitch,visible,invalidate){
  const halfFov=camera.fov*Math.PI/360
  const pixels=Math.PI*renderer.domElement.height/Math.tan(halfFov)
  const constrained=navigator.connection?.saveData||navigator.deviceMemory<=2
  const limit=Math.min(renderer.capabilities.maxTextureSize,constrained?2048:8192)
  const tier=pixels>6144?8192:pixels>3072?4096:2048
  const next=visible&&pitch<halfFov+.035?Math.min(tier,limit):0
  if(requested===next)return
  requested=next
  clearTimeout(timer)
  transfer?.abort()
  if(next>=2048&&next>loaded)timer=setTimeout(loadCoast,180)
  // Retain a recent orbit for quick returns, then free the large GPU texture.
  if(!next&&loaded)timer=setTimeout(()=>{
   releaseCoast()
   scene.background=scene.environment
   invalidate()
  },20000)
  async function loadCoast(){
   const url='assets/coastal-horizon'+(next===8192?'':'-'+next)+'.webp'
   transfer=new AbortController()
   const {signal}=transfer
   try{
    let map
    if(globalThis.createImageBitmap){
     const response=await fetch(url,{signal})
     if(!response.ok)throw Error('Coast unavailable')
     const bitmap=await createImageBitmap(await response.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none'})
     map=new T.Texture(bitmap)
     map.needsUpdate=true
    }else map=await loader.loadAsync(url)
    if(signal.aborted){map.image.close?.();map.dispose();return}
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=T.RepeatWrapping
    map.generateMipmaps=false
    map.minFilter=T.LinearFilter
    releaseCoast()
    coastMap.value=map
    sky.visible=true
    loaded=next
    scene.background=null
    invalidate()
   }catch(error){
    if(!signal.aborted)console.warn('Keeping the current coast',error)
   }
  }
 }
 const sun=key(0xffe4be,3.1,[3.4,6,-7],7)
 scene.fog=new T.FogExp2(0xb7cee1,.038)
 const mobile=matchMedia('(pointer: coarse)').matches
 if(mobile)sun.shadow.mapSize.set(1024,1024)
 const shore=shoreline(),stoneUniforms={}
 // Same islands on the two materials, independent of the viewing direction.
 const lace=contactLace
 // Keep all transforms identical to the bathymetry. Instance attributes
 // select mineral balance, brightness, porosity and grain size per outcrop.
 const placements=new Map([[a,[]],[b,[]]])
 function place(group,size,x,y,z,yaw,id,index){
  const pivot=prop(group,size,x,y,z,yaw,new T.Group())
  if(id===9)pivot.scale.y*=1.95
  pivot.updateMatrixWorld(true)
  const matrix=pivot.children[0].children[0].matrixWorld.clone()
  placements.get(group).push({matrix,index})
  if(index<reef.rocks.length)shore.add(group.children[0].geometry,matrix)
 }
 reef.rocks.forEach(([id,x,z,size,y,yaw],i)=>place(id===7?a:b,size,x,y,z,yaw,id,i))
 for(let i=0;i<12;i++)place(i%2?a:b,4+rand()*6,(rand()-.5)*36,-1,-8-rand()*8,rand()*7,undefined,reef.rocks.length+i)
 for(const [group,instances] of placements){
  const donor=group.children[0]
  donor.material=stoneMaterial(donor.material,field,lace,stoneUniforms)
  const geometry=donor.geometry.clone()
  const params=instances.flatMap(({index})=>stonePalette[index%stonePalette.length])
  geometry.setAttribute('strata',new T.InstancedBufferAttribute(new Float32Array(params),4))
  const rocks=new T.InstancedMesh(geometry,donor.material,instances.length)
  instances.forEach(({matrix},i)=>rocks.setMatrixAt(i,matrix))
  rocks.name='Intertidal stone'
  rocks.castShadow=rocks.receiveShadow=true
  world.add(rocks)
 }
 // Low-poly shingle, instanced to preserve close parallax without hundreds of draws.
 const count=mobile?2100:3900,dummy=new T.Object3D()
 const chips=chip.children[0].geometry
 chips.computeBoundingBox()
 const dim=chips.boundingBox.getSize(V())
 chips.center()
 chips.scale(2/dim.x,2/dim.y,2/dim.z)
 const pebble=chip.children[0].material
 pebble.onBeforeCompile=s=>{
  s.vertexShader='varying float under;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   under=smoothstep(-.5,.54,position.y);`)
  s.fragmentShader='varying float under;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   diffuseColor.rgb*=.67+2.33*under;`).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.62+.22*under-.18*diffuseColor.g,.48,.9);`).replace('#include <lights_physical_fragment>',`
   #include <lights_physical_fragment>
   // A submerged chip has a mineral-water boundary, not a second air film.
   material.specularColor=material.specularColorBlended=vec3(.005);`)
 }
 const gravel=new T.InstancedMesh(chips,pebble,count)
 for(let i=0;i<count;i++){
  const size=.018+.119*rand()**3
  const x=(rand()-.5)*6.8,z=(rand()-.5)*6.8
  dummy.position.set(x,-.8+size*.1,z)
  dummy.rotation.set(rand()*.6,rand()*6,rand()*.4)
  dummy.scale.set(size,size*(.36+.39*rand()),size*(.55+rand()*.84))
  dummy.updateMatrix();gravel.setMatrixAt(i,dummy.matrix)
  const patch=.5+.5*Math.sin(2.7*x+Math.sin(z*4.3))
  gravel.setColorAt(i,new T.Color().setHSL(.049+rand()*.082,.11+rand()*.29,.12+rand()**2*.61+.19*patch))
 }
 gravel.receiveShadow=gravel.castShadow=true;world.add(gravel)
 const impact=entry(a,b,reef.events),spray=whitewater(reef.spray,mobile)
 const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
 const refractionTarget=()=>new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)})
 const reflectionTarget=()=>new T.WebGLRenderTarget(1,1,{type})
 let rt=refractionTarget(),mirror=reflectionTarget()
 const reflected=new T.PerspectiveCamera(),reflection=new T.Matrix4(),inv=new T.Matrix4()
 const plane=new T.PlaneGeometry(10,10,mobile?174:244,mobile?174:244)
 plane.rotateX(-Math.PI/2)
 const pos=plane.attributes.position
 for(let i=0;i<pos.count;i++){
  const stretch=x=>x+Math.sign(x)*13*Math.max(0,Math.abs(x)-4)**3
  pos.setXYZ(i,stretch(pos.getX(i)),0,stretch(pos.getZ(i)))
 }
 const m=shader(waves+`
 void main(){
  wp=position;wp.y=field(wp.xz).x*(1.-smoothstep(6.,16.,length(wp.xz)));
  gl_Position=clip=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,waves+lace+`
 uniform sampler2D base,depthMap,mirrorMap,rainMap,spume,coast,current,focused,column;
 uniform mat4 reflection,inv,projectionMatrix;
 uniform vec3 lightDir;
 float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 vec3 receiver(vec2 uv,float depth){
  vec4 hit=inv*vec4(uv*2.-1.,depth*2.-1.,1.);
  return hit.xyz/hit.w;
 }
 void main(){
  vec2 uv=clip.xy/clip.w*.5+.5,p=wp.xz;
  float t=clock*.34906585;
  vec2 e=vec2(.045,0.);
  vec2 slope=vec2(field(p-e.xy).x-field(p+e.xy).x,field(p-e.yx).x-field(p+e.yx).x)/.09;
  vec2 drift=p+vec2(.09*sin(t*3.),.15*cos(t*4.))+.09*slope;
  vec2 chop=vec2(noise(drift*9.),noise(drift*12.+32.))-.5;
  slope+=gain*(.156*chop+.079*(vec2(noise(drift*39.),noise(drift*43.))-.5));
  if(kind==2.){
   vec4 ripples=texture2D(rainMap,.5+.1*(p+.012*chop));
   slope+=(ripples.rg-ripples.ba)*gain*(1.-smoothstep(4.4,5.,max(abs(p.x),abs(p.y))));
  }
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 v=normalize(cameraPosition-wp),r=reflect(-v,n);
  float z=texture2D(depthMap,uv).r;
  vec3 first=receiver(uv,z);
  float gap=length(first-wp);
  vec3 ray=refract(-v,n,.7502);
  vec3 probe=wp+ray*min(1.5,gap*.57);
  vec4 projected=projectionMatrix*viewMatrix*vec4(probe,1.);
  vec2 st=mix(uv,projected.xy/projected.w*.5+.5,.57);
  if(any(greaterThan(abs(st-.5),vec2(.499)))||texture2D(depthMap,st).r<clip.z/clip.w*.5+.5)st=uv;
  vec3 hit=receiver(st,texture2D(depthMap,st).r);
  float d=min(length(hit-wp),3.);
  vec3 bed=texture2D(base,st).rgb;
  vec3 terrain=texture2D(coast,p*.1+.5).rgb;
  float shadow=smoothstep(-.045,.045,wp.y-(terrain.b*2.-1.));
  float openSky=1.-.47*terrain.g;
  vec2 focusUv=.5+.1*(hit.xz+lightDir.xz*(.72+hit.y)*.91);
  float bundle=texture2D(focused,focusUv).r/.22;
  float caustic=mix(1.,clamp(bundle,.28,3.7),smoothstep(.015,.25,-hit.y));
  bed*=mix(1.,.32+.68*caustic,smoothstep(.006,.064,bed.g));
  vec3 trans=exp(-vec3(1.27,.56,.48)*d);
  vec3 water=mix(vec3(.009,.078,.084),bed,trans);
  vec4 rc=reflection*vec4(wp,1.);
  vec2 ru=rc.xy/rc.w*.5+.5+(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xy*.24*min(1.,gap*2.);
  vec4 plumeField=texture2D(column,.5+.1*mix(p,hit.xz,.23));
  vec2 pathVelocity=(plumeField.rg*255.-128.)/36.;
  vec3 streak=texture2D(spume,hit.xz*.67-pathVelocity*.13+chop*.08).rgb;
  float loadSand=texture2D(column,.5+.1*hit.xz).a;
  float cloud=min(.38,loadSand*1.9)*(.55+.65*streak.g);
  if(kind==3. && strike.z>.12 && strike.z<2.7){
   float life=(strike.z-.12)/2.58;
   vec2 delta=hit.xz-strike.xy-pathVelocity*life*.31;
   cloud+=sin(3.14159*life)*exp(-dot(delta,delta)/(.018+life*.31))*(.28+.51*streak.r);
  }
  water=mix(water,vec3(.24,.197,.122)*(.53+.47*shadow),smoothstep(.37,.77,-hit.y)*cloud);
  float voids=min(.56,plumeField.b*1.42)*smoothstep(.02,.38,d);
  water=mix(water,vec3(.32,.59,.57)*(.6+.4*shadow),voids*(.31+.81*streak.b));
  vec3 env=texture2D(mirrorMap,clamp(ru,.002,.998)).rgb;
  float fres=.0204+.9796*pow(1.-clamp(dot(n,v),0.,1.),5.);
  // Scattered air follows the stone under the surface, then rises and expands.
  if(kind==3. && strike.z>0. && strike.z<2.){
   float age=strike.z;
   vec2 center=strike.xy+.11*vec2(cos(heading),sin(heading));
   vec2 b=wp.xz+ray.xz*min(d,.25+.39*age)-center;
   float plume=smoothstep(0.,.13,age)*exp(-1.73*age-dot(b,b)/(.023+.124*age));
   float beads=texture2D(spume,b*.96+chop*.04+vec2(.07,-.19)*age).g;
   water=mix(water,vec3(.43,.69,.66),clamp(plume*(.52+beads),0.,.78));
  }
  // The mirror already includes shadowed rocks. Only the transmitted
  // component loses direct sunlight under the lip of a rock.
  vec3 color=mix(water*mix(.58,1.,shadow),env,fres)*openSky;

 vec3 halfDir=normalize(v+lightDir);
 float nl=max(0.,dot(n,lightDir)),nv=max(.012,dot(v,n)),nh=clamp(dot(n,halfDir),0.,1.);
 float variance=dot(dFdx(n),dFdx(n))+dot(dFdy(n),dFdy(n));
 float alpha2=.00039+min(.012,variance*.11);
 float denom=1.-nh*nh*(1.-alpha2);
 float D=alpha2/(3.14159*denom*denom);
 float G=.5/max(.001,nl*sqrt(alpha2+nv*nv*(1.-alpha2))+nv*sqrt(alpha2+nl*nl*(1.-alpha2)));
 float F=.0204+.9796*pow(1.-clamp(dot(v,halfDir),0.,1.),5.);
 color+=vec3(3.1,2.65,2.13)*(nl*D*F*G*shadow);

  vec4 offset=(texture2D(current,p*.1+.5)*255.-128.)/(19.*6.4);
  float blend=.5-.5*cos(6.2831853*clock/1.5);
  vec2 q=p+.017*chop;
  vec3 detail=mix(texture2D(spume,(q+offset.zw)*.72).rgb,texture2D(spume,(q+offset.xy)*.72+.4).rgb,blend);
  float energy=field(p).y*(kind==1.?1.6:1.25);
  vec3 rim=contactLace(spume,wp,clock);
  float shelfDepth=wp.y-(terrain.r*2.-.8);
  float contact=(1.-smoothstep(.003,.045+.14*rim.r,max(0.,shelfDepth)))*step(.001,gain);
  // As the wet line retreats, carry the last patches out onto the surface.
  float lastWash=(texture2D(tideMap,.5+p*.1).a*255.-128.)*gain/450.;
  float returnFlow=smoothstep(.008,.13,lastWash-wp.y);
  // Thin islands break up along the retreating edge. Foam from a
  // breaker remains in the advected field even when the shelf is deep.
  float cover=energy+contact*(.016+.29*rim.g+.11*rim.b+returnFlow*.38*detail.r);
  cover*=smoothstep(0.,.06,gain);
  float threads=smoothstep(.46,.86,detail.r+.19*chop.x);
  float film=smoothstep(.12,.78,cover*(.52+1.26*threads)+.24*detail.g);
  float froth=film*(.28+.84*detail.g+.23*threads)+detail.b*min(1.,cover*2.);
  float milk=smoothstep(.025,.59,cover)*(.08+.21*threads);
  // Microbubbles scatter a broad sky term and the directional sun.
  // Optically thick foam replaces the sharp water return.
  vec3 lit=openSky*(vec3(.29,.37,.415)+vec3(.66,.635,.56)*shadow*(.24+.76*nl));
  color=mix(color,lit*vec3(.58,.84,.85),milk);
  color=mix(color,lit,clamp(froth,0.,1.));
  gl_FragColor=vec4(mix(color,vec3(.53,.65,.72),smoothstep(10.,24.,clip.w)),1.);
 `+finish,{clock:0,gain:1,kind:0,heading:0,strike:new T.Vector4(),tideMap:flow.map,
 spume,coast,column:flow.column,current:flow.current,rainMap:null,focused:null,base:rt.texture,depthMap:rt.depthTexture,mirrorMap:mirror.texture,reflection,inv,lightDir:sun.position.clone().normalize()})
 const rain=shower(mobile,waves,m.uniforms)
 m.uniforms.rainMap.value=rain.map
 const rollers=surf(mobile,flow,reef.folds,m.uniforms)
 const wet=wetness(shore,flow,rollers,impact,spray,rain)
 Object.assign(stoneUniforms,wet.uniforms,{suds:{value:spume},residue:{value:flow.residue},grit:{value:grain}})
 for(const name of ['clock','gain','kind','strike','heading','tideMap'])stoneUniforms[name]=m.uniforms[name]
 const warmed=early?.adopt(renderer,mobile,m.uniforms)
 const caustics=warmed?.receiver??sunlight(mobile,waves,m.uniforms)
 let submitted=warmed?.program
 m.uniforms.focused.value=caustics.map
 const water=mesh(plane,m,0,0,0,fx);water.castShadow=false
 const size=new T.Vector2(),clipPlane=[new T.Plane(V(0,1,0),.035)]
 let shadowDirty=true,refreshBeauty=false,targetsLive=false
 // A camera-only redraw leaves the simulation and the stationary receiver unchanged.
 let lastTime,lastGain,lastMode,lastElapsed,lightReady=false
 function invalidateSimulation(){
  lastTime=undefined
  lightReady=false
 }
 renderer.domElement.addEventListener('webglcontextlost',invalidateSimulation)
 renderer.domElement.addEventListener('webglcontextrestored',()=>{
  invalidateSimulation()
  submitted=undefined
  shadowDirty=true
  // Three attaches disposal callbacks to the target. Do not let a
  // later mode change delete framebuffers from the lost context.
  rt=refractionTarget()
  mirror=reflectionTarget()
  m.uniforms.base.value=rt.texture
  m.uniforms.depthMap.value=rt.depthTexture
  m.uniforms.mirrorMap.value=mirror.texture
  targetsLive=false
  rain.resetTarget()
  wet.resetUpload()
 })
 return {get sky(){return loaded?sky:null},coastDetail,
 async warm(camera){
  // Only the pinned, fresh renderer exposes the complete program list.
  const ext=parallelCompiler(renderer)
  const programs=renderer.info.programs
  const ready=ext&&submitted&&programs.length===1&&programs[0].program===submitted
  const batch=ext&&(ready||programs.length===0)
  submitted=undefined
  if(batch){
   const planes=renderer.clippingPlanes
   try{
    // Submit synchronously. Never leave a target or clip plane bound across a yield.
    if(!ready)caustics.submit(renderer)
    renderer.compile(scene,camera)
    renderer.setRenderTarget(rt)
    renderer.compile(world,camera,scene)
    if(renderer.getContext().isContextLost())throw Error('Tide shader context lost')
    renderer.clippingPlanes=clipPlane
    // The mirror always hides these three direct world children. Compile
    // the other roots in place so Three never visits their materials here.
    const hidden=[bed,gravel,rollers.under]
    let hasLight=false
    world.traverse(o=>{if(o.isLight)hasLight=true})
    if(hasLight||hidden.some(o=>o.parent!==world||!world.children.includes(o))){
     renderer.compile(world,camera,scene)
    }else{
     for(const root of world.children){
      if(!hidden.includes(root))renderer.compile(root,camera,scene)
     }
    }
   }finally{
    renderer.clippingPlanes=planes
    renderer.setRenderTarget(null)
   }
   await waitForPrograms(renderer,ext)
  }else{
   await caustics.warm(renderer)
   await renderer.compileAsync(scene,camera)
  }
  // Keep the original four separate yields for preview responsiveness.
  for(const map of [grain,spume,bed.material.map,bed.material.normalMap]){
   if(globalThis.scheduler?.yield)await scheduler.yield()
   renderer.initTexture(map)
  }
  if(!batch){
   renderer.setRenderTarget(rt)
   await renderer.compileAsync(world,camera,scene)
   renderer.clippingPlanes=clipPlane
   await renderer.compileAsync(world,camera,scene)
   renderer.clippingPlanes=[]
   renderer.setRenderTarget(null)
  }
 },
 target:V(0,.08,0),distance:4.48,angle:.13,elev:.46,
 update(t,g,k,elapsed=t){
  const reuse=Number.isFinite(t)&&Object.is(t,lastTime)&&Object.is(g,lastGain)&&
     Object.is(k,lastMode)&&Object.is(elapsed,lastElapsed)
  // The deposits, dynamic geometry and uniforms all depend on the same
  // simulation key. Camera-dependent sizing and passes still run in before().
  if(reuse)return
  const state=at=>seaState(at,g,k,reef,flow)
  const {sea,level,events}=state(elapsed)
  invalidateSimulation()
  wet.update(elapsed,g,k,state)
  flow.update(sea,events,level,shelf)
  rollers.update(sea,elapsed,level,events)
  impact(t,events,g)
  spray(sea,level)
  const u=m.uniforms
  u.clock.value=sea;u.gain.value=level;u.kind.value=k
  const event=events.filter(e=>e.age>=0).pop()
  u.strike.value.set(event?.x||0,event?.z||0,event?.age??-1,event?.r||0)
  u.heading.value=(event?.seed||0)*Math.PI*2
  // Only the falling stones change the directional light's caster set.
  // Its projection is fixed in world space, independent of the viewer.
  shadowDirty=impact.shadowChanged()||shadowDirty
  if(Number.isFinite(g)&&Number.isFinite(k)&&Number.isFinite(elapsed)){
   lastTime=t;lastGain=g;lastMode=k;lastElapsed=elapsed
  }
 },
 before(renderer,camera,yaw,pitch,zoom,pass){
  renderer.getDrawingBufferSize(size)
  rollers.size(size.y)
  // Clay and Mesh replace every surface shader. Keep visible drop
  // geometry current, but skip the four maps only the beauty shader reads.
  if(pass===1||pass===2){
   // These passes replace the water and stone shaders. Keep the original
   // descriptors for restoration and release only inactive attachments.
   if(targetsLive&&renderer.getRenderTarget()===null&&!renderer.getContext().isContextLost()){
    targetsLive=false
    rt.dispose()
    mirror.dispose()
   }
   rain.draw(renderer,m.uniforms.clock.value,m.uniforms.kind.value===2,false)
   renderer.shadowMap.autoUpdate=false
   // Wireframe is unlit. Leave its pending update for the next lit pass.
   renderer.shadowMap.needsUpdate=pass===1&&shadowDirty
   if(renderer.shadowMap.needsUpdate){
    shadowDirty=false
    refreshBeauty=true
   }
   return
  }
  wet.flush()
  camera.updateMatrixWorld()
  inv.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  const resized=rt.width!==size.x||rt.height!==size.y
  rt.setSize(size.x,size.y)
  fx.visible=false
  renderer.shadowMap.autoUpdate=false
  rain.draw(renderer,m.uniforms.clock.value,m.uniforms.kind.value===2)
  if(!lightReady){
   caustics.draw(renderer)
   lightReady=Number.isFinite(lastTime)&&!renderer.getContext().isContextLost()
  }
  renderer.shadowMap.needsUpdate=shadowDirty||refreshBeauty||resized
  targetsLive=true
  renderer.setRenderTarget(rt);renderer.render(scene,camera)
  shadowDirty=refreshBeauty=false
  {
   const scale=mobile?.36:.5
   mirror.setSize(Math.ceil(size.x*scale),Math.ceil(size.y*scale))
   reflected.copy(camera);reflected.position.y*=-1
   reflected.up.set(0,-1,0);reflected.lookAt(0,-this.target.y,0)
   reflected.updateMatrixWorld()
   reflection.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
   renderer.clippingPlanes=clipPlane
   // The reflected glints and drying patches change even on a locked camera.
   const show=rollers.under.visible
   rollers.under.visible=gravel.visible=bed.visible=false
   renderer.setRenderTarget(mirror);renderer.render(scene,reflected)
   rollers.under.visible=show
   gravel.visible=bed.visible=true
   renderer.clippingPlanes=[]
  }
  renderer.setRenderTarget(null);fx.visible=true
 }}
}
