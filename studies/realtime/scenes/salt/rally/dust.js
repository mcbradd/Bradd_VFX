import {saltSpray} from './spray.js'
import {cloudVolume} from './volume.js?v=5'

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
  function update(t){
    particles=[]
    const rate=38
    for(const axle of [-1,1])for(const side of [-1,1]){
      if(far&&axle>0)continue
      const life=far?4.8:2.75
      for(let j=Math.floor((t-life)*rate);j<=Math.floor(t*rate);j++){
        const id=j+401+(side+1)*929+(axle+1)*337,age=t-(j+unit(id)*.68)/rate
        if(age<0||age>life)continue
        const pos=path(t-age)
        const cs=Math.cos(pos.yaw),sn=Math.sin(pos.yaw)
        const wx=side*W,wz=axle*L,phase=unit(id+1),vel=unit(id+5)
        const e=(1-Math.exp(-age*1.32)),lifeBlend=Math.max(0,1-age/life)
        const burst=Math.max(0,Math.sin(j*(far?.37:.36)+side*4.1+1.6*Math.sin(j*.081+axle)))
        const wave=.07+.93*burst**1.62
        let lateral=wx+side*e*((far?.68:.16)+.29*phase)+scatter(id+6)*e*.25
        let fore=wz-e*((far?3.6:4.37)+vel*1.68)+scatter(id+11)*e*.36
        const loft=unit(id+9),veil=loft>(far?.76:.81)
        let ry=(far?.070:.048)+(far?.165:.081)*age*(.9+.42*vel)
        let y=(far?.017:.055)+e*(far?.15:.198)+wave*Math.max(0,Math.sin(age*3.2))*(far?.24:.168)
        if(veil){ry*=2.1;y+=e*(far?.33:.51)+age*(far?.07:.14)}
        const rs=far?.87:.91
        const r=[(.081+(.13+phase*.11)*age)*rs,ry*rs,(.10+(.15+vel*.10)*age)*rs]
        if(veil){r[0]*=1.65;r[2]*=1.60}
        let x=pos.x+cs*lateral+sn*fore,z=pos.z-sn*lateral+cs*fore
        // The final stretch exposes a deeper seam of loose powder.
        const seam=Math.min(1,Math.max(0,(pos.z-.3)/1.45))
        const loading=seam*seam*(3-2*seam)
        const axleWeight=far?1:side===1?.115:axle===1?.80+1.48*loading:1.22+2.32*loading
        let opacity=(veil?.33:2.72)*axleWeight*lifeBlend**(far?.93:1.06)*(.14+2.1*wave)*Math.min(1,age*27)
        if(far){
          const [power,wind,radius]=history(t-age,-side)
          const pulse=Math.max(.09,power*4.4)
          lateral=wx-wind*e*.85+scatter(id+10)*e*.17
          fore=wz-emission.drift*e+scatter(id+27)*.20*e
          x=pos.x+cs*lateral+sn*fore;z=pos.z-sn*lateral+cs*fore
          y=.024+Math.min(1,age*5)*(.092+.065*vel)*Math.min(1.65,pulse)+(veil?.063*age:0)
          r[0]=(.065+radius*.79*e)*(veil?1.58:1)*(.78+.27*vel)
          r[1]=(.063+(.086+.057*phase)*e*(.69+Math.min(1.65,pulse)))*(veil?1.86:1)
          r[2]=(.09+(.135+.09*phase)*e)*(veil?1.53:1)
          opacity=(veil?.19:1.86)*pulse**1.14*(.27+wave*1.32)*Math.min(1,age*24)
        }
        particles.push({c:[x,y,z],r,info:[phase*32,opacity,age,veil?.87+.12*vel:far?.21+.42*age/life:.035+.34*age/life]})
        if(far&&!veil&&j%3===0){
          // Thin filaments detach from the heavy core and shear laterally.
          const spread=(.16+.21*vel)*e
          const height=.095+.33*e*(.45+.48*phase)
          particles.push({c:[x-side*spread,height,z+.16*e],
            r:[.12+.34*e,.086+.13*e,.14+.21*e],
            info:[phase*32,.31*opacity,age,.83]})
        }
      }
    }
    if(!far){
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
    volume.update(particles,path(t))
    spray.update(t)
  }
  function visibility(){volume.volume.visible=spray.stones.visible=uniforms.intensity.value>0}
  return {update,visibility,dispose(){volume.dispose();spray.dispose()}}
}
