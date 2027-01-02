import {stoneHeight} from '../principles/water.mjs?v=49517878646060'
import {T,V,world,fx,tau} from './common.js'

const gravity=9.81
const up=V(0,1,0)
const limit=384

// Seeds belong to the event, so seeking never consumes the scene's random stream.
function randomStream(seed){
 let state=Math.floor(seed*4294967296)
 return ()=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return state/4294967296
 }
}

function stone(a,b,{seed,r}){
 const random=randomStream(seed)
 const model=(random()<.5?a:b).clone()
 const bounds=new T.Box3().setFromObject(model)
 const size=bounds.getSize(V())
 model.position.sub(bounds.getCenter(V()))
 const pivot=new T.Group()
 pivot.add(model)
 const scale=2*r/Math.max(size.x,size.y,size.z)
 pivot.scale.set(scale*(.85+random()*.45),scale*(1+random()*.46),scale)
 const axis=V(random()-.5,random()-.5,random()-.5).normalize()
 const spin=4+random()*8
 const orientation=new T.Quaternion().setFromEuler(new T.Euler(random()*tau,random()*tau,random()*tau))
 const rest=orientation.clone().multiply(new T.Quaternion().setFromAxisAngle(axis,spin*.13))
 // Evaluate the lowest mesh vertex at entry and rest only, outside the frame loop.
 function support(rotation){
  pivot.quaternion.copy(rotation)
  pivot.updateMatrixWorld(true)
  let bottom=Infinity
  model.traverse(o=>{
   if(!o.isMesh)return
   const p=o.geometry.attributes.position
   const m=o.matrixWorld.elements
   for(let i=0;i<p.count;i++){
    bottom=Math.min(bottom,m[1]*p.getX(i)+m[5]*p.getY(i)+m[9]*p.getZ(i)+m[13])
   }
  })
  return -bottom
 }
 const contact=support(orientation),settled=support(rest)
 const angle=seed*tau, speed=.42+.77*seed
 const dx=speed*Math.cos(angle),dz=speed*Math.sin(angle)
 const fall=8.4+random()*2.6
 const parcels=[],fans=[]
 // A torn crown with clustered lobes, satellite drops and a delayed central jet.
 const lobes=5+Math.floor(random()*5)
 for(let i=0;i<lobes;i++){
  const heading=angle+tau*(i+random()*.65)/lobes
  const strength=.46+.42*random()+.16*Math.cos(heading-angle)
  fans.push({heading,strength})
  for(let j=0;j<18;j++){
   const direction=heading+(random()-.5)*.54
   const velocity=fall*strength*(.36+.32*random())
   const spread=velocity*(.27+.45*random())
   parcels.push({
    lag:.012+random()*.1, x:Math.cos(direction)*r*.65,z:Math.sin(direction)*r*.65,
    vx:Math.cos(direction)*spread+dx*.53, vz:Math.sin(direction)*spread+dz*.53,
    vy:velocity*(.56+.32*random()), size:r*(.014+.063*random()**3)
   })
  }
 }
 for(let i=0;i<18;i++){
  parcels.push({
   lag:.11+random()*.12,x:0,z:0,vx:dx*.38+random()-.5,vz:dz*.38+random()-.5,
   vy:fall*(.18+.24*random()),size:r*(.016+.052*random()**2)
  })
 }
 return {fans,pivot,axis,orientation,spin,contact,settled,dx,dz,fall,parcels}
}

// Each fan shares its launch axis with one group of droplets. The base
// spreads while the leading edge curls outwards and separates into fingers.
function sheets(){
 const w=20,h=9
 const geometry=new T.PlaneGeometry(1,1,w,h)
 const material=new T.MeshPhysicalMaterial({color:0xa9dadc,roughness:.085,clearcoat:1,
  transparent:true,opacity:.53,side:T.DoubleSide,depthWrite:false})
 material.forceSinglePass=true
 const fans=Array.from({length:9},()=>{
  const mesh=new T.Mesh(geometry.clone(),material.clone())
  mesh.frustumCulled=false
  mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  mesh.material.onBeforeCompile=s=>{
   s.vertexShader='varying vec2 sheet;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n sheet=uv;')
   s.fragmentShader='varying vec2 sheet;\n'+s.fragmentShader.replace('#include <opaque_fragment>', `
    float side=smoothstep(0.,.21,min(sheet.x,1.-sheet.x));
    float crest=smoothstep(.0,.14,sheet.y)*smoothstep(.0,.19,1.-sheet.y);
    diffuseColor.a*=side*crest;
    #include <opaque_fragment>`)
  }
  fx.add(mesh);return mesh
 })
 function hide(){for(const m of fans)m.visible=false}
 function launch({x,y,z,age,r,seed},{fans:axes,dx,dz,fall},energy){
  axes.forEach(({heading,strength},k)=>{
   const u=age-.016-.021*(1+Math.sin(k+seed))
   if(u<=0)return
   const m=fans[k],pos=m.geometry.attributes.position
   const speed=fall*strength*energy*.335
   const peak=u*(speed-4.905*u)
   if(peak<=0)return
   m.visible=true
   m.material.opacity=.51*Math.min(1,peak/.06)*Math.max(0,1-(u/.36)**2)
   for(let j=0;j<=w;j++){
    const f=j/w,angle=heading+(f-.5)*(.91+.43*strength)
    const rand=Math.sin(j*73.57+heading*29)
    const tear=.71+.19*Math.sin(j*1.51+heading)+.15*rand
    const arc=Math.sin(Math.PI*f)**.63
    const top=peak*arc*tear
    for(let i=0;i<=h;i++){
     const v=i/h
     const rad=r*(.72+.31*v)+u*(.45+v*v*speed*.52+.09*rand)
     const a=angle+.12*Math.sin(heading*7+v*4)*v
     pos.setXYZ(j+i*(w+1),x+dx*u*.43+Math.cos(a)*rad,
       y+top*v-.11*(1-v)**2,z+dz*u*.43+Math.sin(a)*rad)
    }
   }
   m.geometry.computeVertexNormals()
   pos.needsUpdate=true
  })
 }
 return {launch,hide}
}

