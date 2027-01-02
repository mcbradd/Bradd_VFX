import {impulse,currentSpeed,sediment} from '../principles/undertow.mjs?v=4655207999041'
import * as T from '../realtime/vendor/three.module.js'
import {travel,dolly,drift} from './track.js?v=27010128'
import {V,field,grain,seed,tau,wrap,torch,ease} from './fx-form.js?v=27010128'
import {air} from './fx-air.js?v=27010128'
import {surge} from './fx-surge.js?v=27010128'

function snow(root,fields,water){
  const rnd=seed(46501)
  const grains=Array.from({length:770},()=>{
    const d=2.8+44*rnd()**1.35
    return {d,x:rnd()*64,y:(rnd()-.5)*.83*d,w:tau*rnd(),
      r:.004+.015*rnd()**2,v:1+Math.floor(4*rnd())}
  })
  const flecks=fields.snow=field(root,'F5.snow.ambient',grain(),grains.length)
  const p=new V()
  return (f,cam)=>{
    const dz=dolly(f),current=drift(f),loop=drift(360)-64
    for(let i=0;i<grains.length;i++){
      const g=grains[i],a=tau*f/360*g.v+g.w
      const age=wrap(f-360*g.w/tau)
      const x=g.x+.39*Math.sin(a)-cam+current+(age>f?loop:0)
      p.set(x-64*Math.floor(x/64+.5),g.y+.28*Math.cos(a),-g.d-dz+.11*Math.sin(a+g.w))
      water.pressure(p)
      water.bend(p)
      const r=g.r*ease(32,27,Math.abs(p.x))*ease(0,28,age)*ease(360,321,age)
      flecks.set(i,p,r*1.24,r*.58,r*.48,a,g.w,a*.5+g.w+Math.PI*(g.v%2)*f/360)
    }
  }
  // x repeats outside the film frustum even for the farthest grain.
}

const names=Object.freeze(['mouth','lipR','lipL','nose','chin','regulator','head','torch','aim','mask','crest',
  'hips','finA','finB','wingL','wingR','gillL','gillR'])
export const effectsHistoryKeys=names
function vectors(){return Object.fromEntries(names.map(k=>[k,new V()]))}
// The shot's fixed camera-relative birth transforms at integer frames.
// A live driver still supplies the exact lens, aim and head at fractional poses.
export async function loadEffectsHistory(){
  const res=await fetch(new URL('./fx-history.bin?v=27010128',import.meta.url))
  if(!res.ok)throw Error('Cannot load effects anchor history '+res.status)
  const data=new Float32Array(await res.arrayBuffer())
  const width=data.length/(360*3)
  if((width!==names.length&&width!==11)||!data.every(Number.isFinite))throw Error('Invalid effects anchor history')
  let at=0
  return Array.from({length:360},()=>{
    const q={}
    for(let j=0;j<width;j++){q[names[j]]=new V().fromArray(data,at);at+=3}
    return q
  })
}
export function createEffects(){
  const root=new T.Group()
  root.name='F1ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“F5 optical fields'
  const fields={}
  const lamp=torch(root),breath=air(root,fields),blast=surge(root,fields)
  const water=displacement(root,fields,breath),ambient=snow(root,fields,water),all=Object.values(fields)
  const history=Array.from({length:360},vectors),h=vectors()
  let previous=null,last=NaN,version
  function sample(t){
    const f=wrap(t),i=Math.floor(f),j=(i+1)%360
    for(const k of names)h[k].lerpVectors(history[i][k],history[j][k],f-i)
    return h
  }
  function bake(driver){
    let driven=true
    for(let i=0;i<360;i++){
      const q=driver.history?.[i]||driver.sample(i)
      for(const k of names){
        const a=q[k]||(k==='head'?q.regulator:k==='mask'?q.head:k==='crest'?q.nose:null)
        if(a)history[i][k].copy(a)
        else if(names.indexOf(k)<11)throw Error('Missing effect anchor '+k)
        else{driven=false;history[i][k].set(0,0,0)}
      }
    }
    water.bake(history,driven)
    breath.bake(sample);blast.bake(sample,driven)
    previous=driver;version=driver.version;last=NaN
  }
  const stats={frame:-1,instances:0,batches:0}
  function pose(frame,driver){
    const f=wrap(frame)
    if(driver!==previous||version!==driver.version)bake(driver)
    if(last===f)return
    const live=driver.sample(f),cam=travel(f)
    lamp.pose(live,driver)
    for(const x of all)x.reset()
    water.pose(f,cam);breath.pose(f,live,water);blast.pose(f,cam,live,water);ambient(f,cam)
    stats.instances=0;stats.batches=0
    for(const x of all){
      x.commit()
      stats.instances+=x.mesh.count
      stats.batches+=+(x.mesh.count>0)
    }
    stats.frame=f;last=f
  }
  return {root,pose,bake,fields,stats,lamp,breath,blast,water}
}


