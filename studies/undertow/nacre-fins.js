// Static metric charts for curled blades, the two bridging webs and broad ribbons.
import * as T from '../realtime/vendor/three.module.js'
import {registerTissue} from './nacre-head.js?v=27010128'
const {sin,cos,abs,exp,PI}=Math,tau=2*PI
const clamp=x=>Math.min(1,Math.max(0,x))
function ramp(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
function g(x){return exp(-x*x)}
function blade(p,u,t,side,low){
  const a=tau*u,c=cos(a),s=sin(a),q=.5-.5*c,phase=side>0?.76:-.58
  const d=t*(low?52.45:66),open=ramp(2,16,d),tip=ramp(.74,.99,t)
  const taper=(1-t**11)**.59*(1-.71*ramp(.50,.88,t))
  const rail=g((q-.07)/.124),rib=g((q-.32-.064*sin(5*t))/.071)
  const flute=sin((low?19:17)*q+4*t+.22*sin(13*t))
  const width=(low?10.49+4.65*g((t-.417)/.15):9.09+9.6*g((t-.405)/.208)+1.1*sin(PI*t))*taper
  const web=open*ramp(.12,.71,q)*(1-.39*rib)
  const margin=ramp(.945,1,q)
  // One common dorsal and ventral channel for the cells inside the membrane.
  // The two outer fibre charts wrap around the spar and reunite at the free rim.
  p.x=(low?side>0?12:4.9:2.84)+d+taper*(1.08*s+.74*c)+.36*sin(8*t+phase)
  p.y=12+width*(q-.5)*side+.87*s*taper+.46*sin(8*t+phase+3*q)*taper
  p.fx=(low?57:68.5)-d+.76*taper*(c+.51*s)
  p.fy=12+width*(q-.5)*.82+(.51*flute+1.36*s+.63*sin(7*t+phase))*taper
  p.blend=.38+.37*web
  p.amp=(.56+.49*open+.11*web)*(1-.27*tip)
  p.warm=(.46*rail+.17*rib+.077*flute+.21*margin)*(.32+.68*open)
  p.thin=.14+open*(.21+.06*flute-.21*rail-.061*rib)+.57*web+.11*tip
  p.crevice=.047+open*(.17+.061*flute+.074*g((q-.2)/.074)-.13*rail-.13*margin)
  p.tissue=.007+.023*web+.028*open*margin
  p.bank=side>0?0:1
  const x=low?(side>0?8.67:3.42)+d:side>0?2.92+d:.72+d
  const edge=10.35+4.19*ramp(2,60,x)+.55*sin(PI*t)
  p.px=x+.52*sin(7*q+phase)*taper+.34*sin(7*t+phase)
  const key=low?.934:.84+.068*ramp(.35,.69,t)
  const across=low?1-q:q
  p.py=Math.max(.42,Math.min(15.48,edge+(across-key)*(low?12.3:11.7)+.22*sin(13*t+phase)+.15*flute))
  p.branch=(.24+.63*web)*open*(1-.57*tip)
  p.delay=(low?24:17)+t*(low?49:64)+(1-across)*7+phase
  const pool=g((t-(low?.551:.351))/(low?.218:.143))
  p.emit=(low?.94+1.26*pool:1.04+(side>0?1.33:2.91)*pool)*open*ramp(.16,.48,across)*(1-.89*tip)
}
function saddle(p,u,t,side){
  const a=tau*u,c=cos(a),d=.5+.5*sin(a),lip=sin(PI*t)
  const lines=g((t-.51+.145*d)/.09)+.69*g((t-.213+.08*d)/.084)
  const fold=g((t-.69+.134*d)/.099)
  const offset=side>0?7.68:4.86
  p.x=offset+7.91*d+.12*c+.68*t
  p.y=12+side*(t-.5)*(6.53+1.27*d)+.13*c+.59*d
  p.fx=65-p.x+.46*lip
  p.fy=12-5.17*(t-.5)-.67*d+.31*c
  p.blend=.39+.18*lip
  p.amp=.53+.34*lip
  p.thin=.097+lip*(.24+.22*d-.084*lines)
  p.warm=.29*lines+.13*(1-lip)
  p.crevice=.041+lip*(.082*fold+.087*d)
  p.tissue=.006+.014*d*lip
  p.px=6.15+8.33*d;p.py=6.7+4.56*t+.031*c;p.bank=side>0?0:1
  p.delay=14+8*t+3*d
  p.branch=.31*lip;p.emit=.27*lip
}
function gular(p,u,t,side){
  const a=tau*u,c=cos(a),s=sin(a),v=.5-.5*c
  const arc=sin(PI*t),flare=arc**.67
  const groove=18.5*v+3.5*t+.314*sin(v*11-2*t)
  const muscle=(.5+.5*cos(groove+.42*sin(groove)))**1.43
  const rim=g((t-.69)/.24)*muscle
  p.x=(side>0?26.6:46.3)+14.3*t+.26*s*flare
  p.y=12+flare*(4.57*c+.81*s+.26*sin(3*groove))
  p.fx=63-17*t+.37*c*flare;p.fy=9+4.53*flare*(v-.5)+.64*t+.83*s
  p.blend=.54
  p.amp=.78+.21*arc
  p.thin=.13+.23*arc+.38*rim
  p.warm=.16*muscle
  p.crevice=.075+.12*(1-muscle)*arc
  p.tissue=.008+.064*rim
  p.px=16.62+15.21*t-.58*flare*c;p.py=10.4+3.37*c*flare+.56*t
  p.bank=side>0?0:1
  p.delay=18+10*t+1.4*v
  p.emit=.81*arc*(.37+.63*muscle);p.branch=.37*arc
}
const radii=[.49,.62,.57,.25,.46,.25,0,0,0,0,1.24,1.062]
const lengths=[26,31,34,33,28,29,0,0,0,0,30,32]
function ribbon(p,u,t,side,i){
  const high=i>=10,low=i>=4&&!high
  const length=lengths[i]*(1+side*.09*sin(i*1.78+1))
  const w=radii[i]*(1-t)**.7*(.592+.309*g(t/.128)+.164*sin(t*13+i))*ramp(0,high?.191:.056,t)
  const c=cos(tau*u),s=sin(tau*u)
  const x=w*c,y=w*.235*s,axial=ramp(.035,.18,t)*(1-ramp(.73,.985,t))
  p.x=4.35+i*1.85+side*1.29+length*t
  p.y=2.31+1.65*i+x+.13*sin(9*t+i+side)
  p.fx=68-length*t-1.74*i
  p.fy=21.72-1.52*i+.27*y+.85*x
  p.blend=.39
  p.amp=.51+.35*axial
  p.warm=.19*axial*c*c
  p.thin=.56+.23*c*c+.16*t
  p.crevice=.055+.12*(1-ramp(0,.14,t))
  p.tissue=.009+axial*(high?.057:low?.029:.008)*(.46+.54*c*c)
  p.bank=side>0?1:0
  p.px=(high?5.7+11.14*(i-10):4.33+i*3.71)+length*t+.16*x
  p.py=(high?11.14+.107*length*t:low?11.21+2.42*t:6.14+1.07*i)+.85*x+.27*sin(9*t+i+side)
  p.branch=.26*axial
  p.delay=15+38*t+i*.78
  p.emit=(high?1.53:low?.87:.24)*axial
}
export function mapFins(root,parts){
  const config={key:'C6.tissue',side:T.DoubleSide,defines:{NACRE_TISSUE:1}}
  root.traverse(m=>{
    if(!m.isMesh)return
    const hit=/^C6\.(wings|lowerFins)\.(?:(saddle|gularWeb)\.)?([RL])$/.exec(m.name)
    if(hit){
      const side=hit[3]==='R'?1:-1
      const shape=hit[2]==='saddle'?saddle:hit[2]==='gularWeb'?gular:blade
      registerTissue(m,(p,u,t)=>shape(p,u,t,side,hit[1]==='lowerFins'))
    }else{
      const r=/^C7\.ribbons\.([RL])([VFU])([1-4])$/.exec(m.name)
      if(!r)return
      const i=(r[2]==='V'?0:r[2]==='F'?4:10)+Number(r[3])-1
      registerTissue(m,(p,u,t)=>ribbon(p,u,t,r[1]==='R'?1:-1,i))
    }
    parts.set(m,config)
  })
}
