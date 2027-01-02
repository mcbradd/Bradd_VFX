import {T,put,scene,environment} from './common.js'
import {floorWake,valveFilm,valveReturn} from '../principles/smoke.mjs?v=202382168195694'
import {prepareAtmosphere} from './boiler-fx.js?v=247332825596079'
import {optics} from './boiler-post.js?v=pressure10n'
import {direction} from './boiler-camera.js?v=27010101'
import {metals,ease} from './boiler-metal.js?v=144363431044728'
import {instruments} from './boiler-dials.js?v=168095793761679'
import {foundry} from './boiler-room.js?v=5896782054963'
import {vessel} from './boiler-vessel.js?v=179198263892952'
import {score} from './boiler-cues.js?v=8'

// Three submits the links synchronously, then polls completion. Restore
// the previous target immediately, even while the data is still in flight.
async function linear(renderer,submit){
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const previous=renderer.getRenderTarget()
 try{
  renderer.setRenderTarget(target)
  return submit()
 }finally{
  renderer.setRenderTarget(previous)
  target.dispose()
 }
}

// At most surfaces only two or three of the practicals can contribute.
// The standard finishes are single sided at each shaded fragment.
// Skip their BRDF for dark, out-of-range and back-facing light sources.
function limitLighting(){
 const lights=T.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,',
  'if(directLight.visible && dot(geometryNormal,directLight.direction)>0.) RE_Direct( directLight,')
 const prepared=new Set()
 scene.traverse(o=>{
  const m=o.material
  if(!m?.isMeshStandardMaterial||m.isMeshPhysicalMaterial||prepared.has(m))return
  prepared.add(m)
  const compile=m.onBeforeCompile,cacheKey=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>cacheKey+'.pressure'
  m.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer)
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lights)
  }
 })
}

export function prepare(){
 const {mist,ready}=prepareAtmosphere()
 const m=metals()
 const assets=Promise.all([score(),m.ready,ready,
  environment('industrial_workshop_foundry',.212,.08,1.47)])
 // The preview may outlive a failed renderer before build can await these.
 assets.catch(()=>{})
 return {m,mist,assets}
}

export async function build(renderer,{m,mist,assets}=prepare()){
 const post=optics(mist)
 const programs=linear(renderer,()=>Promise.all([mist.warm(renderer),post.warmOptics(renderer)]))
 // Observe rejection immediately while the room is still loading.
 programs.catch(()=>{})
 // Geometry uses configured texture handles while their images decode.
 const dials=instruments({...m,cool:m.bankIron}),hall=foundry(m),boiler=vessel(m)
 const [cue]=await assets
 // Direction sets the background after environment() installs the HDR.
 const lens=direction(mist,post)
 const lamp=(x,y,z,color,power,range)=>put(new T.PointLight(color,power,range),x,y,z,scene)
 const left=lamp(-2.068,3.135,1.398,0xffd29b,3.4,3.7)
 lamp(1.051,4.92,-3.50,0xffd299,1.3,4.55)
 const hearth=lamp(0,1.12,2.38,0xff8e36,0,5.7)
 const bank=lamp(-.31,2.58,5.81,0xe3eef2,.65,3.3)
 // Light returned from the advancing flame onto the near post and slab.
 const returnFlash=lamp(3.11,2.38,4.56,0xffb761,0,5.4)
 const flash=lamp(1.733,1.448,-1.972,0xff8729,0,12)
 // Give the depth test solid occluders before shading the enclosure.
 scene.traverse(o=>{
  if(!o.isMesh||o.material.transparent)return
  if(o.material===m.wall)o.renderOrder=4
  else if(o.material===m.stone)o.renderOrder=3
  else if(o.material===m.graphite)o.renderOrder=2
 })
 limitLighting()
 // The directional light is fixed. Keep one Final shadow while its
 // caster pose, cutaways and renderer context remain identical.
 const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)
 let cachedMap,lastPose,lastGain,lastVariant,lastCutaway,target,layerMask,filter
 return {...lens,
  async warm(camera){
   // The room needs its real HDR environment for the material cache keys.
   await Promise.all([programs,linear(renderer,()=>renderer.compileAsync(scene,camera))])
  },
  update(t,gain,variant){
   const state=cue(t,gain,variant)
   const {blast,heat,pulse,puff,low,air,crack,strain}=state
   const practical=.034+.966*ease(1.47,2.53,t)
   left.intensity=(5.6+3.2945*(1-ease(3.68,5.66,t)))*practical
   bank.intensity=(.57+.082*low)*(1-.62*ease(.91,3.31,t))
   hall.practical.color.setRGB(24.9*practical,14.48*practical,8.53*practical)
   const frame=boiler.update(t,heat,blast,strain)
   hearth.position.set(0,1.12,2.41+.37*puff).applyMatrix4(frame)
   // Before the first sway only non-casting needles and lights animate.
   const pose=boiler.staticShadow?-1:t
   if(pose!==lastPose||gain!==lastGain||variant!==lastVariant)cachedMap=null
   lastPose=pose;lastGain=gain;lastVariant=variant
   state.fireCentre=hearth.position
   state.crossings=boiler.crossings
   state.wake=floorWake(boiler.impacts[0],state)
   state.secondWake=floorWake(boiler.impacts[1],state)
   state.valveFilm=valveFilm(t,gain,variant)
   state.valveReturn=valveReturn(state.valveFilm,heat)
   hearth.intensity=heat*(.34+.19*puff+crack*.86)*(1-.78*ease(0,.18,blast))
   returnFlash.intensity=variant===1?0:gain*75.3*pulse*ease(.009,.076,blast)
   flash.intensity=variant===1?0:gain*(crack*3.5+strain*3.2+250*pulse)
   m.update(state)
   lens.update(state)
   dials.update(t,air,low)
   mist.update(state)
  },
  render(renderer,camera,mode){
   dials.covers(mode)
   const map=renderer.shadowMap,shadow=sun.shadow
   const finalView=mode===0&&!renderer.getScissorTest()&&map.enabled
   const reuse=finalView&&cachedMap===map&&!map.needsUpdate&&!shadow.needsUpdate&&
    target===shadow.map&&target.width===shadow.mapSize.x&&target.height===shadow.mapSize.y&&
    camera.layers.mask===layerMask&&filter===map.type
   // A failed draw or a Split half must not publish a cache entry.
   cachedMap=null
   renderer.shadowMap.autoUpdate=false
   const unlitWire=mode===2&&scene.overrideMaterial?.isMeshBasicMaterial&&scene.overrideMaterial.wireframe
   renderer.shadowMap.needsUpdate=mode!==3&&!unlitWire&&!reuse
   lens.render(renderer,camera,mode)
   if(finalView&&shadow.map&&!map.needsUpdate&&!shadow.needsUpdate){
    cachedMap=map;target=shadow.map;layerMask=camera.layers.mask;filter=map.type
   }
  },
  before(renderer,camera,yaw,pitch,zoom){
   lens.before(renderer,camera,yaw,pitch,zoom)
   const cutaway=2*hall.cutaway(camera)+Number(dials.cutaway(camera))
   if(cutaway!==lastCutaway)cachedMap=null
   lastCutaway=cutaway
  }
 }
}