// Sample a submerged stroke relative to its moving root. The paired spirals
// are dust caught by circulation at either side of a loaded trailing edge.
// Each tracer exists before the blade arrives and coasts on after it passes.
function displacement(root,fields,breath){
  const suspended=fields.shear=field(root,'F5.shear.displacement',grain(),960,0x607779)
  const edge=fields.front=field(root,'F5.front.silt',grain(),100,0x9baa9e)
  const cloud=fields.cloud=field(root,'F5.front.plume',new T.SphereGeometry(1,8,6),8,0x658581)
  const suspendedFront=waterFront(edge,cloud)
  const rnd=seed(18296),tracer=seed(301104),sheets=[],kernels=[]
  const axis=new V(),p=new V(),q=new V(),v=new V(),tangent=new V()
  const keys=['finA','finB','wingL','wingR','gillL','gillR']
  for(let k=0;k<keys.length;k++){
    const fins=k<2,wing=k===2||k===3
    const body=fins?'hips':'nose',radius=fins?.14:wing?3.56:1.38
    const count=fins?3:wing?5:4,stride=fins?2:3
    const sheet={key:keys[k],body,k,fins,wing,radius,sections:[],speed:new Float32Array(360)}
    for(let i=0;i<360;i+=stride){
      const grains=[]
      for(let j=0;j<count;j++)grains.push({
        spin:rnd()*tau,side:rnd()<.5?-1:1,
        reach:.24+.75*rnd(),width:rnd()-.5,
        life:(fins?23:41)*(.68+.42*rnd()),
        thickness:(fins?.0067:wing?.068:.041)*(.52+.73*rnd()),
        lag:(rnd()-.5)*stride,drift:(rnd()-.5)*.56
      })
      // A few fine grains ride the counter-rotating tip vortices. Use a
      // separate sequence so the animal's wake does not change with the fins.
      if(fins)for(const side of [-1,1])grains.push({
        spin:tracer()*tau,side,reach:.42+.33*tracer(),width:.1+.43*tracer(),
        life:14+7*tracer(),thickness:.0048+.002*tracer(),lag:tracer()-.35,drift:.28+.5*tracer()
      })
      sheet.sections.push({i,tip:new V(),out:new V(),stroke:new V(),across:new V(),grains})
    }
    sheets.push(sheet)
    for(const delay of fins?[2,7,13]:[3,12,22]){
      kernels.push({sheet,delay,p:new V(),flow:new V(),spin:new V(),falloff:0})
    }
  }
  let history,enabled=false
  const pulse=new V(),front=new V(),intake=new V(),delta=new V(),direction=new V()
  let frontDistance=1,clock=0,suction=0
  const frame=Array.from({length:360},()=>({x:new V(),y:new V(),z:new V(),origin:new V()}))
  function register(i){
    const {x,y,z,origin}=frame[i],h=history[i]
    origin.lerpVectors(h.lipL,h.lipR,.5)
    x.subVectors(h.lipR,h.lipL).normalize()
    z.subVectors(h.nose,origin)
    y.crossVectors(z,x).normalize()
    z.crossVectors(x,y)
  }
  function local(point,i,target){
    const {x,y,z,origin}=frame[i]
    axis.subVectors(point,origin)
    target.set(axis.dot(x),axis.dot(y),axis.dot(z))
  }
  function stroke(s,i,tip,out,stroke,across){
    const a=history[wrap(i-2)],b=history[wrap(i+2)],h=history[i],key=s.key
    tip.copy(h[key])
    out.subVectors(tip,h[s.body]).normalize()
    // A banking animal has appreciable angular speed. Measure its true
    // membrane deformation in the moving upper jaw frame before rotating
    // the result back into the surrounding water.
    if(s.fins){
      p.subVectors(b[s.body],a[s.body])
      stroke.subVectors(b[key],a[key]).sub(p).multiplyScalar(.25)
    }else{
      local(a[key],wrap(i-2),p)
      local(b[key],wrap(i+2),q)
      q.sub(p).multiplyScalar(.25)
      const {x,y,z}=frame[i]
      stroke.copy(x).multiplyScalar(q.x).addScaledVector(y,q.y).addScaledVector(z,q.z)
    }
    stroke.addScaledVector(out,-.76*stroke.dot(out))
    if(s.k>3){
      const breath=ease(83,95,i)*ease(119,106,i)+.57*ease(242,256,i)*ease(282,268,i)
      stroke.addScaledVector(out,.21*breath)
    }
    const rate=stroke.length()
    across.crossVectors(out,stroke)
    if(across.lengthSq()<1e-10)across.crossVectors(out,axis.set(0,1,0))
    across.normalize()
    stroke.normalize()
    return s.fins?ease(.023,.122,rate):s.wing?ease(.065,.54,rate):ease(.047,.225,rate)
  }
  const strokes=Array.from({length:360},()=>({}))
  function bake(H,driven){
    history=H;enabled=driven
    if(!enabled)return
    suspendedFront.bake(H)
    // Resolve the pressure crest once in the frame of the moving current.
    // It leaves the intake at 52. The diver first feels the edge at 58ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“59
    // and the denser shoulder at 63ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Å“65, followed by a slower decay.
    pulse.copy(H[52].mouth)
    pulse.x+=travel(52)-drift(52);pulse.z+=dolly(52)
    direction.copy(H[65].head)
    direction.x+=travel(65)-drift(65);direction.z+=dolly(65)
    direction.sub(pulse)
    frontDistance=Math.max(1,direction.length())
    direction.normalize()
    for(let i=0;i<360;i++)register(i)
    for(const s of sheets){
      for(let i=0;i<360;i++){
        const state=strokes[i][s.key]??={point:new V(),down:new V(),edge:new V(),across:new V()}
        const {point,down,edge,across}=state
        s.speed[i]=stroke(s,i,point,edge,down,across)
        down.multiplyScalar(s.speed[i])
        across.multiplyScalar(s.speed[i])
      }
      for(const a of s.sections){
        a.power=stroke(s,a.i,a.tip,a.out,a.stroke,a.across)
        a.x=travel(a.i)-breath.current(a.i);a.z=dolly(a.i)
        a.yaw=-Math.atan2(a.stroke.z,a.stroke.x)
        a.pitch=Math.asin(Math.min(1,Math.max(-1,a.stroke.y)))
      }
    }
  }
  // Each bit tags a wake kernel. Intersecting the three axis masks selects
  // only nearby candidates, in original summation order. Pad by a metre to
  // keep exact floating-point falloff tests at the edges. Beyond the tables
  // (alternate anchor rigs), fall back to testing all kernels on that axis.
  const allKernels=(1<<kernels.length)-1 // 18 kernels, one bit per delayed stroke
  const mx=new Uint32Array(256),my=new Uint32Array(256),mz=new Uint32Array(256)
  function cover(mask,center,width,bit){
    const lo=Math.max(0,Math.floor(center-width)+127)
    const hi=Math.min(255,Math.floor(center+width)+129)
    for(let i=lo;i<=hi;i++)mask[i]|=bit
  }
  function pose(f,cam){
    if(!enabled)return
    const dx=breath.current(f)-cam,dz=dolly(f)
    suspendedFront.pose(f,dx,dz)
    clock=f
    suction=ease(27,46,f)*ease(56,48,f)
    const floor=Math.floor(f)
    intake.lerpVectors(history[floor].mouth,history[wrap(floor+1)].mouth,f-floor)
    front.copy(pulse);front.x+=dx;front.z-=dz
    mx.fill(0);my.fill(0);mz.fill(0)
    for(let n=0;n<kernels.length;n++){
      const kernel=kernels[n]
      const {sheet:s,delay,flow,spin,p:base}=kernel
      const t=f-delay,i=Math.floor(t),j=i+1
      const a=strokes[wrap(i)][s.key],b=strokes[wrap(j)][s.key],u=t-i
      const r=s.radius,age=delay/(s.fins?20:32)
      const width=r*(2.03+1.57*age)
      base.lerpVectors(a.point,b.point,u)
      base.x+=travel(t)-breath.current(t)+dx
      base.z+=dolly(t)-dz
      base.addScaledVector(a.edge,r*age)
      flow.lerpVectors(a.down,b.down,u).multiplyScalar(r*(.52-.37*age))
      spin.lerpVectors(a.across,b.across,u).multiplyScalar(.61-.37*age)
      kernel.falloff=1/(width*width)
      cover(mx,base.x,width,1<<n)
      cover(my,base.y,width,1<<n)
      cover(mz,base.z,width,1<<n)
    }
    for(const s of sheets){
      const r=s.radius
      for(const a of s.sections){
        const elapsed=wrap(f-a.i+10)-10
        if(elapsed < -9||elapsed>48||a.power<.012)continue
        const carryX=a.x+dx+Math.round((f-a.i)/360)*(64-breath.current(360))
        for(let j=0;j<a.grains.length;j++){
          const g=a.grains[j],age=elapsed-g.lag
          if(age<=-7||age>=g.life)continue
          const u=Math.max(0,age/g.life),turn=1-Math.exp(-4.1*u)
          const life=ease(-7,3,age)*ease(1,.43,u)
          const curl=g.spin+g.side*turn*a.power*4.29
          const orbit=r*g.reach*(.41+.67*u)
          p.copy(a.tip)
          p.x+=carryX;p.z+=a.z-dz
          p.addScaledVector(a.out,r*(g.width*.92+.51+turn*(.62+g.drift)))
            .addScaledVector(a.stroke,orbit*Math.sin(curl)+turn*r*a.power*.97)
            .addScaledVector(a.across,g.side*r*.42+orbit*Math.cos(curl))
          const size=g.thickness*(.28+.72*a.power)*life
          const stretch=1+(s.fins?2.6:1.97)*a.power*(1-u)
          suspended.set(10000*s.k+a.i*10+j,p,size*stretch,size*.77,size*.72,curl,a.yaw,a.pitch)
        }
      }
    }
  }
  function bend(x,amount=1){
    if(!enabled)return
    let mask=(mx[Math.floor(x.x)+128]??-1)&(my[Math.floor(x.y)+128]??-1)&
      (mz[Math.floor(x.z)+128]??-1)&allKernels
    v.set(0,0,0)
    while(mask){
      const k=kernels[31-Math.clz32(mask&-mask)]
      mask&=mask-1
      q.subVectors(x,k.p)
      const weight=1-q.lengthSq()*k.falloff
      if(weight<=0)continue
      tangent.crossVectors(k.spin,q).add(k.flow)
      v.addScaledVector(tangent,weight*weight)
    }
    x.addScaledVector(v,amount)
  }
  function pressure(x,amount=1){
    if(!enabled||clock<=27||clock>=94)return
    if(suction>0){
      delta.subVectors(intake,x)
      const falloff=1-delta.lengthSq()/576
      if(falloff>0)x.addScaledVector(delta,.31*amount*suction*falloff*falloff)
    }
    if(clock<=51)return
    delta.subVectors(x,front)
    const axial=delta.dot(direction)
    if(axial<=0)return
    const width=6.5+.46*axial
    const loss=1-(delta.lengthSq()-axial*axial)/(width*width)
    if(loss<=0)return
    const lag=clock-52-10.15*axial/frontDistance
    const crest=ease(51,56,clock)*ease(-4.8,2.25,lag)*ease(28,2.25,lag)*ease(94,79,clock)
    const reach=ease(0,5,axial)*loss*loss*crest*amount
    x.addScaledVector(direction,.72*reach)
    x.addScaledVector(delta,.064*reach)
  }
  return {pose,bend,pressure,bake,sheets,impulse,silt:suspendedFront.silt}
}

