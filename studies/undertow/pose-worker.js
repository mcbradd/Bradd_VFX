import {poseBuffer} from './pose-stream.js?v=4391753383564902'

let actor,pose
self.onmessage=e=>prepare(e.data).catch(()=>self.postMessage({error:true}))
async function prepare({kind,frame,buffer}){
  if(!actor){
    actor=kind==='creature'
      ?(await import('./creature.js?v=4391753383564802')).createCreature()
      :(await import('./habitat.js?v=4391753383564802')).createHabitat()
    pose=poseBuffer(actor,kind)
  }
  actor.pose(frame)
  const result=pose.write(buffer)
  self.postMessage({frame,buffer:result},[result])
}
