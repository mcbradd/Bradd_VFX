import {T,put,scene} from './common.js'
import {atmosphere} from './boiler-fx.js?v=7'
import {direction} from './boiler-camera.js?v=7'
import {metals,ease} from './boiler-metal.js?v=7'
import {instruments} from './boiler-dials.js?v=7'
import {foundry} from './boiler-room.js?v=7'
import {vessel} from './boiler-vessel.js?v=7'

export async function build(){
 const [m,mist]=await Promise.all([metals(),atmosphere()])
 const lens=await direction(mist)
 const dials=instruments(m),hall=foundry(m),boiler=vessel(m)
 const lamp=(x,y,z,color,power,range)=>put(new T.PointLight(color,power,range),x,y,z,scene)
 const left=lamp(-2.39,3.48,1.80,0xffd29b,3.4,3.7)
 lamp(1.28,4.77,-3.31,0xffcb90,4.6,4.7)
 const hearth=lamp(0,1.12,2.38,0xff851d,0,5)
 const flash=lamp(1.82,1.35,-1.94,0xff8729,0,12)
 return {...lens,
  update(t,gain,variant){
   const blast=variant===0||variant===3?t-13.83:-1
   const heat=variant===1?0:gain*(.32+.68*ease(1,3.6,t))*(1+.11*Math.sin(t*33)+.08*Math.cos(t*23))
   const practical=.003+.997*ease(1.29,2.31,t)
   left.intensity=3.4*practical
   hall.practical.color.setRGB(6*practical,3.57*practical,1.63*practical)
   hearth.intensity=heat*(2.5+ease(10,13.79,t)*1.8)
   const pulse=ease(0,.052,blast)*Math.exp(-1.93*Math.max(0,blast-.10))
   flash.intensity=(variant===1?0:gain)*(ease(10,13.8,t)*3.2+470*pulse)
   lens.update(t,gain,variant)
   dials.update(t)
   boiler.update(t,heat,blast)
   mist.update(t,gain,variant,blast,heat)
  },
  before(renderer,camera,yaw,pitch,zoom){
   lens.before(renderer,camera,yaw,pitch,zoom)
   hall.cutaway(camera);dials.cutaway(camera)
  }
 }
}
