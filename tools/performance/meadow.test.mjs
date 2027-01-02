import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const base=new URL('../../studies/lab/',import.meta.url)
const read=file=>readFileSync(new URL(file,base),'utf8')
const moduleURL=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64')
const digest=data=>createHash('sha256').update(data).digest('hex')
const original=execFileSync('git',['show','330b3d5:studies/lab/meadow.js'],{encoding:'utf8'})

async function run(source){
 const textures=[]
 globalThis.document={createElement(){
  let pixels,strokeStyle
  const strokes=[]
  const ctx={
   createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
   putImageData(image){pixels=digest(image.data)},
   set strokeStyle(value){strokeStyle=value},
   beginPath(){},
   moveTo(x,y){strokes.push(strokeStyle,x,y)},
   lineTo(x,y){strokes.push(x,y)},
   stroke(){},
  }
  textures.push(()=>[pixels,digest(JSON.stringify(strokes)),strokes.length])
  return {getContext:()=>ctx}
 }}
 // Fresh seed and scene for each run. Only network loaders use substitutes.
 const calls=[]
 globalThis.meadowCalls=calls
 const common=moduleURL('// '+digest(source)+'\n'+read('common.js')
  .replaceAll(/from '([.][^']+)'/g,(_,path)=>"from '"+new URL(path,base)+"'")
  .replace(/export async function environment[\s\S]*?(?=export function prop)/,`
   export async function environment(...args){
    globalThis.meadowCalls.push(args)
    await Promise.resolve()
    globalThis.meadowCalls.push('ready')
   }
   export async function model(name){
    globalThis.meadowCalls.push(name)
    return new T.Mesh(new T.BoxGeometry(),mat(0xffffff))
   }
  `))
 const {T,scene,fx,rand}=await import(common)
 const workshop=moduleURL(read('workshop.js').replace('./common.js',common))
 const {meadow}=await import(moduleURL(source.replace('./common.js',common).replace(/\.\/workshop\.js(?:\?v=\w+)?/,workshop)
  .replace('../principles/meadow.mjs',new URL('../principles/meadow.mjs',base).href)))
 const demo=await meadow()
 const [blades]=fx.children
 assert.equal(blades.count,56000)
 const transforms=[]
 const geometry=[]
 scene.updateMatrixWorld(true)
 scene.traverse(o=>{
  transforms.push(o.matrixWorld.elements)
  if(o.isMesh)geometry.push(Object.values(o.geometry.attributes).map(a=>digest(a.array)))
 })
 const shaders=[]
 const renderer={render(){
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'}
  blades.material.onBeforeCompile(shader)
  assert.match(shader.vertexShader,/float bend=/)
  shaders.push(shader.uniforms)
 }}
 for(const override of [null,new T.MeshStandardMaterial(),new T.MeshStandardMaterial({wireframe:true})]){
  scene.overrideMaterial=override
  demo.render(renderer,null)
  assert.ok(blades.instanceColor)
 }
 const depth={uniforms:{},vertexShader:'#include <begin_vertex>'}
 blades.customDepthMaterial.onBeforeCompile(depth)
 shaders.push(depth.uniforms)
 for(let weather=0;weather<4;weather++){
  demo.update(9,.75,weather)
  for(const vars of shaders){
   const actual=[vars.phase.value,vars.force.value,vars.weather.value]
   assert.deepEqual(actual,[Math.PI,.75,weather])
  }
 }
 return {calls,data:{
  textures:textures.map(f=>f()),geometry,transforms,seed:rand(),
  matrices:digest(blades.instanceMatrix.array),colors:digest(blades.instanceColor.array)
 }}
}

const reference=await run(original)
// The varied timber has its own approved geometry and post anchors.
const timber=await run(execFileSync('git',['show','d8bc8cf:studies/lab/meadow.js'],{encoding:'utf8'}))
for(const key of ['geometry','transforms']){
 const fenceParts=13+24
 // The world group precedes the effects group containing the grass.
 const start=reference.data[key].length-fenceParts-(key==='geometry'?1:2)
 reference.data[key].splice(start,fenceParts,...timber.data[key].slice(start,start+fenceParts))
}
const candidate=await run(read('meadow.js'))
assert.deepEqual(candidate.data,reference.data)
assert.deepEqual(candidate.calls,[['autumn_field',.68,.58,2.3],'rock_09','ready'])
console.log('Meadow geometry, seeded transforms, colors, grain, strokes, wind uniforms and loader order passed')
