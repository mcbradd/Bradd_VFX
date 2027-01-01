import * as T from '../realtime/vendor/three.module.js'
import {track,glide} from './track.js?v=4391753383564294'
import {keys} from './blocking.js?v=4391753383564294'

const {sin,cos,exp,pow,abs,max,min,PI}=Math, tau=2*PI
const mix=(a,b,t)=>a+(b-a)*t, sq=x=>x*x, bell=x=>exp(-x*x)
const sat=t=>max(0,min(1,t))
function smooth(a,b,t){const u=sat((t-a)/(b-a));return u*u*(3-2*u)}
// A timed load may straddle the loop. Fade the Gaussian tail before
// reaching the opposite side so the value and its derivative stay periodic.
function pulse(delta,width){
  const u=abs(delta-360*Math.round(delta/360))/width
  return bell(u)*(1-smooth(2.85,3.24,u))
}
const Vec=T.Vector3
const row=()=>({o:new Vec(),v:new Vec(),n:new Vec()})
const beat=track([[0,.77],[38,.68],[53,.63],[73,.29],[91,.055],[119,.09],[141,.44],[176,.98],[194,.91],[223,.52],[252,.16],[269,.084],[282,.17],[313,.64],[338,.74],[360,.77]])
const stroke=track([[0,-1],[42,-.96],[58,-.88],[73,-.61],[83,-.22],[99,.38],[125,.87],[165,.99],[200,.85],[229,.72],[255,.09],[273,-.16],[290,-.56],[312,-.96],[360,-1]])
// Heading history is sampled as a periodic curve so a seek on either
// side of the seam has the same propagated bend as uninterrupted travel.
const course=glide(keys.map(([f,yaw])=>[f,yaw]))
const reach=track([[0,.99],[22,1],[44,.84],[67,.57],[88,.287],[117,.054],[151,0],[228,0],[256,.029],[281,.262],[315,.707],[340,.928],[360,.99]])
const trim=track([[0,.202],[40,.207],[51,.215],[68,.079],[85,.049],[107,.085],[127,.112],[165,.227],[181,.237],[215,.16],[250,.013],[277,.005],[294,.063],[317,.185],[333,.192],[360,.202]])
const tuck=track([[0,0],[56,0],[79,.3],[120,.03],[192,0],[235,.15],[265,1],[284,.64],[309,.05],[360,0]])
// Positive elevation lifts the leading spar. The two power phases have
// different durations and induce different pressure histories on the web.
const elevation=track([[0,-.098],[19,.016],[40,.135],[50,.107],[58,.005],[68,-.186],[79,-.332],[89,-.362],[103,-.202],[119,-.012],[135,-.045],[155,.028],[177,.131],[194,.163],[205,.108],[221,-.074],[241,-.253],[254,-.341],[267,-.27],[284,-.016],[312,-.18],[332,-.254],[360,-.098]])
const incidence=track([[0,.186],[39,.281],[53,.066],[66,-.373],[79,-.47],[94,-.175],[114,.026],[132,.008],[160,.213],[188,.296],[202,.094],[220,-.344],[245,-.431],[269,-.217],[293,.028],[321,.117],[360,.186]])
const recoil=track([[0,-.04],[32,-.184],[54,-.124],[80,.207],[94,.226],[121,.055],[148,-.049],[182,.221],[211,.125],[245,-.317],[271,-.19],[296,.145],[330,.041],[360,-.04]])
const bend=track([[0,.088],[36,.172],[58,.109],[82,-.238],[110,-.094],[132,.031],[162,-.157],[193,-.223],[222,.047],[256,.317],[281,.048],[312,-.193],[342,-.076],[360,.088]])
// Moving sections, integrated at constant arc length from the saddle.
// Chord and surface normal turn with the local spar, including at its hook.
function step(section,prev,ds,az,el,twist){
  const {o,v,n}=section,c=cos(az),s=sin(az),a=cos(el),b=sin(el),p=cos(twist),q=sin(twist)
  if(prev)o.set(c*a,b,s*a).multiplyScalar(ds).add(prev.o)
  v.set(-s*p-c*b*q,a*q,c*p-s*b*q)
  n.set(s*q-c*b*p,a*p,-c*q-s*b*p)
}
export function buildAppendages({patch,systems,anchors,gray,throatRoot,root}){
  const init=fn=>{fn(0,0,0);systems.push(fn)}
  // Store the neutral section math in double precision. This is shared
  // shape information only, with no dependence on frame or pose history.
  function grid(nu,nv,fn){
    const data=[]
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)data.push(fn(i/nu,j/nv))
    return data
  }
  const N=86, spine=Array.from({length:N+1},row)
  init(f=>{
    spine[0].o.set(0,-2.63,-10.21)
    for(let i=0;i<=N;i++){
      const t=i/N,ph=tau*f/180-6*t
      spine[i].flow=1.35+2.6*sin(tau*f/180-7*t)
      const follow=f-13*t-33*t*t,channel=smooth(.095,.48,t)
      const lean=recoil(follow-7*t),tailLift=elevation(follow-13*t)
      const trail=(course(f)-course(f-108*t-21*t*t))*PI/180
      const a=trail*smooth(.013,.59,t)+.121*sin(ph)*t
        +.106*sin(10*t-tau*f/180)*smooth(.61,.98,t)+channel*.64*bend(follow)
      step(spine[i],spine[i-1],1.032,a-PI/2,.143*bell((t-.085)/.146)+.093*sin(ph-1)*smooth(.06,.32,t)+.055*tuck(f-14*t)*smooth(.025,.26,t)+.246*smooth(.64,.94,t)-trim(f-4*t)*smooth(.02,.32,t)+channel*(.335*tailLift-.04),
        .37*sin(ph+.4)*t+1.052*tuck(f-10*t)*smooth(.03,.48,t)+lean*1.48*smooth(.037,.39,t))
    }
  })
  const mantleSamples=grid(52,N,(u,t)=>{
    const c=cos(u*tau),s=sin(u*tau),flare=bell((t-.727)/.247)
    const tail=pow(max(0,1-t**6),.67)*(.581+.419*smooth(0,.123,t))
    const thick=(3.42+1.48*bell((t-.11)/.17)+1.78*flare)*tail*(1-.78*smooth(.70,.992,t))
    const w=(7.07+.67*bell((t-.105)/.16)+8.82*flare)*tail*(1-.76*smooth(.73,.986,t))
    const section=spine[Math.round(N*t)]
    const saddle=1-smooth(.031,.224,t),sink=1-smooth(0,.024,t)
    const x=s*mix(w,9.45-14.66*t-2.31*sink,saddle)
    return {section,x,bias:mix(thick,7.15-16.02*t-1.93*sink,saddle)*c*(1-.67*s*s*flare),
      gain:t*tail*s*s,fall:1-.52*smooth(.76,1,t),edge:tail*.22*c*bell((abs(s)-.62)/.136)}
  })
  function mantle(p,u,t,f,k,m,i){
    const z=mantleSamples[i],{o,v,n}=z.section,x=z.x
    const y=z.bias+z.gain*z.section.flow*z.fall+z.edge
    p.copy(o).addScaledVector(v,x).addScaledVector(n,y)
  }
  mantle.fillGrid=(P,p,f,k,b)=>{
    for(let i=0;i<P.length/3;i++){
      mantle(p,0,0,f,k,b,i)
      P[3*i]=p.x;P[3*i+1]=p.y;P[3*i+2]=p.z
    }
  }
  const body=patch('C5.trunk.mantle.tail',52,N,mantle).animate()
  body.userData.ids=['C5.trunk','C5.mantle','C5.tail']
  // Dorsal has a single blade with a soft folded lip and a return at the tip.
  anchors.crest??=new Vec()
  const crestTable=Array.from({length:33},(_,i)=>{
    const a=tau*(i/32),q=cos(a)
    return {q,s:sin(a),scale:1+.29*q+.14*cos(3*a)}
  })
  const crestRows=Array.from({length:39},()=>({}))
  function crest(p,u,t,f,k,m,i){
    const ind=Math.round(t*38),r=crestRows[ind]
    if(u===0){
      const pinch=pow(1-t,.58)
      const upright=pulse(f-119,36),sweep=smooth(.48,1.22,t),z=-13.24-1.08*t-(8.83-9.32*upright+3.46*tuck(f))*sweep
      const y=1.43+(10.69-3.348*upright)*(1-sq(1-t))-(1.045-1.965*upright)*sweep
      const w=pinch*(3.61-.869*sin(PI*t))
      const h=pinch*(9.16-3.93*sin(PI*t)+1.32*tuck(f))
      r.w=w;r.h=h;r.y=y;r.z=z;r.upright=upright;r.sweep=sweep;r.wave=sin(tau*f/180)+1.87*recoil(f-6*t);r.tuck=tuck(f)
    }
    const {q,s,scale}=crestTable[Math.round(u*32)]
    p.set(s*r.w*scale-3.03*t*t+.86*sin(t*PI)+1.28*t*t*r.wave-2.17*t*t*r.tuck,r.y-q*r.h*(.058-(.548-.444*r.upright)*r.sweep),r.z+q*r.h)
  }
  init(f=>crest(anchors.crest,0,1,f))
  patch('C6.crest',32,38,crest,gray,false).animate()

  // The bulbous front of each closed foil tapers to a much thinner trailing
  // web. A second shallow roll leads out of the full section at the temple.
  for(const sign of [1,-1]){
    const side=sign>0?'R':'L'
    // Root sections are laid into the moving cheek and broaden directly
    // into each web. The two surfaces overlap inside the shared saddle.
    const skin=root.getObjectByName('C2.sockets.lids.orbitalRails.'+side).geometry
    const endpoint=new Vec(),endpoint2=new Vec()
    function fin(low){
      const count=low?62:78,sections=Array.from({length:count+1},row)
      const length=low?52.45:66
      init(f=>{
        sections[0].o.set(6.67,low?-1.04:.87,low?-5.5:-6.28)
        for(let j=0;j<=count;j++){
          const t=j/count,d=length*t,lag=f-13.5*t,flap=beat(lag),bank=sign*stroke(lag),fold=tuck(lag)
          const far=!low&&sign<0?reach(f-11*t):smooth(-.08,.9,bank),wave=tau*f/180-4.1*t+.61*sign
          const start=smooth(0,8,d)
          // First load on the near shoulder. Outboard sections catch later.
          const sweepTime=f-(sign<0?4.75:-1.75)-(low?9.5:0)-20*t-8*t*t
          const lift=elevation(sweepTime),pitch=incidence(sweepTime)
          const inner=smooth(7.96,16.64,d),tip=smooth(.49,.93,t)
          let az,el,roll
          if(!low){
            az=mix(-.54-.227*fold-.176*flap-.192*t,.902+.151*t,far*(sign<0?1:0))
            if(sign>0)az+=.079*fold-.416*far
            else az+=.692*fold*(1-far)
            el=-.078+flap*(.16+.778*smooth(3,20,d))+.055*sin(wave)
              +.014*far-(sign<0?.303:0)*far*(smooth(.025,.30,t)-1.79*smooth(.399,.661,t))+.105*smooth(.35,.91,t)-.142*fold*bell((t-.493)/.241)+.219*fold*smooth(.34,.75,t)-.87*flap*(1-(sign<0?far:0))*smooth(.247,.555,t)-.067*fold+.087*bell((d-6)/4.5)-.159*bell((((lag+64)%360)-180)/11)*smooth(0,12,d)
              +.09*sin(8*t-.5)-(2.964-.065*fold)*smooth(.777-.023*fold,.98-.058*fold,t)-.318*far*(sign>0?1:0)
            roll=mix(.45,.764+.225*far-.322*max(0,-bank)*(1-flap),start)+.103*sin(7.7*t+.7+wave)
              -.69*smooth(.55,.9,t)
          }else{
            az=-.939-.09*sin(6*t)-.138*fold+.067*sin(wave)-.157*far+.034*flap-.163*max(0,-bank)*smooth(.23,.51,t)+.842*smooth(.78,.97,t)
            el=.002-.763*bell((d-12.35)/5.88)-.512*start+.091*sin(wave)-.049*fold-.052*sin(PI*3*t)+.149*far-.137*max(0,-bank)*flap+.253*flap*max(0,-bank)*smooth(.209,.49,t)
              -2.29*smooth(.828,.986,t)
            roll=-.21-.227*start+.138*sin(wave)+.6*smooth(.5,.9,t)
          }
          const sec=sections[j]
          const recoilRate=lift-elevation(sweepTime-13)
          if(low){
            az+=inner*(.29*pitch-.21*lift)
            el+=inner*(.334*lift+.306*recoilRate)
            roll+=inner*(.389*pitch+.106*sign*lift)
          }else{
            if(sign>0){
              // The far wing slips forward through the turn, flattening
              // its web before the lower fin begins its own recovery.
              const hold=smooth(.13,.37,t)
              az+=hold*(.58*pulse(f-132,55)-.247*pulse(f-46,25)+.195*pulse(f-222,29)-.064*pulse(f-271,23))
              el+=hold*(.151*pulse(f-88,17)-.142*pulse(f-56,18))
              roll-=smooth(.07,.21,t)*.56*pulse(f-123,25)
              el+=smooth(.10,.18,t)*.15*pulse(f-118,22)
            }
            const sideLoad=sign>0?.926:1.064
            const open=sign>0?max(0,-bank):max(0,bank)
            const thrust=sideLoad*(lift-.101*open)-(sign>0?.119*pulse(sweepTime-42,18):0)
            az+=inner*(.322*pitch-.143*lift)+.17*tip*recoilRate
            el+=inner*((1.21-.43*t)*thrust+.246*recoilRate-.527*tip*recoilRate)
            roll+=smooth(9.1,20.15,d)*((.83+.34*t)*pitch+.273*recoilRate)
          }
          const joint=smooth(0,6.7,d)
          step(sec,sections[j-1],length/count,mix(-.435,az,joint),mix(low?.129:.166,el,joint),mix(low?-.19:.24,roll,joint))
          sec.joint=smooth(3.2,15.64,d)
          const w=low?10.49+4.655*bell((t-.417)/.15)-.43*t:
            9.09+(4.88+(sign<0?11.47:7.15)*far)*bell((t-.405)/.208)+1.103*sin(PI*t)
          sec.width=w*(.4+.6*smooth(0,5,d))*(1-.71*smooth(.5,.88,t))*pow(1-t**11,.59)
          sec.radius=(low?1.76:1.655)*(1-.48*smooth(.025,.36,t))*pow(1-t,.61)
          sec.camber=(low?1.01:-1)*start*sec.width*(.069+.023*sin(wave+.5))
          sec.loading=pitch*smooth(10.3,19.5,d)
          sec.phase=wave
          sec.gather=sin(18*t+wave)
          sec.waveSin=.315*sin(wave)
          sec.fan=tuck(f)
        }
      })
      function bladeShape(u,t){
        const r=sections[Math.round(t*count)],a=u*tau,c=cos(a),s=sin(a),q=.5-.5*c
        const root=1-smooth(.055,.36,t)
        const rail=bell((q-.07)/.124),rib=bell((q-.32-.064*sin(5*t))/.071)
        const d=length*t
        return {r,s,c,q,u,t,
          relief:sign*(low?1.44:sign>0?-(.238+.138*smooth(.04,.29,-s))*smooth(7.4,9.58,d):0)*s*bell((q-.906)/.247)*bell((d-10.21)/5.13)*smooth(14.14,12.47,d),
          profile:.313+.49*root+1.16*rail+.274*rib+(low?.094:.212-.151*smooth(.81,.97,q)*smooth(.25,.385,t))*c,
          rib:.228*rail+.215*rib,lip:.658+root,
          foldPhase:17*q+4*t,short:.062*cos(34*q-4*t),
          softness:low?1-.93*smooth(.52,.936,q):1,
          flute:.344*sin(19*q+4*t)+.111*cos(31*q-3*t),gain:bell((t-.34)/.223),
          gather:smooth(.69,1,q),
          lead:low?1.303*bell((t-.376)/.181)*(1-q)*(1-smooth(.63,.82,t)):0,
          fan:bell((t-.403)/.185)*(1-.89*q)*(1-smooth(.61,.87,t)),
          aft:1.69+.078*sin(q*21-4*t),span:smooth(0,12.03,d),
          pinch:smooth(0,5.6,d),roll:bell((s+.291)/.165)-.61*bell((s+.58)/.18),arm:sin(PI*d/16.93)}
      }
      const foilSamples=grid(low?36:44,count,bladeShape)
      const attachmentSamples=new Map()
      function blade(p,u,t,f,k,m,i){
        // Filament roots can query coordinates between the UV samples.
        let z0
        if(i===undefined){
          const index=t*2+u
          z0=attachmentSamples.get(index)
          if(!z0||z0.u!==u||z0.t!==t){z0=bladeShape(u,t);attachmentSamples.set(index,z0)}
        }else z0=foilSamples[i]
        const {r,s,c,q}=z0
        const bulge=s*r.radius*z0.profile
        const arc=-r.camber*(s*s+.126*sin(3*PI*q+r.phase)*s*s)
        const folds=.127*sin(z0.foldPhase+r.waveSin)+z0.short
        const funnel=r.camber*(z0.rib+folds*s*s)*z0.lip
        const flutes=low?z0.flute*r.camber*s*s*z0.gain:0
        const gather=z0.gather*(i===undefined?sin(18*t+r.phase):r.gather)*r.camber
        p.copy(r.o).addScaledVector(r.v,(.383-q)*r.width-.35*gather+z0.lead).addScaledVector(r.n,bulge+arc+(funnel+.82*gather+flutes)*z0.softness-r.loading*r.width*.175*sq(q))
        const joint=1-r.joint
        p.x*=sign
        if(low){
          p.x-=sign*z0.fan*(1.08+1.36*r.fan)
          p.y+=z0.fan*(.35+.81*r.fan)
          p.z+=z0.fan*z0.aft
        }
        if(!joint)return
        const v=low?-11.54+9.83*s:-3.76+10.33*s
        const ix=v+112,h=Math.floor(ix),offset=113*18
        endpoint.fromBufferAttribute(skin.attributes.position,offset+h%112)
        endpoint2.fromBufferAttribute(skin.attributes.position,offset+(h+1)%112)
        endpoint.lerp(endpoint2,ix-h)
        const {span,pinch,roll,arm}=z0,contour=sin(PI*span)
        const x=endpoint.x+sign*(-.596+.267*c-.075*pinch+3.225*span+.198*roll*arm)
        const y=endpoint.y+(low?-4.27:-.253)*span+.243*contour+(low?1.732:.493)*arm*s
        const z=endpoint.z-.079-(1-c)*(.581+2.114*pinch)-4.749*span+.306*roll*arm
        p.x=mix(p.x,x,joint)+z0.relief
        p.y=mix(p.y,y,joint)
        p.z=mix(p.z,z,joint)
      }
      blade.fillGrid=(P,p,f,k,b)=>{
        for(let i=0;i<P.length/3;i++){
          blade(p,0,0,f,k,b,i)
          P[3*i]=p.x;P[3*i+1]=p.y;P[3*i+2]=p.z
        }
      }
      const part=patch((low?'C6.lowerFins.':'C6.wings.')+side,low?36:44,count,blade,gray,sign>0)
      const foil=part.animate(false,true)
      const stride=(low?37:45)*3,buffer=new Float32Array(17*stride)
      const mask=new Float32Array(17*stride/3)
      for(let j=2;j<=15;j++)for(let h=0;h<stride/3;h++){
        mask[j*(stride/3)+h]=.19*smooth(2,6,j)*(1-smooth(13,16,j))*
          (low?bell((h-16)/6.5):bell((h-39)/4.8))
      }
      init(()=>{
        const P=foil.geometry.attributes.position
        const a=P.array
        for(let n=0;n<7;n++){
          buffer.set(a.subarray(0,buffer.length))
          for(let j=2;j<=15;j++)for(let h=1;h<stride/3-1;h++){
            const i=j*stride+3*h,w=mask[i/3]
            for(let q=i;q<i+3;q++)a[q]=(1-4*w)*buffer[q]+w*(buffer[q-3]+buffer[q+3]+buffer[q-stride]+buffer[q+stride])
          }
        }
        part.normals()
      })
      // Carry the tangent of the cheek over the join. Only the first
      // section rows beside the moving socket receive its surface normal.
      const near=new Vec(),next=new Vec(),n=new Vec()
      const attr=foil.geometry.attributes,cols=low?36:44
      const tangentPins=[]
      for(let j=0;j<=12;j++){
          const d=length*j/count,blend=.904*(1-smooth(2.6,9.31,d))
          for(let i=0;i<=cols;i++){
            const a=tau*i/cols,s=sin(a),c=cos(a)
            const u=112+(low?-11.54+9.83*s:-3.76+10.33*s),h=Math.floor(u)
            const k=j*(cols+1)+i,src=skin.attributes.normal
            const offset=113*(19+Math.min(6,j))
            tangentPins.push({k,src,a:offset+h%112,b:offset+(h+1)%112,t:u-h,gain:blend*smooth(-.75,.31,c)})
          }
      }
      init(()=>{
        for(let i=0;i<tangentPins.length;i++){
            const {k,src,a,b,t,gain}=tangentPins[i]
            near.fromBufferAttribute(src,a).lerp(next.fromBufferAttribute(src,b),t)
            n.fromBufferAttribute(attr.normal,k)
            const tangent=near.dot(n)
            if(tangent<0)near.negate()
            n.lerp(near,gain*smooth(.08,.38,abs(tangent))).normalize()
            attr.normal.setXYZ(k,n.x,n.y,n.z)
        }
      })
      return blade
    }
    const upper=fin(false), lower=fin(true)
    // Round longitudinal sections carry a short fold across the two
    // moving spar roots. Sample both sides of the real, posed leading lip.
    const dorsal=root.getObjectByName('C6.wings.'+side).geometry.attributes
    const ventral=root.getObjectByName('C6.lowerFins.'+side).geometry.attributes
    const wing=anchors['wing'+side]=new Vec()
    init(()=>wing.fromBufferAttribute(dorsal.position,42*45+22))
    const w=44,H=20,lip=[]
    const pin=(width,j,h)=>{
      const row=Math.floor(j),col=Math.floor(h)
      const a=h-col,b=j-row,inv=a+b>1,s=inv?-1:1
      const i=row*width+col+(inv?width+1:0)
      return {i,j:i+s,k:i+s*width,a:inv?1-a:a,b:inv?1-b:b}
    }
    const mid=new Vec(),far=new Vec()
    function read(p,src,r){
      p.fromBufferAttribute(src,r.i).multiplyScalar(1-r.a-r.b)
      p.addScaledVector(mid.fromBufferAttribute(src,r.j),r.a)
      p.addScaledVector(far.fromBufferAttribute(src,r.k),r.b)
      return p
    }
    for(let i=0;i<=w;i++){
      const a=tau*i/w,d=.5+.5*sin(a),s=.5-.5*cos(a)
      const j=4.82+d*9.3,h=1.437
      lip.push({d,s,lo:pin(37,j,h),hi:pin(45,j,44-h),a:new Vec(),b:new Vec(),n:new Vec(),m:new Vec()})
    }
    init(()=>{
      for(const r of lip){
        read(r.a,ventral.position,r.lo);read(r.b,dorsal.position,r.hi)
        read(r.n,ventral.normal,r.lo).normalize();read(r.m,dorsal.normal,r.hi).normalize()
        r.a.y-=.074;r.b.y+=.074
        r.a.addScaledVector(r.n,-.093);r.b.addScaledVector(r.m,-.093)
      }
    })
    const dr=new Vec(),dt=new Vec(),normal=new Vec()
    const saddle=grid(w,H,(u,t)=>{
      const i=Math.round(u*w),{a,b,d,s}=lip[i]
      const left=lip[i>0?i-1:w-1],right=lip[i<w?i+1:1]
      const arc=sin(PI*t),rim=sin(PI*d)
      const fold=.182*bell((t-.51+.145*d)/.126)-.118*bell((t-.69+.134*d)/.133)
        +.15*bell((t-.213+.08*d)/.095)
      return {a,b,d,left,right,arc,t,rim,fold,depth:abs(cos(tau*u))*(.107+.268*arc*(.53+.47*d)),
        base:-.094+.202*rim-.78*d*d,z:arc*(.097+.13*rim-.17*fold+.55*d*d)}
    })
    function shoulder(p,u,v,f,k,m,i){
      const {a,b,d,left,right,arc,t,rim,fold,depth,base,z}=saddle[i]
      p.lerpVectors(a,b,t)
      dr.lerpVectors(right.a,right.b,t).sub(dt.lerpVectors(left.a,left.b,t))
      dt.subVectors(b,a)
      normal.crossVectors(dr,dt).normalize().multiplyScalar(sign)
      p.addScaledVector(normal,depth)
      p.x+=sign*arc*(base+(fold+.036*sin(8*d+tau*f/180))*(.2+.8*rim))
      p.z+=z
    }
    shoulder.fillGrid=(P,p,f,k,b)=>{
      for(let i=0;i<P.length/3;i++){
        shoulder(p,0,0,f,k,b,i)
        P[3*i]=p.x;P[3*i+1]=p.y;P[3*i+2]=p.z
      }
    }
    const web=patch('C6.wings.saddle.'+side,w,H,shoulder,gray,sign<0)
    const collar=web.animate(false,true).geometry.attributes
    const temp=new Float32Array(collar.position.count*3)
    const face=new Vec(),cheek=new Vec()
    init(()=>{
      // Fair the interior spanning vertices, keeping both moving lips fixed.
      const stride=3*(w+1),P=collar.position.array
      for(let pass=0;pass<5;pass++){
        temp.set(P)
        for(let j=1;j<H;j++)for(let h=0;h<=w;h++){
          const k=j*stride+3*h,left=k+(h?-3:stride-6),right=k+(h===w?6-stride:3)
          for(let c=0;c<3;c++){
            P[k+c]=temp[k+c]*.35+.23*(temp[left+c]+temp[right+c])+.095*(temp[k+c-stride]+temp[k+c+stride])
          }
        }
      }
      web.normals()
      for(let j=0;j<=H;j++){
        const wt=1-smooth(.02,.40,min(j,H-j)/H)
        for(let i=0;i<=w;i++){
          const r=lip[i],k=j*(w+1)+i,base=j<H/2?r.n:r.m
          face.fromBufferAttribute(collar.normal,k)
          face.lerp(base,wt*smooth(.1,.365,base.dot(face))).normalize()
          cheek.lerpVectors(r.n,r.m,j/H).normalize()
          face.lerp(cheek,.943*(1-smooth(.07,.34,r.d))*(1-smooth(.12,.53,r.s))*smooth(-.39,.18,face.dot(cheek))).normalize()
          collar.normal.setXYZ(k,face.x,face.y,face.z)
        }
      }
    })
    // Gular membrane runs from the last pleats into the returning inner
    // edge of the lower foil. Relief follows the free lobes in the current.
    const gular=root.getObjectByName('C3.jaw_C4.pleats.lobes').geometry
    const pleat=Array.from({length:41},()=>new Vec())
    init(()=>{
      for(let j=0;j<=40;j++){
        const u=Math.round(144+sign*(77+4*sin(PI*j/40)))
        pleat[j].fromBufferAttribute(gular.attributes.position,289*Math.round(j*.48)+u)
      }
    })
    const tissue=grid(52,40,(u,t)=>{
      const q=cos(tau*u),s=sin(tau*u),v=.5-.5*q,skin=pleat[Math.round(40*t)]
      const arc=sin(PI*t),flare=pow(max(0,arc),.67)
      const lobe=bell((t-.66)/.34)
      const length=4.06*flare*(1+.09*t)
      const groove=18.5*v+3.5*t+.314*sin(v*11-2*t)
      const muscles=pow(.5+.5*cos(groove+.42*sin(groove)),1.43)
      return {q,s,v,skin,arc,flare,lobe,length,muscles,turn:smooth(.35,1,t),base:8.36-.21*sin(t*PI)-1.55*t}
    })
    function gusset(p,u,t,f,k,m,i){
      const {q,s,v,skin,arc,flare,lobe,length,muscles,turn,base}=tissue[i],phase=tau*f/180
      const edge=lobe*(.269*muscles+.234*sin(v*8+phase))
      const x=abs(skin.x)*.129+.871*base
      const y=-2.53-11.85*t+.46*sin(phase-5*t)*arc
      const z=-6.43-9.71*t
      p.x=sign*(x+s*(1.71+.587*muscles)*flare*(1-.58*turn)-edge*turn*flare-.37*q*flare)
      p.y=y-s*flare*(.38+.67*turn)-edge*flare-2.61*q*arc
      p.z=z+length*q+.62*edge*turn*flare
    }
    gusset.fillGrid=(P,p,f,k,b)=>{
      for(let i=0;i<P.length/3;i++){
        gusset(p,0,Math.floor(i/53)/40,f,k,b,i)
        P[3*i]=p.x;P[3*i+1]=p.y;P[3*i+2]=p.z
      }
    }
    patch('C6.lowerFins.gularWeb.'+side,52,40,gusset,gray,sign>0).animate()
    const insertions=[
      [.49,26,0],[.62,31,0],[.57,34,0],[.25,33,0],
      [.46,28,.27],[.25,29,.292],[.125,25,.36],
      [.15,23,.405],[.09,21,.339],[.118,28,.313],
      [1.24,30,.169],[1.062,32,.201]
    ]
    for(let i=0;i<insertions.length;i++){
      const [width,span,base]=insertions[i],basepoint=new Vec(),end=new Vec(),axis=new Vec()
      const vent=i<4,high=i>=10,length=span*(1+sign*.09*sin(i*1.78+1))
      const samples=44,sections=Array.from({length:samples+1},row)
      init((f,k)=>{
        if(vent){
          read(basepoint,gular.attributes.position,pin(289,44*(.58-.028*i),144+288*sign*(.141+.034*i)))
          basepoint.y+=.395
          axis.set(-.234,-.984,-.48).normalize()
        }
        else {
          const blade=high?upper:lower
          const u=high?17/44:15/36
          blade(basepoint,u,base,f)
          blade(end,1-u,base,f)
          basepoint.lerp(end,.5)
          blade(end,.5,base,f)
          axis.subVectors(end,basepoint).normalize()
          axis.x*=sign
          if(!high){axis.z-=.08;axis.normalize()}
          else if(sign>0){const spill=pulse(f-222,16)
            axis.z-=.95+.328*spill;axis.x+=-.26+.123*pulse(f-127,17)+(i===10?-.137:.357+.148*pulse(f-237,10))*spill;axis.y+=.92+.42*spill;axis.normalize()}
        }
        sections[0].o.copy(basepoint)
        sections[0].o.x*=sign
        // Keep the departure tangent on a continuous branch about aft.
        const yaw=Math.atan2(axis.x,-axis.z)-PI/2,tilt=Math.asin(axis.y)
        for(let j=0;j<=samples;j++){
          const t=j/samples,ph=tau*f/180-7.37*t+i*1.48+sign*.47
          const w=sin(ph)+.49*sin(2*ph+.48*i),bank=stroke(f-18*t)
          const wake=incidence(f-6-30*t-2*i)*smooth(.04,.59,t)
          const az=-1.395-.154*wake+(high?sign<0?.55*pulse(f-91,26):(.398-.129*pulse(f-177,20)+.504*pulse(f-109,31)+.289*pulse(f-132,21)*smooth(.22,.61,t))*smooth(-.6,.63,bank)+.883*tuck(f-6*t):0)-(vent?.278:0)+.238*sin(ph+.96)+.071*sin(2*ph)+sign*(-.56*bank-1.67*tuck(f-17*t))*smooth(0,.55,t)
          const down=vent?-.536-.17*bell((i-.1)/1.3):high?(sign>0?.458+.238*pulse(f-112,31)-.247*pulse(f-46,21)*smooth(.11,.68,t)-.127*pulse(f-182,21)*smooth(.26,.74,t)-.985*tuck(f-4*t)*smooth(.26,.56,t)+.313*pulse(f-180,29)*smooth(.081,.287,t)-.421*smooth(.24,.77,t)*smooth(.19,.8,-bank):.179):-.063-.357*bell((t-.454)/.287)
          const el=down+.213*wake+(high?.437:.301)*w-(vent?.44:high?(sign>0?.354:.817):0)*bell(t/.236)+.102*sin(i*2.37)
          const out=smooth(.065,vent?.267:high?.34:.30,t)
          step(sections[j],sections[j-1],length/samples,mix(yaw,az,out),mix(tilt,el,out),4.13*t+.731*sin(ph)+i*.697-.507*wake)
        }
      })
      const ribbon=grid(8,samples,(u,t)=>{
        const r=sections[Math.round(t*samples)],a=u*tau
        const w=width*pow(1-t,.7)*(.592+.309*bell(t/.128)+.164*sin(t*13+i))*smooth(0,high?.191:.056,t)
        return {r,x:w*cos(a),y:w*(width>.24?.235:.59)*sin(a)}
      })
      function streamer(p,u,t,f,k,m,idx){
        const c=ribbon[idx],r=c.r
        p.copy(r.o).addScaledVector(r.v,c.x).addScaledVector(r.n,c.y)
        p.x*=sign
      }
      streamer.fillGrid=(P,p,f,k,b)=>{
        for(let i=0;i<P.length/3;i++){
          streamer(p,0,0,f,k,b,i)
          P[3*i]=p.x;P[3*i+1]=p.y;P[3*i+2]=p.z
        }
      }
      patch((width>.23?'C7.ribbons.':'C7.tendrils.')+side+(vent?'V'+(i+1):high?'U'+(i-9):'F'+(i-3)),8,samples,streamer,gray,sign>0).animate()
    }
  }
}
