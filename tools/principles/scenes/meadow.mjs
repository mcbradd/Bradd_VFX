import {bladeLighting,bladeNormal,bladeOffset,bladeShape,dryness,postDetails,windAt,windState} from '../../../studies/principles/meadow.mjs'
import {readFileSync} from 'node:fs'

const {sin,cos,hypot,abs}=Math
const source=readFileSync(new URL('../../../studies/lab/meadow.js',import.meta.url),'utf8')

function distance(a,b) {
  return hypot(...a.map((value,index)=>value-b[index]))
}

function slopeError(lean,height,depth,angle,fraction) {
  // Cross the transverse edge with an independently sampled longitudinal tangent.
  const step=.00001
  function point(f) {
    const [x,y,z]=bladeOffset(lean,height,f)
    const curve=depth*.52*f*f
    return [x+sin(angle)*curve,y+f*height,z+cos(angle)*curve]
  }
  const start=point(fraction-step),end=point(fraction+step)
  const [dx,dy,dz]=end.map((value,index)=>value-start[index])
  const cross=[sin(angle)*dy,-sin(angle)*dx-cos(angle)*dz,cos(angle)*dy]
  const length=hypot(...cross)
  return distance(bladeNormal(lean,height,depth,angle,fraction),cross.map(value=>value/length))
}

export function measure() {
  if(!source.includes('${bladeShape}')||!source.includes('${bladeLighting}')||
    !source.includes('customDepthMaterial.onBeforeCompile=wind')||
    !source.includes('material.onBeforeCompile=wind')||
    !bladeShape.includes('position.y*position.y')||!bladeLighting.includes('vNormal=normalize')) {
    throw Error('The scene must share wind with the diagnostic and shadow passes and light the bent blade')
  }
  const offsets=new Set()
  let clearance=Infinity
  for(let i=0;i<13;i++) {
    const post=postDetails(i)
    offsets.add(post.phase)
    for(const level of [.7,1.19]) {
      const lateral=abs((level-.7)*sin(post.lean))
      const vertical=abs((level-.7)*cos(post.lean)+.08)
      clearance=Math.min(clearance,post.width*.5-lateral-.014,post.height*.5-vertical-.014)
    }
  }
  let root=0,normalTilt=0,error=0,replay=0,loop=0,calm=0
  let low=Infinity,high=-Infinity,variation=0
  let gale=0,breeze=0
  for(const time of [0,2.4,6,10,14.75,17.99]) {
    for(let i=0;i<36;i++) {
      const x=sin(i*2.4)*6,z=cos(i*1.48)*6
      const height=.8,depth=.39,angle=i*2.4
      const dry=dryness(x,z)
      low=Math.min(low,dry)
      high=Math.max(high,dry)
      for(const variant of [0,1,2,3]) {
        const sample=t=>windAt(x,z,windState(t,1.7,variant))
        const lean=sample(time)
        const tip=bladeOffset(lean,height,1)
        root=Math.max(root,hypot(...bladeOffset(lean,height,0)))
        if(variant===0)breeze+=hypot(...tip)
        if(variant===1)calm=Math.max(calm,hypot(...tip))
        if(variant===2)gale+=hypot(...tip)
        const normal=bladeNormal(lean,height,depth,angle,.8)
        const rest=bladeNormal(0,height,depth,angle,.8)
        const dot=normal.reduce((sum,value,j)=>sum+value*rest[j],0)
        normalTilt=Math.max(normalTilt,Math.acos(Math.max(-1,Math.min(1,dot))))
        error=Math.max(error,slopeError(lean,height,depth,angle,.8))
        loop=Math.max(loop,distance(tip,bladeOffset(sample(time+18),height,1)))
        sample(time+3.5)
        replay=Math.max(replay,distance(tip,bladeOffset(sample(time),height,1)))
        variation=Math.max(variation,abs(dry-dryness(x,z)))
      }
    }
  }
  return {
    contact:{root_shift_m:root,wire_clearance_m:clearance},
    lighting:{normal_tilt_rad:normalTilt,normal_error:error},
    effects:{gale_breeze_ratio:gale/breeze,still_air_m:calm,replay_error_m:replay,loop_error_m:loop},
    detail:{grain_offsets:offsets.size,tip_variation:high-low,variation_error:variation}
  }
}
