import {T,V,tau,mesh,mat,put,surface,world} from './common.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'

const {sin,cos,PI}=Math
export const pivot=(...args)=>put(new T.Group(),...args)
export const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const geometries=new Map()
function shared(key,build){
 if(!geometries.has(key))geometries.set(key,build())
 return geometries.get(key)
}

export async function metals(){
 const loader=new T.TextureLoader()
 const [stone,iron,casting,tooling,oxide,dial,enamel]=await Promise.all([
  surface('damaged_concrete_floor',11,0x68645f),surface('rusty_metal_02',1.3,0x655f58),
  ...['casting','tooling','oxide','dial','normal'].map(name=>loader.loadAsync('assets/boiler-'+name+'.webp'))
 ])
 for(const tex of [casting,tooling,oxide,dial,enamel]){
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 }
 casting.colorSpace=dial.colorSpace=T.SRGBColorSpace
 dial.anisotropy=8
 function cast(color,metalness,roughness,strength){
  return mat(color,metalness,roughness,{map:casting,metalnessMap:oxide,roughnessMap:oxide,aoMap:oxide,
   normalMap:tooling,normalScale:new T.Vector2(strength,strength)})
 }
 stone.roughness=.57;stone.normalScale.setScalar(.57)
 iron.normalScale.setScalar(.42)
 const wall=cast(0x575452,.41,1.06,.35)
 // Vary the amount of accumulated dirt across wall seams. In the larger
 // panels blend out some of the strong vertical mill marks.
 wall.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 panel=min(vMapUv,1.-vMapUv);
    float seam=smoothstep(0.,.065,min(panel.x,panel.y));
    diffuseColor.rgb=mix(diffuse*.425,diffuseColor.rgb,.39)*(.49+.51*seam);`)
 }
 // A soft footprint at the saddle and corners preserves contact even with
 // only the main directional shadow map. World coordinates are in metres.
 stone.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 floorPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   floorPoint=(modelMatrix*vec4(transformed,1.)).xyz;`)
  s.fragmentShader='varying vec3 floorPoint;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec2 a=abs(floorPoint.xz+vec2(0.,.31))-vec2(1.085,2.32);
   float foot=length(max(a,vec2(0.)));
   float edge=min(min(abs(floorPoint.x+3.076),abs(floorPoint.z+3.956)),min(abs(6.5-floorPoint.x),abs(10.46-floorPoint.z)));
   float pillar=length(floorPoint.xz-vec2(4.528,4.));
   float panel=length(max(abs(floorPoint.xz-vec2(-1.38,6.132))-vec2(.19,2.),0.));
   float clearance=min(min(foot,edge),min(pillar-.2,panel));
   outgoingLight*=.16+.53*smoothstep(-.01,.28,clearance)+.31*smoothstep(.06,1.,clearance);
   #include <opaque_fragment>`)
 }
 const plate=cast(0x535252,.77,.85,.32)
 plate.normalMap=enamel
 return {stone,iron,plate,dial,
  wall,caseMetal:cast(0x433d37,.74,.84,.35),
  shell:cast(0x595a5b,.70,.79,.23),cool:cast(0x464748,.73,.88,.55),
  rim:cast(0xbdb6a9,.95,.59,.17),steel:cast(0x88847d,.88,.75,.34),
  bronze:cast(0x826847,.89,.68,.32),graphite:cast(0x292928,.38,1.12,.57),
  black:mat(0x100f10,.16,.83),slag:cast(0x272527,.37,.93,.91)}
}

