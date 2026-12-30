import {beginMeshes} from './ashfall/mesh-jobs.js?v=64301'
import {stageSpace} from './ashfall/stage-space.js?v=64301'
import {runtime} from './ashfall/runtime.js?v=6408'
import {createPerformer} from './ashfall/performer.js?v=64301'
import {createValley} from './ashfall/valley.js?v=64413'
import {createHatch} from './ashfall/hatch.js?v=64301'
import {createVent} from './ashfall/vent.js?v=64283'
import {createMeteor} from './ashfall/meteor.js?v=64283'

export async function createAshfall(gl,field){
 const api=runtime(gl,field)
 // The loader observes context loss locally. Check the field once at the join.
 const tracking=fetch(new URL('./ashfall/pose.json?v=1',import.meta.url)).then(r=>r.json())
 const meshes=beginMeshes(gl,field)
 const [valley,vent,performer,hatch,meteor]=await Promise.all([
   createValley(api,field),createVent(api),createPerformer(api,tracking),createHatch(api,meshes),createMeteor(api)
 ]).finally(meshes.stop)
 const poses=await tracking
 if(!gl.isTexture(field))throw Error('Context changed while loading Ashfall')
 api.finishLinks()
 return function render(t,x,y,pass,energy,controls){
   const {shot=-1,pitch=0,yaw=0,amount=.65,steering=.5,split=.5,tap}=controls
   // A free-view launch retimes the entire take. The cone can be outside
   // the opening close-up. Let the recoil and final bow finish in sync.
   const manual=shot<0&&tap&&tap.time<=t
   const tick=manual?Math.floor((t-tap.time)*24+1e-6):0
   const frame=shot>=0?Math.min(360,Math.floor(shot*24+1e-6)):
     manual?(111+tick)%361:Math.floor(t*24+1e-6)%361
   const tapAge=manual&&tick<103?tick/24:100
   const dolly=Math.max(0,Math.min(1,(frame-36)/86))
   const pivot=1.59+2.32*dolly*dolly*(3-2*dolly)
   const s={frame,pass,energy,tapAge,flow:amount,wind:steering,split,pivot,
     yaw:yaw+(shot<0?x*.031:0),pitch:Math.min(1.12,Math.max(-.86,pitch+(shot<0?y*.022:0)))}
   stageSpace(s,poses[frame])
   api.begin(s)
   valley(s)
   vent(s)
   performer(s)
   hatch(s,true,performer)
   meteor(s)
   hatch.spray(s)
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE0)
   gl.disable(gl.DEPTH_TEST)
 }
}
