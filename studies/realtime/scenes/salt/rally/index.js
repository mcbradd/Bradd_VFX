import {panelDeposit, powderResponse} from '../../../../principles/salt-circuit.mjs?v=143483916336023'
import {packedBuffer} from '../../../packed.js'
import {finishes} from './workshop.js?v=27010101'
import {surfaceGrain} from './grain.js?v=1'
import {coat} from './finish.js?v=212748357360679'
import {vehicle} from './vehicle.js?v=27010101'
import {terrain,sky} from './desert.js?v=8'
import {dust} from './dust.js?v=20925392399788'
import {sprayCrust} from './crust.js?v=4'

function sample(rows,frame,extend=false){
 let hi=rows.findIndex(a=>a[0]>=frame)
 if(hi<0)hi=rows.length-1
 if(hi===0&&!extend)return rows[0].slice(1)
 hi=Math.max(hi,1)
 const a=rows[hi-1],b=rows[hi],fraction=(frame-a[0])/(b[0]-a[0])
 const t=extend?fraction:Math.max(0,Math.min(1,fraction))
 return a.slice(1).map((v,i)=>v+(b[i+1]-v)*t)
}

// Least-squares fit of camera.json pursuit [centre, roof, width] over
// normalized edit time. Fit width quadratically so that the dolly eases
// away monotonically, including the six frames after the last measurement.
function pursuitLens(i){
 const u=i/107
 return [658.1466+u*(-27.5783+u*(18.8242-13.9621*u)),
         377.7584+u*(5.1981+u*(-20.4512+14.7517*u)),
         137.278+u*(-32.5451+12.9187*u)]
}

function mineralScatter(T,scene,m,far,clasts,u){
 const measured=clasts.filter(q=>q[0]===far),count=measured.length+180,geom=new T.IcosahedronGeometry(1,1)
 const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.97})
 mat.name='salt crystal'
 const batch=new T.InstancedMesh(geom,mat,count)
 const f=n=>{const v=Math.sin(n*28.014)*12741.716;return v-Math.floor(v)}
 const tmp=new T.Object3D(),color=new T.Color()
 for(let i=0;i<count;i++){
   const q=measured[i],x=q?q[1]:(f(i+4)-.5)*(far?38:25),z=q?q[2]:(f(i+104)-.5)*(far?90:31)
   const size=q?q[3]*(far?.76:.87):.002+Math.pow(f(i+143),16)*.033
   tmp.position.set(x,(far?-.006:.05)-size*.12,z);tmp.scale.set(size,q?Math.min(q[4]*1.15,size):size*.65,size*(.82+.27*f(i+77)))
   tmp.rotation.set(.22*f(i+87),f(i+13)*6,.22*f(i+32));tmp.updateMatrix();batch.setMatrixAt(i,tmp.matrix)
   if(q)color.setRGB(q[5],q[6],q[7],T.SRGBColorSpace);else color.setScalar(.22+.7*f(i+280));batch.setColorAt(i,color)
 }
 batch.name='crystals';scene.add(batch)
 return batch
}