// Primitive axis for turned components and fasteners is +Z, seats at Z=0.
export function turn(profile,m,x,y,z,p=world,n=48){
 const g=shared('turn'+JSON.stringify([profile,n]),()=>{
  const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n)
  const uv=g.attributes.uv
  // Parameterize by distance along the profile so rolled lips retain their grain.
  let d=0
  const v=profile.map(([r,h],i)=>i?d+=Math.hypot(r-profile[i-1][0],h-profile[i-1][1]):0)
  for(let i=0;i<uv.count;i++)uv.setY(i,v[i%v.length]/d)
  return g.rotateX(PI/2)
 })
 return mesh(g,m,x,y,z,p)
}
export function shaft(r,h,m,x,y,z,p=world,n=24){
 const g=shared('shaft'+n,()=>new T.CylinderGeometry(1,1,1,n).rotateX(PI/2))
 const o=mesh(g,m,x,y,z,p);o.scale.set(r,r,h)
 return o
}
export function stem(...args){
 const o=shaft(...args);o.rotation.x=-PI/2;return o
}
export function bead(r,s,m,x,y,z,p=world,n=40){
 const g=shared('bead'+[r,s,n],()=>new T.TorusGeometry(r,s,8,n))
 return mesh(g,m,x,y,z,p)
}
export function bar(w,h,d,m,x,y,z,p=world){
 const o=mesh(shared('box',()=>new T.BoxGeometry()),m,x,y,z,p)
 o.scale.set(w,h,d);return o
}
export function pipe(points,r,m,p=world){
 const path=new T.CurvePath()
 let last=V(...points[0])
 for(let i=1;i<points.length;i++){
  const a=V(...points[i])
  if(i===points.length-1){path.add(new T.LineCurve3(last,a));break}
  const next=V(...points[i+1])
  const b=a.clone().lerp(last,Math.min(.46,2.2*r/last.distanceTo(a)))
  const c=a.clone().lerp(next,Math.min(.46,2.2*r/next.distanceTo(a)))
  path.add(new T.LineCurve3(last,b));path.add(new T.QuadraticBezierCurve3(b,a,c));last=c
 }
 // Concentrate cross-sections on bends, even on long straight runs.
 const points3=path.getPoints(7),positions=[],indices=[],normals=[],uv=[]
 const count=r<.01?8:16
 let side=V(0,0,1),d=0
 for(let i=0;i<points3.length;i++){
  const a=points3[i],b=points3[Math.min(i+1,points3.length-1)],c=points3[Math.max(i-1,0)]
  const tangent=b.clone().sub(a).normalize().add(a.clone().sub(c).normalize()).normalize()
  if(Math.abs(side.dot(tangent))>.995)side=V(1,0,0)
  const normal=V().crossVectors(tangent,side).normalize()
  side.crossVectors(normal,tangent).normalize()
  d+=a.distanceTo(c)
  for(let j=0;j<=count;j++){
   const angle=tau*j/count
   const offset=side.clone().multiplyScalar(cos(angle)).addScaledVector(normal,sin(angle))
   positions.push(...a.clone().addScaledVector(offset,r).toArray())
   normals.push(...offset.toArray());uv.push(j/count,d)
   if(i&&j){
    const k=i*(count+1)+j
    indices.push(k-count-2,k-count-1,k,k-count-2,k,k-1)
   }
  }
 }
 return mesh(geometry(positions,indices,uv,normals),m,0,0,0,p)
}
export function geometry(positions,indices,uv,normals){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices)
 if(normals)geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 else geo.computeVertexNormals()
 return geo
}
export function extrude(shape,h,m,x,y,z,p=world,b=.008){
 return mesh(new T.ExtrudeGeometry(shape,{depth:h,bevelSegments:2,bevelThickness:b,bevelSize:b,curveSegments:32}),m,x,y,z,p)
}
export function rivet(r,m,x,y,z,p=world){
 const o=turn([[1,-.14],[1,.1],[.83,.47],[.49,.68],[.001,.77]],m,x,y,z,p,8)
 o.scale.setScalar(r);return o
}
export function nut(r,m,x,y,z,p=world,n=6){
 const o=turn([[1,-.04],[1,.72],[.89,.84],[.001,.84]],m,x,y,z,p,n)
 // Preserve the flats at the corners of the nut.
 if(!geometries.has('nut'+n)){
  const g=o.geometry.toNonIndexed()
  g.computeVertexNormals()
  geometries.set('nut'+n,g)
 }
 o.geometry=geometries.get('nut'+n)
 o.scale.setScalar(r);return o
}
export function flange(r,h,m,x,y,z,p=world,inner=.62*r){
 const q=inner/r
 const o=turn([[q,0],[.94,0],[.99,.05],[1,.14],[1,.86],[.99,.95],[.94,1],[q,1],[q,0]],m,x,y,z,p,36)
 o.scale.set(r,r,h);return o
}
export function wheel(r,m,x,y,z,p=world,n=4){
 const g=pivot(x,y,z,p)
 g.scale.setScalar(r)
 bead(.93,.093,m.steel,0,0,0,g,48)
 bead(.927,.029,m.rim,0,0,.065,g,48)
 turn([[.25,-.33],[.25,-.09],[.205,.04],[.18,.092],[.001,.092]],m.steel,0,0,0,g,20)
 nut(.119,m.caseMetal,0,0,.093,g)
 for(let i=0;i<n;i++){
  const arm=pivot(0,0,0,g);arm.rotation.z=tau*i/n+.26
  const s=new T.Shape()
  s.moveTo(-.08,.145);s.lineTo(-.058,.7);s.lineTo(-.061,.905)
  s.lineTo(.061,.905);s.lineTo(.058,.7);s.lineTo(.08,.145);s.closePath()
  const spoke=extrude(s,.063,m.steel,0,0,-.142,arm,.018)
  spoke.rotation.x=.126
 }
 return g
}

// Keep independently animated subassemblies out of the static geometry bake.
// Repeated meshes share their geometry. The remaining fittings merge by finish.
export function batch(root){
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),byGeometry=new Map(),byFinish=new Map()
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.isInstancedMesh)return
  const key=[o.material.uuid,o.geometry.uuid,o.castShadow].join()
  if(!byGeometry.has(key))byGeometry.set(key,[])
  byGeometry.get(key).push(o)
 })
 for(const list of byGeometry.values()){
  const {geometry,material,castShadow}=list[0]
  if(list.length<6){
   const key=material.uuid+castShadow
   if(!byFinish.has(key))byFinish.set(key,[])
   byFinish.get(key).push(...list)
   continue
  }
  const result=new T.InstancedMesh(geometry,material,list.length)
  list.forEach((o,i)=>{result.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.removeFromParent()})
  result.castShadow=castShadow;result.receiveShadow=true;root.add(result)
 }
 for(const list of byFinish.values()){
  if(list.length===1)continue
  const geometries=list.map(o=>{
   const g=o.geometry.clone()
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
   g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.removeFromParent();return g
  })
  const result=mesh(mergeGeometries(geometries),list[0].material,0,0,0,root)
  result.castShadow=list[0].castShadow
 }
}
