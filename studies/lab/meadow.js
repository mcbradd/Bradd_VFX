import {T,V,pi,tau,rand,scene,fx,mesh,mat,rod,key,environment,prop,model,shader,finish} from './common.js'
import {steel} from './workshop.js?v=27010101'
const {sin,cos}=Math

// Repeatable, mipmapped ground cover and weathered timber.
function grain(wood=false){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(512,512)
 for(let i=0;i<512*512;i++){
  const x=i%512,y=i>>9
  const value=wood
   ?116+sin(x*.47+sin(y*.014)*.8+sin(x*.02+y*.006)*2)*19+rand()*54
   :84+rand()*48+7*sin(x*.029+y*.018)+6*sin(x*.09-y*.058)
  const offset=i*4
  pixels.data[offset]=value
  pixels.data[offset+1]=value*(wood?.83:1.08)
  pixels.data[offset+2]=value*(wood?.66:.46)
  pixels.data[offset+3]=255
 }
 ctx.putImageData(pixels,0,0)
 if(!wood){
  for(let i=0;i<24000;i++){
   ctx.strokeStyle=rand()<.5?'#c2b56b77':'#162c1477'
   const x=rand()*512,y=rand()*512
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*6-3,y-2-rand()*7);ctx.stroke()
  }
 }
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.repeat.set(wood?1:47,wood?1:47)
 tex.anisotropy=4
 return tex
}

