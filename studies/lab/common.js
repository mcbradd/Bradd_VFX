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
export async function environment(name,intensity=1,brightness=1,rotation=0){
 const tex=await new HDRLoader().loadAsync('assets/'+name+'.hdr')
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
export async function surface(name,n,color=0xffffff){
 const rust=name==='rusty_metal_02'
 const [map,normalMap,roughnessMap]=await Promise.all(['diff','nor_gl',rust?'rough':'arm'].map(async channel=>{
 const tex=await textures.loadAsync('assets/textures/'+name+'_'+channel+'_1k.jpg')
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(n,n);tex.anisotropy=4;return tex
 }))
 map.colorSpace=T.SRGBColorSpace
 return mat(color,rust?.57:0,1,{map,normalMap,roughnessMap})
}
export function shader(vertexShader,fragmentShader,uniforms,opts={}){
 return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:Object.fromEntries(Object.entries(uniforms).map(([k,value])=>[k,{value}])),...opts})
}
export const finish= '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'

