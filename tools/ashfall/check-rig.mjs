// Deterministic CPU audit of the same skin weights and poses used by WebGL.
// Run node tools/ashfall/check-rig.mjs. Distances are in metres.
import {readFileSync} from 'node:fs'
import {makeSuit} from '../../studies/ashfall/suit-mesh.js'
import {stageSpace} from '../../studies/ashfall/stage-space.js'
import {pose,names,rest,add,sub,cross,dot} from '../../studies/ashfall/rig.js'
import {track} from '../../studies/ashfall/hatch-track.js'

const frames = JSON.parse(readFileSync(new URL('../../studies/ashfall/pose.json',import.meta.url)))
const data = makeSuit()
const threshold = {angleDegrees:30, jointTravel:.10, minTwiceArea:1e-10, contact:.015}
const errors = []
const expect = (valid,message) => {if (!valid) errors.push(message)}
const finite = a => a.every(Number.isFinite)
const mm = value => Number((value*1000).toFixed(2))
const norm = v => Math.hypot(...v)
const area = (a,b,c) => norm(cross(sub(b,a),sub(c,a)))
const angle = (a,b) => Math.acos(Math.max(-1,Math.min(1,dot(a,b)/(norm(a)*norm(b)))))*180/Math.PI
const best = (row,value,frame) => {
  if (value > row.value) Object.assign(row,{value,frame})
}
const point = (v,matrices,bone) => {
  const base = 16*bone
  return [0,1,2].map(k=>v[0]*matrices[base+k]+v[1]*matrices[base+k+4]+
    v[2]*matrices[base+k+8]+matrices[base+k+12])
}
const skin = ({position,a,b,t},matrices) => {
  const p = point(position,matrices,a)
  if (a===b || t===0) return p
  const q = point(position,matrices,b)
  return p.map((v,i)=>v+(q[i]-v)*t)
}

expect(frames.length===361 && track.length===361,'Incomplete pose or hatch track')
expect(data.length>0 && data.length%39===0,'Invalid triangle stride')
const vertices = []
const triangles = []
const glove = {'-1':[],1:[]}
const hose = []
const weights = new Set()
let minArea=Infinity
for(let i=0;i<data.length;i+=13){
  const [a,b,t] = data.subarray(i+10,i+13)
  const vertex = {position:Array.from(data.subarray(i,i+3)),a,b,t}
  const valid = Number.isInteger(a) && Number.isInteger(b) && names[a] && names[b] &&
    t>=0 && t<=1 && finite(data.subarray(i,i+13))
  if(!valid) throw Error('Invalid bind record '+i/13)
  const length = norm(data.subarray(i+3,i+6))
  if(Math.abs(length-1)>.002) throw Error('Invalid normal '+i/13)
  weights.add(a)
  weights.add(b)
  vertices.push(vertex)
  if(/^(palm|fingers|thumb|tip)/.test(names[a])) glove[names[a].endsWith('-1')?-1:1].push(vertex)
  if(names[b].startsWith('umbilical')) hose.push({...vertex,path:t*.5})
  if(names[a].startsWith('umbilical')) hose.push({...vertex,path:.5+t*.5})
  if(vertices.length%3===0){
    const tri=vertices.slice(-3)
    const twiceArea=area(...tri.map(v=>v.position))
    minArea=Math.min(minArea,twiceArea)
    if(twiceArea<threshold.minTwiceArea) errors.push('Bind triangle '+i/39+' collapsed')
    // Rigid transforms preserve area up to positive scales. Only mixed
    // triangles require explicit per-frame deformation checks.
    if(!tri.every(v=>v.a===tri[0].a && v.a===v.b)) triangles.push({tri,twiceArea})
  }
}
expect(weights.size===names.length,'Unused joints')
expect(glove[-1].length && glove[1].length,'Missing glove geometry')
const jumps=Object.fromEntries(names.map(name=>[name,{
  displacement:{value:0},rotation:{value:0},minStretch:Infinity,maxStretch:0,
}]))
const contact={'-1':[],1:[]}
const hoses=[]
let minSkinnedArea=Infinity, worstCompression={value:0},previous

