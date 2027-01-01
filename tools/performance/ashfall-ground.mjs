// node tools/performance/ashfall-ground.mjs [reference-commit]
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {beginMeshes} from '../../studies/ashfall/mesh-jobs.js'
import {createGround,groundData} from '../../studies/ashfall/ground.js'

const root=fileURLToPath(new URL('../../',import.meta.url))
const reference=process.argv[2]||'330b3d5'
const source=execFileSync('git',['show',reference+':studies/ashfall/ground.js'],{cwd:root})
const original=await import('data:text/javascript;base64,'+source.toString('base64'))
const field={}
const api={
  gl:{
    isContextLost:()=>false,isTexture:t=>t===field,
    createVertexArray:()=>({}),createTexture:()=>({}),createBuffer:()=>({}),
    bindVertexArray(){},bindTexture(){},bindBuffer(){},enableVertexAttribArray(){},
    vertexAttribPointer(){},vertexAttribDivisor(){},texParameteri(){},generateMipmap(){}
  },
  program(){},afterLinks(){}
}
async function capture(build,data){
  const uploads=[]
  api.gl.bufferData=(_,values)=>uploads.push(values)
  api.gl.texImage2D=(...args)=>uploads.push(args.at(-1))
  const start=performance.now()
  const draw=await build(api,field,data)
  assert.equal(typeof draw,'function')
  return {uploads,ms:performance.now()-start}
}
const times=[[],[]]
const builders=[original.createGround,createGround]
let expected
for(let i=0;i<6;i++){
  for(const j of [i%2,1-i%2]){
    const {uploads,ms}=await capture(builders[j],null)
    expected??=uploads
    assert.deepEqual(uploads,expected)
    times[j].push(ms)
  }
}
const digest=createHash('sha256')
for(const array of expected)digest.update(array)
console.log({reference,uploads:expected.length,bytes:expected.reduce((n,v)=>n+v.byteLength,0),
  sha256:digest.digest('hex'),times})

let delivered
globalThis.self={postMessage({name,mesh},buffers){
  assert.equal(name,'ground')
  delivered=structuredClone(mesh,{transfer:buffers})
  assert.ok(buffers.every(b=>b.byteLength===0))
}}
await import('../../studies/ashfall/mesh-worker.js')
self.onmessage({data:{name:'ground'}})
assert.deepEqual(delivered,groundData())
assert.deepEqual((await capture(createGround,Promise.resolve(delivered))).uploads,expected)
const gl={canvas:new EventTarget()}
globalThis.Worker=class {
  postMessage(){}
  terminate(){}
}
const pending=beginMeshes(gl,field)
gl.canvas.dispatchEvent(new Event('webglcontextlost'))
assert.equal(await pending.ground,null)
assert.equal(await pending.habitat,null)
api.gl.isContextLost=()=>true
await assert.rejects(createGround(api,field,pending.ground),/context changed/)
console.log('Matched ground uploads, worker transfer, fallback and context loss')