// Linear, high-dynamic-range reflection probe. Model the sky dome,
// sunlit salt and a broken dark ridge so curved trim reads at grazing angles.
function envMap(T,far){
 const w=512,h=256,data=new Uint16Array(w*h*4)
 const sky=far?[.09,.135,.22]:[.105,.245,.34]
 const horizon=far?[.61,.32,.21]:[.74,.82,.86]
 const playa=far?[.29,.25,.24]:[.49,.43,.415]
 const trim=[.16,.104,.088],sun=[3.2,2.7,2.15]
 const azimuth=new Float64Array(w),ridge=new Float64Array(w),glare=new Float64Array(w)
 for(let x=0;x<w;x++){
   const phi=azimuth[x]=((x+.5)/w-.5)*2*Math.PI
   ridge[x]=.033+.016*Math.sin(7*phi)+.012*Math.sin(17*phi)+.006*Math.sin(48*phi)
   glare[x]=Math.cos(phi-(far?-1.5:-2.59))
 }
 for(let y=0;y<h;y++){
   const elevation=((y+.5)/h-.5)*Math.PI
   const haze=Math.exp(-Math.abs(elevation)*3.7),shine=Math.cos(elevation-(far?.08:.71))
   const air=sky.map((v,c)=>v+(horizon[c]-v)*haze)
   const sand=elevation>-.025?trim:playa.map(v=>v*(1+.63*Math.exp(6*elevation)))
   for(let x=0;x<w;x++){
     const index=(y*w+x)*4
     if(elevation>ridge[x]){
       const phi=azimuth[x]
       const cloud=Math.max(0,Math.sin(6*phi+2*elevation)*Math.cos(elevation*9+phi))
       const glint=Math.exp(42*(glare[x]*shine-1))
       for(let c=0;c<3;c++)data[index+c]=T.DataUtils.toHalfFloat(air[c]*(1+.24*cloud)+glint*sun[c])
     }else for(let c=0;c<3;c++)data[index+c]=T.DataUtils.toHalfFloat(sand[c])
     data[index+3]=0x3c00
   }
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 tex.mapping=T.EquirectangularReflectionMapping
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

async function roverDensity(signal){
 if(typeof WebAssembly==='undefined')return null
 try{
   // Pin this build to the matching grid dimensions and exported memory layout.
   const integrity='sha256-o0Fa0ZgBstCOAoJ+4WRHM8sYHdSqHBVB/qO3n+1eveE='
   const response=await fetch(new URL('./density.wasm?v=2',import.meta.url),{signal,integrity})
   if(!response.ok)return null
   const {instance}=await WebAssembly.instantiate(await response.arrayBuffer())
   const api=instance.exports
   if(api.memory && api.mass && api.air && api.deposit && api.pixels && api.pack)return api
 }catch{ /* Offline, aborted, incompatible SIMD or wrong binary. */ }
 return null
}

async function loadRallyMaps({THREE:T,renderer,assetURL,signal}){
 const folder='data/salt-circuit/rally/'
 const assets=['camera.json','storm-ridge.bin','rover-visibility.bin','clasts.json','crust.png','rover-finish.png','emission.json','strata.bin','lacquer.png'].map(async name=>{
   if(name.endsWith('-visibility.bin'))return packedBuffer(assetURL(folder+name),signal)
   const r=await fetch(assetURL(folder+name),{signal});if(!r.ok)throw Error('Rally '+name+' '+r.status)
   return name.endsWith('json')?r.json():name.endsWith('.png')?createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}):r.arrayBuffer()
 })
 const [data,storm,visibility,clasts,crustImage,pigmentImage,emission,strata,lacquerImage]=await Promise.all(assets)
 const tex=new T.DataTexture(new Uint8Array(storm),1280,362,T.RGFormat,T.UnsignedByteType)
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true;tex.unpackAlignment=1
 const vol=new T.Data3DTexture(new Uint8Array(visibility),79,60,137)
 vol.format=T.RGFormat;vol.type=T.UnsignedByteType;vol.minFilter=vol.magFilter=T.LinearFilter;vol.unpackAlignment=1;vol.needsUpdate=true
 const crust=new T.Texture(crustImage);crust.wrapS=crust.wrapT=T.RepeatWrapping
 crust.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());crust.needsUpdate=true
 const pigment=new T.Texture(pigmentImage);pigment.flipY=false
 pigment.minFilter=pigment.magFilter=T.LinearFilter;pigment.generateMipmaps=false;pigment.needsUpdate=true
 const lacquer=new T.Texture(lacquerImage)
 lacquer.wrapS=lacquer.wrapT=T.RepeatWrapping
 lacquer.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
 lacquer.needsUpdate=true
 const grain=surfaceGrain(T)
 return {
   data,clasts,emission,strata,tex,vol,crust,pigment,lacquer,grain,
   dispose(){
     for(const map of [tex,vol,crust,pigment,lacquer,grain])map.dispose()
     for(const image of [crustImage,pigmentImage,lacquerImage])image.close()
   }
 }
}

