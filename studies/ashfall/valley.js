import {createPlumes} from './plumes.js?v=64521'
import {createCaldera} from './caldera.js?v=64540'
import {createGround} from './ground.js?v=64572'

// There is one set for the shot, interactive playback and diagnostic passes.
export async function createValley(api,field,terrain){
 const landscape=createCaldera(api,field)
 const smoke=createPlumes(api,field)
 const ground=await createGround(api,field,terrain)
 return s=>{
   landscape(s)
   ground(s)
   smoke(s)
 }
}
