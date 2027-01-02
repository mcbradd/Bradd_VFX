import {loadStage,atmosphere} from './base/stage.js?v=27010102'
import {walker,dust} from './base/flats.js?v=70028394608787'
import {loadSuit} from './base/suit.js?v=3'
import {stationHorizon} from './base/desert.js?v=27010101'
import {deposits} from './base/deposits.js?v=224627911874900'
import {brineResponse} from '../../../principles/salt-circuit.mjs?v=143483916336023'
import {brine} from './base/brine.js?v=13199675610449'

export async function createShot(context) {
  const stage=await loadStage(context,'flats',loader=>loadSuit(loader,{url:name=>context.assetURL('data/salt-circuit/station/flats/'+name),signal:context.signal}))
  stationHorizon(stage)
  const contacts=[new stage.T.Vector3(),new stage.T.Vector3()]
  const salt=deposits(stage,contacts),walk=walker(stage,contacts),water=brine(stage),sand=dust(stage),sky=atmosphere(stage)
  const {scene,camera,orbitTarget}=stage
  // The survey is a locked shot. Preserve the tracked middle pose without
  // letting subpixel tracking residuals move the shoreline or its reflection.
  camera.near=.20
  camera.updateProjectionMatrix()
  // Thin cirrus bands follow the atmosphere's world-space view ray.
  const air=scene.children.find(mesh=>mesh.renderOrder===-100).material
  air.fragmentShader=air.fragmentShader.replace('gl_FragColor=vec4(c,1.);',`
    vec2 wind=ray.xy/max(.05,-ray.z);
    float wave=wind.y-.041*wind.x;
    float band=1.-smoothstep(.0008,.004,abs(wave-.141));
    float veil=1.-smoothstep(.001,.004,abs(wave-.132));
    float spread=1.-smoothstep(.001,.023,abs(wave-.139));
    float sweep=1.-smoothstep(.02,.09,abs(wave-.151));
    float horizon=smoothstep(.45,.83,-ray.z);
    float tail=1.-smoothstep(-.58,-.17,wind.x);
    float cloud=clamp((band*.22+veil*.09+spread*.09)*tail+.021*sweep,0.,1.);
    c=mix(c,vec3(.79,.88,.82),cloud*horizon);
    gl_FragColor=vec4(c,1.);`)

  return {scene,camera,orbitTarget,eyeFloor:.68,
    update(pose){
      const tide=brineResponse(pose.time,pose.light??0)
      stage.update({...pose,frame:35})
      walk(pose.frame)
      salt(pose,tide)
      water(pose,tide)
      sand(pose)
      sky(pose)
    },
    render(){stage.renderer.render(scene,camera)},dispose:stage.dispose}
}
