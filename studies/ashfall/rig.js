import {blocking,mix,smooth} from './stage-space.js?v=2'

export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const mul=(v,k)=>[v[0]*k,v[1]*k,v[2]*k]
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const unit=v=>mul(v,1/Math.max(1e-12,Math.hypot(...v)))
export const blend=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k))
const down=[0,1,0],right=[1,0,0],back=[0,0,1]
export function rotate(v,[x=0,y=0,z=0]=[]){
 const c=Math.cos,s=Math.sin
 let [a,b,d]=v
 ;[b,d]=[b*c(x)-d*s(x),b*s(x)+d*c(x)]
 ;[a,d]=[a*c(y)+d*s(y),-a*s(y)+d*c(y)]
 return [a*c(z)-b*s(z),a*s(z)+b*c(z),d]
}
const orient=a=>[right,down,back].map(v=>rotate(v,a))
const transform=([x,y,z],p)=>add(add(mul(x,p[0]),mul(y,p[1])),mul(z,p[2]))
const position=(joint,p)=>add(joint.origin,transform(joint.axes,p))
function basis(direction,hint){
 const y=unit(direction)
 let z=cross(hint,y)
 if(dot(z,z)<.002)z=cross(back,y)
 z=unit(z)
 return [unit(cross(y,z)),y,z]
}
// Joint origins in the neutral bind pose. A shared axis convention makes
// rest positions well-defined even across an elbow or flexing waistband.
export const rest={hips:[0,-1.02,0],waist:[0,-1.22,0],chest:[0,-1.48,0],neck:[0,-1.615,0],head:[0,-1.785,0]}
for(const side of [-1,1]){
 const addJoint=(key,x,y,z=0)=>{rest[key+side]=[side*x,y,z]}
 addJoint('thigh',.121,-.984)
 addJoint('shin',.121,-.550)
 addJoint('ankle',.121,-.113)
 addJoint('upper',.238,-1.483)
 addJoint('fore',.238,-1.155)
 addJoint('bend',.238,-1.155)
 for(let i=0;i<4;i++)addJoint('tip'+i+':',.248-.003*i,-.709,(i-1.5)*.029)
 addJoint('palm',.238,-.856)
 addJoint('fingers',.238,-.751)
 addJoint('thumb',.238,-.811,-.036)
}
export const names=Object.keys(rest)
export const index=Object.fromEntries(names.map((name,i)=>[name,i]))
const windowed=(a,b,c,d,f)=>smooth(a,b,f)*(1-smooth(c,d,f))
function bendJoint(a,b,hint,l,r){
 const axis=unit(sub(b,a)),len=Math.hypot(...sub(b,a))
 const along=Math.min(l,Math.max(.025,(len*len+l*l-r*r)/Math.max(.0001,2*len)))
 const out=unit(sub(hint,mul(axis,dot(axis,hint))))
 return add(add(a,mul(axis,along)),mul(out,Math.sqrt(Math.max(0,l*l-along*along))))
}
export function pose(s,p){
 const {frame:f,anchor}=s
 const {root,l,r}=blocking(f)
 const joints={}
 function set(key,origin,axes,stretch=1){
    joints[key]={origin,axes:[axes[0],mul(axes[1],stretch),axes[2]]}
    return joints[key]
 }
 const lens=(x,y,z)=>sub([(x-640)*z/1152,(y-352)*z/1152,z],anchor)
 const bodyTurn=1.30-1.24*smooth(60,111,f)+.76*smooth(158,206,f)-.30*smooth(245,309,f)
 const early=1-smooth(22,56,f)
 const bow=smooth(307,332,f)
 const pull=windowed(174,200,221,262,f)
 const lookUp=windowed(101,143,161,184,f)
 const hipTurn=bodyTurn*.77
 const pelvis=set('hips',root,orient([0,hipTurn,0]))
 const z=anchor[2]+root[2]
 const aim=lens(p[7],p[8],z+.03*pull-.063*bow-.041*early)
 const chest=add(root,mul(unit(sub(aim,root)),Math.max(.408,Math.min(.558,Math.hypot(...sub(aim,root))))))
 const upper=basis(sub(root,chest),orient([0,bodyTurn,0])[0])
 const thorax=set('chest',chest,upper)
 set('waist',blend(root,chest,.43),basis(sub(root,chest),orient([0,(bodyTurn+hipTurn)*.5,0])[0]))
 const tilt=.085-.73*lookUp-.15*pull+.58*bow
 const glance=1.44-.96*smooth(68,97,f)-.65*smooth(110,134,f)+1.69*smooth(140,181,f)-.42*smooth(214,264,f)+.27*bow
 const headAim=lens(p[4],p[5],z-.012-.014*early-.107*bow)
 const diff=sub(headAim,chest)
 const helmet=add(chest,mul(unit(diff),Math.max(.218,Math.min(.395,Math.hypot(...diff)))))
 set('neck',blend(chest,helmet,.45),basis(sub(chest,helmet),upper[0]))
 set('head',helmet,orient([tilt,glance,.095*pull-.06*bow]))
 for(const side of [-1,1]){
    const hip=position(pelvis,[side*.121,.036,0])
    const foot=side===1?r:l
    const ankle=add(foot,[0,-.113,0])
    const knee=bendJoint(hip,ankle,rotate([side*.34,.2,-1],[0,hipTurn,0]),.44,.45)
    const thighRight=orient([0,hipTurn+side*.14,0])[0]
    const footTurn=(side===1?.9:1.18)*(1-smooth(side===1?55:74,side===1?86:100,f))+side*.14
    const shinRight=orient([0,footTurn,0])[0]
    const limb=(name,a,b,hint,len)=>set(name+side,a,basis(sub(b,a),hint),Math.hypot(...sub(b,a))/len)
    limb('thigh',hip,knee,thighRight,.434)
    limb('shin',knee,ankle,shinRight,.437)
    set('ankle'+side,ankle,orient([0,footTurn,0]))
    const i=side===1?11:19
    const target=(k,depth)=>lens(p[i+2*k],p[i+2*k+1],z+depth)
    const socket=position(thorax,[side*.238,.003,0])
    const shoulder=blend(socket,target(0,socket[2]-root[2]),.44)
    // Two measured rays define the elbow and wrist. Regularize their
    // depths with the rest lengths and the known grip plane, retaining
    // foreshortening through the turn and recoil.
    const reach=1-smooth(12,27,f)
    const sign=-side
    const turn=Math.sin(bodyTurn)
    const elbowZ=sign*(.245*turn+.025)-.03+.084*pull
    const wristZ=mix(sign*.24*turn-.132-.16*pull,side===1?.007:.114,reach)
    let wrist=target(2,wristZ)
    let elbow=target(1,elbowZ)
    for(let j=0;j<5;j++){
      const a=sub(elbow,shoulder),b=sub(wrist,elbow)
      const la=Math.max(.12,Math.hypot(...a)),lb=Math.max(.12,Math.hypot(...b))
      const da=unit(add(anchor,elbow)),db=unit(add(anchor,wrist))
      const u=dot(a,da)/la,v=-dot(b,da)/lb,w=dot(b,db)/lb
      const upperError=.331-la,lowerError=.30-lb
      elbow=add(elbow,mul(da,.45*(u*upperError+v*lowerError)))
      wrist=add(wrist,mul(db,.51*w*lowerError*(1-.82*reach)))
    }
    const extend=(a,b,len)=>{
      const v=sub(b,a),l=Math.hypot(...v)
      return add(a,mul(unit(v),Math.max(.72*len,Math.min(1.15*len,l))))
    }
    // Route both elbows outside the two rows of equipment. The far
    // elbow stays behind the pane's second contact during release.
    const clear=1-smooth(12,43,f)
    elbow=add(elbow,mul(side===1?[-.087,.028,-.16]:[.009,.025,-.121],clear))
    elbow=extend(shoulder,elbow,.328)
    wrist=blend(extend(elbow,wrist,.299),wrist,reach)
    // Seat the fitted glove pads against the pressure rim. Apply this
    // offset in the lab normal direction, including the first release.
    const seat=(side===1?.009:.017)*(1-smooth(14,26,f))
    wrist=add(wrist,mul([.951,0,-.31],seat))
    const aimHand=target(3,wrist[2]-root[2]-.03)
    const hint=unit(add(upper[0],mul(upper[2],side*.12)))
    const ua=limb('upper',shoulder,elbow,hint,.328)
    const fore=limb('fore',elbow,wrist,hint,.299)
    const middle=add(unit(ua.axes[1]),unit(fore.axes[1]))
    set('bend'+side,elbow,basis(middle,add(ua.axes[0],fore.axes[0])))
    const handDir=unit(blend(unit(sub(wrist,elbow)),unit(sub(aimHand,wrist)),.86))
    const handAxes=basis(handDir,fore.axes[0])
    const hand=set('palm'+side,wrist,handAxes)
    const curled=.26+.55*pull-.19*reach
    const fingerAxes=orient([curled,0,0]).map(v=>transform(handAxes,v))
    const fingers=set('fingers'+side,position(hand,[0,.105,0]),fingerAxes)
    for(let digit=0;digit<4;digit++){
      const k='tip'+digit+':'+side
      const flex=.07+(.26+.078*digit+.32*pull)*(1-reach)
      const axis=orient([0,0,side*flex]).map(v=>transform(fingerAxes,v))
      set(k,position(fingers,sub(rest[k],rest['fingers'+side])),axis)
    }
    set('thumb'+side,position(hand,[-.004*side,.045,-.036]),
      orient([-.51,0,side*.36]).map(v=>transform(handAxes,v)))
 }
 // Each bone acts on rest-space positions through pose * inverseBind.
 const matrices=new Float32Array(16*names.length)
 for(const [i,key] of names.entries()){
   const b=joints[key], [x,y,z]=b.axes
   const offset=sub(b.origin,transform(b.axes,rest[key]))
   matrices.set([...x,0,...y,0,...z,0,...offset,1],16*i)
 }
 return {joints,matrices}
}
