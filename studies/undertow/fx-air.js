import * as T from '../realtime/vendor/three.module.js'
import {track,travel} from './track.js?v=4391753383564291'
import {V,field,seed,wrap,bell,ease,tau} from './fx-form.js?v=4391753383564291'

// Current is integrated in the fixed corridor, not attached to the present diver.
// The pressure front entrains the early exhalation. Later air shears off the bank.
const current=track([[0,0],[42,8.6],[55,11.5],[90,20.2],[119,26.81],[155,34.06],
  [172,36.46],[195,38.71],[265,45.26],[308,47.76],[337,50.76],[360,55.16]],360,55.16)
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
    const r=t===52?.276:t===166?.211:(.056+.10*rnd())*(t>330||t<42?.61:1)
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
      const stress=ease(39,52,a.t)*ease(89,57,a.t)
      a.v=.061+Math.min(1,a.r*4)*.019+.081*stress+.006*Math.sin(a.w)
      a.life=(24+19*ease(.018,.13,a.r)+6*Math.cos(a.w))*(.62+.38*ease(341,313,a.t)*ease(7,35,a.t))
      if(a.t===52)a.life=45
      if(a.t>=307&&a.t<=337)a.life*=.48+.52*ease(334,307,a.t)
      // Carry the near surge cap forward in the jet before its ascent decouples.
      a.forward=stress*(a.t===52?7.9:Math.min(6.6,-a.p.z*.32))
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
    const boundary=.14+1.2*radius
    if(d2<(boundary+.018)**2){
      const d=Math.sqrt(d2)
      offset.subVectors(p,head)
      if(d<.0001)offset.set(0,1,0)
      const t=Math.max(0,d-boundary+.018)
      p.copy(head).addScaledVector(offset.normalize(),boundary+t*t/.072)
    }
  }
  function pose(f,live){
    const dx=current(f)-travel(f)
    port(live)
    // The first centimetres of air emerge in small strings before coalescing.
    // The turnover frequencies and the opening bursts close on a full loop.
    for(let i=0;i<13;i++){
      const age=(i/13+f*.25)%1,phase=tau*(f/12+i*.381966)
      const flow=.36+.64*ease(-.7,.62,Math.sin(f*tau/12)+.34*Math.cos(f*tau/9))
      const d=.004+.12*age
      const r=(.0028+.00185*(1+Math.cos(phase*3)))*ease(0,.16,age)*ease(1,.71,age)*flow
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
      const bow=.126*ease(0,1.7,age)*ease(8,3,age)
      const growth=a.r>.036?.042+.958*ease(.75,12,age):.32+.68*ease(.8,5,age)
      const r=a.r*growth*(1+.012*age)*ease(a.life,a.life-9,age)*ease(0,.65,age)
      offset.set(bow*a.cx+detach*(.062*wobble-.0028*age),
        age*a.v+.091*ease(0,3.8,age),bow*a.cz+a.forward*(1-Math.exp(-age*.051))+.061*detach*Math.cos(age*.18+a.w))
      p.copy(a.p).add(offset)
      // For births in the preceding cycle rebase both integrated displacements.
      p.x+=a.x+dx+(a.t>f?55.16-64:0)-(a.t===52?.22*ease(0,28,age):0)
      // Air follows the exhaust bore first. The lateral jet turns upward on
      // the outside of the primary hose. Corrugated bubbles fully detach
      // into the integrated current beyond the local flow around the head.
      if(age<13){

        const turn=1-Math.exp(-age*.53)
        offset.copy(tip).addScaledVector(jet,.45*turn)
        offset.addScaledVector(y,-.013*ease(0,.22,age)*ease(1,.38,age))
        offset.y+=a.v*age*ease(0,3,age)+.113*ease(11,6,age)*ease(0,1.7,age)
        p.lerp(offset,1-ease(3,13,age))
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
  return {pose,bake,packets}
}