export function entry(a,b,events=[]){
 const rocks=new Map(),splash=sheets()
 function prepare(seed,r){
  if(rocks.has(seed))return
  const rock=stone(a,b,{seed,r})
  rock.pivot.visible=false
  rocks.set(seed,rock)
  world.add(rock.pivot)
 }
 // Warm the moving material along with the instanced coast. Creating them
 // in schedule order also keeps reverse seeks independent of draw order.
 for(const [,,,r,seed] of events)prepare(seed,r)
 const spray=new T.InstancedMesh(new T.SphereGeometry(1,6,4),
  new T.MeshPhysicalMaterial({color:0xd3eff3,roughness:.15,clearcoat:1,transparent:true,opacity:.93,depthWrite:false}),limit)
 spray.instanceMatrix.setUsage(T.DynamicDrawUsage)
 spray.frustumCulled=false
 fx.add(spray)
 const dummy=new T.Object3D(),velocity=V(),rotation=new T.Quaternion()
 // The history pass visits the same ballistic arcs without moving the
 // scene or allocating a second batch of droplets.
 function update(t,events,gain,visit){
  if(!visit){
   for(const rock of rocks.values())rock.pivot.visible=false
   splash.hide()
  }
  let count=0
  for(const {x,z,y=0,age,r,seed} of events){
   if(age < -1.15||visit&&(age<=0||age>1.15))continue
   prepare(seed,r)
   const {pivot,axis,orientation,spin,contact,settled,dx,dz,fall,parcels}=rocks.get(seed)
   if(!visit){
    pivot.visible=age>=-fall/gravity
    if(!pivot.visible)continue
    // Free fall above the surface. Drag quickly damps translation and spin below it.
    const travel=age<0?age:.13*(1-Math.exp(-age/.13))
    const height=stoneHeight(age,y,contact,settled,fall,gravity)
    pivot.position.set(x+dx*travel,height,z+dz*travel)
    pivot.quaternion.copy(orientation).multiply(rotation.setFromAxisAngle(axis,spin*travel))
   }
   if(age<=0||age>1.15)continue
   const energy=Math.sqrt(gain)
   if(!visit&&age<.39)splash.launch({x,y,z,age,r,seed},rocks.get(seed),energy)
   for(const drop of parcels){
    const u=age-drop.lag
    const height=u*(drop.vy*energy-.5*gravity*u)
    if(u<=0||height<=0||count>=limit)continue
    const px=x+drop.x+drop.vx*u,pz=z+drop.z+drop.vz*u
    if(visit){
     visit(px,y+height,pz,drop.vx,drop.vy*energy-gravity*u,drop.vz,drop.size,u)
     continue
    }
    dummy.position.set(px,y+height,pz)
    velocity.set(drop.vx,drop.vy*energy-gravity*u,drop.vz)
    const size=1.65*drop.size*Math.min(1,height/.025)
    dummy.scale.set(size,size*(1+.59*velocity.length()),size)
    dummy.quaternion.setFromUnitVectors(up,velocity.normalize())
    dummy.updateMatrix()
    spray.setMatrixAt(count++,dummy.matrix)
   }
  }
  if(visit)return
  spray.visible=count>0
  spray.count=count
  spray.instanceMatrix.needsUpdate=true
 }
 update.droplets=(events,gain,visit)=>update(0,events,gain,visit)
 update.shadowChanged=()=>{
  let changed=false
  for(const rock of rocks.values()){
   const {pivot}=rock
   if(pivot.visible!==rock.wasVisible)changed=true
   rock.wasVisible=pivot.visible
   if(!pivot.visible)continue
   pivot.updateMatrix()
   if(!rock.previous?.equals(pivot.matrix)){
    rock.previous??=new T.Matrix4()
    rock.previous.copy(pivot.matrix)
    changed=true
   }
  }
  return changed
 }
 return update
}
