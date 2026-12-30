import {T,put,scene} from './common.js'
import {atmosphere} from './boiler-fx.js?v=8'
import {direction} from './boiler-camera.js?v=8'
import {metals,ease} from './boiler-metal.js?v=8'
import {instruments} from './boiler-dials.js?v=8'
import {foundry} from './boiler-room.js?v=8'
import {vessel} from './boiler-vessel.js?v=8'
import {score} from './boiler-cues.js?v=8'

export async function build(){
 const [m,mist,cue]=await Promise.all([metals(),atmosphere(),score()])
 const lens=await direction(mist)
 const dials=instruments(m),hall=foundry(m),boiler=vessel(m)
 const lamp=(x,y,z,color,power,range)=>put(new T.PointLight(color,power,range),x,y,z,scene)
 const left=lamp(-2.39,3.48,1.80,0xffd29b,3.4,3.7)
 lamp(1.28,4.77,-3.31,0xffcb90,4.6,4.7)
 const hearth=lamp(0,1.12,2.38,0xff8e36,0,5.7)
 const bank=lamp(-.31,2.58,5.81,0xffead1,.65,3.3)
 const flash=lamp(1.82,1.35,-1.94,0xff8729,0,12)
 return {...lens,
  update(t,gain,variant){
   const state=cue(t,gain,variant)
   const {blast,heat,pulse,puff,low,air,crack,strain}=state
   const practical=.15+.85*ease(1.29,2.31,t)
   left.intensity=4.2*practical
   bank.intensity=(.58+.07*low)*(1-.61*ease(.91,3.31,t))
   hall.practical.color.setRGB(6*practical,3.57*practical,1.63*practical)
   hearth.position.z=2.41+.37*puff
   hearth.intensity=heat*(2.43+1.9*puff+crack*2.4)*(1-.78*ease(0,.18,blast))
   flash.intensity=variant===1?0:gain*(crack*3.5+strain*3.2+386*pulse)
   m.update(state)
   lens.update(state)
   dials.update(t,air,low)
   boiler.update(t,heat,blast,strain)
   mist.update(state)
  },
  before(renderer,camera,yaw,pitch,zoom){
   lens.before(renderer,camera,yaw,pitch,zoom)
   hall.cutaway(camera);dials.cutaway(camera)
  }
 }
}
