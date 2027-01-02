import {T,V,world,fx,scene,environment,key,put,shader,finish} from './common.js'
import {buildLegs,gaitClock} from './surveyor-legs.js?v=116702553983641'
import {buildRigView} from './surveyor-rig.js?v=82255968789559'
import {buildBody} from './surveyor-body.js?v=27010101'
import {sunlight} from '../principles/walker.mjs?v=16381571050607'
import {lunarSurface} from './surveyor-dust.js?v=43303531395579'
import {buildGround} from './surveyor-ground.js?v=159296488540150'

// All sky features live in direction space so orbiting cannot slide the horizon.
function skyDome(){
 const sky=shader(`
 varying vec3 ray;
 void main(){
  ray=position;
  gl_Position=(projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.)).xyww;
 }`,`
 varying vec3 ray;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005838))));}
 void main(){
  vec3 d=normalize(ray);
  float h=exp(-max(.0,d.y)*13.);
  vec3 c=vec3(.0031,.0063,.0105)+vec3(.023,.032,.043)*h;
  vec2 p=vec2(atan(d.x,d.z),asin(d.y))*224.;
  vec2 q=floor(p);
  float s=hash(q);
  c+=step(.952,s)*.31*exp(-50.*dot(fract(p)-.5,fract(p)-.5))*hash(q.yx+17.);
  vec3 n=normalize(vec3(-.12,.025,-1.));
  vec3 u=normalize(cross(n,vec3(0,1,0)));
  vec2 a=vec2(dot(d,u),dot(d,cross(u,n)))/.009;
  a=mat2(.97,-.24,.24,.97)*a;
  if(dot(d,n)>.99){
   float r=length(a*vec2(1.,5.));
   float lit=dot(vec3(a,sqrt(max(0.,1.-dot(a,a)))),normalize(vec3(-1.,.35,-.3)));
   if(length(a)<1.)c=vec3(.009,.014,.021)+vec3(.106,.099,.083)*max(lit,0.);
   if(r>1.25&&r<2.2&&(a.y<0.||length(a)>1.)) c+=.019+.013*sin(r*21.);
  }
  gl_FragColor=vec4(c,1.);`+finish,{}, {side:T.BackSide,depthWrite:false})
 const dome=put(new T.Mesh(new T.SphereGeometry(1,48,24),sky),0,0,0,scene)
 dome.frustumCulled=false;dome.renderOrder=-10
 return dome
}

