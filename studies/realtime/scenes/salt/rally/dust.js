import {cloudVolume} from './volume.js?v=4'

const unit=(n)=>{const q=Math.sin(n*127.1+311.7)*43758.5453;return q-Math.floor(q)}
const scatter=(n)=>unit(n)*2-1
export function dust(T,scene,far,uniforms,path,W,L,emission,kernel){
  const volume=cloudVolume(T,scene,uniforms,far,kernel)
  const grains=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0xffffff,roughness:.88}),1100)
  grains.name='Ballistic sand and salt chips';grains.frustumCulled=false;scene.add(grains)
  const chip=new T.Object3D(),tint=new T.Color()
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
        const wave=.10+.90*burst**1.65
        let lateral=wx+side*e*((far?.68:.127)+.31*phase)+scatter(id+6)*e*.25
        let fore=wz-e*((far?3.6:4.32)+vel*1.8)+scatter(id+11)*e*.36
        const loft=unit(id+9),veil=loft>(far?.76:.81)
        let ry=(far?.070:.048)+(far?.165:.081)*age*(.9+.42*vel)
        let y=(far?.017:.055)+e*(far?.15:.12)+wave*Math.max(0,Math.sin(age*3.2))*(far?.24:.113)
        if(veil){ry*=2.15;y+=e*(far?.33:.43)+age*(far?.07:.14)}
        const rs=far?1:1.03
        const r=[(.088+(.14+phase*.11)*age)*rs,ry*rs,(.11+(.17+vel*.11)*age)*rs]
        if(veil){r[0]*=1.65;r[2]*=1.60}
        let x=pos.x+cs*lateral+sn*fore,z=pos.z-sn*lateral+cs*fore
        // The final stretch exposes a deeper seam of loose powder.
        const seam=Math.min(1,Math.max(0,(pos.z-.3)/1.45))
        const loading=seam*seam*(3-2*seam)
        const axleWeight=far?1:side===1?.108:axle===1?.65+2.90*loading:1.03+1.76*loading
        let opacity=(veil?.33:3.5)*axleWeight*lifeBlend**(far?.93:1.06)*(.14+2.1*wave)*Math.min(1,age*27)
        if(far){
          const [power,wind,radius]=history(t-age,-side)
          const pulse=Math.max(.075,power*5.3)
          lateral=wx-wind*e*.78+scatter(id+10)*e*.12
          fore=wz-emission.drift*e+scatter(id+27)*.17*e
          x=pos.x+cs*lateral+sn*fore;z=pos.z-sn*lateral+cs*fore
          y=.024+Math.min(1,age*5)*(.092+.065*vel)*Math.min(1.65,pulse)+(veil?.063*age:0)
          r[0]=(.075+radius*1.02*e)*(veil?1.85:1)*(.78+.27*vel)
          r[1]=(.07+(.079+.048*phase)*e*(.63+Math.min(1.65,pulse)))*(veil?2.35:1)
          r[2]=(.12+(.16+.13*phase)*e)*(veil?1.75:1)
          opacity=(veil?.19:2.53)*pulse**1.34*(.31+wave*1.39)*Math.min(1,age*24)
        }
        particles.push({c:[x,y,z],r,info:[phase*32,opacity,age,veil?.87+.12*vel:far?.10+.38*age/life:.035+.34*age/life]})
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
          const height=hanging?.081+.125*progress:.055+.018*plume
          const size=hanging?.13+age*.20:.092+.058*plume
          const opacity=(1-age/1.32)*Math.min(1,age*18)*(hanging?.31:.55)*(.5+.5*plume)
          particles.push({c:[pos.x+c*x+s*z,height,pos.z-s*x+c*z],
            r:[size,size*.94,size*1.58],info:[0,opacity,age,hanging?.93:.053]})
        }
      }
      for(const side of [-1,1])for(let j=Math.floor((t-4.2)*10);j<=Math.floor(t*10);j++){
        const age=t-(j+.5)/10;if(age<0)continue
        const id=j+4527+side*71,e=1-Math.exp(-age*.86),pos=path(t-age)
        const speed=2.45+1.25*unit(id),cs=Math.cos(pos.yaw),sn=Math.sin(pos.yaw)
        const lateral=side*(W+.45*e)+Math.sin(j*.61)*.33*age
        const fore=-L-speed*e-age*.28
        const y=.12+age*(.38+.32*unit(id+2))+.18*Math.sin(age*2.1)
        const r=[.23+age*.26,.23+age*.30,.31+age*.44]
        const c=[pos.x+cs*lateral+sn*fore,y,pos.z-sn*lateral+cs*fore]
        const opacity=.127*e*(1-age/4.2)*(.30+.70*(.5+.5*Math.sin(j*.31+side*.54))**2)
        particles.push({c,r,info:[unit(id)*32,opacity,age,.82+.16*unit(id+8)]})
      }
    }
    volume.update(particles,path(t))
    let count=0
    for(const side of [-1,1])for(const axle of (far?[-1]:[-1,1])){
      const rate=far?98:84
      for(let j=Math.floor((t-(far?2.3:1.5))*rate);j<=Math.floor(t*rate);j++){
        const id=j+3061+(side+1)*935+(axle+1)*354,dt=t-(j+unit(id)*.84)/rate
        if(dt<0)continue
        const upward=.5+unit(id+21)**2*(far?3.4:3.25),flight=upward*2/9.81
        const age=Math.min(dt,flight),pos=path(t-dt)
        const lateral=side*(W+age*(.24+1.33*unit(id+2)))+scatter(id+34)*age*.60
        const fore=axle*L-age*(.6+unit(id+4)*3.7)
        const cs=Math.cos(pos.yaw),sn=Math.sin(pos.yaw)
        const s=.0045+unit(id+6)**4*.020
        chip.position.set(pos.x+cs*lateral+sn*fore,(far?.007:.062)+s*.4+upward*age-4.905*age*age,pos.z-sn*lateral+cs*fore)
        chip.scale.set(s*.92,s*(.60+.31*unit(id+7)),s*1.4)
        chip.rotation.set(age*5,id*.81,dt*3.)
        chip.updateMatrix();grains.setMatrixAt(count,chip.matrix)
        tint.setRGB(.12+.40*unit(id+7),.041+.14*unit(id+7),.014+.065*unit(id+7))
        grains.setColorAt(count++,tint)
      }
    }
    grains.count=count;grains.instanceMatrix.needsUpdate=true;if(grains.instanceColor)grains.instanceColor.needsUpdate=true
  }
  function visibility(){volume.volume.visible=grains.visible=uniforms.intensity.value>0}
  return {update,visibility,dispose:volume.dispose}
}
