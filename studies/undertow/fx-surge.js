import * as T from '../realtime/vendor/three.module.js'
import {travel,dolly,drift as current} from './track.js?v=4391753383564802'
import {V,field,grain,seed,sliver,ease,tau} from './fx-form.js?v=4391753383564802'

export function surge(root,fields){
  const rnd=seed(4382),signed=()=>2*rnd()-1
  const lobes=[],foam=[],chips=[],drift=[],returners=[],foamPerLobe=10
  const small=grain()
  const spray=fields.spray=field(root,'F3.spray.front',new T.SphereGeometry(1,9,6),400)
  const wake=fields.wake=field(root,'F3.wake.return',new T.SphereGeometry(1,8,5),192,0x97a2a4)
  const beads=fields.aeration=field(root,'F3.aeration.air',small,4300)
  const shard=fields.fragments=field(root,'F4.fragments.chips',small,1200,0x697379)
  const families=['charcoal','pale','amber'].map((kind,i)=>{
    const m=field(root,'F4.fragments.'+kind,sliver(i),150,[0x384048,0xb7bcbd,0x777c81][i])
    fields[kind]=m
    return m
  })
  const residual=fields.drift=field(root,'F5.drift.suspended',small,4800)
  function parcel(t,side){
    return {t,side,p:new V(),w:tau*rnd(),u:rnd(),v:rnd(),j:signed(),k:signed(),q:signed()}
  }
  // Several broken crests launch from different intervals along the aperture.
  // There is a left tongue, an upper vortex, a near corner and a lower return.
  for(let l=0;l<8;l++){
    const side=l<4?-1:1,slot=l%4
    for(let j=0;j<38;j++){
      const t=42.2+1.04*j+.76*rnd()+(side===1?1.7:0)
      const b=parcel(t,side)
      b.slot=slot
      b.trailing=j%3===0||slot===3&&j%2===0
      b.strength=ease(41,48,t)*ease(85,56,t)*ease(78,73,t)
      b.life=b.trailing?55+14*rnd():22+15*rnd()
      b.rad=(.22+.46*rnd())*b.strength
      b.ring=rnd()*tau
      b.width=slot===1?.45:slot===3?.78:1
      b.vy=([.04,.59,.26,-.42][slot]+.113*b.k)
      b.vx=side*((side>0?.93:.32)+.18*b.u)*b.width
      b.vz=.74+.30*b.v
      lobes.push(b)
      for(let i=0;i<foamPerLobe;i++)foam.push({r:.017+.065*rnd()**1.7,
        x:signed(),y:signed(),z:signed(),a:rnd()*tau})
    }
  }
  for(let i=0;i<1260;i++){
    const special=i<5,side=special?(i===2?1:-1):signed()<0?-1:1
    const b=parcel(special?[48,54,57,47,48][i]:44+24*rnd()**1.6,side)
    b.family=special?[2,1,2,0,1][i]:i<168?(i%7===1?2:i%3===1?1:0):-1
    b.life=special?[54,78,74,40,42][i]:30+36*rnd()
    b.rad=special?[.305,.32,.254,.394,.34][i]:b.family<0?.013+.069*rnd()**1.5:.047+.182*rnd()**2
    b.drag=.036+.022*rnd()
    b.spin=(.065+.165*rnd())*(i%2===0?1:-1)
    chips.push(b)
  }
  for(let i=0;i<4800;i++){
    const {t,side,p,w,u,v,j,k,q}=parcel(43+46*rnd()**1.63,signed()<0?-1:1)
    const depth=3.15+23*rnd()**1.24
    const rad=depth*(.00065+.00235*rnd()**2.7),life=117+149*rnd()**.46
    // Give every grain its full set of numeric slots up front, including
    // the anchor-dependent terms filled by each bake.
    drift.push({t,side,p,w,u,v,j,k,q,depth,rad,life,strength:.3+.7*ease(89,65,t),
      flow:0,x0:0,y0:0,z0:0,y1:0})
  }
  for(let i=0;i<18;i++)returners.push(parcel(86+i*1.16,i%2===0?1:-1))
  const p=new V(),axis=new V(),out=new V(),up=new V(0,1,0)
  function bake(sample,driven){
    function mount(b,span){
      const h=sample(b.t)
      axis.subVectors(h.lipR,h.lipL).normalize()
      out.crossVectors(axis,up).normalize()
      if(out.z<0)out.negate()
      const width=Math.max(1,Math.min(8,.36*h.lipR.distanceTo(h.lipL)))
      const height=Math.min(2.2,Math.abs(h.nose.y-h.chin.y)*.18)
      b.p.copy(h.mouth).addScaledVector(axis,b.side*width*span)
        .addScaledVector(up,height*b.k*.55).addScaledVector(out,-.62-.3*b.u)
      b.p.x+=travel(b.t)
      b.p.z+=dolly(b.t)
      b.flow=current(b.t)

    }
    for(const b of lobes){
      mount(b,.06+.66*b.u)
      b.center=new V()
    }
    for(const b of returners){
      const h=sample(b.t)
      // Pressure exits the real moving margins. No new air leaves a gill.
      b.p.copy(driven?(b.side<0?h.gillL:h.gillR):h.chin)
      b.velocity=new V().subVectors(b.p,h.nose).normalize().multiplyScalar(4.7+b.u)
      b.velocity.y+=.53*b.k
      b.p.addScaledVector(b.velocity,.062)
      b.p.x+=travel(b.t)
      b.p.z+=dolly(b.t)
      b.flow=current(b.t)
    }
    for(let i=0;i<chips.length;i++){
      const b=chips[i]
      mount(b,.1+.55*b.u)
      // Approach the foreground on different trajectories and leave past the lens.
      const dist=Math.max(1,-b.p.z-2)
      b.dz=(1.02+.34*b.v)*dist
      b.dx=b.side*(3.8+14*b.u)
      b.dy=b.k*14
      if(i<5){
        // Distinct low-drag bodies. World-space launch vectors preserve momentum
        // after release, even when the moving aperture changes direction.
        const lead=i===0,depth=[19.6,14,13,15.2,14][i]
        const witness=[69,119,119,69,72][i]
        const a=witness-b.t,beta=38
        let lambda=i<3?.017:.032
        if(lead){
          let lo=.001,hi=.25
          for(let pass=0;pass<16;pass++){
            lambda=(hi+lo)*.5
            const tail=(-b.p.z-depth)*(1-Math.exp(-lambda*beta))/(1-Math.exp(-lambda*a))
            if(-b.p.z-tail<13.32)lo=lambda
            else hi=lambda
          }
        }
        const A=1-Math.exp(-lambda*a),B=1-Math.exp(-lambda*beta)
        const d=(-b.p.z-depth)/A
        b.drag=lambda;b.dz=d
        if(lead){
          // Calibration in corridor metres. The two witness poses constrain the
          // initial impulse and the terminal current, not a projected billboard.
          const x1=travel(69)-2.74-b.p.x,x2=travel(86)-3.32-b.p.x
          const y1=-1.86-b.p.y,y2=-3.07-b.p.y,det=A*beta-B*a
          b.dx=(x1*beta-x2*a)/det;b.tx=(A*x2-B*x1)/det
          b.dy=(y1*beta-y2*a)/det;b.ty=(A*y2-B*y1)/det
          b.spin=.119
        }else{
          const dw=[0,-4.05,5.48,-5.85,-6.08][i]
          b.dx=(travel(witness)+dw-b.p.x)/A
          b.dy=([0,-3.25,2.21,-1.42,-1.45][i]-b.p.y)/A
          b.tx=b.ty=0
        }
      }
    }
    for(const b of drift){
      mount(b,.13+.46*b.v)
      b.z0=b.p.z
      b.x0=b.p.x
      b.y0=b.p.y
      b.y1=b.k*b.depth*.46
    }
  }
  // The outer lip curves back into a narrow vault. Constrain the initial
  // pressure jet in this moving basis. Past the hook, transverse momentum
  // returns as the two rolls leave the aperture and shed their fine spray.
  const O=new V(),X=new V(),Y=new V(),Z=new V(),Q=new V()
  let center
  function frame(h,f){
    O.lerpVectors(h.lipL,h.lipR,.5)
    X.subVectors(h.lipR,h.lipL).normalize()
    Y.subVectors(h.crest||h.nose,O)
    Z.crossVectors(X,Y)
    Y.multiplyScalar(12.95).addScaledVector(Z,15.9).normalize()
    Z.crossVectors(X,Y).normalize()
    center=-4.85-1.34*ease(42,58,f)+1.65*ease(69,85,f)
  }
  const channelLife=50
  function channel(v,b,a,kind=0){
    if(a>channelLife)return
    Q.subVectors(v,O)
    const qz=Q.dot(Z)
    // The ramp tops out at 19.58. Above 21.9 all three offsets vanish.
    if(qz>=21.9)return
    const qx=Q.dot(X),qy=Q.dot(Y)
    const start=kind===1?1.94:kind===2?1.2:1.16+.21*b.v
    const ramp=9.58+Math.min(10,start*a*(.35+.65*ease(0,11,a))*(kind===0?ease(45,53,b.t)*.56+.44:1))
    const z=Math.max(qz,ramp)
    const open=ease(16.65,21.9,z)
    if(z<14.9){
      const dx=4.7*Math.tanh(qx/4.7)
      v.addScaledVector(X,(dx-qx)*(1-ease(10.2,14.9,z)))
    }
    const dy=center+.43*Math.tanh((qy-center)/1.15)
    v.addScaledVector(Y,(dy-qy)*(1-open))
      .addScaledVector(Z,(z-qz)*ease(50,43,a))
  }
  // Short-lived pressure cells follow the vault before they break apart.
  // Two lateral vortices roll around the far hook and near cheek, while a
  // deeper, slower recirculation climbs under the roof. Axes follow C3.
  const curlRandom=seed(97188)
  const cells=Array.from({length:168},(_,i)=>{
    const u=curlRandom(),v=curlRandom(),w=curlRandom()
    const lane=i<64?0:i<112?1:2
    const t=42.1+13*Math.pow(curlRandom(),1.28)-(i<9?2.4:0)
    return {t,lane,u,v,w,spin:tau*curlRandom(),life:11+6*curlRandom(),radius:.25+.43*curlRandom()}
  })
  const cell=new V(),target=new V()
  function vault(f){
    if(f<39.65||f>=69)return
    for(let i=0;i<cells.length;i++){
      const b=cells[i],age=f-b.t
      if(age<=0||age>b.life)continue
      const s=age/b.life,angle=b.spin+age*(.24+.15*b.w)
      const ca=Math.cos(angle),sa=Math.sin(angle),u=b.u,v=b.v,w=b.w
      const gain=ease(0,3.3,age)*ease(1,.61,s)*ease(69,59,f)
      const advance=s*(.76+.45*v)
      const x0=(u-.5)*9.4
      let x,y,z
      if(b.lane===0){
        z=.4+6*advance+2.73*w
        x=x0+.78*ca
        y=-4.15-.49*z+sa*(.63+1.37*advance)-1.05*v
      }else if(b.lane===1){
        z=3.2+11.8*advance+1.8*u
        x=-3.95-6.3*advance+1.27*ca
        y=-5.35-3.5*advance+sa*(.64+1.96*advance)
      }else{
        z=2.12+3.15*advance+2.9*u+.52*sa
        x=4.3+14.5*advance+.76*ca
        const outer=ease(10.2,15.6,x)
        y=-4.17-.77*w+sa*(.66+1.21*outer)+outer*(.34+2.68*w)
      }
      const id=400+i
      const radius=gain*b.radius*(.63+.53*ease(43,56,f))*(.84+.16*b.w)
      cell.copy(O).addScaledVector(X,x).addScaledVector(Y,y+2.65).addScaledVector(Z,z+2.1)
      spray.set(id,cell,1.22*radius,.94*radius,radius,.56*sa,angle,.8*ca)
      for(let j=0;j<5;j++){
        const phi=angle+j*2.396
        const free=b.lane===2?ease(11.8,15.9,x):ease(2.8,6.9,z)
        const d=radius*(.48+.13*j+free*(.41+.58*j))
        const r=radius*(.072+.168*w)
        target.copy(cell).addScaledVector(X,d*Math.sin(phi)).addScaledVector(Y,d*Math.cos(phi))
          .addScaledVector(Z,.52*d*Math.sin(phi+sa))
        beads.set(3400+i*5+j,target,r*1.5,r,r*.85,sa,phi,ca)
      }
    }
  }

  // The residual plume outlives every other family. Once all launch
  // windows close it can run without revisiting the vault or fragments.
  let lastBurst=137
  for(const group of [lobes,chips])for(const b of group)lastBurst=Math.max(lastBurst,b.t+b.life)
  for(const b of drift)lastBurst=Math.max(lastBurst,b.t+channelLife)
  function pose(f,cam,h,water){
    if(f<39.65||f>354){for(const b of lobes)b.size=0;return}
    const dz=dolly(f),tide=current(f)
    if(f>lastBurst){
      for(const b of lobes)b.size=0
      transport(f,cam,dz,tide,water)
      return
    }
    frame(h,f)
    vault(f)
    for(let i=0;i<lobes.length;i++){
      const b=lobes[i],a=f-b.t
      b.size=0
      if(a<=0||a>b.life||b.strength<=0)continue
      const age=a/b.life,turn=b.ring+.146*a
      const impulse=22*(1-Math.exp(-.058*a)),exit=ease(.5,6,a)
      const swirl=(.19+1.06*exit)*Math.sin(turn)
      const drive=(.2+.8*b.strength)
      // In the first few frames keep breakup behind the lip. The pressure
      // impulse redirects laterally once the slug is in front of the hook.
      const lateral=impulse*(.09+.91*exit)*drive
      const outer=b.trailing?1.07:1
      // Thin out the oldest water first. Leave torn, denser banks among
      // smaller tongues instead of an unbroken roll across the aperture.
      const tear=.84+.16*Math.cos(2*turn+.43*i)
      const clarity=b.trailing?.79+.18*b.u:.91+.13*b.v
      const r=b.rad*(.23+1.46*ease(0,22,a))*ease(0,.76,a)*ease(1,.49,age)*tear*clarity
      const hold=b.trailing?Math.min(1.2,age*1.9):0
      b.center.set(b.p.x-cam+tide-b.flow+lateral*b.vx*outer+b.side*swirl,
        b.p.y+b.vy*lateral+.73*Math.cos(turn)*exit+.046*a*hold,
        b.p.z-dz+b.vz*impulse+.74*swirl+.072*a)
      if(b.trailing&&b.side>0&&b.slot===3){
        // The near corner sheds a low return eddy after the aperture closes.
        const u=ease(20,44,a)
        b.center.x+=u*(4+2.2*b.k)
        b.center.y+=u*(-2.7+.84*b.j)
      }
      channel(b.center,b,a)
      water.bend(b.center,.68*ease(7,20,a))
      b.size=r
      const cloud=b.trailing?wake:spray
      cloud.set(i,b.center,r*1.46,r*.74,r*1.06,b.k*.6,turn*.51,b.side*b.vy+.23*b.j+.24*swirl)
      if(r<=0)continue
      const front=ease(2,9,a)*ease(31,12,a)
      const shift=(.2+.12*a)*b.strength*ease(1,10,a)*(1+.22*front)
      const rise=ease(0,2,a),fade=ease(b.life,b.life-9,a)
      for(let j=i*foamPerLobe;j<(i+1)*foamPerLobe;j++){
        const g=foam[j]
        p.set(b.center.x+shift*g.x,b.center.y+shift*g.y+.026*a,b.center.z+shift*(g.z+.28*front))
        channel(p,b,a)
        const size=g.r*rise*fade*b.strength*(1+front*(.29+.39*g.z))
        beads.set(j,p,size*1.8,size,size,.2*g.z,g.a+b.side*.015*a,b.side*b.vy+.6*g.y)
      }
    }
    for(let i=0;i<returners.length;i++){
      const b=returners[i],a=f-b.t
      if(a<=0||f>=137)continue
      const turn=b.w+a*.121
      const r=(.34+.17*b.u)*ease(0,10,a)*ease(32,12,a)
      if(r<=0)continue
      p.copy(b.p).addScaledVector(b.velocity,1-Math.exp(-a*.058))
      p.x+=tide-b.flow-cam+.39*Math.cos(turn)
      p.y+=.55*Math.sin(turn)
      p.z-=dz
      water.bend(p,.56)
      wake.set(i+lobes.length,p,r*1.48,r*.77,r,turn*.16,b.w,turn)
    }
    for(let i=0;i<chips.length;i++){
      const b=chips[i],a=f-b.t
      if(a<=0||a>=b.life)continue
      const phase=b.spin*a+b.w
      const impulse=1-Math.exp(-b.drag*a)
      const r=b.rad*ease(0,1.7,a)*ease(b.life,b.life-8,a)
      if(i<5){
        p.set(b.p.x-cam+b.dx*impulse+b.tx*a,b.p.y+b.dy*impulse+b.ty*a,b.p.z+b.dz*impulse)
      }else{
        const tumble=Math.sin(phase)*Math.sin(.5*phase)
        // Integrate a cos² broadside term so the plate loses more speed
        // when the normal faces the oncoming flow. Chips have little area.
        const area=b.family<0?0:(Math.sin(2*phase)-Math.sin(2*b.w))/(4*b.spin)
        const advance=b.family<0?impulse:1-Math.exp(-b.drag*(a+.50*area))
        p.set(b.p.x-cam+tide-b.flow+b.dx*advance+.12*tumble,
          b.p.y+b.dy*advance-.00086*a*a+.12*tumble,b.p.z+b.dz*advance)
      }
      p.z-=dz
      channel(p,b,a,1)
      if(p.z>-.65)continue
      const sink=ease(-.65,-3,p.z)
      const m=b.family<0?shard:families[b.family]
      const hero=i<5
      m.set(i,p,r*sink,r*sink*(.58+.35*b.u),r*sink*(b.family<0?.51:.82),
        hero?.37*Math.sin(phase):b.w+.73*phase,hero?.62*Math.cos(phase):phase,
        i===0?.27-a*.018:hero?.41-a*.026:b.k+.47*phase)
    }
    transport(f,cam,dz,tide,water)
  }
  function transport(f,cam,dz,tide,water){
    for(let i=0;i<drift.length;i++){
      const b=drift[i],a=f-b.t
      if(a<=0||a>=b.life)continue
      // The initial pressure impulse moves a broad plume into the traveling
      // corridor. Each grain settles into a slower transport and a local eddy.
      const u=1-Math.exp(-a*.043)
      const age=a/b.life
      const phase=b.w+.062*a
      const advection=tide-b.flow+.024*a*b.j
      const spread=b.j*(.83*b.depth+6.1)
      p.set(b.x0-cam+advection+u*spread+Math.sin(phase)*.48,
        b.y0+(b.y1-b.y0)*u+.39*Math.cos(phase)+.007*a*b.q,
        b.z0+(-b.depth-b.z0)*u+.29*Math.sin(.83*phase)-dz)
      if(a<=channelLife)channel(p,b,a,2)
      water.pressure(p,ease(2,12,a))
      water.bend(p,ease(4,19,a))
      const r=b.rad*b.strength*ease(0,12,a)*ease(1,.88,age)
      residual.set(i,p,r*(1.36+.51*b.v),.66*r,.48*r,b.u+phase,b.q,.55*phase)
    }
  }
  return {pose,bake,lobes,chips,drift}
}