// Radius in sensor pixels from the thin lens equation. Reject sharp silhouette
// samples when gathering a defocused background behind an in-focus limb.
function cameraPass(roots){
 const target=new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType,samples:matchMedia('(pointer: coarse)').matches?0:4,
  depthTexture:new T.DepthTexture(1,1)
 })
 const quad=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const m=shader(`
 varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,`
 varying vec2 st;
 uniform sampler2D plate,depth;
 uniform vec2 px;
 uniform vec4 lens;
 float z(vec2 uv){return lens.x/(lens.y-texture2D(depth,uv).x);}
 void main(){
  vec2 p=st-.5;
  float dist=dot(p,p);
  vec2 uv=st;
  float t=z(uv);
  float coc=clamp(lens.w*abs(1.-lens.z/t),0.,5.);
  vec3 c=texture2D(plate,uv).rgb;
  float weights=1.;
  vec2 dir=vec2(.95,.31);
  float occlusion=0.;
  for(int i=0;i<12;i++){
   dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
   vec2 delta=dir*px*sqrt((float(i)+.5)/12.);
   if(coc>.45){
    vec2 tap=uv+delta*coc;
    float w=smoothstep(.1,.8,abs(1.-lens.z/z(tap))*lens.w);
    c+=texture2D(plate,tap).rgb*w;
    weights+=w;
   }
   // Paired depths cancel a planar slope. Limit the radius in camera space.
   vec2 e=delta*clamp(.012/px.x*7./t,2.,24.);
   float a=t-z(uv+e),b=t-z(uv-e);
   occlusion+=smoothstep(.007,.09,a+b)*(1.-smoothstep(.12,.46,max(abs(a),abs(b))));
  }
  c=c/weights*.97+.004;
  c*=1.-.62*occlusion/12.*(1.-smoothstep(14.,32.,t));
  c*=1.-.41*dist;
  // A mild print curve deepens midtone separation without clipping the toe.
  c*=1.+.105*clamp(log2(max(c,vec3(.001))/.16),-1.,1.)*smoothstep(vec3(.008),vec3(.05),c);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))))-.5;
  c+=.028*grain*sqrt(c);
  gl_FragColor=vec4(c,1.);`+finish,
  {plate:target.texture,depth:target.depthTexture,px:new T.Vector2(),lens:new T.Vector4()})
 quad.add(new T.Mesh(new T.PlaneGeometry(2,2),m))
 const size=new T.Vector2()
 let first=true
 return (r,cam,focus,N)=>{
  if(!r.extensions.has('EXT_color_buffer_float'))return r.render(scene,cam)
  if(target.width===1){
   const gl=r.getContext()
   const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES)
   if(gl.isContextLost())return
   if(!samples?.includes(4))target.samples=0
  }
  const {x:w,y:h}=r.getDrawingBufferSize(size)
  target.setSize(w,h)
  const {near,far}=cam,f=cam.getFocalLength()/1000
  m.uniforms.lens.value.set(near*far/(far-near),far/(far-near),focus,
   f*f*w/(2*N*(focus-f)*.036))
  m.uniforms.px.value.set(1/w,1/h)
  r.setRenderTarget(target)
  // Queue independent beauty programs before the first draw waits for them.
  // Use the real linear lens target. Compiling the entire scene would also
  // traverse hidden diagnostic meshes and build unused shader variants.
  if(first&&r.extensions.has('KHR_parallel_shader_compile')&&!r.getScissorTest()){
   first=false
   try{
    for(const root of roots)r.compile(root,cam,scene)
   }finally{
    r.setRenderTarget(target)
   }
  }
  r.render(scene,cam)
  r.setRenderTarget(null);r.render(quad,ortho)
 }
}

function rigDisplay(){
 const bone=new T.CylinderGeometry(.017,.017,1,10)
 const joint=new T.SphereGeometry(.052,16,12)
 const up=V(0,1,0),axis=V()
 const legs=Array.from({length:6},(_,i)=>{
  const m=new T.MeshBasicMaterial({color:i%2?0xffb447:0x63ddff})
  return [joint,joint,joint,bone,bone].map(g=>put(new T.Mesh(g,m),0,0,0,fx))
 })
 const mass=put(new T.Mesh(new T.SphereGeometry(.105),new T.MeshBasicMaterial({
  color:0xffffff,depthTest:false})),0,0,0,fx)
 mass.renderOrder=5
 const bars=legs.map(()=>put(new T.Mesh(new T.CylinderGeometry(.042,.042,1,10),
  new T.MeshBasicMaterial({depthTest:false})),0,0,0,fx))
 return (joints,state,y)=>joints.forEach((pts,i)=>{
   mass.position.set(state.comX,y,state.comZ)
   const bar=bars[i],p=state.poses[i]
   bar.visible=p.load>0
   bar.scale.y=p.load/850
   bar.position.copy(p.foot)
   bar.position.y+=bar.scale.y/2
   bar.material.color.set(p.sliding?0xff3528:0xffffff)
   bar.renderOrder=4
  const parts=legs[i]
  pts.forEach((point,j)=>{
   parts[j].position.copy(point)
   if(!j)return
   const link=parts[j+2]
   axis.subVectors(point,pts[j-1])
   link.position.copy(point).lerp(pts[j-1],.5)
   link.scale.y=axis.length()
   link.quaternion.setFromUnitVectors(up,axis.normalize())
  })
 })
}

export async function build(settings){
 const rig=put(new T.Group()),floor=put(new T.Group())
 const body=put(new T.Group(),0,0,0,rig)
 // Start the map and HDR requests before the synchronous rig construction.
 const groundRequest=buildGround(floor,settings,true)
 const lightRequest=environment('coastal_rocks',.54,1,2.6)
 const walk=buildLegs(rig,body),diagnose=rigDisplay()
 // The same solved assemblies remain visible against the Effects skeleton.
 const hydraulicView=walk.drives.flatMap(d=>[d.barrel,d.sleeve,d.rod]).map(source=>{
  const twin=source.clone()
  fx.add(twin)
  return {source,twin}
 })
 const close=walk.drives[5]
 const [ground,instruments]=await Promise.all([groundRequest,buildBody(body),lightRequest])
 scene.background=null
 body.traverse(o=>{
  if(o.isMesh&&o.material.metalness>.3){o.material.envMap=scene.environment;o.material.envMapIntensity=.93}
 })
 // A chain of ground markers in the elevated route camera shows the
 // planned detour in world space. Keep it out of the inspection passes.
 const markers=put(new T.InstancedMesh(new T.SphereGeometry(.065,10,6),
  new T.MeshBasicMaterial({color:0x60efff,toneMapped:false}),32))
 markers.frustumCulled=false
 const marker=new T.Matrix4()
 const groundMaterials=new Set()
 floor.traverse(o=>{
  if(!o.isMesh||groundMaterials.has(o.material))return
  groundMaterials.add(o.material)
  o.material.envMap=scene.environment
  o.material.envMapIntensity=.19
  o.material.color.multiply(new T.Color(.75,.72,.68))
 })
 const skeleton=buildRigView(walk,body)
 const sun=key(0xfff2e2,4.58,sunlight,6)
 const debris=lunarSurface(rig,floor,ground.height,walk,settings,ground.sand,sun.position)
 sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches?1536:3072)
 sun.shadow.bias=-.000045;sun.shadow.normalBias=.003;sun.shadow.radius=1.35
 scene.add(new T.HemisphereLight(0xc3d7ff,0xffcc9d,.38))
 const sky=skyDome(),target=V(0,.96,0),lens=cameraPass([rig,floor,sky]),optic=V()
 let distanceAlong=0,crane=0
 const clock=gaitClock()
 let aperture=4,focus=6
 // Camera-only edits do not alter the articulated geometry or the ground.
 // Keep the command sequence and elapsed loop time in the identity.
 let previousPose,poseRevision=0,rigRevision=-1
 let previousShadow,shadowRenderer
 function resetShadow(){previousShadow=undefined}
 function renderScene(r,camera,mode){
   if(shadowRenderer!==r){
    shadowRenderer?.domElement.removeEventListener('webglcontextrestored',resetShadow)
    shadowRenderer=r
    r.domElement.addEventListener('webglcontextrestored',resetShadow)
    resetShadow()
   }
   const map=r.shadowMap
   const refresh=map.needsUpdate||sun.shadow.needsUpdate
   const writable=(map.autoUpdate||map.needsUpdate)&&(sun.shadow.autoUpdate||sun.shadow.needsUpdate)
   const same=previousShadow?.pose===poseRevision&&previousShadow.mode===mode&&
    previousShadow.target===sun.shadow.map&&previousShadow.layers===camera.layers.mask
   // Wire uses an unlit override. Other views have different caster sets.
   // Split still executes both original passes with independent visibility.
   const unlit=mode===2&&scene.overrideMaterial?.isMeshBasicMaterial
   const skip=map.enabled&&map.autoUpdate&&!refresh&&(unlit||same)
   if(skip)map.autoUpdate=false
   try{
    if(mode===0)lens(r,camera,focus,aperture)
    else r.render(scene,camera)
   }catch(error){
    resetShadow()
    throw error
   }finally{
    if(skip)map.autoUpdate=true
   }
   if(r.getContext().isContextLost()||!map.enabled||!writable)resetShadow()
   else if(!skip&&sun.shadow.map){
    previousShadow={pose:poseRevision,mode,target:sun.shadow.map,layers:camera.layers.mask}
   }
 }
 return {sky,target,distance:9.18,angle:.26,elev:.106,
  update(t,gain,mode,elapsed){
   // Ease above the foreground ridge during the first tripod transfer.
   // Use continuous travel time so a new lap never restarts the move.
   const smooth=T.MathUtils.smoothstep
   crane=mode===0?smooth(elapsed,2.65,6.1)*(1-smooth(elapsed,11,15)):0
   aperture=4*Math.pow(2,(1-gain)*3)
   const inputs=[elapsed,mode,settings.seed,settings.relief,settings.roughness,
    settings.rocks,settings.craters,settings.frequency,settings.elevation,
    settings.mass,settings.grip,settings.bias,settings.overhead,settings.inspect]
   if(previousPose&&inputs.every((value,i)=>Object.is(value,previousPose[i])))return walk.state
   previousPose=undefined
   const gait=clock(elapsed,mode)
   const {travel}=gait
   distanceAlong=travel
   walk(elapsed,mode,ground.height,travel,settings,gait)
   const {here}=walk.state
   rig.rotation.y=fx.rotation.y=here.yaw
   floor.position.x=-here.x
   ground.update(travel)
   instruments(elapsed,here,ground.height)
   debris.update(gait,here)
   diagnose(walk.joints,walk.state,body.position.y)
   target.y=.833+walk.state.base
   this.distance=gait.distance
   target.x=target.z=0
   markers.visible=!!settings.overhead
   if(settings.overhead){
    this.distance=12.6
    target.z=.92
    const first=Math.ceil((travel-4)/.36)
    for(let i=0;i<markers.count;i++){
     const z=(first+i)*.36
     const {x}=ground.height.route(z)
     markers.setMatrixAt(i,marker.makeTranslation(x-here.x,ground.height(x,z)+.09,z-travel))
    }
    markers.instanceMatrix.needsUpdate=true
   }
   if(settings.inspect){
    target.copy(close.start).lerp(close.end,.5).applyQuaternion(rig.quaternion)
    target.y+=.14
    this.distance=3.65
    settings.readout.textContent=Math.round(close.stroke*1000)+' mm between pins'
   }
   previousPose=inputs
   poseRevision++
   return walk.state
  },
  before(r,camera,yaw,pitch,zoom){
   // Fade the move as soon as the viewer takes the camera off axis.
   if(crane&&!settings.inspect&&!settings.overhead){
    const offAxis=Math.hypot(yaw-this.angle,pitch-this.elev,zoom-1)
    const rise=.138*crane*(1-T.MathUtils.smoothstep(offAxis,0,.32))
    const a=pitch+rise,d=zoom*this.distance
    camera.position.set(Math.sin(yaw)*Math.cos(a),Math.sin(a),Math.cos(yaw)*Math.cos(a))
      .multiplyScalar(d).add(target)
    camera.lookAt(target)
   }
   // Lift the eye only when an intervening ridge would hide the rig.
   if(!settings.inspect){
    const eye=camera.position
    let raise=0
    for(let i=6;i<=16;i++){
     const t=i/16
     const x=target.x+(eye.x-target.x)*t-floor.position.x
     const z=target.z+(eye.z-target.z)*t
     const ridge=ground.height(x,z,distanceAlong)
     raise=Math.max(raise,(ridge+.28-target.y)/t+target.y-eye.y)
    }
    if(raise>0){
     eye.y+=raise
     camera.lookAt(target)
    }
   }
   camera.filmGauge=36
   camera.far=450
   camera.setFocalLength(45*Math.min(1,2.06/camera.aspect))
   camera.updateMatrixWorld()
   body.updateMatrixWorld(true)
   if(settings.inspect)focus=-optic.copy(target).applyMatrix4(camera.matrixWorldInverse).z-.16
   else focus=-optic.set(0,-.055,1.12).applyMatrix4(body.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z
  },
  render(r,camera,mode){
   rig.visible=mode!==5
   skeleton.visible=false
   debris.visible=mode===0
   fx.visible=mode===3
   if(mode===3)for(const {source,twin} of hydraulicView){
    twin.position.copy(source.position)
    twin.quaternion.copy(source.quaternion)
   }
   if(mode===5){
    // Clear the terrain depth so ridges cannot hide landing targets.
    const exposure=r.toneMappingExposure,clear=r.autoClear
    r.toneMappingExposure=exposure*.22
    renderScene(r,camera,mode)
    r.toneMappingExposure=exposure
    skeleton.rotation.y=rig.rotation.y
    if(rigRevision!==poseRevision){
     skeleton.update()
     rigRevision=poseRevision
    }
    skeleton.visible=true
    r.autoClear=false
    r.clearDepth()
    r.render(skeleton,camera)
    r.autoClear=clear
   }else renderScene(r,camera,mode)
  }
 }
}
