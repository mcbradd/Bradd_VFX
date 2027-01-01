// Undertow | One seekable, 360-exposure shot on the gallery's shared context.
import { createCreature } from './undertow/creature.js?v=4391753383564294'
import { createDiver } from './undertow/diver.js?v=4391753383564294'
import { createHabitat } from './undertow/habitat.js?v=4391753383564294'
import { mapCreature } from './undertow/nacre.js?v=4391753383564294'
import { mapDiver } from './undertow/diver-maps.js?v=4391753383564294'
import { mapHabitat } from './undertow/habitat-maps.js?v=4391753383564294'
import { createEffects, loadEffectsHistory } from './undertow/fx-main.js?v=4391753383564294'
import { lightEffects } from './undertow/fx-light.js?v=4391753383564294'
import { createOcean } from './undertow/ocean.js?v=4391753383564294'

export async function createUndertow(gl){
  const packets=loadEffectsHistory()
  const cast={creature:createCreature(),diver:createDiver(),habitat:createHabitat()}
  const [creature,diver,habitat,history]=await Promise.all([
    mapCreature(cast.creature),mapDiver(cast.diver),mapHabitat(cast.habitat),packets
  ])
  const rig={fx:createEffects(),history,lightEffects}
  const ocean=await createOcean(gl,cast,{creature,diver,habitat},rig)
  await ocean.prepare()
  return ocean.draw
}
