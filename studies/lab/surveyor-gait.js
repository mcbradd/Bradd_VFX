import {T} from './common.js'

export const speeds=[.64,1.25,.36,.48]
const periods=[1.26,.74,1.65,1.45]
const modes=speeds.map((speed,i)=>({
 speed,rate:1/periods[i],radius:[2.50,2.49,2.49,2.64][i],
 lift:[.28,.34,.16,.22][i],clearance:[1.25,1.23,.88,1.22][i],
 distance:i===3?9.85:9.18
}))

// Integrate each command with the same finite easing kernel. Overlapping
// button presses preserve velocity and acceleration, including on replay.
export function gaitClock(){
 const plans=new Map(),changes=[],duration=1.15
 let selected=0
 function sample(time){
  const state={...modes[0]}
  let travel=time*state.speed,cycle=.33+time*state.rate
  for(const {at,from,to} of changes){
   if(time<=at)break
   const dt=time-at,u=Math.min(1,dt/duration)
   const blend=T.MathUtils.smootherstep(u,0,1)
   const area=dt>=duration?dt-duration/2:duration*u**4*(2.5-3*u+u*u)
   travel+=area*(to.speed-from.speed)
   cycle+=area*(to.rate-from.rate)
   for(const key in state)state[key]+=blend*(to[key]-from[key])
  }
  return {...state,cycle,travel,time,stride:state.speed/state.rate}
 }
 return (time,mode)=>{
  if(mode!==selected){
   plans.clear()
   while(changes.length&&changes.at(-1).at>=time)changes.pop()
   const from=changes.at(-1)?.to??modes[0]
   if(from!==modes[mode])changes.push({at:time,from,to:modes[mode]})
   selected=mode
  }
  const now=sample(time)
  // Reconstruct the command at lift-off, so changing speed or width
  // cannot move an existing foothold or redirect an airborne foot.
  now.atCycle=cycle=>{
   if(plans.has(cycle))return plans.get(cycle)
   let lo=time-3,hi=time
   for(let i=0;i<36;i++){
    const mid=(lo+hi)/2
    if(sample(mid).cycle<cycle)lo=mid
    else hi=mid
   }
   const plan=sample((lo+hi)/2)
   if(plans.size>12)plans.clear()
   plans.set(cycle,plan)
   return plan
  }
  return now
 }
}
export function steady(time,mode,travel){
 const gait=modes[mode],cycle=.33+time*gait.rate,stride=gait.speed/gait.rate
 return {...gait,time,travel,cycle,stride,atCycle:c=>({...gait,stride,
  time:time+(c-cycle)/gait.rate,travel:travel+(c-cycle)*stride})}
}
