import {hipAngle,hipRadius,manifold} from './surveyor-mounts.js'
import {T,V,mat,tau,pi} from './common.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'

// A shared finish tile. The same chips cut through color, roughness and
// metalness. The coarse pits and fine grain stay fixed to the chassis.
function finishes(){
 const size=512, count=size*size
 let state=8191
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const scratches=document.createElement('canvas')
 scratches.width=scratches.height=size
 const context=scratches.getContext('2d')
 context.fillStyle='#000'
 context.fillRect(0,0,size,size)
 context.strokeStyle='#fff'
 for(let i=0;i<420;i++){
  const x=random()*size,y=random()*size
  context.lineWidth=.25+random()*1.4
  context.beginPath()
  context.moveTo(x,y)
  context.lineTo(x+random()*28,y+random()*5-2.5)
  context.stroke()
 }
 const marks=context.getImageData(0,0,size,size).data
 // The vertical normal stencil needs adjacent rows plus the wrapped seam.
 // Keep the first two rows and rotate only rows 2 through 511.
 const heights=new Float32Array(5*size)
 const row=y=>(y<2?y:2+(y-2)%3)*size
 const paint=new Uint8Array(4*count),alloy=new Uint8Array(4*count)
 const weather=new Uint8Array(4*count),normal=new Uint8Array(4*count)
 const field=Float64Array.from({length:64*64},random)
 const sample=(x,y)=>field[(x&63)+(y&63)*64]
 const mix=T.MathUtils.lerp
 function normalRow(y){
  const above=row((y-1)&511),center=row(y),below=row((y+1)&511)
  for(let x=0;x<size;x++){
   const dx=heights[center+((x+1)&511)]-heights[center+((x-1)&511)]
   const dy=heights[below+x]-heights[above+x]
   const offset=(y*size+x)*4
   normal[offset]=128-dx*34
   normal[offset+1]=128-dy*34
   normal[offset+2]=normal[offset+3]=255
  }
 }
 for(let y=0;y<size;y++){
  const base=row(y),b=y>>3,fy=(y&7)/8
  for(let x=0;x<size;x++){
   const offset=(y*size+x)*4,a=x>>3,fx=(x&7)/8
   const grain=mix(mix(sample(a,b),sample(a+1,b),fx),
    mix(sample(a,b+1),sample(a+1,b+1),fx),fy)
   const fine=random(),scratch=marks[offset]/255
   const chip=Math.min(1,Math.max(0,(grain*.63+fine*.37-.84)*11)+scratch)
   const dust=.8+.25*grain+.14*fine
   const tooling=Math.sin(y*.49+grain*1.3)
   const scuff=Math.min(1,chip*.5+scratch*.6)
   heights[base+x]=grain*1.5+fine*.47-chip*.63
   paint[offset]=Math.round(206*dust-79*chip)
   paint[offset+1]=Math.round(135*dust-13*chip)
   paint[offset+2]=Math.round(46*dust+67*chip)
   paint[offset+3]=255
   const silver=Math.min(255,dust*217+tooling*5+scuff*24)
   alloy[offset]=alloy[offset+1]=alloy[offset+2]=silver
   alloy[offset+3]=255
   weather[offset]=255
   weather[offset+1]=Math.round(119+grain*45+fine*26-chip*70)
   weather[offset+2]=Math.round(16+chip*210)
   weather[offset+3]=255
  }
  if(y>=2)normalRow(y-1)
 }
 normalRow(size-1)
 normalRow(0)
 function tile(data,color=false){
  const texture=new T.DataTexture(data,size,size)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.anisotropy=4
  if(color)texture.colorSpace=T.SRGBColorSpace
  texture.needsUpdate=true
  return texture
 }
 const roughnessMap=tile(weather),normalMap=tile(normal),map=tile(alloy,true)
 const metal=(color,roughness,metalness)=>mat(color,metalness,roughness,{map,normalMap,roughnessMap})
 const anodized=new T.MeshPhysicalMaterial({
  color:0x353a3d,roughness:.78,metalness:.76,clearcoat:.24,clearcoatRoughness:.31,
  map,normalMap,roughnessMap
 })
 return {
  yellow:mat(0xffffff,1,.9,{map:tile(paint,true),normalMap,roughnessMap,metalnessMap:roughnessMap}),
  iron:anodized,dark:metal(0x202328,.95,.64),
  steel:metal(0xaaa9a4,.66,.91),trim:metal(0x727473,.76,.85),
  rubber:mat(0x101216,.09,.65),gold:metal(0xad8652,.72,.75)
 }
}