export async function meadow(){
 const [,a]=await Promise.all([environment('autumn_field',.68,.58,2.3),model('rock_09')])
 const sky=mesh(new T.SphereGeometry(92,48,24),shader(`
 varying vec3 ray;
 void main(){
  ray=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,`
 varying vec3 ray;
 void main(){
  vec3 dir=normalize(ray);
  float sun=max(0.,dot(dir,normalize(vec3(-5.,4.,-6.))));
  vec3 color=mix(vec3(.97,.75,.49),vec3(.18,.43,.73),smoothstep(.01,.28,dir.y));
  gl_FragColor=vec4(color+vec3(1.,.67,.28)*pow(sun,8.),1.);
 `+finish,{}, {side:T.BackSide,depthWrite:false}))
 sky.castShadow=false
 scene.background=null
 key(0xffe2a3,3.95,[-5,4,-6],12)
 scene.fog=new T.FogExp2(0x9dabad,.026)
 const h=(x,z)=>{
  const r=Math.hypot(x,z)
  const near=.13*sin(x*1.6+.8*z)+.15*sin(z*1.25)+.29*cos(x*.67)
  if(r<=6)return near
  const far=1.1*sin(.23*x+.11*z)+1.2*cos(.19*z-.14*x)+.35*sin(x*.38+z*.33)+.7+.22*sin(x*.91-z*.58)*cos(z*.74)
  return near+(far-near)*T.MathUtils.smoothstep(r,6,20)-Math.max(0,r-42)*.4
 }
 // Distant ridges emerge above the grassy slope through the haze.
 for(let i=0;i<2;i++){
  const ridge=new T.CylinderGeometry(45+i*14,45+i*14,1,512,1,true)
  const pos=ridge.attributes.position,colors=[]
  for(let j=0;j<pos.count;j++){
   const t=tau*j/512
   const crest=4+i*2.5+sin(t*5+i*3)*1.9+cos(t*13+i)*.62+sin(t*51)*.25+.1*sin(t*123)
   pos.setY(j,j<513?crest:-10)
   const light=.5+.4*sin(t*9+i)+.1*sin(t*37)
   const shade=new T.Color(i?0x657386:0x22473a)
   shade.lerp(new T.Color(0xe5b984),j<513?.24*light:.05)
   if(j>=513)shade.lerp(new T.Color(0xb4c0be),.8)
   colors.push(...shade.toArray())
  }
  ridge.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const hills=mesh(ridge,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide}))
  hills.castShadow=false
 }
 const soil=new T.PlaneGeometry(120,120,340,340)
 soil.rotateX(-pi/2)
 const v=soil.attributes.position
 for(let i=0;i<v.count;i++)v.setY(i,h(v.getX(i),v.getZ(i))-.05)
 soil.computeVertexNormals()
 const turf=mat(0xb7b496,0,1,{map:grain()})
 turf.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 slope;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n slope=position;')
  s.fragmentShader='varying vec3 slope;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   vec2 warp=vec2(sin(.8*slope.z+slope.x*.18),sin(.9*slope.x-slope.z*.31));
   vec3 detail=texture2D(map,mat2(.56,.72,-.72,.56)*vMapUv+.08*warp).rgb;
   diffuseColor.rgb=mix(diffuseColor.rgb,detail*vec3(.47,.46,.3),.52);
   float cover=.5+.24*sin(slope.x*.96+slope.z*.45+warp.x)+.2*sin(slope.z*.91-slope.x*.37+warp.y);
   cover=mix(cover,.45+.3*sin(slope.x*.29+slope.z*.16+warp.y),smoothstep(6.,18.,length(slope.xz)));
   cover+=.12*sin(slope.x*6.4+slope.z*4.7+sin(slope.z*5.3))+.05*sin(slope.x*27.4-slope.z*18.9);
   vec3 pasture=mix(vec3(.38,.67,.35),vec3(1.35,1.1,.65),cover);
   diffuseColor.rgb*=pasture*mix(.32,1.06,smoothstep(4.,10.,length(slope.xz)));
   diffuseColor.rgb*=.85+.15*sin(slope.z*1.68+sin(slope.x*.3)*2.+warp.y);
  `)
 }
 mesh(soil,turf)
 for(let i=0;i<17;i++){
  const x=(rand()-.5)*14,z=-1.4-rand()*6
  prop(a,.52+rand()*1.3,x,h(x,z)-.35,z,rand()*7)
 }
 const count=56000,geo=new T.PlaneGeometry(1,1,1,5)
 geo.translate(0,.5,0)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const y=p.getY(i)
  p.setX(i,p.getX(i)*(1.02-.68*y-.32*y*y))
  p.setZ(i,.52*y*y)
 }
 geo.computeVertexNormals()
 const grass=mat(0xffffff,0,.9,{side:T.DoubleSide})
 const vars={phase:{value:0},force:{value:1},weather:{value:0}}
 const wind=s=>{
  Object.assign(s.uniforms,vars)
  s.vertexShader='uniform float phase,force,weather;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec3 root=instanceMatrix[3].xyz;
   float wave=0.;
   if(weather==3.){
    wave=.25+1.32*sin(length(root.xz)*3.2-phase*11.);
   }else if(weather!=1.){
    float offset=dot(root.xz,vec2(1.52,.64));
    float gust=sin(offset-phase*6.+.65*sin(root.z*1.1+phase*2.));
    float flutter=.17*sin(root.z*3.1+root.x*2.9-phase*13.);
    wave=weather==2.?1.7+.59*gust+flutter:.54+.47*gust+flutter;
   }
   float bend=position.y*position.y*force*wave;
   vec3 windOffset=vec3(.43,-.1*abs(bend),.16)*bend*length(instanceMatrix[1].xyz);
   transformed+=transpose(mat3(instanceMatrix))*windOffset/
     vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
  `)
 }
 grass.onBeforeCompile=s=>{
  wind(s)
  s.vertexShader='varying float leaf,vLeafX; varying vec3 lightRay;\n'+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   leaf=position.y;
   vLeafX=uv.x-.5;
   lightRay=normalize(mat3(viewMatrix)*vec3(-5.,4.,-6.));
  `)
  s.fragmentShader='varying float leaf,vLeafX; varying vec3 lightRay;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 viewDir=normalize(vViewPosition);
   // The far side admits more light through the thin edges and tips.
   float incidence=clamp(-dot(normal,lightRay),0.,1.);
   float forward=pow(max(0.,dot(viewDir,-lightRay)),4.);
   float thin=.33+.46*leaf+.4*abs(vLeafX);
   float transmission=thin*incidence*(.44+1.42*forward);
   float edge=pow(1.-abs(dot(normal,viewDir)),3.);
   outgoingLight+=diffuseColor.rgb*vec3(1.,.91,.55)*(.12+transmission)+vec3(.055,.061,.034)*edge*thin;
   float rib=1.-smoothstep(.01,.12,abs(vLeafX));
   outgoingLight*=mix(.11,1.03,smoothstep(.0,1.,leaf))*(1.+.14*rib);
   #include <opaque_fragment>
  `)
 }
 const blades=new T.InstancedMesh(geo,grass,count)
 const matrices=blades.instanceMatrix.array
 const diagnostics=new Map()
 // Only the instanced blades need wind in the shared clay and wireframe passes.
 function render(renderer,camera){
  const override=scene.overrideMaterial,colors=blades.instanceColor
  if(override){
   if(!diagnostics.has(override)){
    const material=override.clone()
    material.allowOverride=false
    material.side=T.DoubleSide
    material.onBeforeCompile=wind
    if(material.wireframe){
     // Separate overlapping wire lines by blade height.
     material.onBeforeCompile=s=>{
      wind(s)
      s.vertexShader='varying float bladeHeight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       bladeHeight=position.y*length(instanceMatrix[1].xyz);
      `)
      s.fragmentShader='varying float bladeHeight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
       outgoingLight*=.025+.975*smoothstep(.15,.92,bladeHeight);
       #include <opaque_fragment>
      `)
     }
    }
    diagnostics.set(override,material)
   }
   blades.material=diagnostics.get(override)
   blades.instanceColor=null
  }
  try{renderer.render(scene,camera)}
  finally{
   blades.material=grass
   blades.instanceColor=colors
  }
 }
 blades.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 blades.customDepthMaterial.onBeforeCompile=wind
 blades.castShadow=blades.receiveShadow=true
 const color=new T.Color()
 for(let i=0;i<count;i+=7){
  const x=(rand()-.5)*15,z=(rand()-.5)*15
  const cover=.5+.24*sin(x*.96+z*.45)+.2*sin(z*.91-x*.37)
  const length=.32+rand()*.42+.21*cover
  const hue=.245-.12*cover+.04*rand()
  const angle=rand()*tau
  for(let j=0;j<7;j++){
   const phi=angle+j*2.4,spread=.055*rand()
   const u=x+spread*cos(phi),w=z+spread*sin(phi)
   // Match Matrix4.compose for a pure Y rotation, including its rounding order.
   const qy=sin(phi*.5),qw=cos(phi*.5)
   const diagonal=1-qy*(qy+qy),cross=qw*(qy+qy)
   const height=length*(.62+rand()*.57)
   const width=.027+rand()*.041,depth=height*(.32+rand()*.6)
   const offset=(i+j)*16
   matrices[offset]=diagonal*width
   matrices[offset+2]=-cross*width
   // Preserve the signed zeros of the two off-axis quaternion products.
   matrices[offset+4]=matrices[offset+9]=0*qy-0*qw
   matrices[offset+5]=height
   matrices[offset+8]=cross*depth
   matrices[offset+10]=diagonal*depth
   matrices[offset+12]=u
   matrices[offset+13]=h(u,w)-.085
   matrices[offset+14]=w
   color.setHSL(hue+.02*rand(),.45+rand()*.35,.12+rand()*.19)
   blades.setColorAt(i+j,color)
  }
 }
 fx.add(blades)
 const wood=mat(0xe6c7a4,0,.88,{map:grain(true)})
 wood.map.repeat.set(1,.3)
 // Give each post its own grain sample without advancing the grass seed.
 let previous
 for(let i=0;i<13;i++){
  const x=(i-6)*1.43,z=-3.95+.37*x
  const base=V(x,h(x,z),z)
  const width=.118+.018*sin(i*2.37)
  const height=1.63+.095*sin(i*1.83)
  const timber=new T.BoxGeometry(width,height,.128)
  const uv=timber.attributes.uv
  const phase=(i*.61803398875)%1
  for(let j=0;j<uv.count;j++)uv.setY(j,uv.getY(j)+phase*2.3)
  // Bury the foot below the triangulated turf, including the steepest slope.
  timber.translate(0,-.08,0)
  const post=mesh(timber,wood,x,base.y+.7,z)
  post.rotation.z=.07*sin(i)
  if(previous){
   for(const level of [.7,1.19]){
    const offset=V(0,level,0)
    rod(previous.clone().add(offset),base.clone().add(offset),.014,steel)
   }
  }
  previous=base
 }
 return {sky,render,target:V(0,.91,0),distance:4.1,angle:.16,elev:.21,update(t,g,k){
  vars.phase.value=t*tau/18;vars.force.value=g;vars.weather.value=k
 }}
}
