import {expression} from './expression.js?v=1'
import {dress} from './garment.js?v=27010101'
import {pilotAir} from './pilot-air.js?v=27010101'
import {bindPortrait} from './performance.js?v=27010101'
import {fitHead} from './head-fit.js?v=2'
import {makeHead} from './head.js?v=27010101'
import {helmet} from './helmet.js?v=27010101'
import {atmosphere,interpolate} from './base/stage.js?v=27010101'
import {pilotDesert} from './base/desert.js?v=27010101'
import {portraitStage} from './portrait.js?v=27010101'

// Loose hairs curve from the liner across the cheek. Sample the fitted
// surface once so that the tips follow the cheekbone in profile and orbit.
function wisps(stage,skull,points){
  const {T}=stage
  const cheek=new Map()
  const cell=(x,y)=>Math.floor(x*100)+32*Math.floor(y*100)
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
    if(x<=.021||y<=.04||y>=.165||z<=.145)continue
    const key=cell(x,y)
    if(!cheek.has(key))cheek.set(key,[])
    cheek.get(key).push([x,y,z])
  }
  const xyz=[],index=[],tint=[],lead=8,steps=24+lead,stride=(steps+1)*2
  for(let k=0;k<31;k++){
    const a=Math.sin(45.32*k),b=Math.cos(73.741*k)
    const root=.106+.005*a+.004*b+(k%3-1)*.014
    const tip=.122+.011*b-.014*(k%4===0)
    const radius=.00051+.00031*Math.sin(k*3.7)
    // The first section curves under the temple pad and rises behind
    // the ear. Keep that section fixed while the free ends sweep.
    for(let j=0;j<=steps;j++){
      const t=Math.max(0,j-lead)/24,anchor=Math.max(0,lead-j)/lead
      const x=.128-(.075+.015*a)*t
      const y=root+(tip-root)*t-(.017+.005*b+.003*(k%3-1))*Math.sin(Math.PI*t)
      let sum=0,total=0
      const id=cell(x,y)
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        for(const [u,v,w] of cheek.get(id+dx+32*dy)||[]){
          const r=((u-x)**2+(v-y)**2)/.000055
          if(r<1){sum+=w*(1-r)**2;total+=(1-r)**2}
        }
      }
      const z=(total?sum/total:.15)+.006+.0015*Math.sin(t*3+k)
      const cx=x+.022*Math.sin(1.57*anchor)
      const cy=y+(.071+.009*a)*anchor+.012*anchor*anchor
      const cz=z-(z-.085)*anchor
      const n=xyz.length/3,r=radius*(1-t*t*t)
      xyz.push(cx,cy-r,cz,cx,cy+r,cz)
      for(let h=0;h<2;h++)tint.push(.052+.024*b,.019+.01*b,.009)
      if(j)index.push(n-2,n-1,n,n,n-1,n+1)
    }
  }
  // Smooth the sampled depth along the strand so coarse cheek triangles
  // cannot imprint a polygonal zigzag in the silhouette of the hair.
  for(let i=0;i<xyz.length;i+=stride*3){
    for(let repeat=0;repeat<4;repeat++){
      const z=xyz.slice(i,i+stride*3)
      for(let k=1;k<steps;k++){
        const j=k*6+2
        xyz[i+j]=xyz[i+j+3]=.25*(z[j-6]+2*z[j]+z[j+6])
      }
    }
  }
  cheek.clear()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setIndex(index);g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.48,
    transparent:true,opacity:.37,depthWrite:false})
  m.forceSinglePass=true
  const strands=new T.Mesh(g,m)
  strands.name='Loose locks under pressure seal'
  stage.register(strands,m)
  skull.add(strands)
  // Key the visible sweep of each lock, keeping its root fixed under the seal.
  // Resample its own cheek path so a gust cannot pull hair through the face.
  const gusts=[[66,.05],[74,.16],[81,.32],[87,.47],[91,.31],[98,.02],
    [103,.08],[109,.31],[114,.5],[119,.39],[123,.34],[129,.21],[133,.09],[137,.17]]
  const vertices=g.attributes.position
  strands.frustumCulled=false
  return frame=>{
    const pull=interpolate(gusts,frame)[1]
    for(let i=0;i<vertices.count;i+=2){
      const root=i-i%stride,j=(i-root)/2,lock=root/stride
      const free=Math.max(j-lead,0),u=j-free*pull*(1+.14*Math.cos(lock*3.1))
      const a=(root+2*Math.floor(u))*3,b=Math.min(a+6,(root+2*steps)*3),t=u%1
      const x=T.MathUtils.lerp(xyz[a],xyz[b],t),z=T.MathUtils.lerp(xyz[a+2],xyz[b+2],t)
      const centre=.5*T.MathUtils.lerp(xyz[a+1]+xyz[a+4],xyz[b+1]+xyz[b+4],t)
      const wave=pull*.007*(free/24)**2*Math.sin(frame*.36+lock*.6)
      const r=.5*(xyz[3*i+4]-xyz[3*i+1])
      vertices.setXYZ(i,x,centre+wave-r,z)
      vertices.setXYZ(i+1,x,centre+wave+r,z)
    }
    vertices.needsUpdate=true
    g.computeVertexNormals()
  }
}

export async function createShot(context){
  const stage=await portraitStage(context)
  const {T,scene,camera,orbitTarget,groups}=stage
  // A short closure at the original blink apex, then the lids catch up
  // with the gaze as she looks back out over the course.
  const blink=[[66,.05],[80,.015],[89,.036],[100,.062],[110,.04],[117,.11],
    [120,.16],[122,.30],[123,.60],[124,.91],[125,.99],[126,.97],[128,.60],[131,.23],[134,.095],[137,.065]]
  let face
  try{
    face=await makeHead(stage,context.assetURL,context.signal)
  }catch(error){
    stage.dispose()
    throw error
  }
  const skull=new T.Group()
  for(const mesh of [...groups.head.children])skull.add(mesh)
  skull.name='Anatomical mount'
  groups.head.add(skull)
  const gear=helmet(stage)
  const hair=face.mesh.geometry.attributes.position
  fitHead(T,hair)
  const smile=expression(T,face.mesh.geometry)
  face.mesh.geometry.computeBoundingBox()
  const sweep=wisps(stage,skull,hair)
  face.skin.userData.hood.value=1
  const bust=new T.Group()
  bust.name='Suit mount'
  groups.head.add(bust)
  const waveScarf=dress(stage,bust)
  // Small shoulder movement under the flexible neck boot. The head
  // and glass remain rigidly paired while the pilot follows the course.
  const socket=new T.Vector3(.009,-.087,.045)
  const sky=atmosphere(stage,true),desert=pilotDesert(stage)
  const air=pilotAir(stage)
  const perform=bindPortrait(stage,skull,gear)
  return {scene,camera,orbitTarget,update(pose){
    stage.update(pose)
    perform(pose)
    const breath=.5+.5*Math.sin((pose.frame-71)*.17)
    const glance=T.MathUtils.smoothstep(pose.frame,78,99)-T.MathUtils.smoothstep(pose.frame,107,135)
    bust.rotation.set(.042+.013*breath,-.209+.039*glance,.012-.007*breath,'YXZ')
    bust.position.copy(socket).applyQuaternion(bust.quaternion).negate()
    bust.position.y+=-.184+.005*breath
    smile(pose.frame)
    sweep(pose.frame)
    face.update(pose,interpolate(blink,pose.frame)[1])
    gear.update(pose)
    waveScarf(pose.frame)
    sky(pose);desert(pose);air(pose)
  },dispose:stage.dispose}
}