// The film releases both cuts together. Standalone shot callers own their
// own maps. Keep animation state, depth, shadow, uniforms and lighting local.
export async function createRally(context,far){
 const {THREE:T,renderer,signal,rally}=context
 const kernel=far?null:roverDensity(signal)
 const maps=await (rally?(rally.maps??=loadRallyMaps(context)):loadRallyMaps(context))
 const {data,clasts,strata,tex,vol,crust,pigment,lacquer,grain}=maps
 const emission={...maps.emission}
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,16/9,.085,3500)
 const orbitTarget=new T.Vector3(),up=new T.Vector3(0,1,0)
 const target=new T.WebGLRenderTarget(768,768,{depthTexture:new T.DepthTexture(768,768)})
 const ortho=new T.OrthographicCamera(-4.7,4.7,4.7,-4.7,.1,26)
 ortho.layers.set(1)
 const depth=new T.MeshBasicMaterial({color:0,side:T.DoubleSide})
 const uniforms={inverseLens:{value:camera.projectionMatrixInverse},directed:{value:new T.Vector3()},intensity:{value:1},cloudDepth:{value:tex},lightAngle:{value:0},phase:{value:0},chase:{value:far?1:0},mode:{value:0},
  shadowMatrix:{value:new T.Matrix4()},tireShadow:{value:target.depthTexture}}
 uniforms.visibilityField={value:vol};uniforms.toRig={value:new T.Matrix4()}
 uniforms.crust={value:crust}
 uniforms.coatCorrection={value:pigment}
 uniforms.lacquer={value:lacquer}
 uniforms.surfaceGrain={value:grain}
 uniforms.panelSalt={value:0}
 uniforms.fineRelease={value:1}
 const m=finishes(T)
 for(const finish of [m.enamel,m.edge,m.fold]){
   finish.clearcoat=.48
   finish.clearcoatRoughness=.19
 }
 coat(T,m,uniforms,far)
 m.tailLamp=new T.MeshPhysicalMaterial({color:0x9a0911,emissive:0xff1406,
   emissiveIntensity:far?.76:.27,roughness:.19,clearcoat:.95,clearcoatRoughness:.12})
 // One production rig for both cameras, including axle spacing and tire radii.
 const rig=vehicle(T,m,data.base,rally)
 scene.add(rig.root)
 const items=[]
 rig.root.traverse(o=>{if(o.isMesh){o.layers.enable(1);items.push([o,o.material])}})
 const min=mineralScatter(T,scene,m,far,clasts,uniforms);items.push([min,min.material])
 const diagnostic=new Map()
 const clay=new T.MeshStandardMaterial({color:0xb5b0a7,roughness:.83,side:T.DoubleSide})
 const wire=new T.MeshBasicMaterial({color:0x95c9ba,wireframe:true})
 const effects=new T.MeshBasicMaterial({color:0x030303,side:T.DoubleSide})
 function id(mat){
  if(!diagnostic.has(mat)){
   const index=Object.values(m).indexOf(mat)+1
   const color=new T.Color().setHSL((index*.141+.07)%1,.65,.48)
   diagnostic.set(mat,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
  }
  return diagnostic.get(mat)
 }
 const light=new T.DirectionalLight(0xfff4e5,far?2.86:2.72)
 const fill=new T.HemisphereLight(far?0xd1d5ea:0xdcf2ff,far?0xa8978d:0xd9b7a4,far?1.68:1.19)
 scene.add(light,light.target,fill)
 scene.environment=envMap(T,far);scene.environmentIntensity=far?.72:.77
 terrain(T,scene,far,data,uniforms,new Uint8Array(strata));sky(T,scene,uniforms)
 // The reference ground moves about 1.5 times as far in the centre
 // foreground over three frames. Keep the lens move relative to the rig.
 if(far)emission.speed*=1.5
 function track(t){
  // Local +Z is the nose. Film the departing rover from behind.
  if(far)return {x:0,z:-t*emission.speed,yaw:Math.PI}
  const v=sample(data.road,253+t*24,true)
  return {x:v[0],z:v[1],yaw:v[2]}
 }
 const powder=dust(T,scene,far,uniforms,track,rig.W,rig.L,emission,kernel)
 const crustSpray=far?sprayCrust(T,scene,uniforms,data,emission):null
 const depthPass=new T.WebGLRenderTarget(768,432,{depthTexture:new T.DepthTexture(768,432)})
 const viewport=new T.Vector2()
 scene.traverse(o=>{if(o.isMesh&&(o.layers.test(ortho.layers)||o.name==='Cut salt crust'||o.name==='Evaporite floor'||o.name==='crystals'))o.layers.enable(2)})
 const depthView=new T.Matrix4(),depthLens=new T.Matrix4()
 let passName,shadowDirty=true,lastFrame,lastLight,powderFrame,depthFrame
 function update({frame,localFrame,light:angle=0,pass='final',intensity,continuous}){
   const cut=far?339:253,n=localFrame??(frame-cut)
   // Only the close-up stills retain the held frames in the source print.
   const i=!far&&!continuous&&n%3===1?n-1:n,t=i/24,edit=cut+i,pos=track(t)
   const moving=edit!==lastFrame
   rig.root.position.set(pos.x,far?-.046:0,pos.z);rig.root.rotation.y=pos.yaw
   // Only the root is needed here. The renderer propagates the new pose to children.
   rig.root.updateWorldMatrix(true,false);uniforms.toRig.value.copy(rig.root.matrixWorld).invert()
   const bounce=(far?0:-.016)+.007*Math.sin(t*12.8+.5)+.005*Math.sin(t*20.4)
   // Positive angular motion around local X cancels forward travel at the tread.
   if(moving)rig.update(t,far?-pos.z:pos.z,far?0:.055*Math.sin(t*1.6+.6),bounce)
   orbitTarget.set(pos.x,far?.92:1.1,pos.z)
   if(far){
     const [x,top,w]=pursuitLens(i)
     const f=1000,dist=f*3.06/w+rig.L
     // Frame the taller shared cab between the tracked roof and tire contacts.
     const H=2.25+(top-362)*dist/f
     const cx=-(x-595)*dist/f
     camera.position.set(cx,H,pos.z+dist)
     camera.lookAt(cx+.039,H+.002,pos.z+dist-1)
     camera.fov=T.MathUtils.radToDeg(2*Math.atan(360/f))
   }else{
     const [azimuth,d,shift,H,pitch,f]=sample(data.poses,edit)
     // Track the door and both near hub centres through the push-in.
     const reach=T.MathUtils.smoothstep(i,47,75)
     const a=azimuth-.0028*reach,side=shift-.011+.017*reach
     const tilt=pitch+.00021-.00056*reach
     const D=d+.020-.016*reach
     const s=Math.sin(a),c=Math.cos(a),v=new T.Vector3(-s*D+c*side,H+.011*T.MathUtils.smoothstep(i,70,85),c*D+s*side)
     camera.position.copy(v.applyAxisAngle(up,pos.yaw)).add(rig.root.position)
     const dir=new T.Vector3(s*Math.cos(tilt),-Math.sin(tilt),-c*Math.cos(tilt)).applyAxisAngle(up,pos.yaw)
     camera.lookAt(dir.add(camera.position));camera.fov=T.MathUtils.radToDeg(2*Math.atan(360/f))
   }
   uniforms.directed.value.copy(camera.position)
   camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
   const dir=far?new T.Vector3(2.1,4.35,-4.9):new T.Vector3(-4.2,7.0,-2.6)
   dir.applyAxisAngle(up,angle)
   light.position.copy(orbitTarget).add(dir);light.target.position.copy(orbitTarget)
   ortho.position.copy(orbitTarget).add(dir.normalize().multiplyScalar(12))
   ortho.lookAt(orbitTarget);ortho.updateMatrixWorld(true)
   uniforms.shadowMatrix.value.multiplyMatrices(ortho.projectionMatrix,ortho.matrixWorldInverse)
   uniforms.phase.value=t;uniforms.lightAngle.value=angle
   uniforms.intensity.value=intensity
   // Retain a short history of thrown powder on the rocker. The review
   // slider scales its visibility without changing the physical history.
   uniforms.panelSalt.value=far?0:panelDeposit(t,track)*Math.min(1,intensity)
   uniforms.fineRelease.value=far?1:powderResponse(pos.z).release
   if(intensity>0&&edit!==powderFrame){powder.update(t);powderFrame=edit}
   crustSpray?.update(t,{pass})
   if(pass!==passName){
     uniforms.mode.value=['final','clay','mesh','ids','effects'].indexOf(pass)
     for(const [o,mat] of items)o.material=({final:mat,clay,mesh:wire,ids:id(mat),effects})[pass]||mat
     passName=pass
   }
   shadowDirty=shadowDirty||moving||angle!==lastLight
   lastLight=angle;lastFrame=edit
 }
 function render(){
   if(shadowDirty){
     const old=renderer.getRenderTarget(),auto=renderer.autoClear,oldOverride=scene.overrideMaterial
     scene.overrideMaterial=depth;renderer.autoClear=true;renderer.setRenderTarget(target);renderer.clear()
     renderer.render(scene,ortho);renderer.setRenderTarget(old);scene.overrideMaterial=oldOverride;renderer.autoClear=auto;shadowDirty=false
   }
   powder.visibility()
   // Layer 2 is the solid rig, mineral and terrain only. Its override
   // material is invariant across passes and light or intensity changes.
   if(uniforms.intensity.value>0||(!far&&passName==='final')){
     uniforms.viewDepth.value=depthPass.depthTexture;camera.getWorldDirection(uniforms.cameraDir.value)
     renderer.getDrawingBufferSize(viewport);uniforms.viewSize.value.copy(viewport)
     if(depthFrame!==lastFrame||!depthLens.equals(camera.projectionMatrix)||!depthView.equals(camera.matrixWorldInverse)){
       const previous=renderer.getRenderTarget(),saved=scene.overrideMaterial,mask=camera.layers.mask
       camera.layers.set(2);scene.overrideMaterial=depth
       try{
         renderer.setRenderTarget(depthPass);renderer.clear();renderer.render(scene,camera)
         depthFrame=lastFrame;depthLens.copy(camera.projectionMatrix);depthView.copy(camera.matrixWorldInverse)
       }finally{renderer.setRenderTarget(previous);camera.layers.mask=mask;scene.overrideMaterial=saved}
     }
   }
   renderer.render(scene,camera)
 }
 function dispose(){
  const geometry=new Set(),materials=new Set([...Object.values(m),clay,wire,effects,...diagnostic.values(),depth])
  scene.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)materials.add(o.material)})
  // Film teardown releases the two cuts together. Direct shot callers own their rig.
  for(const g of geometry)if(!rally?.disposed.has(g)){g.dispose();rally?.disposed.add(g)}
  for(const a of materials)a.dispose()
  scene.environment.dispose();uniforms.axlePath.value.dispose()
  target.dispose();depthPass.dispose();powder.dispose()
  if(!rally?.disposed.has(maps)){maps.dispose();rally?.disposed.add(maps)}
 }
 return {scene,camera,orbitTarget,eyeFloor:far?.74:.50,wheels:rig.wheels,depthPass,update,render,dispose}
}
