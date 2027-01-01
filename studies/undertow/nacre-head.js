// Rest-domain maps for the closed crown, orbital inserts and gill fan.
// Charts are in metres. Coordinates, phases and section values are independent of pose.
import * as T from '../realtime/vendor/three.module.js'

const {abs,sin,cos,PI,exp,sqrt}=Math, tau=2*PI
const mix=(a,b,k)=>a+(b-a)*k, sat=a=>Math.max(0,Math.min(1,a))
function ramp(a,b,x){const k=sat((x-a)/(b-a));return k*k*(3-2*k)}
function G(x,s){const q=x/s;return exp(-q*q)}
const foldRoots=[.339,.387,.429,.476,.514,.563,.624,.686]
const widths=[.033,.034,.030,.038,.035,.042,.039,.044]

export function registerTissue(mesh,sample){
  const g=mesh.geometry,uv=g.attributes.uv
  const fields=['nacreGrain','nacreSkin','nacreDepth','nacreFlow','nacreBias']
  const sets=fields.map(()=>new T.BufferAttribute(new Float32Array(4*uv.count),4))
  const [grain,skin,depth,flow,bias]=sets
  const p={}
  for(let i=0;i<uv.count;i++){
    p.r=0;p.l=0;p.s=0;p.blend=0;p.guide=0;p.warm=0;p.thin=0;p.crevice=0
    p.amp=1;p.inside=0;p.tissue=0;p.emit=0;p.bank=0;p.px=0;p.py=0;p.branch=0;p.delay=0
    sample(p,uv.getX(i),uv.getY(i),i)
    grain.setXYZW(i,p.x/72,p.y/24,(p.fx??p.x)/72,(p.fy??p.y)/24)
    skin.setXYZW(i,p.warm,p.thin,p.crevice,p.amp)
    depth.setXYZW(i,p.blend,p.inside,p.tissue,p.emit)
    flow.setXYZW(i,p.px/72,(p.bank*16+p.py)/32,p.branch,p.delay)
    bias.setXYZW(i,p.r,p.l,p.s,p.guide)
  }
  sets.forEach((data,index)=>g.setAttribute(fields[index],data))
  return sets
}

