import {dress} from './garment.js?v=2'
import {pilotAir} from './pilot-air.js?v=2'
import {bindPortrait} from './performance.js?v=2'
import {fitHead} from './head-fit.js?v=2'
import {makeHead} from './head.js?v=3'
import {helmet} from './helmet.js?v=4'
import {atmosphere,interpolate} from './base/stage.js?v=2'
import {pilotDesert} from './base/desert.js?v=3'
import {portraitStage} from './portrait.js?v=4'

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
  const xyz=[],index=[],tint=[]
  for(let k=0;k<21;k++){
    const a=Math.sin(45.32*k),b=Math.cos(73.741*k)
    const root=.115+.011*a+.012*b
    const tip=.127+.009*b-.014*(k%4===0)
    const radius=.00057+.00025*Math.sin(k*3.7)
    for(let j=0;j<=24;j++){
      const t=j/24
      const x=.128-(.058+.009*a)*t
      const y=root+(tip-root)*t-(.013+.005*b)*Math.sin(Math.PI*t)
      let sum=0,total=0
      const id=cell(x,y)
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        for(const [u,v,w] of cheek.get(id+dx+32*dy)||[]){
          const r=((u-x)**2+(v-y)**2)/.000055
          if(r<1){sum+=w*(1-r)**2;total+=(1-r)**2}
        }
      }
      const z=(total?sum/total:.15)+.003+.0014*Math.sin(t*3+k)
      const n=xyz.length/3,r=radius*(1-t*t*t)
      xyz.push(x,y-r,z,x,y+r,z)
      for(let h=0;h<2;h++)tint.push(.052+.024*b,.019+.01*b,.009)
      if(j)index.push(n-2,n-1,n,n,n-1,n+1)
    }
  }
  cheek.clear()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setIndex(index);g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.66,transparent:true,opacity:.66,depthWrite:false})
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
      const root=i-i%50,j=Math.floor((i%50)/2),lock=root/50
      const u=j*(1-pull*(1+.14*Math.cos(lock*3.1)))
      const a=(root+2*Math.floor(u))*3,b=Math.min(a+6,(root+48)*3),t=u%1
      const x=T.MathUtils.lerp(xyz[a],xyz[b],t),z=T.MathUtils.lerp(xyz[a+2],xyz[b+2],t)
      const centre=.5*T.MathUtils.lerp(xyz[a+1]+xyz[a+4],xyz[b+1]+xyz[b+4],t)
      const wave=pull*.007*(j/24)**2*Math.sin(frame*.36+lock*.6)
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
  const blink=[[66,.04],[80,.02],[89,.04],[100,.06],[110,.04],[114,.12],[117,.44],[119,.67],[122,.87],[125,.97],[128,.9],[131,.76],[137,.43]]
  const bust=new T.Group()
  bust.name='Suit mount'
  bust.position.set(-.009,-.121,-.045)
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
  face.mesh.geometry.computeBoundingBox()
  const sweep=wisps(stage,skull,hair)
  face.skin.userData.hood.value=1
  const waveScarf=dress(stage,bust)
  const sky=atmosphere(stage,true),desert=pilotDesert(stage)
  const air=pilotAir(stage)
  const perform=bindPortrait(stage,skull,gear)
  return {scene,camera,orbitTarget,update(pose){
    stage.update(pose)
    perform(pose)
    sweep(pose.frame)
    face.update(pose,interpolate(blink,pose.frame)[1])
    gear.update(pose)
    waveScarf(pose.frame)
    sky(pose);desert(pose);air(pose)
  },dispose:stage.dispose}
}
