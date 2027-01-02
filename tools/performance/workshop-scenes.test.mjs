import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {scene,T} from '../../studies/lab/common.js'

const id=process.argv[2]
assert.ok(['engine','silk'].includes(id))
const path='studies/lab/'+id+'.js'
const url=new URL('../../'+path,import.meta.url)
async function revision(commit){
 const original=execFileSync('git',['show',commit+':'+path],{encoding:'utf8'})
 .replaceAll(/from '([.][/][^']+)'/g,(_,file)=>"from '"+new URL(file,url)+"'")
 return import('data:text/javascript;base64,'+Buffer.from(original).toString('base64'))
}
const reference=await revision('74e6c74')
const candidate=await import(url.href)
const samples=[[0,0],[2.4,1],[9,.5],[17.99,1.5],[18,1]]
const digest=array=>createHash('sha256').update(array).digest('hex')

function run(module){
 const commands=[]
 globalThis.document={createElement(){
  const ctx=new Proxy({},{
   get:(_,name)=>(...args)=>commands.push([name,...args]),
   set:(_,name,value)=>{commands.push([name,value]);return true}
  })
  return {getContext:()=>ctx}
 }}
 const demo=module[id]()
 const geometry=new Map()
 const frames=[]
 let draws=0
 for(let k=0;k<4;k++)for(const [time,gain] of samples){
  demo.update(time,gain,k)
  scene.updateMatrixWorld(true)
  const objects=[]
  scene.traverseVisible(o=>{
   if(!o.isMesh)return
   const geo=o.geometry
   if(!geometry.has(geo)||id==='silk'){
    const attributes=Object.entries(geo.attributes).map(([name,a])=>[name,digest(a.array)])
    geometry.set(geo,JSON.stringify([attributes,digest(geo.index.array)]))
   }
   const materials=Array.isArray(o.material)?o.material:[o.material]
   const groups=Array.isArray(o.material)?geo.groups:[{start:0,count:geo.index.count,materialIndex:0}]
   draws+=groups.length
   const parts=[]
   for(const group of groups){
    const m=materials[group.materialIndex]
    const values=[m.color,m.metalness,m.roughness,m.vertexColors,m.side,m.sheen,m.sheenColor,
     m.sheenRoughness,m.specularIntensity,m.anisotropy,m.bumpScale,m.map?.anisotropy,
     m.map?.image?.width,m.map?.image?.height,m.map===m.bumpMap]
    const last=parts.at(-1)
    const key=JSON.stringify(values)
    if(last?.key===key&&last.end===group.start)last.end+=group.count
    else parts.push({key,start:group.start,end:group.start+group.count})
   }
   for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
    const matrix=o.matrixWorld.clone()
    if(o.isInstancedMesh){
     const local=new T.Matrix4()
     o.getMatrixAt(i,local)
     matrix.multiply(local)
    }
    // Instance matrices are uploaded as Float32, unlike the original local matrices.
    const transform=matrix.elements.map(v=>v*1e6)
    objects.push([JSON.stringify([geometry.get(geo),parts,o.castShadow,o.receiveShadow]),transform])
   }
  })
  frames.push(objects)
 }
 scene.children.slice(2).forEach(child=>scene.remove(child))
 scene.children.forEach(child=>child.clear())
 return {frames,commands,draws,geometries:geometry.size}
}
const before=run(reference)
const after=run(candidate)
assert.deepEqual(after.commands,before.commands)
let maximumError=0
for(const [index,frame] of before.frames.entries()){
 const actual=after.frames[index]
 assert.equal(actual.length,frame.length)
 const remaining=actual.slice()
 for(const [key,matrix] of frame){
  const match=remaining.findIndex(([id,values])=>id===key&&values.every((v,j)=>Math.abs(v-matrix[j])<=1))
  assert.ok(match>=0,'Missing matching mesh at frame '+index)
  const [entry]=remaining.splice(match,1)
  for(const [j,value] of matrix.entries()){
   maximumError=Math.max(maximumError,Math.abs(entry[1][j]-value))
  }
 }
}
assert.ok(maximumError<=1,'matrix deviation exceeded one millionth')
console.log('Maximum matrix error in millionths',maximumError)
if(id==='engine'){
 const unbatched=run(await revision('330b3d5'))
 assert.ok(after.draws<unbatched.draws)
 assert.ok(after.draws<=before.draws)
}
console.log(id,'matched',after.frames.length,'frames. Draw groups',before.draws,'to',after.draws,
 'geometry objects',before.geometries,'to',after.geometries)
