import {readFileSync} from 'node:fs'
import {stageSpace,blocking} from '../../studies/ashfall/stage-space.js'
import {pose,names,rest,sub,cross,dot} from '../../studies/ashfall/rig.js'

const read=name=>readFileSync(new URL('../../studies/ashfall/'+name,import.meta.url))
const frames=JSON.parse(read('pose.json'))
const glb=read('astronaut.glb')
const end=20+glb.readUInt32LE(12)
const json=JSON.parse(glb.toString('utf8',20,end))
const primitive=json.meshes[0].primitives[0]
function accessor(id,type,format){
 const a=json.accessors[id],v=json.bufferViews[a.bufferView]
 const start=end+8+(v.byteOffset||0)+(a.byteOffset||0)
 const size={SCALAR:1,VEC3:3,VEC4:4}[type]
 const bytes=size*format.BYTES_PER_ELEMENT
 if(a.type!==type||a.componentType!==({Float32Array:5126,Uint8Array:5121,Uint32Array:5125})[format.name]||
    a.sparse||v.buffer||v.byteStride&&v.byteStride!==bytes||a.count*bytes+(a.byteOffset||0)>v.byteLength)
   throw Error('Unsupported accessor '+id)
 return new format(glb.buffer,glb.byteOffset+start,a.count*size)
}
const attrs=primitive.attributes
const pos=accessor(attrs.POSITION,'VEC3',Float32Array)
const normal=accessor(attrs.NORMAL,'VEC3',Float32Array)
const weights=accessor(attrs.WEIGHTS_0,'VEC4',Float32Array)
const bones=accessor(attrs.JOINTS_0,'VEC4',Uint8Array)
const indices=accessor(primitive.indices,'SCALAR',Uint32Array)
const count=pos.length/3
const used=new Set(indices)
const mm=x=>Math.round(x*1e5)/100
const max=(v,frame,vertex)=>({mm:mm(v),frame,vertex})
const gloves={},feet={}
for(const side of [-1,1]){
 gloves[side]=[]
 feet[side]=[]
}
if(glb.readUInt32LE(0)!==0x46546c67||glb.readUInt32LE(4)!==2||glb.readUInt32LE(8)!==glb.length||
   glb.readUInt32LE(16)!==0x4e4f534a||glb.readUInt32LE(end+4)!==0x004e4942||
   end+8+glb.readUInt32LE(end)!==glb.length)throw Error('Bad GLB header')
if(indices.length%3||[...used].some(i=>i>=count)||normal.length!==pos.length||
   weights.length!==4*count||bones.length!==4*count||frames.length!==361||
   (primitive.mode??4)!==4||attrs.WEIGHTS_1!==undefined)throw Error('Invalid primitive layout')
