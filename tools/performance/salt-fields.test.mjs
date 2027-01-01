/** Node 24+, from a checkout with b2a426a. No display or downloads required. */
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {createHash} from 'node:crypto'
import * as T from '../../studies/realtime/vendor/three.module.js'
import {stationHorizon} from '../../studies/realtime/scenes/salt/base/desert.js'
import {deposits} from '../../studies/realtime/scenes/salt/base/deposits.js'
import {dust} from '../../studies/realtime/scenes/salt/rally/dust.js'

const root=new URL('../../',import.meta.url)
const path='studies/realtime/scenes/salt/'
const original=name=>execFileSync('git',['show','b2a426a:'+path+name],{cwd:root})
const data=name=>readFileSync(new URL('studies/realtime/data/salt-circuit/'+name,root))
const hooks=registerHooks({
  resolve(url,ctx,next){
    if(url.startsWith('stock:')||ctx.parentURL?.startsWith('stock:'))
      return {url:new URL(url,ctx.parentURL).href,shortCircuit:true}
    return next(url,ctx)
  },
  load(url,ctx,next){
    if(!url.startsWith('stock:'))return next(url,ctx)
    const name=new URL(url).pathname.slice(1)
    assert.match(name,/^(base|rally)\/[a-z-]+\.js$/)
    return {format:'module',source:original(name),shortCircuit:true}
  }
})
const shore=await import('stock:/base/deposits.js')
const old=await import('stock:/rally/dust.js')
hooks.deregister()

function survey(build){
  const scene=new T.Scene(),set=new T.Group()
  const stage={T,scene,groups:{set},retain(){},register(mesh){set.add(mesh)}}
  const buf=Uint8Array.from(data('station/flats/surface.bin')).buffer
  for(const part of JSON.parse(data('station/flats/surface.json')).objects){
    if(!['wind-cut-dunes','tidal-bar'].includes(part.name))continue
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(buf,...part.pos),3))
    g.setIndex(new T.BufferAttribute(new Uint16Array(new Uint32Array(buf,...part.index)),1))
    const mesh=new T.Mesh(g,new T.MeshPhysicalMaterial({side:T.DoubleSide}))
    mesh.name=part.name
    set.add(mesh)
  }
  stationHorizon(stage)
  const then=performance.now()
  build(stage)
  const duration=performance.now()-then
  const batch=scene.children.at(-1)
  assert.equal(batch.count,797)
  return {batch,duration}
}
const stock=survey(shore.deposits),next=survey(deposits)
for(const key of ['instanceMatrix','instanceColor'])assert.deepEqual(next.batch[key].array,stock.batch[key].array)
console.log('797 deposit transforms and colors match, build ms',stock.duration,next.duration)

const wasm=readFileSync(new URL(path+'rally/density.wasm',root))
const pin='sha256-'+createHash('sha256').update(wasm).digest('base64')
assert(readFileSync(new URL(path+'rally/index.js',root),'utf8').includes("'"+pin+"'"))
const api=(await WebAssembly.instantiate(wasm)).instance.exports
const reference=(await WebAssembly.instantiate(original('rally/density.wasm'))).instance.exports
const n=78*39*172
const pixels=new Uint8Array(api.memory.buffer,api.pixels(),n*2)
const mass=new Float32Array(api.memory.buffer,api.mass(),n)
const air=new Float32Array(api.memory.buffer,api.air(),n)
const bits=new Uint32Array(api.memory.buffer,api.mass(),n)
let i=0
for(let k=0;k<255;k++){
  mass[i]=-Math.log1p(-(k+.5)/255)
  const center=bits[i]
  for(let delta=-3;delta<=3;delta++)bits[i++]=center+delta
}
for(let bin=0x3aff;bin<=0x4100;bin++){
  bits[i++]=bin<<16
  bits[i++]=(bin<<16)+65535
}
for(let j=0;j<n;j++){
  if(j>=i)mass[j]=j%3?j*9/n:0
  air[j]=mass[j]*(j%12)/10
}
api.pack()
for(let j=0;j<n;j++){
  assert.equal(pixels[2*j],Math.min(255,Math.round(255*(1-Math.exp(-mass[j])))))
  assert.equal(pixels[2*j+1],mass[j]>.0001?Math.trunc(Math.min(255,255*air[j]/mass[j])):0)
}
mass.fill(0)
api.pack()
assert(!pixels.some(Boolean))
console.log('RG8 boundaries, saturation and clearing match across',n,'cells')

const {road,base}=JSON.parse(data('rally/camera.json'))
function cloud(build,far,kernel){
  const scene=new T.Scene(),uniforms={}
  const emission=JSON.parse(data('rally/emission.json'))
  if(far)emission.speed*=1.5
  function track(t){
    if(far)return {x:0,z:-t*emission.speed,yaw:Math.PI}
    const frame=253+t*24
    let hi=road.findIndex(a=>a[0]>=frame)
    hi=hi<0?road.length-1:Math.max(hi,1)
    const a=road[hi-1],b=road[hi],f=(frame-a[0])/(b[0]-a[0])
    const value=i=>a[i]+(b[i]-a[i])*f
    return {x:value(1),z:value(2),yaw:value(3)}
  }
  const cloud=build(T,scene,far,uniforms,track,base[7]-.164,base[6],emission,kernel&&Promise.resolve(kernel))
  const spray=scene.getObjectByName('Fractured salt and iron grit')
  return {cloud,spray,uniforms}
}
function match(a,b,frame){
  const bytes=o=>Buffer.from(o.buffer,o.byteOffset,o.byteLength)
  assert.equal(a.spray.count,b.spray.count)
  for(const key of ['instanceMatrix','instanceColor']){
    const used=a.spray.count*a.spray[key].itemSize
    assert(bytes(a.spray[key].array.subarray(0,used)).equals(bytes(b.spray[key].array.subarray(0,used))),key+' at '+frame)
  }
  assert.deepEqual(a.uniforms.volOrigin.value,b.uniforms.volOrigin.value)
  const field=o=>bytes(o.uniforms.smokeField.value.image.data)
  assert(field(a).equals(field(b)),'density at '+frame)
}
for(const far of [false,true]){
  const expected=cloud(old.dust,far,!far&&reference)
  const candidate=cloud(dust,far,!far&&api)
  const fallback=cloud(dust,far,null)
  const poses=[...Array.from({length:far?108:86},(_,i)=>i),2.55,19.5,60.875,0,85.125,31,5,0]
  await Promise.resolve()
  const elapsed=[0,0]
  for(const frame of poses){
    for(const [j,item] of [expected,candidate].entries()){
      const t=performance.now()
      item.cloud.update(frame/24)
      elapsed[j]+=performance.now()-t
    }
    match(expected,candidate,frame)
    if(!far){
      fallback.cloud.update(frame/24)
      match(expected,fallback,frame)
    }
  }
  console.log(far?'Pursuit':'Rover',poses.length,'poses matched with elapsed ms',elapsed)
  for(const item of [expected,candidate,fallback])item.cloud.dispose()
}
