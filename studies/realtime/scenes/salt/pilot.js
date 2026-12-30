import {pigments} from './pigment.js?v=1'
import {dress} from './garment.js?v=1'
import {pilotAir} from './pilot-air.js?v=1'
import {bindPortrait} from './performance.js?v=1'
import {fitHead} from './head-fit.js?v=2'
import {makeHead} from './head.js?v=2'
import {helmet} from './helmet.js?v=2'
import {extendSuit} from './suit.js?v=1'
import {noiseGLSL} from './rally/desert.js?v=6'
import {atmosphere,interpolate} from './base/stage.js?v=2'
import {pilotDesert} from './base/desert.js?v=3'
import {portraitStage} from './portrait.js?v=3'

// Loose hairs curve from the liner across the cheek. Sample the fitted
// surface once so that the tips follow the cheekbone in profile and orbit.
function wisps(stage,skull,points){
  const {T}=stage
  const cheek=[]
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
    if(x>.021&&y>.04&&y<.165&&z>.145)cheek.push([x,y,z])
  }
  const xyz=[],index=[],tint=[]
  for(let k=0;k<33;k++){
    const a=Math.sin(45.32*k),b=Math.cos(73.741*k)
    const root=.108+.016*a+.018*b
    const tip=.106+.009*b-.009*(k%4===0)
    const radius=.00107+.00052*Math.sin(k*3.7)
    for(let j=0;j<=24;j++){
      const t=j/24
      const x=.128-(.077+.015*a)*t
      const y=root+(tip-root)*t-(.014+.009*b)*Math.sin(Math.PI*t)
      let sum=0,total=0
      for(const [u,v,w] of cheek){
        const r=((u-x)**2+(v-y)**2)/.000055
        if(r<1){sum+=w*(1-r)**2;total+=(1-r)**2}
      }
      const z=(total?sum/total:.15)+.003+.003*Math.sin(t*3+k)
      const n=xyz.length/3,r=radius*(1-t*t*t)
      xyz.push(x,y-r,z,x,y+r,z)
      for(let h=0;h<2;h++)tint.push(.052+.024*b,.019+.01*b,.009)
      if(j)index.push(n-2,n-1,n,n,n-1,n+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.setIndex(index);g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.66,transparent:true,opacity:.54})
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
    for(let i=0;i<vertices.count;i++){
      const root=i-i%50,j=Math.floor((i%50)/2),lock=root/50
      const u=j*(1-pull*(1+.14*Math.cos(lock*3.1)))
      const a=(root+2*Math.floor(u))*3,b=Math.min(a+6,(root+48)*3),t=u%1
      const sample=c=>T.MathUtils.lerp(xyz[a+c],xyz[b+c],t)
      const centre=.5*(sample(1)+sample(4))
      const wave=pull*.007*(j/24)**2*Math.sin(frame*.36+lock*.6)
      vertices.setXYZ(i,sample(0),centre+wave+xyz[i*3+1]-xyz[(root+2*j)*3+1]-
        .5*(xyz[(root+2*j)*3+4]-xyz[(root+2*j)*3+1]),sample(2))
    }
    vertices.needsUpdate=true
    g.computeVertexNormals()
  }
}

