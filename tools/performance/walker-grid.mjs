// node tools/performance/walker-grid.mjs ../reference
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {T} from '../../studies/lab/common.js'
import {buildGround} from '../../studies/lab/surveyor-ground.js'

assert(process.argv[2],'Pass a clean reference checkout')
const base=pathToFileURL(resolve(process.argv[2],'studies/lab/surveyor-ground.js'))
const reference=await import(base)
const {T:referenceThree}=await import(new URL('common.js',base))
const settings={seed:42,relief:.45,rocks:.68,roughness:.5,craters:.62,elevation:1,frequency:1}
for(const three of [referenceThree,T]){
 three.TextureLoader.prototype.loadAsync=async()=>new three.Texture()
}

async function sample(build){
 const root=new T.Group()
 const start=performance.now()
 const ground=await build(root,{...settings},true)
 const initial=performance.now()-start
 const frames=[]
 const recycle=performance.now()
 for(const z of [4,8,12,16,20,16,12,8,4,0])ground.update(z)
 const strip=(performance.now()-recycle)/10
 for(const z of [0,4,-.01,80,-80,0]){
  ground.update(z)
  frames.push(root.children.map(tile=>{
   const mesh=tile.children[0]??tile
   const normal=mesh.geometry.attributes.normal.array
   return Buffer.from(new Uint8Array(normal.buffer))
  }))
 }
 return {initial,strip,frames}
}

const results=[[],[]]
for(let i=0;i<8;i++){
 const pair=[]
 for(const index of [i%2,1-i%2]){
  pair[index]=await sample(index?buildGround:reference.buildGround)
 }
 assert.deepEqual(pair[1].frames,pair[0].frames)
 if(i>=2)pair.forEach(({initial,strip},index)=>results[index].push({initial,strip}))
}
for(const key of ['initial','strip']){
 const medians=results.map(samples=>{
  const values=samples.map(s=>s[key]).sort((a,b)=>a-b)
  return (values[2]+values[3])/2
 })
 console.log(key,'median ms',medians)
}
console.log('All normal bytes match across eight pairs and six travel states')