function waterFront(field,cloud){
  // A thin ribbon of silt already in the approaching water, separated in
  // depth before the impact. Offsets are in metres about the shoulder pass.
  // Station, height, depth, grain radius and fractional entrainment.
  const data=[
    [.095,.19,.95,.018,1.08],[-.42,-.11,.61,.011,.91],[-.31,.23,.24,.014,1.03],
    [-.39,-.37,-.27,.022,1.06],[-.53,-.24,-.31,.012,.97],[-1.05,-.09,-.31,.015,.87],
    [.26,.23,.92,.017,1.05],[.92,.31,-.41,.013,.93],[-.04,.83,.18,.015,1.14],
    [-.63,.49,-.93,.019,1.02],[-1.27,-.02,-1.37,.014,1.08],[-1.52,-.49,-1.13,.012,.84]
  ]
  const rnd=seed(82327)
  for(let i=0;i<13;i++){
    const angle=i*2.39996,r=.92+.92*rnd()
    data.push([r*Math.cos(angle),r*Math.sin(angle),2.1-4.7*rnd(),.008+.012*rnd(),.75+.42*rnd()])
  }
  const stations=data.map(([x,y,z,size,load],id)=>{
    const flow=new V(.19+.085*rnd(),.131+.068*rnd(),.46+.13*rnd()).multiplyScalar(load)
    const spin=tau*rnd(),p=new V(x,y,z)
    // The lower edge of the stream passes on the outside of the kick.
    if(id===16)p.x-=.56
    if(id===19)p.z+=1.45
    return {id,p,flow,size,spin,delay:-.64*p.z,drag:.0018+.004*rnd()}
  })
  // Small, denser pockets gather in the lee of the shoulder and mask. Reuse
  // their parent stations so the plume travels with the same finite current.
  const pockets=new Set([0,1,3,4,6,8,10,11])
  const origin=new V(),p=new V(),v=new V(),grain=new V()
  const lateral=new V(),normal=new V(),up=new V(0,1,0)
  const silt=new T.Vector4(0,0,0,0)
  function bake(H){
    const h=H[60]
    origin.lerpVectors(h.head,h.hips,.42).add(new V(-.245,-.03,.35))
    origin.x+=travel(60)-drift(60);origin.z+=dolly(60)
  }
  function pose(f,dx,dz){
    silt.set(0,0,0,0)
    if(f<=42||f>=102)return
    for(const b of stations){
      const t=f-b.delay,age=f-60
      const s=impulse(t)-impulse(60-b.delay)
      const speed=currentSpeed(t)
      const w=b.spin+.16*age
      p.copy(origin).add(b.p).addScaledVector(b.flow,s)
      p.x+=dx+.061*Math.sin(w)
      p.y+=.062*Math.cos(w*.69)-b.drag*age
      p.z+=.053*Math.sin(w*.51)-dz
      const fade=ease(42,54,f)*ease(102,76,f)*ease(-.45,-3,p.z)
      if(fade<=0)continue
      v.copy(b.flow).normalize()
      const r=b.size*fade
      const yaw=-Math.atan2(v.z,v.x),pitch=Math.asin(v.y)
      field.set(b.id,p,r*(1.42+3.35*speed),r*.92,r*.81,0,yaw,pitch)
      if(speed<=1e-8)continue
      // Keep the beam's localized scattering density registered to the
      // moving grains. The shoulder passes through this parcel only once.
      lateral.crossVectors(up,v).normalize()
      normal.crossVectors(v,lateral)
      const load=speed*fade
      silt.x+=p.x*load
      silt.y+=p.y*load
      silt.z+=p.z*load
      silt.w+=load
      if(pockets.has(b.id)){
        const radius=(.089+4.1*b.size)*load
        grain.copy(p).addScaledVector(v,-.63*radius)
        cloud.set(b.id,grain,2.1*radius,radius,.77*radius,b.spin+.08*age,yaw,pitch)
      }
      for(let j=0;j<3;j++){
        const child=sediment(b,j,f,speed)
        grain.copy(p).addScaledVector(lateral,child.x)
          .addScaledVector(normal,child.y).addScaledVector(v,child.z)
        const size=child.radius*fade
        field.set(100+3*b.id+j,grain,size*(1.45+1.7*speed),size*.78,size*.65,0,yaw,pitch)
      }
    }
    if(silt.w>0){
      const amount=silt.w
      silt.multiplyScalar(1/amount)
      silt.w=amount/stations.length
    }
  }
  return {pose,bake,silt}
}
