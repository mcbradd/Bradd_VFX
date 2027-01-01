import * as T from '../realtime/vendor/three.module.js'
import { HDRLoader } from './vendor/HDRLoader.js'
export {T}
export const V=(...a)=>new T.Vector3(...a), pi=Math.PI, tau=2*pi
let seed=4213
export function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
export const scene=new T.Scene(), fx=new T.Group(), world=new T.Group()
scene.add(world,fx)
export const mat=(color,metalness=0,roughness=.6,props={})=>new T.MeshStandardMaterial({color,roughness,metalness,...props})
export function put(obj,x=0,y=0,z=0,parent=world){parent.add(obj);obj.position.set(x,y,z);return obj}
export function mesh(g,m,...a){const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;return put(o,...a)}
export const box=(w,h,d,m,...a)=>mesh(new T.BoxGeometry(w,h,d),m,...a)
export const cyl=(r,h,m,...a)=>mesh(new T.CylinderGeometry(r,r,h,48),m,...a)
export const ring=(r,t,m,...a)=>mesh(new T.TorusGeometry(r,t,10,56),m,...a)
export function rod(a,b,r,m,parent=world){
 const d=b.clone().sub(a),o=cyl(r,d.length(),m,...a.clone().lerp(b,.5).toArray(),parent)
 o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o
}
export function key(color,intensity,position,area=7){
 const sun=put(new T.DirectionalLight(color,intensity),...position,scene)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-area,right:area,top:area,bottom:-area,near:.1,far:60})
 sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.008;sun.shadow.bias=-.00015
 return sun
}
const textures=new T.TextureLoader()
let loader
const digests={
 industrial_workshop_foundry:'2b2eeb970d19a57c88088deb93c8448f2fa276db6bfb1bb8c218815212978e21',
 coastal_rocks:'4803ec6064bf0ae18647e0fbf4c07429053b5b42d5f9f7e7706c167c0d66559c',
 'boiler-flow':'0df7e369a048b4d84fc23cb7827d15eabc43f46613fc3dbf52a5386c7fda3454'
}
// The packed files are optional. Only hand the renderer verified full-size data.
export async function unpackLighting(name){
 const expected=digests[name]
 if(!expected||!globalThis.crypto?.subtle||!globalThis.DecompressionStream)return null
 const controller=new AbortController()
 const deadline=setTimeout(()=>controller.abort(),12000)
 try{
  const url=new URL('./assets/'+name+'.delta.gz?v='+expected.slice(0,12),import.meta.url)
  const response=await fetch(url,{signal:controller.signal})
  if(!response.ok||!response.body)return null
  const flow=name==='boiler-flow',pixels=flow?64**3:1024*512
  const bytes=new Uint8Array(pixels*4)
  const reader=response.body.pipeThrough(new DecompressionStream('gzip')).getReader()
  let offset=0
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   bytes.set(value,offset)
   offset+=value.length
  }
  if(offset!==bytes.length)return null
  let out=bytes
  if(flow){
   // One row of 64 RGBA texels. Differences wrap modulo 256.
   for(let i=256;i<bytes.length;i++)bytes[i]+=bytes[i-256]
  }else{
   // Preserve HDRLoader's exact RGBE to half-float conversion.
   const header=new TextEncoder().encode('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 512 +X 1024\n')
   out=new Uint8Array(header.length+bytes.length)
   out.set(header)
   let r=0,g=0,b=0,e=0
   for(let i=0,j=header.length;i<pixels;i++,j+=4){
    if(!(i%1024))r=g=b=e=0
    r+=bytes[i];g+=bytes[i+pixels];b+=bytes[i+2*pixels];e+=bytes[i+3*pixels]
    out[j]=r+g;out[j+1]=g;out[j+2]=b+g;out[j+3]=e
   }
  }
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',out))
  return Array.from(hash,x=>x.toString(16).padStart(2,'0')).join('')===expected?out:null
 }catch{return null}
 finally{clearTimeout(deadline);controller.abort()}
}
export async function environment(name,intensity=1,brightness=1,rotation=0){
 const loader=new HDRLoader()
 const data=await unpackLighting(name)
 const tex=data?loader.createDataTexture(data.buffer):await loader.loadAsync('assets/'+name+'.hdr')
 tex.mapping=T.EquirectangularReflectionMapping
 scene.background=scene.environment=tex
 scene.environmentIntensity=intensity;scene.backgroundIntensity=brightness
 scene.backgroundRotation.y=scene.environmentRotation.y=rotation
 return tex
}
export async function model(name){
 loader??=import('./vendor/GLTFLoader.js').then(({GLTFLoader})=>new GLTFLoader())
 const {scene:g}=await (await loader).loadAsync('assets/'+name+'.gltf')
 g.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true})
 return g
}
export function prop(group,size,x,y,z,angle=0,parent=world){
 const obj=group.clone(),bounds=new T.Box3().setFromObject(obj)
 const s=size/Math.max(...bounds.getSize(V()).toArray())
 const pivot=put(new T.Group(),x,y,z,parent)
 pivot.rotation.y=angle;pivot.scale.setScalar(s);pivot.add(obj)
 const center=bounds.getCenter(V());center.y=bounds.min.y
 obj.position.sub(center)
 return pivot
}
// Construction can use the final texture objects while their images decode.
// Consumers await ready before the first draw, including any failed request.
export function prepareSurface(name,n,color=0xffffff){
 const rust=name==='rusty_metal_02',maps=[]
 const ready=Promise.all(['diff','nor_gl',rust?'rough':'arm'].map(channel=>new Promise((resolve,reject)=>{
  const tex=textures.load('assets/textures/'+name+'_'+channel+'_1k.jpg',resolve,undefined,reject)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(n,n)
  tex.anisotropy=4
  if(channel==='diff')tex.colorSpace=T.SRGBColorSpace
  maps.push(tex)
 })))
 const [map,normalMap,roughnessMap]=maps
 return {material:mat(color,rust?.57:0,1,{map,normalMap,roughnessMap}),ready}
}
export async function surface(...args){
 const {material,ready}=prepareSurface(...args)
 await ready
 return material
}
export function shader(vertexShader,fragmentShader,uniforms,opts={}){
 return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,value])=>[k,{value}])),...opts})
}
export const finish= '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'

