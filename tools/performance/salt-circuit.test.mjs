/** Node 24+ from a checkout with 3b1b13b, 31339dc and 6d95173. No browser, WebGL or downloads. */
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import * as T from '../../studies/realtime/vendor/three.module.js'

const path='studies/realtime/scenes/salt/rally/'
const camera=JSON.parse(readFileSync(new URL('../../studies/realtime/data/salt-circuit/rally/camera.json',import.meta.url)))
const files=['vehicle','finish','workshop']
const modules=async prefix=>Object.assign({},...await Promise.all(files.map(name=>import(prefix+name+'.js'))))
const candidate=await modules('../../'+path)
// Resolve the complete original dependency tree, including the old workshop.
const hooks=registerHooks({
  resolve(specifier,context,next){
    if(specifier.startsWith('original:')||context.parentURL?.startsWith('original:')){
      return {url:new URL(specifier,context.parentURL).href,shortCircuit:true}
    }
    return next(specifier,context)
  },
  load(url,context,next){
    if(!url.startsWith('original:'))return next(url,context)
    const [rev,name]=new URL(url).pathname.slice(1).split('/')
    assert.ok(['3b1b13b','31339dc','6d95173'].includes(rev))
    assert.match(name,/^[a-z-]+\.js$/)
    const source=execFileSync('git',['show',rev+':'+path+name],{encoding:'utf8'})
    return {format:'module',source,shortCircuit:true}
  }
})
const baseline=await modules('original:/3b1b13b/')
const optimized=await modules('original:/31339dc/')
const lit=await modules('original:/6d95173/')
hooks.deregister()

function build(api){
  const shared={},geometries=new Set(),shaders=new Map(),times=[]
  let bytes=0,dynamicBytes=0
  const rigs=[false,true].map(far=>{
    const materials=api.finishes(T)
    api.coat(T,materials,{},far)
    for(const [name,mat] of Object.entries(materials)){
      const {vertexShader,fragmentShader}=T.ShaderLib.physical
      const shader={vertexShader,fragmentShader,uniforms:{}}
      mat.onBeforeCompile(shader)
      shaders.set([name,far].join('-'),{...shader,key:mat.customProgramCacheKey()})
    }
    materials.tailLamp=new T.MeshPhysicalMaterial()
    const start=performance.now()
    const rig=api.vehicle(T,materials,camera.base,shared)
    times.push(performance.now()-start)
    const meshes=[]
    let triangles=0
    rig.root.traverse(o=>{
      if(!o.isMesh)return
      assert.ok(Object.values(materials).includes(o.material))
      meshes.push(o)
      const g=o.geometry
      triangles+=(g.index??g.attributes.position).count/3
      if(geometries.has(g))return
      geometries.add(g)
      bytes+=g.index?.array.byteLength??0
      for(const a of Object.values(g.attributes)){
        bytes+=a.array.byteLength
        if(a.usage===T.DynamicDrawUsage)dynamicBytes+=a.array.byteLength
      }
    })
    assert.equal(meshes.length,127)
    assert.equal(triangles,287696)
    return {rig,meshes}
  })
  return {rigs,shaders,metrics:{times,bytes,dynamicBytes,keys:new Set([...shaders.values()].map(s=>s.key)).size}}
}
const old=build(baseline),now=build(candidate)
// Isolate the numeric-row optimization from the later art-directed
// clearcoat and metalness change. Keep both comparisons strict.
const first=build(optimized).shaders,production=build(lit).shaders
assert.equal(first.size,42)
assert.equal(now.shaders.size,42)
const programs=new Map()
for(const [key,shader] of now.shaders){
  const expected=old.shaders.get(key),uniform=first.get(key),current=production.get(key)
  assert.equal(uniform.vertexShader,expected.vertexShader,key)
  assert.equal(shader.vertexShader,current.vertexShader,key)
  assert.equal(shader.fragmentShader,current.fragmentShader,key)
  assert.equal(shader.key,current.key,key)
  const row=shader.uniforms.pigmentRow.value
  assert.ok(Number.isInteger(row)&&row>=0&&row<21)
  assert.equal(row,uniform.uniforms.pigmentRow.value,key)
  assert.equal(row,current.uniforms.pigmentRow.value,key)
  const fragment=uniform.fragmentShader.replace('       uniform float pigmentRow;\n','').replace('pigmentRow*17.',row+'.0*17.')
  assert.equal(fragment,expected.fragmentShader,key)
  const source=shader.vertexShader+shader.fragmentShader
  if(programs.has(shader.key))assert.equal(programs.get(shader.key),source,key)
  programs.set(shader.key,source)
}
assert.ok(now.metrics.keys<old.metrics.keys/2)
assert.ok(now.metrics.bytes<old.metrics.bytes/2)
assert.ok(now.metrics.dynamicBytes<old.metrics.dynamicBytes)

function checkPart(a,b,all){
  assert.equal(a.name,b.name)
  assert.equal(a.material.name,b.material.name)
  assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements)
  const g=b.geometry
  if(!all&&g.attributes.position.usage!==T.DynamicDrawUsage)return
  const index=g.index.array
  for(const name of ['position','normal']){
    const src=a.geometry.attributes[name].array
    assert.equal(index.length*3,src.length)
    const data=g.attributes[name].array
    for(let i=0;i<index.length;i++){
      const j=index[i]*3
      for(let k=0;k<3;k++)if(!Object.is(data[j+k],src[3*i+k]))assert.fail([a.name,name,i,k])
    }
  }
}
for(let i=0;i<127;i++){
  const a=now.rigs[0].meshes[i],b=now.rigs[1].meshes[i]
  assert.notEqual(a,b)
  assert.notEqual(a.material,b.material)
  const moving=a.geometry.attributes.position.usage===T.DynamicDrawUsage
  assert.equal(a.geometry===b.geometry,!moving)
}
// Poses alternate between independent cameras, then seek back to the start.
for(const [shot,t] of [[0,0],[1,0],[0,1.135],[1,4.45833],[0,3.5],[1,0],[0,0]]){
  for(const {rigs} of [old,now]){
    const {rig}=rigs[shot]
    rig.update(t,17.24*t,shot?0:.055*Math.sin(t*1.6+.6),.007*Math.sin(t*12.8+.5)+.005*Math.sin(t*20.4)-(shot?0:.016))
    rig.root.updateMatrixWorld(true)
  }
  for(let index=0;index<2;index++){
    const a=old.rigs[index].meshes,b=now.rigs[index].meshes
    for(let i=0;i<a.length;i++)checkPart(a[i],b[i],index===shot&&t===0)
  }
}
console.log({baseline:old.metrics,candidate:now.metrics,trianglesPerRig:287696})
