import {spacing,offset,setback,shoulder,height} from './release.js'
import {saltSpray} from './spray.js?v=4'
import {cloudVolume} from './volume.js?v=141567883903838'

const unit=(n)=>{const q=Math.sin(n*127.1+311.7)*43758.5453;return q-Math.floor(q)}
const scatter=(n)=>unit(n)*2-1
export function dust(T,scene,far,uniforms,path,W,L,emission,kernel){
  const volume=cloudVolume(T,scene,uniforms,far,kernel)
  const spray=saltSpray(T,scene,path,far,W,L,emission.speed)
  function history(t,side){
    const curve=emission.curves[side>0?1:0]
    const idx=Math.max(0,Math.min(curve.length-2,Math.floor((t-curve[0][0])*16)))
    const a=curve[idx],b=curve[idx+1],v=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])))
    return [1,2,3].map(k=>a[k]+v*(b[k]-a[k]))
  }
  let particles=[]
  // Emit once per tread shoulder, tied to the same ground position as
  // the chip spray. Only the light fraction survives the initial impact.
  function wake(t){
    const speed=emission.speed
    const latest=Math.floor(t*speed/spacing-offset)
    for(let j=latest;j>=latest-96;j--){
      const travel=(j+offset)*spacing,birth=travel/speed,age=t-birth
      if(age<0||age>=3)continue
      const lift=1-Math.exp(-age*4)
      const drift=1-Math.exp(-age*1.5)
      const fade=Math.min(1,age*32)*(1-T.MathUtils.smoothstep(age,1.65,3))
      for(const side of [-1,1]){
        // Local +X is screen left when the rear axle faces the camera.
        const id=j*487+side*139-491
        const [power,wind,width]=history(birth,-side)
        const load=(.24+3.65*power)*(.63+.51*unit(id))
        const seam=.5+.5*Math.sin(j*.59+side*1.8+1.45*Math.sin(j*.21))
        const mass=fade*load*(.26+1.18*seam)
        const x=-side*(W+shoulder*1.04+(.042+.18*seam)*lift)+wind*drift
        const z=L+setback-travel+emission.drift*lift
        const y=height+.085*lift*Math.exp(-age)*load
        const spread=(.083+width*.68)*drift
        particles.push({c:[x,y,z],r:[.108+spread,.087+(.09+.085*seam)*lift,.153+.13*drift],
          info:[j,1.74*mass,age,.15+.18*drift]})
        // A thin layer of fines hangs close to the wheel before dispersing.
        if(age<.8){
          const haze=fade*(1-age/.8)*(.26+.34*load)
          particles.push({c:[x+side*.19,.10+.15*lift,z-.12],r:[.21+.19*lift,.205+.12*lift,.34+.26*lift],
            info:[j,haze,age,.99]})
        }
        if(j%2===0){
          const roll=lift*(.12+.18*unit(id+1))
          particles.push({c:[x-side*roll,y+roll*.72,z+.19*lift],
            r:[.15+spread*1.34,.105+.21*drift,.24+.28*drift],
            info:[j,.38*mass*lift,age,.92]})
        }
      }
    }
  }
  function closeSpray(t){
    const rate=38
    for(const axle of [-1,1])for(const side of [-1,1]){
      const life=2.75
      for(let j=Math.floor((t-life)*rate);j<=Math.floor(t*rate);j++){
        const id=j+401+(side+1)*929+(axle+1)*337,age=t-(j+unit(id)*.68)/rate
        if(age<0||age>life)continue
        const pos=path(t-age)
        const cs=Math.cos(pos.yaw),sn=Math.sin(pos.yaw)
        const wx=side*W,wz=axle*L,phase=unit(id+1),vel=unit(id+5)
        const e=(1-Math.exp(-age*1.32)),lifeBlend=Math.max(0,1-age/life)
        const burst=Math.max(0,Math.sin(j*.36+side*4.1+1.6*Math.sin(j*.081+axle)))
        const wave=.07+.93*burst**1.62
        let lateral=wx+side*e*(.16+.29*phase)+scatter(id+6)*e*.25
        let fore=wz-e*(4.37+vel*1.68)+scatter(id+11)*e*.36
        const loft=unit(id+9),veil=loft>.81
        let ry=.048+.081*age*(.9+.42*vel)
        let y=.055+e*.198+wave*Math.max(0,Math.sin(age*3.2))*.168
        if(veil){ry*=2.1;y+=e*.51+age*.14}
        const rs=.91
        const r=[(.081+(.13+phase*.11)*age)*rs,ry*rs,(.10+(.15+vel*.10)*age)*rs]
        if(veil){r[0]*=1.65;r[2]*=1.60}
        let x=pos.x+cs*lateral+sn*fore,z=pos.z-sn*lateral+cs*fore
        // The final stretch exposes a deeper seam of loose powder.
        const seam=Math.min(1,Math.max(0,(pos.z-.3)/1.45))
        const loading=seam*seam*(3-2*seam)
        const axleWeight=side===1?.115:axle===1?.80+1.48*loading:1.22+2.32*loading
        let opacity=(veil?.33:2.72)*axleWeight*lifeBlend**1.06*(.14+2.1*wave)*Math.min(1,age*27)
        if(side<0){
          // Backlit powder rolls up behind the loaded rear tire. Keep the
          // leading edge low, so the front contact remains visible.
          const rise=(1-Math.exp(-age*5))*loading
          if(axle<0){
            r[1]*=1+rise*.52
            r[0]*=1+rise*.16
            y+=.041*rise
          }else if(!veil){
            y-=.043*rise
            r[1]*=1-.12*rise
          }
        }
        particles.push({c:[x,y,z],r,info:[phase*32,opacity,age,veil?.87+.12*vel:.035+.34*age/life]})
      }
    }
    {
      // The tread sheds two fractions. Fine powder hangs at the sidewall,
      // while heavy grains land in a shallow, continuous ridge along the rut.
      for(const side of [-1,1])for(const axle of [-1,1]){
        const rate=56
        for(let j=Math.floor((t-1.32)*rate);j<t*rate;j++){
          const id=j+3412+side*97+axle*704,age=t-j/rate
          const pos=path(t-age),c=Math.cos(pos.yaw),s=Math.sin(pos.yaw)
          const hanging=j%3===0, plume=.5+.5*Math.sin(j*.35+side+axle*2)
          const progress=1-Math.exp(-3*age)
          const x=side*(W+.11+progress*(hanging?.45:.24)+.083*scatter(id))
          const z=axle*L-(hanging?.85:3.35)*progress
          const height=hanging?.084+.117*progress:.055+.018*plume
          const size=hanging?.125+age*.153:.061+.044*plume
          const opacity=.98*(1-age/1.32)*Math.min(1,age*18)*(hanging?.47:.30)*(.5+.5*plume)
          particles.push({c:[pos.x+c*x+s*z,height,pos.z-s*x+c*z],
            r:[size,size*.94,size*1.58],info:[0,opacity,age,hanging?.93:.053]})
        }
      }
      for(const side of [-1,1])for(let j=Math.floor((t-4.2)*10);j<=Math.floor(t*10);j++){
        const age=t-(j+.5)/10;if(age<0)continue
        const id=j+4527+side*71,e=1-Math.exp(-age*.86),pos=path(t-age)
        const speed=2.37+1.05*unit(id),cs=Math.cos(pos.yaw),sn=Math.sin(pos.yaw)
        const lateral=side*(W+.31*e)+Math.sin(j*.61)*.33*age
        const fore=-L-speed*e-age*.28
        const y=.12+age*(.38+.32*unit(id+2))+.18*Math.sin(age*2.1)
        const r=[.23+age*.26,.23+age*.30,.31+age*.44]
        const c=[pos.x+cs*lateral+sn*fore,y,pos.z-sn*lateral+cs*fore]
        const opacity=.203*e*(1-age/4.2)*(.30+.70*(.5+.5*Math.sin(j*.31+side*.54))**2)
        particles.push({c,r,info:[unit(id)*32,opacity,age,.82+.16*unit(id+8)]})
      }
    }
  }
  function update(t){
    particles=[]
    if(far)wake(t)
    else closeSpray(t)
    volume.update(particles,path(t))
    spray.update(t)
  }
  function visibility(){volume.volume.visible=spray.stones.visible=uniforms.intensity.value>0}
  return {update,visibility,dispose(){volume.dispose();spray.dispose()}}
}
