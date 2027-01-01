import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const lab=new URL('../../studies/lab/',import.meta.url)
const source=readFileSync(new URL('plume.js',lab),'utf8')
const moduleURL=code=>'data:text/javascript;base64,'+Buffer.from(code).toString('base64')

// Use the actual scene graph and materials without network or a GL context.
const common=readFileSync(new URL('common.js',lab),'utf8')
 .replace(/from '([.][^']+)'/g,(_,path)=>"from '"+new URL(path,lab).href+"'")
 .replace(/export async function environment[\s\S]*?(?=export function prop)/, `
 export async function environment(){scene.background=scene.environment=new T.Texture()}
 export async function model(){return new T.Mesh(new T.BoxGeometry(),mat(0))}`)
 .replace('const textures=new T.TextureLoader()',`
 const textures={load(url,resolve){
  const tex=new T.Texture()
  queueMicrotask(()=>resolve(tex))
  return tex
 }}`)
const path=moduleURL(common)
const {build}=await import(moduleURL(source.replace('./common.js',path)))
const {scene,world,fx}=await import(path)
const demo=await build(true)
assert.equal(scene.background.getHex(),0x10141c)
const plume=fx.children.find(o=>o.material?.isShaderMaterial)
const shader=plume.material.fragmentShader
assert.match(shader,/y>\(jet>\.5 \|\| coal>\.5 \? 1\.3 : 1\.9\)/)
assert.match(shader,/r>1\.2/)
assert.match(shader,/i<84/)
const noise=plume.material.uniforms.grid.value.image.data
assert.equal(noise.length,64**3)
const digest=createHash('sha256').update(noise).digest('hex')
assert.equal(digest,'41df02c94e57a9e966a27d717a445f427efba02a000215d72de107426f21b110')

// Maximize each edge and tip independently over the normalized texture range.
for(let i=0;i<=3550;i++){
 const h=i/1000
 for(const gain of [.3,1,1.7]){
  for(const rise of [.788,1,1.212]){
   const y=h/(rise*Math.sqrt(gain))
   if(y>1.9)assert.ok(y-.69*.5-.25*.5>=1.4)
   else assert.ok(.398-.236*y+.5*(.74+.53*y)+.42*.5+.13*.5+.072<1.2)
   if(y>1.3){
    assert.ok(y-.27*.5>=1.13)
    assert.ok(y>=1.28)
   }else{
    assert.ok(.225-.14*y+.42*.5+.25*.5<1.2)
    assert.ok(.11+.086*h+Math.hypot(.11,.09)+.49*.5+.19*.5<1.2)
   }
  }
 }
}

const sun=scene.children.find(o=>o.castShadow)
const lamp=fx.children.find(o=>o.castShadow)
const sparks=fx.children.find(o=>o.isInstancedMesh)
assert.ok(world.children.every(o=>!o.isLight))
assert.ok(fx.children.every(o=>o===lamp||!o.castShadow))
let split=false
const camera={layers:{mask:1}}
const renderer={
 shadowMap:{enabled:true,type:1},
 getScissorTest:()=>split,
 getContext:()=>({isContextLost:()=>false}),
 render(){
  if(sun.shadow.autoUpdate || sun.shadow.needsUpdate){
   sun.shadow.map={width:1536,height:1536}
   sun.shadow.needsUpdate=false
  }
  lamp.shadow.needsUpdate=false
 }
}
function draw(refresh,mode=0){
 demo.render(renderer,camera,mode)
 assert.equal(sun.shadow.autoUpdate,refresh)
}
demo.update(0,1,0)
draw(true)
draw(false)
const version=sparks.instanceMatrix.version
demo.update(2.4,1,1)
assert.equal(sparks.visible,false)
assert.equal(sparks.instanceMatrix.version,version)
assert.equal(lamp.shadow.needsUpdate,true)
draw(false)
demo.update(9,1.7,2)
assert.equal(sparks.visible,true)
assert.equal(sparks.instanceMatrix.version,version+1)
draw(false)
for(const mode of [1,2,3]){
 draw(true,mode)
 draw(true)
 draw(false)
}
split=true
draw(true)
split=false
draw(true)
draw(false)
renderer.shadowMap={...renderer.shadowMap}
draw(true)
camera.layers.mask=3
draw(true)
renderer.shadowMap.type=2
draw(true)
sun.shadow.map=null
draw(true)
draw(false)
console.log('Flash Point bounds, noise, shadow invalidation and spark visibility passed')
