import {panePoint,gravity} from './flight-world.js?v=64508'

// Metres in the pane frame. Down is positive and V points toward the suit.
// These are the only two portions of the rind retained by the window.
// Equal density gives relative mass proportional to radius cubed. Weight
// overcomes contact-line pinning (proportional to radius) on the metal.
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
const lip=.584
export function lab(u,y,v){
  return [panePoint[0]+.31*u+.951*v,panePoint[1]+y,panePoint[2]+.951*u-.31*v]
}
function deposit(u,y0,r,birth,skew,side,floor){
  const scale=r/.073,mass=scale**3
  const pinned=(.028/r)**2
  const g=gravity*(1-pinned)
  const relax=1.14*scale
  const initial=.47*scale, terminal=g*relax
  // Slide under a constant load with viscous resistance. Smaller globs
  // spend longer on the jamb and surrender more heat to the cold seal.
  const fall=t=>terminal*t+(initial-terminal)*relax*(1-Math.exp(-t/relax))
  let lo=0,hi=2
  for(let i=0;i<36;i++){
    const middle=(lo+hi)*.5
    if(y0+fall(middle)<lip)lo=middle
    else hi=middle
  }
  const start=birth+24*hi
  const speed=terminal+(initial-terminal)*Math.exp(-hi/relax)
  const vx=side*.041*scale,vy=speed*.83,vz=.092+.485*scale**3
  const edge=.057+r*1.18
  const span=(Math.sqrt(vy*vy+2*gravity*(floor-lip-r))-vy)/gravity
  const impact=start+24*span
  const at=age=>{
    const t=Math.max(0,Math.min(span,age))
    return [u+vx*t,lip+t*(vy+.5*gravity*t),edge+vz*t]
  }
  function track(f){
    if(f>=start)return at((f-start)/24)
    const h=y0+fall(Math.max(0,(f-birth)/24))
    const t=clamp((h-y0)/(lip-y0))
    const w=skew*(1.-t)+side*.018*Math.sin(t*Math.PI)*Math.cos(5.*t+side)
    const v=.024+.39*r+(.033+.79*r)*smooth((h-.454)/.13)
    return [u+w,h,v]
  }
  function heat(f){
    const on=smooth((f-birth+2.5)/3.5)
    const wall=Math.max(0,Math.min(start,f)-birth)
    const flight=Math.max(0,Math.min(impact,f)-start)
    const rest=Math.max(0,f-impact)
    // Same heat loss per surface area. The thinner pool quenches fastest.
    return 1.18*on*Math.exp(-(.0048*wall+.0035*flight+.018*rest)/scale)
  }
  return {u,y0,r,birth,side,mass,start,impact,span,vx,vy,vz,floor,at,track,heat}
}
export const deposits=[
  deposit(.16,.178,.073,183.5,.037,1,1.619883),
  deposit(-.15,.124,.039,185.,-.04,-1,1.596393)
]

// Use one source for the shader lights, wind bake and drawable bodies.
export function runoffLights(frame){
  const result=[]
  for(const d of deposits){
    const [u,h,v]=d.track(frame)
    const settle=smooth((frame-d.impact)/5)
    result.push(...lab(u,h+.8*d.r*settle,v),d.heat(frame)*Math.sqrt(d.mass))
  }
  return result
}