function print(width,height,draw){
 const canvas=document.createElement('canvas')
 canvas.width=width
 canvas.height=height
 draw(canvas.getContext('2d'))
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}

function markings(){
 const map=print(1024,256,c=>{
  c.fillStyle='#e5e3d9'
  c.font='italic bold 137px Arial'
  c.fillText('SURVEYOR',27,144)
  c.font='bold 28px Arial'
  c.fillText('S  /  06     •     LUNAR EXPLORATION SYSTEMS',38,185)
  c.fillStyle='#e4b056'
  c.fillRect(40,211,712,9)
  for(let i=0;i<16;i++)c.fillRect(770+i*13,211,7,9)
 })
 return mat(0xffffff,0,.71,{map,alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-2})
}

function caution(){
 const map=print(512,96,c=>{
  c.fillStyle=c.strokeStyle='#271d15'
  c.lineWidth=5
  c.beginPath()
  c.moveTo(47,9)
  c.lineTo(87,84)
  c.lineTo(7,84)
  c.closePath()
  c.stroke()
  c.fillRect(44,34,7,26)
  c.fillRect(44,66,7,7)
  c.font='bold 32px Arial'
  c.fillText('CAUTION',108,44)
  c.font='bold 22px Arial'
  c.fillText('KEEP CLEAR OF DRIVE',109,75)
  for(let i=0;i<9;i++)c.fillRect(331+i*8,20,3+i%2,24)
 })
 return mat(0xffffff,0,.63,{map,alphaTest:.45,polygonOffset:true,polygonOffsetFactor:-2})
}

function optics(scan){
 const map=print(512,512,c=>{
  const gradient=c.createRadialGradient(256,256,0,256,256,256)
  for(const [distance,color] of [[0,'#152844'],[.24,'#263955'],[.28,'#132339'],[.48,'#203955'],[.52,'#618bc0'],[.54,'#1b3657'],[.72,'#264b76'],[.81,'#406fab'],[.89,'#12274a'],[1,'#0a203c']])gradient.addColorStop(distance,color)
  c.fillStyle=gradient
  c.fillRect(0,0,512,512)
  for(let i=0;i<32;i++){
   c.beginPath()
   c.strokeStyle=i%3===0?'#bccdd93d':'#01040775'
   c.lineWidth=i%3===0?1:2
   c.arc(256,256,85+i*4.8,0,tau)
   c.stroke()
  }
 })
 const glass=new T.MeshPhysicalMaterial({
  map,roughness:.18,metalness:.32,clearcoat:1,clearcoatRoughness:.045,ior:1.52,
  emissiveMap:map,emissive:0x689bef,emissiveIntensity:.31
 })
 // A reflected grazing strip on the front element follows the camera.
 // The inner aperture and its baffles stay fixed to the optical axis.
 glass.onBeforeCompile=shader=>{
  // Reproject the entrance pupil beneath the curved front element.
  shader.vertexShader='varying vec2 pupilShift;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vec3 eye=normalize(-mvPosition.xyz);
   pupilShift=vec2(dot(eye,modelViewMatrix[0].xyz),dot(eye,modelViewMatrix[1].xyz));
  `)
  shader.uniforms.scan=scan
  shader.fragmentShader='uniform vec2 scan; varying vec2 pupilShift;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 apertureUV=vMapUv-.5+.105*pupilShift;
   vec2 coords=apertureUV+.5;
   vec3 pupil=texture2D(map,coords).rgb;
   // Eight overlapping leaves behind the curved glass. The straight
   // inner edges stay tangent to the variable entrance pupil.
   vec2 q=apertureUV+vec2(0.,scan.y);
   float r=length(q),sector=.78539816;
   float a=atan(q.y,q.x)+scan.x*4.;
   float local=mod(a+sector*.5,sector)-sector*.5;
   float blade=r*cos(local)-scan.x;
   float leaf=(a+acos(clamp(scan.x/max(.001,r),0.,1.)))/sector;
   float seam=fract(leaf);
   float steel=.35+.38*seam+.16*cos(floor(leaf)*sector);
   steel+=.6*smoothstep(.94,1.,seam)-.26*(1.-smoothstep(.0,.08,seam));
   vec3 leaves=vec3(.16,.24,.32)*steel;
   leaves+=.24*exp(-abs(blade)*240.);
   vec3 opening=vec3(.003,.01,.027)+vec3(.02,.07,.14)*pow(r/.26,3.);
   pupil=mix(mix(opening,leaves,smoothstep(-.004,.004,blade)),pupil,smoothstep(.265,.284,length(apertureUV)));
   float edge=length(vMapUv-.5);
   diffuseColor.rgb*=mix(pupil,vec3(.007,.018,.039),smoothstep(.405,.5,edge));
  `).replace('#include <emissivemap_fragment>',`
   totalEmissiveRadiance*=pupil*(1.-smoothstep(.38,.49,edge));
  `).replace('#include <opaque_fragment>',`
   vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   vec3 sun=normalize(vec3(-.66,.55,.46));
   float cosine=max(0.,dot(ray,sun));
   float flare=pow(cosine,390.)+.065*pow(cosine,24.);
   float glint=pow(max(0.,dot(ray,normalize(vec3(-.55,.25,.79)))),1450.);
   float streak=exp(-150.*abs(ray.y-.32))*smoothstep(.05,.55,-ray.x);
   outgoingLight+=vec3(.64,.81,1.)*(2.6*flare+.12*streak+2.3*glint);
   #include <opaque_fragment>`)
 }
 return glass
}