const palette=json.skins[0].joints.map(i=>json.nodes[i].name.replace(/ stretch$/,''))
if(palette.join()!==names.join())throw Error('Incompatible skin palette')
const invalid=[],badNormals=[],jointUse=Object.fromEntries(names.map(n=>[n,0]))
const welds=new Map(),seams=[]
let splitNormals=0
const points=[]
for(let i=0;i<count;i++){
 const p=[pos[3*i],-pos[3*i+1],-pos[3*i+2]]
 const influences=[]
 for(let k=4*i;k<4*i+4;k++)if(weights[k])influences.push([bones[k]*16,weights[k]])
 const n=[normal[3*i],-normal[3*i+1],-normal[3*i+2]]
 const total=influences.reduce((sum,[,w])=>sum+w,0)
 if(!p.every(Number.isFinite)||!n.every(Number.isFinite)||!Number.isFinite(total)||
    Math.abs(total-1)>.0001||weights.subarray(i*4,i*4+4).some(w=>!Number.isFinite(w)||w<0||w>1)||
    bones.subarray(i*4,i*4+4).some(j=>j>=names.length))invalid.push(i)
 if(Math.abs(Math.hypot(...n)-1)>.002)badNormals.push(i)
 points[i]={p,influences,n}
 if(!used.has(i)||invalid.at(-1)===i)continue
 const key=p.map(x=>Math.round(x*1e6)).join()
 const first=welds.get(key)
 if(first===undefined)welds.set(key,i)
 else{
   const prior=points[first]
   if(dot(prior.n,n)<.8)splitNormals++
   if(JSON.stringify(prior.influences)!==JSON.stringify(influences))seams.push([first,i])
 }
 for(const [b,w] of influences){
   const name=names[b/16]
   jointUse[name]++
   const side=name.endsWith('-1')?-1:1
   if(w>.5&&/^(palm|fingers|thumb|tip)/.test(name))gloves[side].push(i)
   if(w>.5&&name.startsWith('ankle'))feet[side].push(i)
 }
}
if(invalid.length)throw Error('Invalid skin data on '+invalid.length+' vertices, first '+invalid[0])
function skin(i,m){
 const {p:[x,y,z],influences}=points[i]
 const out=[0,0,0]
 for(const [b,w] of influences)for(let k=0;k<3;k++)
   out[k]+=w*(x*m[b+k]+y*m[b+4+k]+z*m[b+8+k]+m[b+12+k])
 return out
}
const mesh = readFileSync(new URL('../../studies/ashfall/hatch.bin',import.meta.url))
const hatch = []
for(let i=0;i<mesh.length;i+=24){
  const part=mesh.readInt16LE(i+6)
  if([2,5,9,10,11,12].includes(part)) continue
  const tri=[0,8,16].map(offset=>{
    const q=mesh.readInt16LE(i+offset)/16-178
    const y=mesh.readInt16LE(i+offset+2)/16
    return [.00355*q,-1.43+(y-414-.20*q)*(.00230+.0000034*q),
      .038-mesh.readInt16LE(i+offset+4)/1000]
  })
  const [a,b,c]=tri, u=sub(b,a), v=sub(c,a)
  const det=u[0]*v[1]-u[1]*v[0]
  if(Math.abs(det)<1e-12) continue
  const lo=[0,1].map(j=>Math.min(a[j],b[j],c[j]))
  const hi=[0,1].map(j=>Math.max(a[j],b[j],c[j]))
  hatch.push({a,u,v,det,lo,hi,part})
}
function nearestSurface([x,y,z]){
  const u=.31*(x+1.28)+.951*(z+.94)
  const d=.951*(x+1.28)-.31*(z+.94)
  let front=-Infinity,part
  for(const tri of hatch){
    if(u<tri.lo[0] || u>tri.hi[0] || y<tri.lo[1] || y>tri.hi[1]) continue
    const dx=u-tri.a[0],dy=y-tri.a[1]
    const a=(dx*tri.v[1]-dy*tri.v[0])/tri.det
    const b=(dy*tri.u[0]-dx*tri.u[1])/tri.det
    if(a<0 || b<0 || a+b>1) continue
    const z=tri.a[2]+tri.u[2]*a+tri.v[2]*b
    if(z>front){front=z;part=tri.part}
  }
  return {d:d-front,part}
}
const edgeMap=new Map(),edges=[],faces=[]
let degenerate=0,reversed=0,openEdges=0,nonManifold=0,largeNormalJumps=0
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const area=(a,b,c)=>cross(sub(b,a),sub(c,a))
const welded=new Map()
for(const i of used)welded.set(i,welds.get(points[i].p.map(x=>Math.round(x*1e6)).join()))
for(let t=0;t<indices.length;t+=3){
 const ids=indices.subarray(t,t+3)
 const [a,b,c]=Array.from(ids,i=>points[i].p)
 const face=area(a,b,c),size=Math.hypot(...face)
 if(size<1e-10)degenerate++
 if(ids.every(i=>dot(face,points[i].n)<0))reversed++
 if(size>=1e-10)faces.push([ids[0],ids[1],ids[2],size])
 for(let j=0;j<3;j++){
   const i=ids[j],k=ids[(j+1)%3]
   const u=welded.get(i),v=welded.get(k)
   const key=Math.min(u,v)*count+Math.max(u,v)
   const seen=edgeMap.get(key)||0
   edgeMap.set(key,seen+1)
   if(seen)continue
   const p=points[i].p,q=points[k].p
   if(dot(points[i].n,points[k].n)<-.5)largeNormalJumps++
   const d=length(p,q)
   if(d<.00001)continue
   const tube=points[i].influences.some(([b])=>names[b/16].startsWith('umbilical'))||
     (Math.abs(p[0])>.105&&Math.abs(p[0])<.24&&p[1]<-1.56&&p[1]>-1.81&&p[2]>.115)
   edges.push([i,k,d,tube])
 }
}
for(const n of edgeMap.values()){
 if(n===1)openEdges++
 if(n>2)nonManifold++
}
const report={vertices:count,triangles:indices.length/3,unused:count-used.size,
 jointUse,badNormals:badNormals.length,splitNormals,largeNormalJumps,degenerate,reversed,
 openEdges,nonManifold,weightSeams:seams.length,maximumSeamGap:{mm:0},
 maxStretch:{ratio:0},minStretch:{ratio:Infinity},maxTubeRegionStretch:{ratio:0},
 minAreaRatio:{ratio:Infinity},maxAreaRatio:{ratio:0},collapsedFaces:0}