function rim(p,t,v,direction){
  const side=abs(t)/PI,r=cos(v*PI*.5)
  const arc=sin(t*.5)*32.8*sqrt(Math.max(0,r))
  p.x=36+arc
  p.y=12+direction*11.28*v+.45*cos(t*2)*r
  p.amp=ramp(1,.877,side)*ramp(1,.844,v)
  p.crevice=.24*G(v,.018)
  p.thin=.085+.13*G(v,.16)
  p.warm=.58*G(v-.056,.05)
  p.fx=p.x;p.fy=p.y
}
function crown(p,u,v){
  const t=(u-.5)*tau,s=abs(t)/PI
  rim(p,t,v,-1)
  const brow=.018+.319*ramp(.27,1.45,abs(t))
  const rail=G(abs(t)-1.04,.77)*G(v-brow,.085)*ramp(0,.06,v)
  const face=ramp(.71,.3,s)*ramp(0,.22,v)*ramp(1,.74,v)
  p.warm+=.77*rail
  p.amp*=1-.42*ramp(.28,.73,v)
  // Secondary fibres fan from the hook into the crown. No attached caustic net.
  p.fx=12+21*v+17*s+.86*sin(3*t)
  p.fy=12+10.7*sin(t)*cos(v*1.16)+.29*sin(11*v+4*t)
  p.blend=.64*face
  p.tissue=.002+.006*rail
  p.px=8+38*s;p.py=4.33+4.6*v;p.bank=t>0?0:1
  // Conduction time in exposures, measured on the undeformed skin.
  p.delay=32*s+6*v
  p.emit=(.93*G(v-.212-.026*sin(12*s),.098)+.62*rail
    +.36*G(v-.37-.097*sin(10*s),.095))*ramp(.008,.085,s)*ramp(.85,.5,s)
}
function orbit(p,u,v,sign){
  // Match the signed 112-sample boundary exactly, including the double seam.
  const i=Math.round(u*112)
  const H=i<=14?14:i<=42?28-i:i<=70?-14:i<=98?i-84:14
  const W=i<=14?i:i<=42?14:i<=70?56-i:i<=98?-14:i-112
  const h=H/Math.hypot(H,W),w=W/Math.hypot(H,W)
  const top=ramp(-.32,.32,w),low=1-top
  const corner=ramp(0,.67,abs(w)),fold=G(v-.194,.034)+.83*G(v-.35,.046)+.67*G(v-.536,.066)
  const rail=top*G(v-.308,.16)*(.54+.46*corner),ret=ramp(.57,1,v)
  const radial=.354+.646*v
  crown(p,.5+sign*(32+H*radial)/144,(15+W*radial)/52)
  const core=sign>0?53:18
  const az=h*(3.69+5.42*v)
  // Fade the fibre insert out before handing the secondary sample back to the
  // cheek. Interpolating the two distant domains produces a stretched halo.
  if(v<.78){
    p.fx=core+az*1.27
    p.fy=12-(top*2-1)*(1.47+5.7*v)-.23*h*h
    p.blend=.92*corner*ramp(.75,.46,v)
  }else p.blend*=ramp(.82,1,v)
  const crease=.23*G(v-.119,.046)+.13*G(v-.265,.054)+.089*G(v-.437,.065)
  p.crevice=mix(.43*G(v,.093)+low*corner*crease+.135*G(v-.13,.10)*top,p.crevice,ret)
  p.amp=mix(.86+.12*low*corner,p.amp,ret)
  p.warm=mix(.96*rail+.21*fold*low*corner,p.warm,ret)
  p.thin=mix(.086+.17*low*corner*fold+.07*G(v,.11),p.thin,ret)
  p.tissue=mix(.007*low*corner*fold,p.tissue,ret)
  p.px=mix(12+h*(4.1+4.3*v),p.px,ret)
  p.py=mix(5.14-w*(.93+3.61*v),p.py,ret)
  p.emit=mix((.09+.59*low)*G(v-.39,.206),p.emit,ret)
}
function jaw(p,u,v,index=-1,c=0,end=0,profile=0){
  const t=(u-.5)*tau,s=sin(t),side=abs(t)/PI
  rim(p,t,v,1)
  const q=sin(v*PI/2),root=ramp(.021,.129,v)*ramp(.82,.44,v)*ramp(.02,.109,side)*ramp(.952,.73,side)
  // Same 20.6-turn uneven fan used in the sculpt at rest. Give the veins and
  // surface fibres the long axis of the folds, rather than that of the lip.
  const cycle=side*20.6+.244*sin(18*side)+.31*sin(7*side)-1.52*v+.23*sin(v*9+.83*side)+.073*s+.26*sin(PI*v*1.6+side*3)+.076*sin(38*side+v*4)
  const phase=tau*cycle,ridge=.5+.5*cos(phase+.22*sin(phase-.22))
  const edge=G(q-.604+.108*sin(43*side),.237)
  const exposed=root*ridge,fold=root*(1-ridge)
  const b=G(side-.514,.252)
  p.fx=(s>0?39:5)+v*19.8+1.29*sin(9*side)+ramp(.43,1,end)*2.1
  p.fy=2.15+cycle*.958+.24*sin(v*5.7+3.6*s)
  p.blend=root*.89
  p.thin+=exposed*(.093+.44*edge)
  p.warm+=.11*exposed
  p.crevice+=.28*fold+.09*root*G(q-.24,.14)
  p.tissue=.003+.077*edge*exposed*(.44+.56*b)*(.65+.35*sin(52*side))
  p.px=4+39*side+.42*sin(v*7)
  p.py=6.25+8.35*v
  p.delay=3+side*31+v*10
  p.emit=exposed*1.37*b;p.branch=root*.23;p.bank=s>0?0:1
  // A continuous neighbouring section normal keeps narrow facets subdued on
  // the underside. The actual geometric normal remains the dominant signal.
  const d=.42*sin(phase)*Math.sign(s||1)
  p.r=s*.89+d*cos(t);p.l=-.38-v*1.86;p.s=cos(t)*.81-d*s
  p.guide=root*(.27+.36*edge)
  if(index<0)return
  const pad=ramp(.52,.94,end)
  const skirt=.52+.48*abs(c)
  p.fy+=.4*pad*c*profile
  p.thin=mix(p.thin,.43+.47*skirt,pad)
  p.crevice*=1-.79*pad
  p.warm+=.14*pad*skirt
  p.tissue+=.04*pad*skirt*(.64+.36*sin(index*3.42+1))
  p.emit+=.82*pad
  p.py+=2.48*pad
  p.guide*=1-ramp(.59,.91,end)
}
function lobe(p,u,v,sign,index){
  const a=tau*u,c=cos(a),t=sin(PI*.5*v**1.42)
  const shape=v>=1?0:Math.max(0,sin(PI*t**1.26))**.268
  const span=widths[index]*39*shape*(1.11-.15*t)
  const k=foldRoots[index]+.032*t+.011*sin(5*t+index)-c*span/46
  jaw(p,.5+.5*sign*k,.091+.339*t,index,c*shape,t,shape)
}
function vault(p,u,v){
  const t=(u-.5)*tau,c=cos(t)
  rim(p,Math.asin(sin(t)),v,c>0?-1:1)
  p.inside=ramp(0,.27,v)*.73+.27*ramp(.1,.87,v)
  p.crevice+=.45*ramp(.036,.58,v)
  p.warm*=1-ramp(0,.11,v)
  p.thin*=1-ramp(0,.28,v)
  p.fx=36+18*sin(t)*cos(v*1.55);p.fy=12-9.11*c*cos(v*1.55)
  p.blend=ramp(0,.14,v)
}

export function mapHead(root,parts){
  const config={key:'C1-4.tissue',side:T.DoubleSide,defines:{NACRE_TISSUE:1}}
  root.traverse(mesh=>{
    if(!mesh.isMesh)return
    const name=mesh.name
    let sample
    if(name.startsWith('C1.crown'))sample=crown
    else if(name.startsWith('C3.jaw'))sample=(p,u,v)=>jaw(p,u,v)
    else if(name.startsWith('C3.lining'))sample=vault
    else if(name.startsWith('C2.sockets'))sample=(p,u,v)=>orbit(p,u,v,name.endsWith('R')?1:-1)
    else if(name.startsWith('C4.lobes.margin.')){
      const sign=name.at(-2)==='R'?1:-1,index=Number(name.at(-1))-1
      sample=(p,u,v)=>lobe(p,u,v,sign,index)
    }else return
    registerTissue(mesh,sample)
    parts.set(mesh,config)
  })
}
