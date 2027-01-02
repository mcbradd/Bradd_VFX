import {createPlumes} from './plumes.js?v=27010139'
import {createCaldera} from './caldera.js?v=27010139'
import {createGround} from './ground.js?v=3276101225989'

// There is one set for the shot, interactive playback and diagnostic passes.
export async function createValley(api,field,terrain){
 const landscape=createCaldera(api,field)
 const smoke=createPlumes(api,field)
 const ground=await createGround(api,field,terrain)
 function render(s){
   landscape(s)
   ground(s)
   smoke(s)
 }
 render.survey=s=>ground(s,true)
 return render
}
