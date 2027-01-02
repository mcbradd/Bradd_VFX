import {readFileSync} from 'node:fs'
import {anchors,names} from '../../../studies/ashfall/operator-buffer.js'
import {grainPhase,suitFinish} from '../../../studies/principles/suit.mjs'

export function measure() {
  const data=readFileSync(new URL('../../../studies/ashfall/take.bin',import.meta.url))
  const take=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
  const point=(frame,name)=>{
    const [bone,x,y,z]=anchors[name]
    const base=16*(frame*names.length+bone)
    return [0,1,2].map(i=>take[base+i]*x+take[base+i+4]*y+take[base+i+8]*z+take[base+i+12])
  }
  const pose=(frame,angle=0)=>suitFinish(frame,point,angle)
  const start=pose(0), seated=pose(10), staggered=pose(16), clear=pose(34)
  const flexed=pose(22), relaxed=pose(103)
  const lights=Array.from({length:24},(_,i)=>pose(10,i*Math.PI/12)[0].bounce)
  const repeat=pose(10)
  const difference=(a,b)=>Math.abs(a-b)
  // The rest-point phase must survive both hand rotations. Recover the same
  // local position from the delivered rigid transform at each sampled pose.
  const grain=frame=>{
    const [joint,...rest]=anchors.Lmiddle3
    const base=16*(frame*names.length+joint)
    const moved=point(frame,'Lmiddle3')
    const local=rest.map((_,j)=>moved.reduce((sum,v,i)=>sum+(v-take[base+12+i])*take[base+4*j+i],0))
    return grainPhase(local)
  }
  const phase=grain(0)
  const rest=anchors.Lmiddle3.slice(1)
  // A change in pose updates the deformed anchor but leaves its rest coordinates fixed.
  const grainByPose=[0,10,16,22,103,320].map(frame=>{
    const anchor={rest, world:point(frame,'Lmiddle3')}
    if (!anchor.world.every(Number.isFinite)) throw new Error('Non-finite joint motion')
    return grainPhase(anchor.rest)
  })
  return {
    contact:{
      held_min:Math.min(...Array.from({length:12},(_,frame)=>pose(frame)).flatMap(sides=>sides.map(s=>s.load))),
      stagger:staggered[0].load-staggered[1].load,
      release_max:Math.max(...clear.map(s=>s.load)),
      elbow_span:flexed[0].compression-relaxed[0].compression
    },
    lighting:{
      key_contrast:Math.max(...lights)-Math.min(...lights),
      bounce_max:Math.max(...lights)
    },
    effects:{
      seating_mm:start[1].travel-seated[1].travel,
      recovery:Math.max(...clear.map(s=>s.polish+s.bounce)),
      seek_error:Math.max(...repeat.map((s,i)=>difference(s.bounce,seated[i].bounce)+difference(s.polish,seated[i].polish)+Math.hypot(...s.center.map((v,j)=>v-seated[i].center[j]))))
    },
    detail:{
      roughness_drop:seated[0].polish-clear[0].polish,
      weave_gain:flexed[0].weave-relaxed[0].weave,
      grain_drift:Math.max(...grainByPose)-Math.min(...grainByPose),
      reproject_error:Math.max(...[10,16,22,103,320].map(f=>difference(phase,grain(f))))
    }
  }
}
