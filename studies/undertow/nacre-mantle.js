import * as T from '../realtime/vendor/three.module.js'
import {registerTissue} from './nacre-head.js?v=27010128'
const {sin,cos,abs,exp,PI}=Math,tau=2*PI
function ramp(a,b,x){const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
function g(x){return exp(-x*x)}

// Two orthogonal projections meet continuously on the back of each closed
// section. The second carries higher-contrast fibres as the mantle rolls over.
function mantle(p,u,t){
  const a=tau*u,c=cos(a),s=sin(a),flare=g((t-.727)/.247)
  const outer=abs(s),axial=1-ramp(.74,1,t)
  const shape=(1-t**6)**.67*(1-.76*ramp(.73,.986,t))
  const span=(6.97+.58*g((t-.105)/.16)+3.62*flare)*shape
  const girth=(4.1+1.38*g((t-.11)/.17)+1.8*flare)*shape
  const thin=ramp(.58,.98,outer)*(.56*flare+.21*ramp(.23,.47,t))*(1-ramp(.93,1,t))
  const saddle=ramp(.0,.18,t),end=ramp(.86,1,t)
  p.x=2.38+67.62*t+1.57*c*shape
  p.y=12+span*s+.46*shape*sin(3*a+7*t)
  p.fx=68.95-66.98*t+1.67*s*shape
  p.fy=11.32+girth*c+.63*shape*sin(2*a-8.64*t)
  p.blend=(.31+.44*outer*outer)*axial
  p.amp=(.35+.5*saddle)*(1-.39*end)
  p.warm=(.086+.166*thin)*(.5+.5*c)*axial
  p.thin=.087+.056*saddle+.67*thin+.21*end
  p.crevice=.063*g((outer-.51)/.21)*saddle*axial
  p.tissue=.0035+.015*thin
  p.r=s;p.l=c;p.s=-.09-.18*outer
  p.guide=.74*(1-ramp(.04,.157,t))
  // Lateral organs follow the spine, then open out onto the tail flare.
  p.delay=20+69*t+2*c*shape
  p.px=2.27+63.84*t+2.1*c*shape
  p.py=11.3+3.52*t+6*c+.37*sin(16*t)
  p.bank=s>0?1:0
  p.branch=.48*thin*axial
  p.emit=(2.35+.92*flare)*ramp(.026,.13,t)*axial*ramp(.25,.78,outer)
}
function crest(p,u,t){
  const a=tau*u,c=cos(a),s=sin(a),taper=(1-t)**.58
  const root=ramp(.04,.49,t), tip=ramp(.76,1,t)
  const spar=g((c-.89)/.24)*taper
  p.x=43.4+12.63*t+1.7*t*c*taper
  p.y=12+c*(8.95-3.72*sin(PI*t))*taper
  p.fx=16.3+13.4*t+.64*s*taper
  p.fy=10.53+s*(3.6-.83*sin(PI*t))*taper
  p.blend=.34+.23*c*c*taper
  p.amp=.36+.58*root-.32*tip
  p.warm=.33*root*spar
  p.thin=.092+root*(.26+.28*g((c+1)/.32)*taper+.23*tip)
  p.crevice=.083*g((t-.25)/.1)
  p.tissue=.004+.005*root
  p.r=.26*s;p.l=1;p.s=-.13+.19*c
  p.guide=.82*(1-ramp(.14,.46,t))
  p.px=21.4+12.7*t+c*taper
  p.py=5.82-4.16*c*taper
  p.branch=.26*root
  p.delay=19+19*t
  p.emit=.6*root*(1-tip)
}
const spans=[25,23,21,28],radii=[.125,.15,.09,.118]
function thread(p,u,t,i,sign){
  const length=spans[i]*(1+sign*.09*sin((i+6)*1.78+1))
  const r=radii[i]*(1-t)**.7*(.592+.309*g(t/.128)+.164*sin(t*13+i+6))*ramp(0,.056,t)
  const x=r*cos(tau*u),y=r*sin(tau*u)
  const seed=4*i+(sign===1?2:1)
  p.x=5+seed*1.76+length*t
  p.y=3+1.19*seed+x+.09*sin(5.6*t+seed)
  p.fx=67.1-1.33*seed-length*t
  p.fy=21.7-1.05*seed+y
  p.blend=.47
  p.amp=.47
  p.warm=.032
  p.thin=.63+.19*t
  p.crevice=.1*(1-ramp(0,.16,t))
  p.tissue=.008+.005*g((t-.32)/.24)
  p.px=3.8+length*t+seed*1.74
  p.py=6.86+.72*i+x+.39*sin(9*t+seed)
  p.bank=sign===1?1:0
  p.delay=17+32*t+1.4*i
  p.emit=.87*ramp(.11,.29,t)*ramp(1,.76,t)
}
export function mapPosterior(root,parts){
  const config={key:'C5.tissue',side:T.DoubleSide,defines:{NACRE_TISSUE:1}}
  root.traverse(o=>{
    if(!o.isMesh)return
    if(o.name==='C5.trunk.mantle.tail')registerTissue(o,mantle)
    else if(o.name==='C6.crest')registerTissue(o,crest)
    else{
      const m=/^C7\.tendrils\.([RL])F([3-6])$/.exec(o.name)
      if(!m)return
      registerTissue(o,(p,u,t)=>thread(p,u,t,Number(m[2])-3,m[1]==='R'?1:-1))
    }
    parts.set(o,config)
  })
}