export async function createShot(context){
  const stage=await portraitStage(context)
  const {T,scene,camera,orbitTarget,geometry,maps,groups}=stage
  const material=new T.MeshPhysicalMaterial({
    map:maps[0],roughnessMap:maps[1],metalnessMap:maps[1],
    roughness:1,metalness:1,envMapIntensity:.48,side:T.DoubleSide
  })
  const motion={value:0}
  const blink=[[66,.04],[80,.02],[89,.04],[100,.06],[110,.04],[114,.12],[117,.44],[119,.67],[122,.87],[125,.97],[128,.9],[131,.76],[137,.43]]
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPos=position;')
    shader.fragmentShader='varying vec3 localPos;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float fabric=(1.-smoothstep(-.11,-.067,localPos.y))*smoothstep(.16,.36,diffuseColor.r);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.305,.20),fabric);
      float pack=smoothstep(.15,.22,-localPos.z)*(1.-smoothstep(.006,.084,localPos.y));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.11,.095,.070),pack);
      diffuseColor.rgb*=1.-.60*smoothstep(-.015,.13,-localPos.y)*(1.-fabric);
      diffuseColor.rgb*=1.-.35*smoothstep(.13,.2,localPos.x)*(1.-fabric);
      diffuseColor.rgb*=1.-.16*smoothstep(.05,.22,localPos.x)*fabric;
    `)
  }
  const bust=new T.Mesh(geometry,material)
  bust.name='Pilot pressure suit'
  stage.register(bust,material)
  const scale=.949
  const pivot=new T.Vector3(.008,.121,.047)
  bust.position.copy(pivot).multiplyScalar(-scale)
  bust.scale.setScalar(scale)
  extendSuit(stage,bust)

  groups.head.position.copy(orbitTarget)
  groups.head.rotation.set(.024,-1.187,-.06,'YXZ')
  const suitParts=new Set(groups.head.children)
  let face
  try{
    face=await makeHead(stage,context.assetURL,context.signal)
  }catch(error){
    stage.dispose()
    throw error
  }
  const skull=new T.Group()
  for(const mesh of [...groups.head.children])if(!suitParts.has(mesh))skull.add(mesh)
  groups.head.add(skull)
  const gear=helmet(stage)
  const hair=face.mesh.geometry.attributes.position
  fitHead(T,hair)
  face.mesh.geometry.computeBoundingBox()
  const sweep=wisps(stage,skull,hair)
  face.skin.userData.hood.value=1
  const scarfMat=new T.MeshStandardMaterial({color:0x491916,roughness:.95,side:T.DoubleSide})
  scarfMat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 weave;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n weave=position;')
    shader.fragmentShader='varying vec3 weave;\n'+noiseGLSL+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 thread=vec2(weave.x+weave.z,weave.y);
      float yarn=fb(thread*251.);
      float crease=sin(340.*weave.y+9.*fb(thread*17.));
      diffuseColor.rgb*=.58+.82*yarn+.16*crease;
    `)
  }
  const scarfGeo=new T.TorusGeometry(.205,.031,36,144)
  scarfGeo.rotateX(Math.PI*.5)
  const scarfPos=scarfGeo.attributes.position
  for(let i=0;i<scarfPos.count;i++){
    const x=scarfPos.getX(i),z=scarfPos.getZ(i)
    const a=Math.atan2(z,x)
    const y=scarfPos.getY(i)
    const pleat=.006*Math.sin(85*y+2*a)+.004*Math.sin(190*y-4*a)
    const offset=.013*Math.sin(3*a)+.009*Math.sin(5*a)
    scarfPos.setXYZ(i,x+.008+pleat*Math.cos(a),y-.102-.09*z+offset,z+.038+pleat*Math.sin(a))
  }
  scarfGeo.computeVertexNormals()
  const scarf=new T.Mesh(scarfGeo,scarfMat)
  scarf.name='Woven neck wrap'
  stage.register(scarf,scarfMat)
  scarf.position.copy(bust.position)
  scarf.scale.copy(bust.scale)
  const wrap=new T.TorusGeometry(.205,.026,32,144)
  wrap.rotateX(Math.PI*.5)
  const folded=wrap.attributes.position
  for(let i=0;i<folded.count;i++){
    const x=folded.getX(i),z=folded.getZ(i)
    const a=Math.atan2(z,x)
    const y=folded.getY(i)
    folded.setXYZ(i,x+.008,y-.132-.11*z+.028*Math.sin(2*a)+.006*Math.sin(7*a),z+.033)
  }
  wrap.computeVertexNormals()
  const band=new T.Mesh(wrap,scarfMat)
  band.name='Folded scarf'
  stage.register(band,scarfMat)
  band.position.copy(bust.position)
  band.scale.copy(bust.scale)
  // A loose tapered tail is tucked into the forward fold.
  const tail=new T.PlaneGeometry(1,1,16,32)
  const ribbon=tail.attributes.position
  for(let i=0;i<ribbon.count;i++){
    const x=ribbon.getX(i),v=.5-ribbon.getY(i)
    const width=.072+.03*v
    const ripple=Math.sin(11*x+3*v)*.009
    ribbon.setXYZ(i,.065+x*width+.014*v,-.133-.218*v+.014*x,.237+.044*v+ripple)
  }
  tail.computeVertexNormals()
  const restingTail=ribbon.array.slice()
  const loose=new T.Mesh(tail,scarfMat)
  loose.name='Scarf tail'
  stage.register(loose,scarfMat)
  loose.position.copy(bust.position)
  loose.scale.copy(bust.scale)
  dress(stage,bust)
  const sky=atmosphere(stage,true),desert=pilotDesert(stage)
  const air=pilotAir(stage)
  const perform=bindPortrait(stage,skull,gear)
  try{
    await pigments(stage,context.assetURL,context.signal)
  }catch(error){
    stage.dispose()
    throw error
  }
  return {scene,camera,orbitTarget,update(pose){
    stage.update(pose)
    perform(pose.frame)
    sweep(pose.frame)
    face.update(pose,interpolate(blink,pose.frame)[1])
    gear.update(pose)
    motion.value=(pose.frame-66)*.18
    for(let i=0;i<ribbon.count;i++){
      const offset=i*3
      const weight=Math.max(0,Math.min(1,(-restingTail[offset+1]-.135)/.216))
      const wave=Math.sin(motion.value*1.85-3.6*weight)
      ribbon.setX(i,restingTail[offset]+.007*weight*weight*wave)
      ribbon.setZ(i,restingTail[offset+2]+.013*weight*weight*wave)
    }
    ribbon.needsUpdate=true
    tail.computeVertexNormals()
    sky(pose);desert(pose);air(pose)
  },dispose:stage.dispose}
}
