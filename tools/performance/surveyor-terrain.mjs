// Run from Pages with a clean pre-change checkout as the first argument.
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {strict as assert} from 'node:assert'
import {T} from '../../studies/lab/common.js'
assert(process.argv[2],'Pass a reference checkout, for example c807df3')
const src=readFileSync(resolve(process.argv[2],'studies/lab/surveyor-ground.js'),'utf8')
const patch=readFileSync(new URL('../../studies/lab/surveyor-ground.js',import.meta.url),'utf8')
const common=new URL('../../studies/lab/common.js',import.meta.url).href
assert.notEqual(src,patch)
async function load(source,count){
 const code=source.replace('./common.js',common).replace("new URL('./assets/surveyor-'+name+'.webp',import.meta.url).href","name")
  .replace('function field(x,z,settings) {',count?'function field(x,z,settings) {globalThis.count++':'function field(x,z,settings) {')
 return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
}
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture()
const variants=await Promise.all([src,patch].map(s=>load(s,false)))
const counted=await Promise.all([src,patch].map(s=>load(s,true)))
const defaults={relief:.45,rocks:.68,roughness:.5,craters:.62,elevation:1,frequency:1,mass:840,grip:.65,bias:0,seed:42}
async function instance(mod){
 const root=new T.Group(),settings={...defaults}
 const g=await mod.buildGround(root,settings,mod===variants[1])
 return {root,settings,g}
}
let roots=await Promise.all(variants.map(instance))
function compare(activeOnly=false){
 const [a,b]=roots.map(x=>x.root)
 const nodes=[]
 a.traverse(o=>nodes.push(o))
 let index=0
 b.traverse(o=>{
  const other=nodes[index++]
  assert.equal(o.type,other.type)
  assert.deepEqual(o.position,other.position)
  if(!o.geometry)return
  assert.equal(o.castShadow,other.castShadow)
  assert.deepEqual(o.geometry.boundingSphere,other.geometry.boundingSphere)
  assert.deepEqual(o.boundingSphere,other.boundingSphere)
  assert.equal(o.count,other.count)
  for(const key of Object.keys(o.geometry.attributes))assert.deepEqual(o.geometry.attributes[key].array,other.geometry.attributes[key].array)
  for(const key of ['instanceMatrix','instanceColor']){
   const values=m=>activeOnly ? (m.count ? m[key]?.array.subarray(0,m.count*m[key].itemSize) : null) : m[key]?.array
   assert.deepEqual(values(o),values(other))
  }
 })
 assert.equal(index,nodes.length)
}
for(const [travel,change] of [[1.536,{}],[4,{}],[4.125,{}],[-.001,{}],[100000,{}],[-100000,{}],[0,{rocks:0,craters:0,elevation:0}],[1.536,{...defaults,rocks:1,craters:1,elevation:1.8,frequency:2,seed:999999}],[-3.9,{seed:0,frequency:.35,relief:1,roughness:1}],[100000,{...defaults}]]){
 for(const {settings,g} of roots){Object.assign(settings,change);g.update(travel)}
 compare()
}
console.log('10 paired geometry cases pass')
// Before the first visible draw the seed, strip and density may all change.
// Only active instances are submitted. Refill them to test reuse.
roots=await Promise.all(variants.map(instance))
for(const rocks of [0,1,0,.68]){
 for(const {settings,g} of roots){Object.assign(settings,{seed:999999,rocks});g.update(17.99)}
 compare(true)
}
console.log('Active instance attributes match across density changes')
for(const mod of counted){
 const {g}=await instance(mod)
 globalThis.count=0
 g.update(1.536)
 console.log('Field calls',globalThis.count)
}
const then=async()=>{
 let release
 const hold=new Promise(resolve=>{release=resolve})
 T.TextureLoader.prototype.loadAsync=async()=>{await hold;return new T.Texture()}
 const root=new T.Group()
 const settings={...defaults}
 const result=variants[1].buildGround(root,settings,true)
 await Promise.resolve()
 assert.equal(root.children.length,21)
 assert.ok(root.children[0].children[0].geometry.boundingSphere)
 release()
 const g=await result
 assert.ok(root.children[0].children[0].material.map)
 assert.ok(root.children[0].children[0].material.normalMap)
 g.update(1.536)
 T.TextureLoader.prototype.loadAsync=async()=>{throw new Error('test')}
 await assert.rejects(variants[1].buildGround(new T.Group(),settings,true),/test/)
 T.TextureLoader.prototype.loadAsync=async()=>new T.Texture()
}
await then()
console.log('Pending map overlap and failure gates pass')