const posed=new Array(count)
function deformation(m,frame){
 for(const i of used)posed[i]=skin(i,m)
 for(const [i,k] of seams){
   const gap=length(posed[i],posed[k])
   if(gap*1000>report.maximumSeamGap.mm)report.maximumSeamGap=max(gap,frame,[i,k])
 }
 for(const [i,k,d,tube] of edges){
   const ratio=length(posed[i],posed[k])/d
   if(ratio>report.maxStretch.ratio)report.maxStretch={ratio,frame,edge:[i,k]}
   if(ratio<report.minStretch.ratio)report.minStretch={ratio,frame,edge:[i,k]}
   if(tube&&ratio>report.maxTubeRegionStretch.ratio)report.maxTubeRegionStretch={ratio,frame,edge:[i,k]}
 }
 for(const [i,j,k,d] of faces){
   const size=Math.hypot(...area(posed[i],posed[j],posed[k]))
   if(size<1e-10)report.collapsedFaces++
   const ratio=size/d
   if(ratio>report.maxAreaRatio.ratio)report.maxAreaRatio={ratio,frame,face:[i,j,k]}
   if(ratio<report.minAreaRatio.ratio)report.minAreaRatio={ratio,frame,face:[i,j,k]}
 }
}
const contact={},ground={}
for(const side of [-1,1]){
 contact[side]=[]
 ground[side]=[]
}
for(const [frame,p] of frames.entries()){
 const {matrices:m}=pose(stageSpace({frame,yaw:0,pitch:0,pivot:1.59},p),p)
 deformation(m,frame)
 for(const side of [-1,1]){
   if(frame<=34){
     let near=Infinity,vertex,pane=Infinity
     for(const i of gloves[side]){
       const {d,part}=nearestSurface(posed[i])
       if(part===1)pane=Math.min(pane,d)
       if(d<near){near=d;vertex=i}
     }
     contact[side].push({...max(near,frame,vertex),pane:mm(pane)})
   }
   const foot=blocking(frame)[side===1?'r':'l']
   let sole=-Infinity,vertex
   for(const i of feet[side]){
     const y=posed[i][1]
     if(y>sole){sole=y;vertex=i}
   }
   ground[side].push({...max(sole-foot[1],frame,vertex),floor:mm(sole)})
 }
}
const errors=[]
const threshold={contactMm:15,soleMm:5,seamMm:.1,stretch:2,compression:.5}
for(const side of [-1,1]){
 for(const v of contact[side]){
   if(!Number.isFinite(v.mm)||v.mm< -threshold.contactMm||v.frame<=12&&v.mm>threshold.contactMm)
     errors.push('Glove '+side+' frame '+v.frame+' offset '+v.mm+' mm')
 }
 for(const v of ground[side])if(!Number.isFinite(v.mm)||Math.abs(v.mm)>threshold.soleMm)
   errors.push('Sole '+side+' frame '+v.frame+' offset '+v.mm+' mm')
}
for(const key of ['badNormals','degenerate','reversed','nonManifold','collapsedFaces'])
 if(report[key])errors.push(key+' '+report[key])
if(report.maximumSeamGap.mm>threshold.seamMm)errors.push('Split skin seam')
if(report.maxStretch.ratio>threshold.stretch||report.minStretch.ratio<threshold.compression)
 errors.push('Excessive edge distortion')
if(report.maxAreaRatio.ratio>4||report.minAreaRatio.ratio<.1)errors.push('Excessive triangle distortion')
const missing=names.filter(key=>!jointUse[key])
if(missing.length)errors.push('Unweighted joints '+missing.join(', '))
console.log(JSON.stringify({...report,frames:frames.length,threshold,errors,contact,ground},null,2))
if(errors.length)process.exitCode=1
