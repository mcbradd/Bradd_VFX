// Undertow | One seekable, 360-exposure shot on the gallery's shared context.
import { createCreature } from './undertow/creature.js?v=27010128'
import { createDiver } from './undertow/diver.js?v=139681304246028'
import { createHabitat } from './undertow/habitat.js?v=27010128'
import { loadNacre, mapCreature } from './undertow/nacre.js?v=27010128'
import { loadDiverGrain, mapDiver } from './undertow/diver-maps.js?v=27010128'
import { mapHabitat } from './undertow/habitat-maps.js?v=27010128'
import { createEffects, loadEffectsHistory } from './undertow/fx-main.js?v=212254305437240'
import { lightEffects } from './undertow/fx-light.js?v=255163535293846'
import { createOcean } from './undertow/ocean.js?v=27010128'
import { createWaterFields } from './undertow/water-fields.js?v=27010128'

async function buildCast(nacre,grain){
  const cast={creature:createCreature(),diver:createDiver(),habitat:createHabitat()}
  const [creature,diver,habitat]=await Promise.all([
    mapCreature(cast.creature,nacre),mapDiver(cast.diver,grain),mapHabitat(cast.habitat)
  ])
  return {cast,bundles:{creature,diver,habitat}}
}

export async function createUndertow(gl){
  // Start all seven requests before synchronous geometry construction.
  const nacre=loadNacre()
  const sea=createWaterFields()
  const grain=loadDiverGrain()
  const history=loadEffectsHistory()
  const inputs=await Promise.allSettled([nacre,sea,grain,history,buildCast(nacre,grain)])
  const [maps,water,,anchors,actors]=inputs.map(input=>input.value)
  const failure=inputs.find(input=>input.status==='rejected')
  if(failure){
    maps?.dispose()
    water?.dispose()
    actors?.bundles.diver.dispose()
    throw failure.reason
  }
  const rig={fx:createEffects(),history:anchors,lightEffects}
  const ocean=await createOcean(gl,actors.cast,actors.bundles,rig,water)
  await ocean.prepare()
  return ocean.draw
}
