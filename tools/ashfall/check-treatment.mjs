// From the Pages checkout, run node tools/ashfall/check-treatment.mjs
import assert from 'node:assert/strict'
import {treatment} from './treatment.js'

function camera(frame){
  const s={frame}
  treatment(s)
  delete s.frame
  return s
}
function eye({anchor,focus,distance,yaw,pitch}){
  const c=Math.cos(pitch)
  const ray=[-Math.sin(yaw)*c,Math.sin(pitch),Math.cos(yaw)*c]
  return focus.map((v,i)=>v-anchor[i]-distance*ray[i])
}

const shots=[0,68,213]
const cues=[[111,11,4,5],[181,9,9,10],[193,5,2,2.5],[331,8,2.5,3]]
for(let f=360;f>=0;f--){
  const setup=shots.findLast(t=>t<=f)
  const still=camera(setup),s=camera(f)
  const cue=cues.find(([start,n])=>f>=start&&f<start+n)
  if(!cue)assert.deepEqual(s,still,'Drift on '+f)
  else{
    const [start,n,lo,hi]=cue
    const offset=1152*Math.hypot(s.yaw-still.yaw,s.pitch-still.pitch)
    assert.ok(offset<=hi*(1-(f-start)/n)**2,'Shake envelope on '+f)
    if(f===start)assert.ok(offset>=lo,'Missing cue on '+f)
    assert.ok(eye(s).every((v,i)=>Math.abs(v-eye(still)[i])<1e-9),'Camera translation on '+f)
  }
}
for(const cut of shots.slice(1))assert.notDeepEqual(camera(cut),camera(cut-1))
console.log('361 frames, 2 cuts, 4 damped impacts, fixed optical centres')
