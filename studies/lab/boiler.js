import {T,put,scene,environment} from './common.js'
import {prepareAtmosphere} from './boiler-fx.js?v=prime7'
import {optics} from './boiler-post.js?v=pressure9m'
import {direction} from './boiler-camera.js?v=prime7'
import {metals,ease} from './boiler-metal.js?v=pressure9m'
import {instruments} from './boiler-dials.js?v=pressure9m'
import {foundry} from './boiler-room.js?v=pressure9m'
import {vessel} from './boiler-vessel.js?v=pressure9m'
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

export async function build(renderer){
 const {mist,ready}=prepareAtmosphere()
 const assets=Promise.all([metals(),score(),ready,
  environment('industrial_workshop_foundry',.212,.08,1.47)])
 const post=optics(mist)
 const programs=linear(renderer,()=>Promise.all([mist.warm(renderer),post.warmOptics(renderer)]))
 // Observe rejection immediately while the room is still loading.
 programs.catch(()=>{})
 const [m,cue]=await assets
 const lens=direction(mist,post)
 const dials=instruments({...m,cool:m.bankIron}),hall=foundry(m),boiler=vessel(m)
 const lamp=(x,y,z,color,power,range)=>put(new T.PointLight(color,power,range),x,y,z,scene)
 const left=lamp(-2.2,3.29,1.2,0xffd29b,3.4,3.7)
 lamp(1.21,4.98,-3.31,0xffd299,1.3,4.55)
 const hearth=lamp(0,1.12,2.38,0xff8e36,0,5.7)
 const bank=lamp(-.31,2.58,5.81,0xe3eef2,.65,3.3)
 // Light returned from the advancing flame onto the near post and slab.
 const returnFlash=lamp(3.11,2.38,4.56,0xffb761,0,5.4)
 const flash=lamp(1.733,1.448,-1.972,0xff8729,0,12)
 // The key, room and shadow casters are stationary before the shell moves.
 // Keep the cache local to this view. Orbit can hide a whole wall.
 let restShadow=false,inspection=false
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
   hall.practical.color.setRGB(10.3*practical,6.07*practical,2.97*practical)
   const frame=boiler.update(t,heat,blast,strain)
   hearth.position.set(0,1.12,2.41+.37*puff).applyMatrix4(frame)
   state.fireCentre=hearth.position
   state.crossings=boiler.crossings
   hearth.intensity=heat*(.34+.19*puff+crack*.86)*(1-.78*ease(0,.18,blast))
   returnFlash.intensity=variant===1?0:gain*90.13*pulse*ease(.009,.076,blast)
   flash.intensity=variant===1?0:gain*(crack*3.5+strain*3.2+250.0*pulse)
   m.update(state)
   lens.update(state)
   dials.update(t,air,low)
   mist.update(state)
  },
  render(renderer,camera,mode){
   dials.covers(mode)
   const canReuse=boiler.staticShadow&&mode===0&&!inspection
   renderer.shadowMap.autoUpdate=false
   renderer.shadowMap.needsUpdate=mode!==3&&!(canReuse&&restShadow)
   lens.render(renderer,camera,mode)
   restShadow=canReuse
  },
  before(renderer,camera,yaw,pitch,zoom){
   inspection=yaw!==0||pitch!==0||zoom!==1
   lens.before(renderer,camera,yaw,pitch,zoom)
   hall.cutaway(camera);dials.cutaway(camera)
  }
 }
}