export function buildBody(parent){
 const finish=finishes()
 const {yellow,iron,dark,steel,trim,rubber,gold}=finish
 const scan={value:new T.Vector2()}
 const lamps=[]
 const haloMap=print(64,64,c=>{
  const g=c.createRadialGradient(32,32,0,32,32,32)
  for(const [r,a] of [[0,1],[.2,.52],[.55,.11],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')')
  c.fillStyle=g
  c.fillRect(0,0,64,64)
 })
 function lamp(root,point,color,radius){
  const core=new T.Mesh(new T.SphereGeometry(radius,12,8),new T.MeshBasicMaterial())
  const halo=new T.Sprite(new T.SpriteMaterial({map:haloMap,color,blending:T.AdditiveBlending,depthWrite:false}))
  core.position.copy(point)
  halo.material.allowOverride=false
  halo.scale.setScalar(radius*10)
  core.add(halo)
  root.add(core)
  lamps.push({core,halo,tint:new T.Color(color)})
 }
 let batches=new Map()
 const up=V(0,1,0),front=V(0,0,1)
 const light=new T.MeshStandardMaterial({color:0x205881,emissive:0x449be0,emissiveIntensity:1.3})
 function add(geometry,material,position=V(),axis=up){
  const rotation=new T.Quaternion().setFromUnitVectors(up,axis)
  geometry.applyQuaternion(rotation).translate(...position.toArray())
  if(!geometry.index)geometry.setIndex(Array.from({length:geometry.attributes.position.count},(_,i)=>i))
  if(!batches.has(material))batches.set(material,[])
  batches.get(material).push(geometry)
 }
 function turn(profile,material,position=V(),axis=up,segments=80){
  const section=profile.map(([r,y])=>new T.Vector2(r,y))
  add(new T.LatheGeometry(section,segments),material,position,axis)
 }
 function barrel(radius,start,end,material,position=V(),axis=up,bevel=.009,segments=64){
  const edge=Math.min(bevel,(end-start)/3,radius/3)
  turn([[0,start],[radius-edge,start],[radius,start+edge],[radius,end-edge],[radius-edge,end],[0,end]],material,position,axis,segments)
 }
 function ring(radius,tube,material,position,axis=up,segments=72){
  const geometry=new T.TorusGeometry(radius,tube,8,segments)
  geometry.rotateX(-pi/2)
  add(geometry,material,position,axis)
 }
 function rod(a,b,radius,material){
  const delta=b.clone().sub(a)
  add(new T.CylinderGeometry(radius,radius,delta.length(),12),material,a.clone().lerp(b,.5),delta.normalize())
 }
 function bolt(position,axis,radius=.016){
  barrel(radius*1.35,-.003,.006,dark,position,axis,.002,12)
  barrel(radius,.005,.014,steel,position,axis,.002,6)
  barrel(radius*.53,.013,.015,rubber,position,axis,.001,6)
 }
 function radial(angle,radius,y){
  return V(Math.sin(angle)*radius,y,Math.cos(angle)*radius)
 }
 // Undercarriage, maintenance seam and rolled bumper.
 barrel(.56,-.48,-.42,dark)
 barrel(.65,-.439,-.344,yellow,V(),up,.025)
 barrel(.706,-.356,-.294,iron)
 barrel(.742,-.309,-.257,trim)
 barrel(.795,-.266,.112,dark)
 barrel(.824,.036,.17,iron,V(),up,.024)
 barrel(.84,.115,.163,trim)
 barrel(.802,.161,.181,rubber)
 barrel(.712,.176,.27,rubber)
 // Each cover has a rolled upper and lower edge. Leave the dark gasket
 // exposed between the segments and around each service fastener.
 const seamCount=8
 const arc=tau/seamCount
 for(let i=0;i<seamCount;i++){
  const span=new T.LatheGeometry([
   [.71,.178],[.727,.18],[.735,.187],[.735,.261],[.727,.27],[.71,.272]
  ].map(([r,h])=>new T.Vector2(r,h)),20,i*arc+.004,arc-.008)
  const uv=span.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setX(j,(uv.getX(j)+i)*.63)
  add(span,yellow)
  for(const offset of [-.028,.028]){
   const a=i*arc+offset
   bolt(radial(a,.736,.222),radial(a,1,0),.007)
  }
 }
 barrel(.725,.266,.287,dark)
 turn([[.716,.278],[.704,.292],[.644,.354],[.522,.488],[.426,.566],[.37,.58],[0,.58]],iron)
 ring(.712,.006,steel,V(0,.281,0))
 ring(.742,.007,trim,V(0,.185,0))
 barrel(.352,.572,.596,dark)
 barrel(.321,.594,.606,trim)
 for(let i=0;i<24;i++){
  const angle=tau*(i+.5)/24
  const axis=radial(angle,1,0)
  bolt(radial(angle,.827,.137),axis,.012)
  if(i%2===0)bolt(radial(angle,.703,-.322),axis,.013)
  if(i%3===0){
   const seam=new T.BoxGeometry(.009,.035,.014).rotateY(angle)
   add(seam,rubber,radial(angle,.835,.139))
  }
 }
 for(let i=0;i<6;i++){
  const angle=hipAngle(i)
  const axis=radial(angle,1,0)
  const pivot=radial(angle,hipRadius(i),-.092)
  if(i===0||i===5)barrel(.177,-.16,-.04,iron,pivot,axis,.014,36)
  barrel(.174,-.05,.054,iron,pivot,axis,.018,36)
  barrel(.148,.052,.08,steel,pivot,axis,.007,36)
  barrel(.132,.078,.087,rubber,pivot,axis,.003,36)
  ring(.161,.006,trim,pivot.clone().addScaledVector(axis,.047),axis,32)
  const tangent=radial(angle+pi/2,1,0)
  for(const sign of [-1,1]){
   if((i===0&&sign<0)||(i===5&&sign>0))continue
   const anchor=pivot.clone().addScaledVector(tangent,sign*.176)
   const mount=anchor.clone().addScaledVector(axis,.008)
   add(new T.BoxGeometry(.085,.115,.058).rotateY(angle),iron,mount)
   for(const y of [-.032,.032]){
    const port=mount.clone().add(V(0,y,0)).addScaledVector(axis,.029)
    barrel(.025,0,.013,steel,port,axis,.002,6)
    barrel(.018,.013,.027,trim,port,axis,.004,16)
    barrel(.013,.027,.032,rubber,port,axis,.002,16)
    barrel(.01,.032,.036,sign>0?gold:steel,port,axis,.001,12)
   }
   const returnLine=mount.clone().add(V(0,-.052,0))
   const elbow=returnLine.clone().addScaledVector(tangent,sign*.028).add(V(0,-.049,0))
   const inlet=elbow.clone().addScaledVector(axis,-.044)
   const path=new T.CatmullRomCurve3([returnLine,elbow,inlet])
   add(new T.TubeGeometry(path,8,.012,8,false),rubber)
   barrel(.018,-.01,.01,steel,inlet,axis,.003,8)
  }
 }
 // Raised cooling fins, fill ports and rivets around the sloped upper shell.
 for(const angle of [-.81,.78,2.28,-2.32]){
  const base=radial(angle,.572,.432)
  const slope=Math.atan2(.134,.122)
  function vent(geometry,material,x,y,z){
   geometry.rotateX(slope).rotateY(angle)
   const offset=V(x,y,z).applyAxisAngle(V(1,0,0),slope).applyAxisAngle(up,angle)
   add(geometry,material,base.clone().add(offset))
  }
  vent(new T.BoxGeometry(.17,.014,.17),rubber,0,-.009,0)
  vent(new T.BoxGeometry(.152,.039,.152),dark,0,0,0)
  for(let i=0;i<7;i++)vent(new T.BoxGeometry(.132,.018,.011),trim,0,.025,(i-3)*.019)
  for(const x of [-.074,.074]){
   vent(new T.BoxGeometry(.009,.03,.15),steel,x,.022,0)
   for(const z of [-.08,.08])vent(new T.CylinderGeometry(.006,.006,.008,6),steel,x,.018,z)
  }
 }
 const label=new T.PlaneGeometry(.425,.108,28,4)
 const points=label.attributes.position
 for(let i=0;i<points.count;i++){
  const angle=points.getX(i)/.583-.055
  const radius=.583-points.getY(i)*.673
  const y=.354+(.644-radius)*.134/.122
  points.setXYZ(i,...radial(angle,radius+.002,y+.003).toArray())
 }
 label.computeVertexNormals()
 add(label,markings())
 const warnings=caution()
 for(const center of [.38,pi+.38]){
  const decal=new T.PlaneGeometry(.245,.046,18,1)
  const positions=decal.attributes.position
  for(let i=0;i<positions.count;i++){
   const angle=center+positions.getX(i)/.735
   positions.setXYZ(i,...radial(angle,.737,.225+positions.getY(i)).toArray())
  }
  decal.computeVertexNormals()
  add(decal,warnings)
 }
 for(const angle of [-.42,.42,-1.24,1.24,-2.05,2.05,pi]){
  const normal=radial(angle,.739,.674)
  bolt(radial(angle,.627,.373),normal,.013)
  bolt(radial(angle,.524,.486),normal,.011)
 }
 for(const sign of [-1,1]){
  // The front supply and return terminate below the swept hip bearings.
  const block=V(sign*manifold.x,manifold.y,manifold.z)
  add(new T.BoxGeometry(.166,.1,2*manifold.depth),iron,block)
  for(const s of [-1,1]){
   const port=block.clone().add(V(sign*s*manifold.spacing,0,manifold.depth))
   barrel(.034,-.008,.016,steel,port,front,.003,6)
   barrel(.027,.016,.041,gold,port,front,.003,12)
   barrel(.022,.041,.059,rubber,port,front,.002,16)
  }
 }
 // The objective is layered with stepped baffles, an engraved outer rim
 // and a curved clearcoat surface. The front element remains opaque.
 const lens=V(0,-.055,.86)
 const start=new Map(Array.from(batches,([material,parts])=>[material,parts.length]))
 barrel(.371,-.189,.098,dark,lens,front,.023)
 barrel(.374,.045,.112,trim,lens,front,.011)
 barrel(.363,.112,.132,steel,lens,front,.007)
 barrel(.336,.126,.147,iron,lens,front,.008)
 ring(.322,.009,steel,lens.clone().add(V(0,0,.149)),front)
 ring(.354,.003,dark,lens.clone().add(V(0,0,.13)),front)
 ring(.331,.002,trim,lens.clone().add(V(0,0,.147)),front)
 for(let i=0;i<64;i++){
  const a=i*tau/64
  const groove=new T.BoxGeometry(.005,.018,.012).rotateZ(-a)
  add(groove,iron,lens.clone().add(V(.367*Math.sin(a),.367*Math.cos(a),.091)))
 }
 for(let i=0;i<4;i++){
  const a=tau*(i+.5)/4
  const clamp=new T.BoxGeometry(.025,.033,.014).rotateZ(-a)
  add(clamp,dark,lens.clone().add(V(.327*Math.sin(a),.327*Math.cos(a),.151)))
  bolt(lens.clone().add(V(.327*Math.sin(a),.327*Math.cos(a),.157)),front,.006)
 }
 ring(.303,.012,rubber,lens.clone().add(V(0,0,.151)),front)
 ring(.292,.004,light,lens.clone().add(V(0,0,.161)),front)
 ring(.28,.006,trim,lens.clone().add(V(0,0,.159)),front)
 ring(.274,.004,iron,lens.clone().add(V(0,0,.16)),front)
 ring(.268,.002,steel,lens.clone().add(V(0,0,.168)),front)
 for(let i=0;i<12;i++){
  const a=tau*i/12
  bolt(lens.clone().add(V(.346*Math.sin(a),.346*Math.cos(a),.131)),front,.01)
 }
 const glass=new T.SphereGeometry(.275,64,24,0,tau,0,pi/2)
 glass.scale(1,.36,1)
 const position=glass.attributes.position,uv=glass.attributes.uv
 for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/.55,.5-position.getZ(i)/.55)
 add(glass,optics(scan),lens.clone().add(V(0,0,.155)),front)
 for(const [material,parts] of batches){
  for(const part of parts.slice(start.get(material)??0)){
   part.translate(0,.055,0).scale(.89,.89,1).translate(0,-.055,0)
  }
 }
 // Dish and receiver. Mount height is set by the dome section.
 const mount=V(-.242,.56,.09)
 barrel(.087,-.015,.055,dark,mount)
 barrel(.059,.05,.115,trim,mount)
 barrel(.044,.11,.19,iron,mount)
 barrel(.066,.069,.077,steel,mount,up,.003,24)
 for(let i=0;i<4;i++)bolt(mount.clone().add(radial(i*tau/4,.07,.055)),up,.009)
 const dish=mount.clone().add(V(0,.215,0))
 const direction=V(-.49,.65,.58).normalize()
 rod(mount.clone().add(V(0,.167,0)),dish,.025,dark)
 const swivel=new T.Group()
 swivel.name='Surveyor / radar'
 swivel.position.copy(dish)
 parent.add(swivel)
 const fixed=batches
 batches=new Map()
 const profile=[]
 for(let i=0;i<=14;i++){
  const r=i*.011
  profile.push([r,r*r*2.65])
 }
 for(let i=14;i>=0;i--){
  const r=i*.011
  profile.push([r,r*r*2.65+.007])
 }
 turn(profile,trim,dish,direction,48)
 ring(.154,.006,steel,dish.clone().addScaledVector(direction,.064),direction,48)
 const tip=dish.clone().addScaledVector(direction,.117)
 rod(dish,tip,.009,iron)
 barrel(.023,-.007,.024,dark,tip,direction,.005,24)
 const rotate=new T.Quaternion().setFromUnitVectors(up,direction)
 for(let i=0;i<3;i++){
  const arm=radial(i*tau/3,.147,.066).applyQuaternion(rotate).add(dish)
  rod(arm,tip,.0035,steel)
 }
 flush(swivel,dish)
 lamp(swivel,direction.clone().multiplyScalar(.148),0xff1020,.016)
 batches=fixed
 const colors=[0xff1020,0x167aff,0x14ff58]
 for(const [x,z,height] of [[.35,-.15,.49],[.443,-.106,.29],[.178,-.32,.225]]){
  const foot=V(x,.534,z)
  lamp(parent,V(x,.54+height,z),colors.shift(),.013)
  barrel(.049,-.035,.05,iron,foot)
  barrel(.031,.051,.106,trim,foot)
  barrel(.019,.105,.16,dark,foot)
  barrel(.005,.16,height,steel,foot,up,.001,12)
  barrel(.013,.152,.177,trim,foot,up,.002,12)
  barrel(.007,height-.017,height+.003,dark,foot,up,.002,12)
 }
 flush(parent,V())
 function flush(root,origin){
  for(const [material,parts] of batches){
   const geometry=mergeGeometries(parts)
   const object=new T.Mesh(geometry,material)
   object.castShadow=object.receiveShadow=true
   object.name='Surveyor / chassis'
   geometry.translate(-origin.x,-origin.y,-origin.z)
   root.add(object)
  }
 }
 return (time,here,height)=>{
  swivel.rotation.y=time*tau/14
  lamps.forEach(({core,halo,tint},i)=>{
   const pulse=T.MathUtils.smoothstep(Math.cos(tau*(time/[1.4,1.05,1.22,1.57][i]+i*.31)),.12,.84)
   core.material.color.copy(tint).multiplyScalar(.28+4*pulse)
   halo.material.opacity=pulse*.85
  })
  // Sweep the sight line from nearby tread to distant terrain.
  const pitch=.29+.235*Math.sin(time*1.43)+.03*Math.sin(time*3.1)
  let range=0,previous=0
  for(;range<16;range+=.125){
   const z=range+1.1
   const gap=parent.position.y-.055-range*pitch-height(here.x+here.s*z,here.z+here.c*z)
   if(gap<=0){
    if(range>0)range-=.125*gap/(gap-previous)
    break
   }
   previous=gap
  }
  scan.value.set(.044+.174*T.MathUtils.smoothstep(range,1.5,8),.13*pitch)
 }
}
