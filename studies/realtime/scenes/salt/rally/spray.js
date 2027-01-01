import {pitch} from './tread.js'
import {release,offset as releasePhase,radius as rearRadius,shoulder} from './release.js'

const random=k=>{
  const v=Math.sin(k*73.71+117.3)*39113.124
  return v-Math.floor(v)
}

// Find the exact time a tread shoulder clears the contact patch. The approach
// track has a variable speed, so invert travel instead of assuming a constant
// frame rate. A shot can seek backward without storing any particle state.
function crossing(path,far,speed,t,travel){
  if(far)return travel/speed
  let a=t-1.45,b=t
  if(path(a).z>travel)return null
  for(let j=0;j<15;j++){
    const mid=(a+b)/2
    if(path(mid).z<travel)a=mid
    else b=mid
  }
  return (a+b)/2
}

export function saltSpray(T,scene,path,far,W,L,speed){
  const geometry=new T.IcosahedronGeometry(1,0)
  const material=new T.MeshStandardMaterial({roughness:.96,flatShading:true})
  const stones=new T.InstancedMesh(geometry,material,11232)
  stones.name='Fractured salt and iron grit'
  stones.frustumCulled=false
  scene.add(stones)
  const chip=new T.Object3D()
  const white=new T.Color(0xe9d8b8),rust=new T.Color(0x9f4820),dark=new T.Color(0x53200d)
  // A tread releases the same grains on every seek. Keep at most the last
  // 39 shoulders per wheel. Re-evaluate age, path and pose every frame.
  const cache=new Array(4*39)
  function grains(slot,id,radius){
    if(cache[slot]?.id===id)return cache[slot].chips
    const chips=[]
    const power=.63+.51*random(id)
    const lift=far?1.95:1.63
    // Coherent branching jets share a release point and then diverge
    // in angle. Each jet carries a few slabs, chips and fine grit.
    for(let j=0;j<3;j++){
      const jet=id+43*j
      const direction=.14+random(jet+2)*.32+j*.30
      const velocity=lift*power*(.58+.31*j+.14*random(jet+5))
      for(let k=0;k<(far?7:24);k++){
        const seed=jet+k*11
        const burst=.78+.42*random(seed+1)
        const vy=velocity*burst
        const vx=direction*burst+.22*(random(seed+4)-.5)
        const vz=-.54-1.14*random(jet+6)-.55*random(seed+3)
        const launch=radius*(1-Math.cos(release))
        const life=(vy+Math.sqrt(vy*vy+19.62*launch))/9.81
        const size=(k===0?.026+.013*random(seed+10):k<4?.011+.009*random(seed+10):.002+.006*random(seed+10))
        const color=k===0||random(seed+8)>.91?white:random(seed+6)>.45?rust:dark
        chips.push({vy,vx,vz,launch,life,size,color,
          sx:.88+random(seed+7),sy:k===0?.31:.75,sz:.55+.74*random(seed+8),
          spin:3+random(seed+9)*4,phase:.47*seed})
      }
    }
    cache[slot]={id,chips}
    return chips
  }
  function update(t){
    const current=far?t*speed:path(t).z
    let count=0
    for(const axle of [-1,1])for(const side of [-1,1]){
      if(far&&axle>0)continue
      const radius=axle<0?rearRadius:.643
      const offset=releasePhase*pitch
      const latest=Math.floor((current/radius-offset)/pitch)
      for(let i=latest-38;i<=latest;i++){
        const travel=radius*(i*pitch+offset)
        const time=crossing(path,far,speed,t,travel)
        if(time===null)continue
        const age=t-time
        if(age<0||age>(far?.90:1.30))continue
        const pos=path(time),cs=Math.cos(pos.yaw),sn=Math.sin(pos.yaw)
        const id=487*i+side*139+axle*491
        const slot=((axle+1)+(side+1)/2)*39+((i%39+39)%39)
        const origin=side*(W+shoulder*1.04)
        const fore=axle*L-Math.sin(release)*radius
        const ground=far?-.02:.047
        const settle=1-T.MathUtils.smoothstep(age,far?.66:1.,far?.90:1.30)
        for(const grain of grains(slot,id,radius)){
          const air=Math.min(age,grain.life)
          const roll=Math.min(.19,Math.max(0,age-grain.life))*.28
          const x=origin+side*grain.vx*(air+roll)
          const z=fore+grain.vz*(air+roll)
          const size=settle*grain.size
          const y=ground+size*.52+Math.max(0,grain.launch+grain.vy*air-4.905*air*air)
          chip.position.set(pos.x+cs*x+sn*z,y,pos.z-sn*x+cs*z)
          chip.scale.set(size*grain.sx,size*grain.sy,size*grain.sz)
          chip.rotation.set(air*grain.spin,grain.phase+air*8,air*7)
          chip.updateMatrix()
          stones.setMatrixAt(count,chip.matrix)
          stones.setColorAt(count++,grain.color)
        }
      }
    }
    stones.count=count
    stones.instanceMatrix.needsUpdate=true
    if(stones.instanceColor)stones.instanceColor.needsUpdate=true
  }
  return {stones,update,dispose(){stones.dispose();geometry.dispose();material.dispose()}}
}
