import * as T from '../realtime/vendor/three.module.js'
import {drift,travel,dolly,track} from './track.js?v=4391753383564911'
import {V,field,seed,wrap,bell,ease,tau} from './fx-form.js?v=4391753383564911'

// Current is integrated in the fixed corridor, not attached to the present diver.
// The pressure front entrains the early exhalation. Later air shears off the bank.
export const current=drift
// Exhaled volume, distinct from the rise of the bubbles already released.
// Deep breaths taper off around the glance and in the longer coasting beats.
const exhaust=track([[0,.48],[13,.07],[29,.04],[42,.24],[53,.89],[62,1],[75,.83],
  [86,.49],[99,.12],[110,.04],[124,.11],[134,.33],[146,.72],[158,.82],[170,.35],
  [182,.06],[189,.10],[201,.68],[217,.76],[231,.18],[242,.04],[253,.13],
  [264,.69],[280,.94],[295,.61],[312,.16],[324,.04],[335,.08],[350,.61],[360,.48]])
export function air(root,fields){
  const rnd=seed(73521)
  const packets=[],beads=[]
  const add=(t,r)=>{
    const i=packets.length
    packets.push({t:wrap(t),p:new V(),r,w:rnd()*tau})
    for(let k=0;k<(r>.07?28:r>.03?8:3);k++){
      beads.push({i,a:rnd()*tau,r:.03+.13*rnd(),d:.4+rnd()*1.7,v:.1+rnd()*2.8})
    }
  }
  for(const t of [2,9,16,22,25,31,39,45,49,52,56,59,62,65,69,73,78,81,85,90,96,102,
    107,110,115,119,123,129,134,138,142,147,152,157,162,166,170,174,178,183,188,193,
    201,205,211,215,219,224,230,233,240,244,249,254,258,262,266,270,276,281,285,291,
    297,302,307,311,318,323,328,334,339,346,351,356]){
    const r=t===52?.142:t===166?.109:.044+.073*rnd()
    add(t,r)
  }
  for(let i=0;i<360;i++){
    add(i+.43,.015+.021*rnd())
    if(i%5!==0)add(i+.87,.011+.016*rnd())
  }
  const caps=fields.caps=field(root,'F2.exhalation.bells',bell(),packets.length)
  const crowns=[caps,
    fields.rafts=field(root,'F2.exhalation.flatSkirt',bell(1),packets.length),
    fields.pear=field(root,'F2.exhalation.pear',bell(2),packets.length)]
  const buds=fields.buds=field(root,'F2.exhalation.lobes',new T.SphereGeometry(1,10,7),384)
  const mist=fields.beads=field(root,'F2.exhalation.beads',new T.SphereGeometry(1,6,4),beads.length+packets.length)
  const p=new V(),offset=new V(),tip=new V(),jet=new V()
  const hose=Array.from({length:7},()=>new V())
  const curve=new T.CatmullRomCurve3(hose,false,'catmullrom',.45)
  const path=Array.from({length:25},()=>new V())
  const edges=path.map(()=>new V()),lengthSq=new Float64Array(path.length)
  const lo=new V(),hi=new V()
  const axis=new V(),wheel=new V(),stage=new V(),side=new V(),diff=new V(),closest=new V()
  const top=new V(),back=new V(),lateral=new V(),slip=new V()
  let prone=0
  let guard=false
  function obstacles(live){
    guard=!!(live.hose6&&live.tankBase)
    if(!guard)return
    for(let i=0;i<7;i++)hose[i].copy(live['hose'+i])
    curve.getPoint(0,path[0])
    lo.copy(path[0]);hi.copy(path[0])
    for(let i=1;i<path.length;i++){
      curve.getPoint(i/24,path[i])
      lo.min(path[i]);hi.max(path[i])
      lengthSq[i]=edges[i].subVectors(path[i],path[i-1]).lengthSq()
    }
    axis.subVectors(live.tankTop,live.tankBase).normalize()
    wheel.copy(live.tankTop).addScaledVector(axis,.093)
    stage.copy(live.tankTop).addScaledVector(axis,.058)
    side.subVectors(hose[0],stage)
    top.copy(live.tankTop)
    lateral.copy(side).normalize()
    back.crossVectors(lateral,axis)
    prone=ease(.46,.87,back.y)
    // Preserve vertical velocity. Change only horizontal travel around
    // the gear, even as the body pitches from prone to upright.
    slip.set(axis.x,0,axis.z).multiplyScalar(1/Math.max(.45,1-axis.y*axis.y))
  }
  function route(center,clearance){
    diff.subVectors(p,center)
    const d=diff.lengthSq()
    if(d>=(clearance+.026)**2)return
    const t=Math.max(0,Math.sqrt(d)-clearance+.026)
    p.copy(center).addScaledVector(diff.normalize(),clearance+t*t/.104)
  }
  // Reconstruct the head-local exhaust fork from the signed D2 anchors.
  // The supplied attachment sits inside the fork, 13.75 mm before its end.
  const x=new V(),y=new V(),z=new V(),q=new V()
  function port(h){
    z.subVectors(h.mask||h.head,h.head).normalize()
    if(z.lengthSq()<.9){tip.copy(h.regulator);jet.set(0,1,0);return}
    q.subVectors(h.regulator,h.head).addScaledVector(z,-.127)
    x.crossVectors(z,q).multiplyScalar(.109).addScaledVector(q,-.044).normalize()
    y.crossVectors(z,x)
    tip.copy(h.head).addScaledVector(x,-.056).addScaledVector(y,-.103).addScaledVector(z,.124)
    jet.copy(x).negate().addScaledVector(z,.98).addScaledVector(y,.14).normalize()
  }
  function bake(sample){
    for(let k=0;k<packets.length;k++){
      const a=packets[k],h=sample(a.t)

      port(h)
      a.p.copy(tip)
      a.head=h.head.clone()
      a.x=travel(a.t)-current(a.t)
      a.z=dolly(a.t)
      const stress=ease(43,58,a.t)*ease(91,64,a.t)
      a.volume=Math.pow(exhaust(a.t),.64)
      a.v=.037+Math.min(1,a.r*5)*.022+.066*stress+.005*Math.sin(a.w)
      a.life=29+24*ease(.018,.13,a.r)+6*Math.cos(a.w)
      a.forward=stress*(1.03+.27*Math.sin(a.w))
      a.jet=jet.clone()
      // The air carried along the shoulder of a prone diver peels out
      // along the exhaust side before rising past the rolling cylinder.
      // Store its direction at emission so detached bubbles cannot rotate
      // with the swimmer. Keep this contribution horizontal.
      const horizontal=h.hips?ease(.46,.08,h.head.y-h.hips.y):0
      a.peel=x.clone().negate()
      a.peel.y=0
      a.peel.normalize().multiplyScalar(.26*horizontal)
      // The fork leaves a tangential component in the passing water.
      // Resolve it before drag, with both camera translations removed.
      port(sample(a.t-1))
      a.velocity=tip.clone().negate()
      port(sample(a.t+1))
      a.velocity.add(tip)
      a.velocity.x+=travel(a.t+1)-travel(a.t-1)-current(a.t+1)+current(a.t-1)
      a.velocity.z+=dolly(a.t+1)-dolly(a.t-1)
      a.velocity.multiplyScalar(.5).clampLength(0,.105)
      a.cx=a.p.x-a.head.x
      a.cz=a.p.z-a.head.z
      const len=Math.hypot(a.cx,a.cz)||1
      a.cx/=len;a.cz/=len
      a.center=new V()
    }
  }
  // Deflect only the portion of a packet that would enter the moving hood.
  // Outside the local boundary layer each trajectory is fully independent.
  function bypass(head,radius){
    if(!head)return
    const d2=p.distanceToSquared(head)
    if(d2>2.25)return
    if(guard){
      // Sample the same live primary-hose curve as the kit mesh. Follow
      // the nearest segment and peel past the wheel and first stage.
      const gap=radius*1.32
      // When the tank is overhead, rising air slips round the crown of
      // the bottle. Start turning upstream of the shoulder and let go
      // beyond the valve so detached air continues to rise freely.
      if(prone>0){
        diff.subVectors(p,top)
        const h=diff.dot(axis),w=Math.abs(diff.dot(lateral)),s=diff.dot(back)
        const margin=.166+gap
        if(h<margin+.072&&s>-.40-gap&&s<.78+gap&&w<.50+gap){
          const gain=prone*ease(-.40-gap,-.15-gap,s)*ease(.68+gap,.05+gap,s)
            *ease(.274+gap,.115+gap,w)*ease(-.67,-.12,h)
          const t=Math.max(0,h-margin+.072)
          p.addScaledVector(slip,gain*(margin+t*t/.288-h)*ease(2.25,.72,d2))
        }
      }
      if(d2>1)return
      // The inboard bend can double back across the fork. Carry the air
      // forward over the bend before resolving the individual segments.
      const elbow=p.distanceToSquared(hose[3])
      if(elbow<.024)p.addScaledVector(z,.076*ease(.024,.002,elbow))
      route(wheel,.043+gap)
      diff.subVectors(p,stage)
      closest.copy(stage).addScaledVector(side,T.MathUtils.clamp(diff.dot(side)/side.lengthSq(),-1.06,1.06))
      route(closest,.024+gap)
      // Reject beads outside the entire hose before testing each segment.
      // Pad by 1 mm beyond the exact clearance used by the narrow phase.
      const margin=.045+gap
      if(p.x>=lo.x-margin&&p.x<=hi.x+margin&&p.y>=lo.y-margin&&p.y<=hi.y+margin&&
         p.z>=lo.z-margin&&p.z<=hi.z+margin){
        let best=(.044+gap)**2,hit=false
        for(let i=1;i<path.length;i++){
          const a=path[i-1],edge=edges[i]
          diff.subVectors(p,a)
          const t=T.MathUtils.clamp(diff.dot(edge)/lengthSq[i],0,1)
          diff.addScaledVector(edge,-t)
          const d=diff.lengthSq()
          if(d<best){best=d;closest.copy(a).addScaledVector(edge,t);hit=true}
        }
        if(hit)route(closest,.014+gap)
      }
    }
    const boundary=.14+1.2*radius
    const dist=p.distanceToSquared(head)
    if(dist<(boundary+.018)**2){
      const d=Math.sqrt(dist)
      offset.subVectors(p,head)
      if(d<.0001)offset.set(0,1,0)
      const t=Math.max(0,d-boundary+.018)
      p.copy(head).addScaledVector(offset.normalize(),boundary+t*t/.072)
    }
  }
  function pose(f,live,water){
    const dx=current(f)-travel(f),dz=dolly(f),flowGain=Math.sqrt(exhaust(f))
    obstacles(live)
    port(live)
    // The first centimetres of air emerge in small strings before coalescing.
    // The turnover frequencies and the opening bursts close on a full loop.
    for(let i=0;i<13;i++){
      const age=(i/13+f*.25)%1,phase=tau*(f/12+i*.381966)
      const flow=.36+.64*ease(-.7,.62,Math.sin(f*tau/12)+.34*Math.cos(f*tau/9))
      const d=.004+.12*age
      const r=(.0028+.00185*(1+Math.cos(phase*3)))*ease(0,.16,age)*ease(1,.71,age)*flow*flowGain
      p.copy(tip).addScaledVector(jet,d).addScaledVector(y,-.015*ease(.006,.049,d)+.007*age*Math.sin(phase))
        .addScaledVector(z,.009*age*Math.cos(phase))
      p.y+=.035*age*age
      mist.set(10000+i,p,r,r*.86,r,phase,.5,.22)
    }
    for(let k=0;k<packets.length;k++){
      const a=packets[k],age=wrap(f-a.t)
      a.size=0
      if(age<=0||age>=a.life)continue
      const detach=ease(0,4.5,age),wobble=Math.sin(age*.21+a.w)
      const bow=.045*ease(0,3,age)*ease(14,4,age)
      const growth=a.r>.036?.042+.958*ease(.75,12,age):.32+.68*ease(.8,5,age)
      const r=a.r*growth*(1+.005*age)*ease(a.life,a.life-9,age)*ease(0,.65,age)*a.volume
      const rise=age*a.v+.056*ease(0,4,age)
      const shear=rise*(.061*Math.sin(a.w+.092*age)-.052)
      const drag=3.6+Math.min(1,a.r*7)*1.3
      offset.set(bow*a.cx+detach*(.057*wobble+shear),
        rise,bow*a.cz+a.z-dz+a.forward*(1-Math.exp(-age*.079))+.054*detach*Math.cos(age*.18+a.w))
      p.copy(a.p).add(offset).addScaledVector(a.velocity,drag*(1-Math.exp(-age/drag)))
        .addScaledVector(a.jet,.282*(1-Math.exp(-age*.43)))
      // For births in the preceding cycle rebase both integrated displacements.
      p.x+=a.x+dx+(a.t>f?current(360)-64:0)
      // Air follows the exhaust bore first. The lateral jet turns upward on
      // the outside of the primary hose. Corrugated bubbles fully detach
      // into the integrated current beyond the local flow around the head.
      if(age<9){
        const turn=1-Math.exp(-age*.53)
        offset.copy(tip).addScaledVector(jet,.36*turn)
        offset.addScaledVector(y,-.013*ease(0,.22,age)*ease(1,.38,age))
        offset.y+=a.v*age*ease(0,3,age)+(.113+.24*a.peel.length())*ease(11,6,age)*ease(0,1.7,age)
        p.lerp(offset,1-ease(2.3,9,age))
      }
      p.addScaledVector(a.peel,ease(1.5,13,age))
      water.bend(p,.65*ease(3,14,age))
      // Only the breath inside this finite passing parcel is caught.
      // Old bubbles keep rising, and the port stays attached to the rig.
      if(a.t>49&&a.t<76&&age>1.25){
        const entrain=ease(49,57,a.t)*ease(76,65,a.t)
        const pull=(water.impulse(f)-water.impulse(a.t))*entrain*ease(1.25,4.8,age)
        const gain=pull*(1+.14*Math.sin(a.w))
        p.x+=.061*gain
        p.y+=.034*gain
        p.z+=.089*gain
      }
      bypass(live.head,r)
      a.center.copy(p);a.size=r
      if(a.r>.035){
        const roll=Math.cos(a.w+.17*age)
        crowns[k%3].set(k,p,r,r*(.84+.08*wobble),r,.29*wobble,a.w,.24*roll)
        // Daughter lobes cling to the receding skirt and pinch off on ascent.
        const loosen=ease(5,12,age)*ease(.36,.87,p.distanceTo(live.head))
        if(a.r>.075&&loosen>0){
          for(let j=0;j<2+(k%2);j++){
            const theta=a.w+1.83*j+.16*wobble
            const d=r*(.77+.13*Math.sin(.39*age+j)+.18*ease(17,32,age))
            const rad=r*loosen*(.214+.082*Math.cos(theta+.13*age))
            offset.copy(p)
            offset.x+=d*Math.cos(theta);offset.z+=d*Math.sin(theta)
            offset.y-=r*(.28+.12*roll+.2*Math.sin(theta))
            buds.set(k*3+j,offset,rad*1.25,rad*.81,rad,.33*wobble,theta,.28*roll)
          }
        }
      }
      else mist.set(-k-1,p,r,r*.78,r)
    }
    for(let j=0;j<beads.length;j++){
      const b=beads[j],a=packets[b.i],r=a.size
      if(!r)continue
      const age=wrap(f-a.t),angle=b.a+.074*age
      const lag=ease(.55,6,age)*(.21+.79*ease(.49,1.31,a.center.distanceTo(live.head)))
      const d=r*b.d*lag
      p.copy(a.center)
      p.x+=Math.sin(angle)*d
      p.z+=Math.cos(angle)*d
      p.y-=b.v*r*lag
      bypass(live.head,b.r*r)
      mist.set(j,p,b.r*r,b.r*r*.82,b.r*r)
    }
  }
  return {pose,bake,packets,current}
}