// Transform the physical hatch.bin triangles via hatch.js mountPoint.
// A surface test is more useful than measuring to an infinite pane. Ignore
// the broken-glass alternative and the telescoping legs below the aperture.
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
for(const [frame,p] of frames.entries()){
  const s=stageSpace({frame,yaw:0,pitch:0,pivot:1.59},p)
  const {joints,matrices}=pose(s,p)
  if(matrices.length!==names.length*16 || !finite(matrices)) throw Error('Invalid matrix palette '+frame)
  for(const [i,name] of names.entries()){
    const {origin,axes}=joints[name]
    const row=jumps[name]
    const delta=norm(sub(point(rest[name],matrices,i),origin))
    const determinant=dot(cross(axes[0],axes[1]),axes[2])
    expect(delta<.00001 && determinant>.5, 'Invalid joint transform '+name+' at '+frame)
    row.minStretch=Math.min(row.minStretch,norm(axes[1]))
    row.maxStretch=Math.max(row.maxStretch,norm(axes[1]))
    if(previous){
      const prev=previous[name]
      best(row.displacement,norm(sub(origin,prev.origin)),frame)
      best(row.rotation,Math.max(...axes.map((axis,j)=>angle(axis,prev.axes[j]))),frame)
    }
  }
  previous=joints
  for(const {tri,twiceArea} of triangles){
    const value=area(...tri.map(v=>skin(v,matrices)))
    minSkinnedArea=Math.min(minSkinnedArea,value)
    if(value<threshold.minTwiceArea) errors.push('Collapsed at '+frame+' '+names[tri[0].a])
    if(1-value/twiceArea>worstCompression.value){
      best(worstCompression,1-value/twiceArea,frame)
      worstCompression.joints=tri.map(v=>[names[v.a],names[v.b],Number(v.t.toFixed(2))])
      worstCompression.bindPosition=tri[0].position
    }
  }
  if(frame<=34) for(const side of [-1,1]){
    const points=glove[side].map(v=>nearestSurface(skin(v,matrices)))
    const inside=points.filter(v=>v.part===1)
    const nearest=Math.min(...points.map(v=>v.d))
    const distance=inside.length?Math.min(...inside.map(v=>v.d)):null
    contact[side].push({frame,nearest:Number.isFinite(nearest)?mm(nearest):null,pane:distance===null?null:mm(distance)})
    if(nearest < -threshold.contact) errors.push('Hatch penetration '+side+' at '+frame)
    if(frame<=12 && nearest>threshold.contact) errors.push('Grip offset '+side+' at '+frame)
  }
  // Test the deformed breathing tube against the helmet's base shell.
  // Skip both sockets, where overlap is intentional.
  const {origin,axes}=joints.head
  let min=Infinity
  for(const v of hose){
    if(v.path<.2 || v.path>.8) continue
    const p=sub(skin(v,matrices),origin)
    const local=axes.map(axis=>dot(axis,p))
    min=Math.min(min,Math.hypot(local[0]/.157,local[1]/.158,local[2]/.166))
  }
  if(min<1) hoses.push({frame,minRadius:Number(min.toFixed(3))})
}
for(const [name,row] of Object.entries(jumps)){
  if(row.rotation.value>threshold.angleDegrees) errors.push('Rotation jump '+name+' at '+row.rotation.frame)
  if(row.displacement.value>threshold.jointTravel) errors.push('Translation jump '+name+' at '+row.displacement.frame)
}
console.log(JSON.stringify({
  frames:frames.length,triangles:data.length/39,mixedTriangles:triangles.length,
  minBindTwiceArea:minArea,minSkinnedTwiceArea:minSkinnedArea,worstCompression,jumps,
  contactMillimetres:contact,helmetShellOverlap:hoses,threshold,errors,
},null,2))
if(errors.length)process.exitCode=1
