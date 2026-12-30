import {T,put,scene,environment} from './common.js'
import {atmosphere} from './boiler-fx.js?v=pressure8r'
import {direction} from './boiler-camera.js?v=pressure8r'
import {metals,ease} from './boiler-metal.js?v=pressure8r'
import {instruments} from './boiler-dials.js?v=pressure8r'
import {foundry} from './boiler-room.js?v=pressure8r'
import {vessel} from './boiler-vessel.js?v=pressure8r'
import {score} from './boiler-cues.js?v=8'

export async function build(renderer){
 const [m,mist,cue]=await Promise.all([metals(),atmosphere(),score(),
  environment('industrial_workshop_foundry',.212,.08,1.47)])
 const lens=direction(mist)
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
   // Warm *all* finishes, including the hidden torn casting, while the
   // film still covers the canvas. Match the offscreen linear render pass.
   const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
   const previous=renderer.getRenderTarget()
   try{
    renderer.setRenderTarget(target)
    // Submit the expensive volume and lens programs before waiting on
    // the room. All three shade into linear targets except the final resolve.
    const gas=mist.warm(renderer)
    const glass=lens.warmOptics(renderer)
    await Promise.all([gas,glass,renderer.compileAsync(scene,camera)])
   }finally{
    renderer.setRenderTarget(previous)
    target.dispose()
   }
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
