import {createPlumes} from './plumes.js?v=1'
import {createCaldera} from './caldera.js?v=1'
import {createGround} from './ground.js?v=2'

// There is one set for the shot, interactive playback and diagnostic passes.
export function createValley(api,field){
 const landscape=createCaldera(api,field)
 const smoke=createPlumes(api,field)
 const ground=createGround(api,field)
 return s=>{
   landscape(s)
   ground(s)
   smoke(s)
 }
}
