import {surf} from './surf.js'
import {shower} from './shower.js'
import {sunlight} from './sunlight.js?v=2'
import {T,V,rand,world,scene,fx,mesh,model,prop,environment,key,shader,finish,mat} from './common.js'
import {entry} from './entry.js?v=4'

async function bottom(loader){
 const maps=await Promise.all(['base','normal','orm'].map(async tag=>{
  const tex=await loader.loadAsync('assets/tide/sand-'+tag+'.jpg')
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.set(20,20);tex.anisotropy=4
  return tex
 }))
 maps[0].colorSpace=T.SRGBColorSpace
 const bed=new T.PlaneGeometry(36,36)
 bed.rotateX(-Math.PI/2)
 return mesh(bed,mat(0xffffff,0,1,{map:maps[0],normalMap:maps[1],aoMap:maps[2],roughnessMap:maps[2]}),0,-.8,0)
}

async function cache(url){
 const response=await fetch(url)
 if(!response.ok)throw Error('Missing tide cache')
 const payload=await response.blob()
 const signature=new Uint8Array(await payload.slice(0,2).arrayBuffer())
 return new Uint8Array(await (signature[0]!==31||signature[1]!==139?payload.arrayBuffer():
  new Response(payload.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()))
}
// tools/bake-coastal-light.py prefilters the HDR into the same six roughness
// levels as Three's PMREMGenerator, avoiding a synchronous GPU bake on entry.
async function coastalLight(){
 try{
  const bytes=await cache('assets/coastal-light.gz')
  const count=524160 // six faces, 256 down through 8 pixels
  if(bytes.length!==count*6)throw Error('Invalid coastal lighting')
  const rgba=new Uint16Array(count*4)
  let r=0,g=0,b=0
  for(let i=0,j=0;i<count;i++,j+=4){
   r+=bytes[i]|bytes[i+count]<<8
   g+=bytes[i+2*count]|bytes[i+3*count]<<8
   b+=bytes[i+4*count]|bytes[i+5*count]<<8
   rgba[j]=(r+g)<<3;rgba[j+1]=g<<3;rgba[j+2]=(b+g)<<3;rgba[j+3]=0x3c00
  }
  let start=0
  const faces=Array.from({length:6},()=>{
   const mipmaps=[]
   for(let width=256;width>=8;width>>=1){
    const end=start+width*width*4
    mipmaps.push({width,height:width,data:rgba.subarray(start,end)})
    start=end
   }
   return {width:256,height:256,mipmaps}
  })
  // The compressed cube loader accepts explicit RGBA half-float mip chains.
  const light=new T.CompressedCubeTexture(faces,T.RGBAFormat,T.HalfFloatType)
  light.colorSpace=T.LinearSRGBColorSpace
  light.isPMREMTexture=true
  light.needsUpdate=true
  scene.environment=scene.background=light
  scene.environmentIntensity=.56;scene.backgroundIntensity=.66
  scene.backgroundRotation.y=scene.environmentRotation.y=1.25
 }catch{await environment('coastal_rocks',.56,.66,1.25)}
}
async function tide(){
 const [data,drift]=await Promise.all([cache('reef.gz?v=4'),cache('drift.gz')])
 if(drift.length!==216*16384)throw Error('Invalid column cache')
 const liquid=new Uint8Array(16384),column=new T.DataTexture(liquid,64,64,T.RGBAFormat)
 column.minFilter=column.magFilter=T.LinearFilter
 const stride=128*128*2,frame=new Float32Array(stride)
 const pulses=new Int8Array(data.buffer,216*stride,125*stride/2)
 const uv=new Int8Array(data.buffer,216*stride+pulses.length)
 const tracks=new Uint8Array(64*64*4)
 const current=new T.DataTexture(tracks,64,64,T.RGBAFormat)
 current.minFilter=current.magFilter=T.LinearFilter
 if(uv.length!==216*64*64*4)throw Error('Invalid tide cache')
 const packed=new Uint8Array(stride*2)
 const wash=new Uint8Array(stride*2)
 const residue=new T.DataTexture(wash,128,128,T.RGBAFormat)
 residue.minFilter=residue.magFilter=T.LinearFilter
 const map=new T.DataTexture(packed,128,128,T.RGBAFormat)
 map.magFilter=map.minFilter=T.LinearFilter
 function sample(j,i,w){
  const a=data[(i+215)%216*stride+j],b=data[i%216*stride+j]
  const c=data[(i+1)%216*stride+j],d=data[(i+2)%216*stride+j]
  return b+.5*w*(c-a+w*(2*a-5*b+4*c-d+w*(3*(b-c)+d-a)))
 }
 let level=1,phase=0
 function surface(x,z){
  const u=T.MathUtils.clamp(63.5+12.8*x,0,126.99),v=T.MathUtils.clamp(63.5+12.8*z,0,126.99)
  const j=2*((u|0)+128*(v|0)),lerp=T.MathUtils.lerp
  const h=lerp(lerp(frame[j],frame[j+2],u%1),lerp(frame[j+256],frame[j+258],u%1),v%1)
  return level*((h-128)/450+.009*Math.sin(5*x+9*z-17*phase+Math.sin(4*x-3*phase))+.005*Math.sin(-13*x+7*z-23*phase))
 }
 function deposit(x,z,dx,dz,width,age,power){
  const u=63.5+12.8*(x+.24*age*dx),v=63.5+12.8*(z+.24*age*dz)
  const span=width*6.4+age*1.4,r=span+4
  const amount=Math.min(235,850*power)*Math.min(1,age*9)*Math.exp(-2.2*age)
  for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(127,v+r);j++)
   for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(127,u+r);i++){
    const a=((i-u)*dx+(j-v)*dz)/(1.6+age*2),b=((i-u)*dz-(j-v)*dx)/span
    const h=amount*Math.max(0,1-a*a-b*b)
    const k=4*(i+j*128)+1,l=4*((i>>1)+(j>>1)*64)+2
    packed[k]=Math.max(packed[k],h);liquid[l]=Math.max(liquid[l],h)
   }
 }
 function update(t,events,gain){
  level=gain;phase=t*Math.PI/9
  const f=t*12,i=Math.floor(f),a=i%216*stride,b=(i+1)%216*stride,w=f-i
  for(let j=0;j<16384;j++)liquid[j]=Math.round(drift[a/2+j]*(1-w)+drift[b/2+j]*w)
  column.needsUpdate=true
  for(let j=0;j<stride;j+=2){
   frame[j]=sample(j,i,w)
   frame[j+1]=Math.round(data[a+j+1]*(1-w)+data[b+j+1]*w)
  }
  events.forEach(({age},index)=>{
   if(age<0||age>=2)return
   const phase=age*12,first=Math.floor(phase),weight=phase-first
   const n=stride/2,offset=n*(25*index+first)
   for(let j=0;j<n;j++){
    const dh=pulses[offset+j]*(1-weight)+pulses[offset+j+n]*weight
    frame[j*2]=T.MathUtils.clamp(frame[j*2]+dh,0,255)
   }
  })
  for(let k=0;k<2;k++){
   const base=(i%216*2+k)*8192
   const next=((i+1)%216*2+k)*8192
   const blend=(i+1+9*k)%18===0?0:w
   for(let j=0;j<8192;j++){
    tracks[4*(j>>1)+k*2+(j&1)]=Math.round(128+uv[base+j]*(1-blend)+uv[next+j]*blend)
   }
  }
  current.needsUpdate=true
  // Keep a six-sample run-up history so a paused seek is reproducible.
  for(let j=0;j<stride;j+=2){
   const h=T.MathUtils.clamp(frame[j],0,255),o=j*2
   // The blue channel holds submillimetre residuals for slow-motion playback.
   packed[o]=Math.floor(h);packed[o+1]=frame[j+1]
   packed[o+2]=Math.round(255*(h-packed[o]))
   let high=h,air=frame[j+1],peak=h,slow=0,mid=0,fast=0
   for(let k=1;k<=6;k++){
    const old=(216+i-3*k)%216
    const r=old*stride+j,n=(old+1)%216*stride+j
    const past=data[r]*(1-w)+data[n]*w
    high=Math.max(high,past-k*4)
    peak=Math.max(peak,past)
    air=Math.max(air,(data[r+1]*(1-w)+data[n+1]*w)*(1-k/7))
    // Heights reached by three drainage rates. The squared age is
    // gravitational fall with increasing resistance on shallow ledges.
    const fall=k*k/level
    slow=Math.max(slow,past-fall)
    mid=Math.max(mid,past-3.6*fall)
    fast=Math.max(fast,past-6.2*fall)
   }
   wash[o]=slow;wash[o+1]=mid;wash[o+2]=fast
   wash[o+3]=Math.min(255,air+.65*(peak-h))
   packed[o+3]=high
  }
  residue.needsUpdate=map.needsUpdate=true
 }
 function contact(t,x,z){
  const u=63.5+x*12.8,v=63.5+z*12.8,f=t*12,i=Math.floor(f)
  const j=2*(Math.floor(u)+128*Math.floor(v))
  const at=k=>sample(k,i,f-i)
  const row=k=>T.MathUtils.lerp(at(k),at(k+2),u%1)
  const phase=t*Math.PI/9
  return (T.MathUtils.lerp(row(j),row(j+256),v%1)-128)/450
   +.009*Math.sin(5*x+9*z-17*phase+Math.sin(4*x-3*phase))+.005*Math.sin(-13*x+7*z-23*phase)
 }
 return {map,residue,current,update,contact,deposit,liquid,column,surface}
}

// Replay crest launches from measured run-up, independent of playback rate.
function whitewater(bursts,mobile){
 const limit=mobile?160:340
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,5,3),
  mat(0xc5dee3,0,.13,{transparent:true,opacity:.72,depthWrite:false}),limit)
 const dummy=new T.Object3D()
 const seeds=Array.from({length:97},()=>[rand(),rand(),rand(),rand()])
 drops.frustumCulled=false;drops.instanceMatrix.setUsage(T.DynamicDrawUsage);fx.add(drops)
 return (t,g)=>{
  let count=0
  for(const [f,x,z,h,strength] of bursts){
   const age=(18+t-f/12)%18
   if(age>.68)continue
   const speed=Math.min(3.3,strength*.018*g)
   for(let j=0;j<Math.min(14,speed*7)&&count<limit;j++){
    const [a,b,c,d]=seeds[(f+j+Math.round(64+x*13))%97]
    const u=age-.102*a
    const vy=speed*(.38+b*.62)
    const height=u*(vy-4.905*u)
    if(u<=0||height<=0)continue
    const r=(.04+u*speed*.51)*c
    dummy.position.set(x+r*Math.sin(d*6.28),g*h/450+height,z+r*Math.cos(d*6.28))
    const size=(.003+.009*a*a)*Math.min(1,height*20)
    dummy.scale.set(size,size*(1+Math.abs(vy-9.81*u)*.56),size)
    dummy.updateMatrix();drops.setMatrixAt(count++,dummy.matrix)
   }
  }
  drops.count=count;drops.visible=count>0;drops.instanceMatrix.needsUpdate=true
 }
}

export async function build(renderer){
 const loader=new T.TextureLoader()
 const [,a,b,flow,reef,coast,spume,chip,bed]=await Promise.all([coastalLight(),model('tide/blade'),model('tide/shelf'),tide(),fetch('reef.json?v=6').then(r=>r.json()),loader.loadAsync('shore.png'),loader.loadAsync('spume.png'),model('tide/chip'),bottom(loader)])
 coast.flipY=false
 spume.wrapS=spume.wrapT=T.RepeatWrapping
 spume.anisotropy=4
 // Keep the lighting cube separate. Sample the visible coast directly,
 // avoiding a low-resolution environment cubemap on the skyline.
 const sky=new T.Mesh(new T.SphereGeometry(80,32,16),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{coastMap:{value:null},rotation:{value:new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationY(-scene.backgroundRotation.y))}},
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
  fragmentShader:`#include <common>
  uniform sampler2D coastMap;
  uniform mat3 rotation;
  varying vec3 ray;
  void main(){
   vec2 uv=equirectUv(rotation*normalize(ray));
   uv.y=clamp((uv.y-.375)/.375,.001,.999);
   gl_FragColor=vec4(textureLod(coastMap,uv,0.).rgb*(6.*.66),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 }))
 sky.visible=false
 sky.frustumCulled=false
 scene.add(sky)
 // The camera sees only a fraction of the panorama. Match its angular
 // sampling to the drawing buffer, after the view settles on the skyline.
 let requested=0,loaded=0,timer,transfer
 const coastMap=sky.material.uniforms.coastMap
 function releaseCoast(){
  coastMap.value?.image.close?.()
  coastMap.value?.dispose()
  coastMap.value=null
  sky.visible=false
  loaded=0
 }
 function coastDetail(camera,pitch,visible,invalidate){
  const halfFov=camera.fov*Math.PI/360
  const pixels=Math.PI*renderer.domElement.height/Math.tan(halfFov)
  const constrained=navigator.connection?.saveData||navigator.deviceMemory<=2
  const limit=Math.min(renderer.capabilities.maxTextureSize,constrained?2048:8192)
  const tier=pixels>6144?8192:pixels>3072?4096:2048
  const next=visible&&pitch<halfFov+.035?Math.min(tier,limit):0
  if(requested===next)return
  requested=next
  clearTimeout(timer)
  transfer?.abort()
  if(next>=2048&&next>loaded)timer=setTimeout(loadCoast,180)
  // Retain a recent orbit for quick returns, then free the large GPU texture.
  if(!next&&loaded)timer=setTimeout(()=>{
   releaseCoast()
   scene.background=scene.environment
   previous.identity()
   invalidate()
  },20000)
  async function loadCoast(){
   const url='assets/coastal-horizon'+(next===8192?'':'-'+next)+'.webp'
   transfer=new AbortController()
   const {signal}=transfer
   try{
    let map
    if(globalThis.createImageBitmap){
     const response=await fetch(url,{signal})
     if(!response.ok)throw Error('Coast unavailable')
     const bitmap=await createImageBitmap(await response.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none'})
     map=new T.Texture(bitmap)
     map.needsUpdate=true
    }else map=await loader.loadAsync(url)
    if(signal.aborted){map.image.close?.();map.dispose();return}
    map.colorSpace=T.SRGBColorSpace
    map.wrapS=T.RepeatWrapping
    map.generateMipmaps=false
    map.minFilter=T.LinearFilter
    releaseCoast()
    coastMap.value=map
    sky.visible=true
    loaded=next
    scene.background=null
    previous.identity()
    invalidate()
   }catch(error){
    if(!signal.aborted)console.warn('Keeping the current coast',error)
   }
  }
 }
 const sun=key(0xffe4be,3.1,[3.4,6,-7],7)
 scene.fog=new T.FogExp2(0xb7cee1,.038)
 const mobile=matchMedia('(pointer: coarse)').matches
 if(mobile)sun.shadow.mapSize.set(1024,1024)
 const level={value:1},washTime={value:0}
 // Same islands on the two materials, independent of the viewing direction.
 const lace=`
 vec3 contactLace(sampler2D bubbles,vec3 p,float t){
  vec2 st=p.xz+vec2(.58,-.73)*p.y;
  vec2 eddy=.024*vec2(sin(13.*st.y+t*2.094395),cos(17.*st.x-t*2.792527));
  return texture2D(bubbles,(st+eddy)*1.52).rgb;
 }`
 for(const group of [a,b])group.traverse(o=>{
  if(!o.isMesh)return
  const material=o.material
  material.side=T.FrontSide
  material.onBeforeCompile=s=>{
   s.uniforms.tideMap={value:flow.map}
   s.uniforms.level=level
   s.uniforms.residue={value:flow.residue}
   s.uniforms.washTime=washTime
   s.uniforms.suds={value:spume}
   s.vertexShader='varying vec3 rockP;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 localPos=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     localPos=instanceMatrix*localPos;
    #endif
    rockP=(modelMatrix*localPos).xyz;`)
   s.fragmentShader=lace+`
    vec3 froth3D(sampler2D tex,vec3 p,vec3 weights){
     return texture2D(tex,p.zy).rgb*weights.x+
            texture2D(tex,p.xz).rgb*weights.y+
            texture2D(tex,p.xy).rgb*weights.z;
    }
   `+'uniform sampler2D tideMap,residue,suds; uniform float washTime; uniform float level; varying vec3 rockP;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 atRock=rockP.xz*.1+.5;
    vec4 shore=texture2D(tideMap,atRock);
    float line=(shore.a*255.-128.)*level/450.;
    float damp=1.-smoothstep(.01,.23,rockP.y-max(line,shore.g*.1*min(level,1.))-.08*diffuseColor.g);
    diffuseColor.rgb*=mix(vec3(.93,.91,.84),vec3(.34,.44,.39),damp);
    float film=1.-smoothstep(.0,.115,rockP.y-line-.045*diffuseColor.g);
    roughnessFactor=mix(roughnessFactor,.27+.19*roughnessFactor,damp);
    roughnessFactor=mix(roughnessFactor,.095+.33*roughnessFactor,film);
    vec3 face=normalize(cross(dFdx(rockP),dFdy(rockP)));
    vec3 up=vec3(0.,1.,0.)-face*face.y;
    float grade=clamp(up.y,0.,1.);
    float phase=washTime*.34906585;
    float outer=smoothstep(3.65,4.9,max(abs(rockP.x),abs(rockP.z)));
    float offshore=.069*sin(2.3*rockP.z-11.*phase+.6*rockP.x)+.036*sin(3.4*rockP.z-15.*phase-1.2*rockP.x);
    float waterY=mix((255.*shore.r+shore.b-128.)/450.,offshore,outer);
    waterY+=.009*sin(dot(rockP.xz,vec2(5.,9.))-17.*phase+sin(rockP.x*4.-phase*3.))+.005*sin(dot(rockP.xz,vec2(-13.,7.))-23.*phase);
    waterY*=level;
    float above=rockP.y-waterY;
    float sudsMask=0.;
    if(above>-.055 && above<.85 && level>0.){
     vec4 trail=texture2D(residue,atRock);
     vec3 heights=mix((trail.rgb*255.-128.)*level/450.,vec3(.055,.036,.018)*level,outer);
     vec3 rim=contactLace(suds,rockP,washTime);
     // Follow the projected gravity vector. Crossfade two offsets to
     // avoid a visible reset, including on the 18-second preview seam.
     float a=fract(washTime/1.5),b=fract(a+.5);
     vec3 travel=up*(.155+.14*grade);
     vec3 pa=rockP+travel*a,pb=rockP+travel*b;
     vec3 weights=face*face;
     vec3 drain=mix(froth3D(suds,pa*1.56,weights),froth3D(suds,pb*1.56,weights),abs(2.*a-1.));
     float speed=clamp(grade*.76+.36*drain.g,0.,1.)*2.;
     float falling=mix(mix(heights.r,heights.g,min(speed,1.)),heights.b,max(speed-1.,0.));
     float patchiness=texture2D(suds,rockP.xz*.51+vec2(.21,-.18)*rockP.y).r;
     // A low-energy wash also leaves clumps where the face has just emerged.
     float drawdown=smoothstep(.0,.065,max(0.,line-waterY));
     float supply=clamp(.48+1.18*max(trail.a,shore.g)+.36*drawdown,0.,1.);
     supply*=.44+.56*smoothstep(.22,.88,patchiness);
     float reach=max(waterY,falling)+supply*(.026+.106*rim.r+.135*drain.g);
     float residueEdge=1.-smoothstep(-.062,.014,rockP.y-reach+.025*(.5-drain.b));
     float seam=1.-smoothstep(.0,.052,abs(above));
     float beads=smoothstep(.42,1.04,.52*drain.r+.69*drain.g+.31*rim.g+.22*supply);
     float holes=froth3D(suds,rockP*3.23,weights).r;
     beads*=.25+.75*smoothstep(.23,.8,holes);
     sudsMask=smoothstep(-.055,-.008,above)*max(seam*(.023+.48*rim.g)*(.32+.68*patchiness),residueEdge*beads*(.44+.45*supply));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.855,.83),sudsMask);
     roughnessFactor=mix(roughnessFactor,.54,sudsMask);
    }
    totalEmissiveRadiance+=vec3(.047,.076,.078)*sudsMask;
   `)
  }
 })
 // All instances use the same donor bounds as the offline rock raster.
 const placements=new Map([[a,[]],[b,[]]])
 function place(group,size,x,y,z,yaw,id){
  const pivot=prop(group,size,x,y,z,yaw,new T.Group())
  if(id===9)pivot.scale.y*=1.95
  pivot.updateMatrixWorld(true)
  placements.get(group).push(pivot.children[0].children[0].matrixWorld.clone())
 }
 for(const [id,x,z,size,y,yaw] of reef.rocks){
  place(id===7?a:b,size,x,y,z,yaw,id)
 }
 for(let i=0;i<12;i++)place(i%2?a:b,4+rand()*6,(rand()-.5)*36,-1,-8-rand()*8,rand()*7)
 for(const [group,matrices] of placements){
  const donor=group.children[0]
  const rocks=new T.InstancedMesh(donor.geometry,donor.material,matrices.length)
  matrices.forEach((transform,i)=>rocks.setMatrixAt(i,transform))
  rocks.castShadow=rocks.receiveShadow=true
  world.add(rocks)
 }
 // Low-poly shingle, instanced to preserve close parallax without hundreds of draws.
 const count=mobile?2100:3900,dummy=new T.Object3D()
 const chips=chip.children[0].geometry
 chips.computeBoundingBox()
 const dim=chips.boundingBox.getSize(V())
 chips.center()
 chips.scale(2/dim.x,2/dim.y,2/dim.z)
 const pebble=chip.children[0].material
 pebble.onBeforeCompile=s=>{
  s.vertexShader='varying float under;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   under=smoothstep(-.5,.54,position.y);`)
  s.fragmentShader='varying float under;\n'+s.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   diffuseColor.rgb*=.67+2.33*under;`)
 }
 const gravel=new T.InstancedMesh(chips,pebble,count)
 for(let i=0;i<count;i++){
  const size=.018+.119*rand()**3
  const x=(rand()-.5)*6.8,z=(rand()-.5)*6.8
  dummy.position.set(x,-.8+size*.1,z)
  dummy.rotation.set(rand()*.6,rand()*6,rand()*.4)
  dummy.scale.set(size,size*(.36+.39*rand()),size*(.55+rand()*.84))
  dummy.updateMatrix();gravel.setMatrixAt(i,dummy.matrix)
  const patch=.5+.5*Math.sin(2.7*x+Math.sin(z*4.3))
  gravel.setColorAt(i,new T.Color().setHSL(.049+rand()*.082,.11+rand()*.29,.12+rand()**2*.61+.19*patch))
 }
 gravel.receiveShadow=gravel.castShadow=true;world.add(gravel)
 const impact=entry(a,b),spray=whitewater(reef.spray,mobile)
 const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
 const rt=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)})
 const mirror=new T.WebGLRenderTarget(1,1,{type})
 const reflected=new T.PerspectiveCamera(),reflection=new T.Matrix4(),inv=new T.Matrix4()
 const waves=`
 uniform float clock,gain,kind,heading;
 uniform vec4 strike;
 uniform sampler2D tideMap;
 varying vec3 wp;
 varying vec4 clip;
 vec2 field(vec2 p){
  float t=clock*.34906585;
  vec3 data=texture2D(tideMap,p*.1+.5).rgb;
  float blend=smoothstep(3.65,4.9,max(abs(p.x),abs(p.y)));
  float sea=.069*sin(2.3*p.y-11.*t+.6*p.x)+.036*sin(3.4*p.y-15.*t-1.2*p.x);
  float h=mix((data.r*255.+data.b-128.)/450.,sea,blend);
  float foam=data.g*(1.-blend);
  h+=.009*sin(dot(p,vec2(5.,9.))-17.*t+sin(p.x*4.-t*3.))+.005*sin(dot(p,vec2(-13.,7.))-23.*t);
  if(kind==3. && strike.z>=0. && strike.z<1.2 && distance(p,strike.xy)<1.7){
   float age=strike.z;
   vec2 axis=vec2(cos(heading),sin(heading));
   vec2 q=p-strike.xy-axis*.16*age;
   float d=length(q)+.018*sin(q.x*13.+heading)*sin(q.y*17.);
   float lobe=dot(axis,q)/(.08+d);
   float theta=atan(q.y,q.x+.0001);
   float teeth=.68*sin((3.+floor(heading))*theta+heading)+.42*cos(3.*theta-2.*heading);
   teeth+=.31*sin(13.*theta+sin(11.*theta+heading));
   float edge=d-strike.w-.47*age-.026*teeth;
   float jet=exp(-86.*(age-.32)*(age-.32)-105.*d*d);
   float energy=smoothstep(0.,.055,age)*exp(-5.9*age)*strike.w*(1.+.39*lobe);
   h+=energy*((.83+.44*teeth)*exp(-185.*edge*edge)-1.48*cos(15.*age)*exp(-64.*d*d))+jet*strike.w*1.04;
   foam+=energy*3.4*(1.+.64*teeth)*exp(-28.*edge*edge);
   foam+=strike.w*2.6*smoothstep(0.,.16,age)*exp(-1.9*age-9.*d*d);
  }
  return vec2(h*gain,foam);
 }`
 const plane=new T.PlaneGeometry(10,10,mobile?174:244,mobile?174:244)
 plane.rotateX(-Math.PI/2)
 const pos=plane.attributes.position
 for(let i=0;i<pos.count;i++){
  const stretch=x=>x+Math.sign(x)*13*Math.max(0,Math.abs(x)-4)**3
  pos.setXYZ(i,stretch(pos.getX(i)),0,stretch(pos.getZ(i)))
 }
 const m=shader(waves+`
 void main(){
  wp=position;wp.y=field(wp.xz).x*(1.-smoothstep(6.,16.,length(wp.xz)));
  gl_Position=clip=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`,waves+lace+`
 uniform sampler2D base,depthMap,mirrorMap,rainMap,spume,coast,current,focused,column;
 uniform mat4 reflection,inv,projectionMatrix;
 uniform vec3 lightDir;
 float hash(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 vec3 receiver(vec2 uv,float depth){
  vec4 hit=inv*vec4(uv*2.-1.,depth*2.-1.,1.);
  return hit.xyz/hit.w;
 }
 void main(){
  vec2 uv=clip.xy/clip.w*.5+.5,p=wp.xz;
  float t=clock*.34906585;
  vec2 e=vec2(.045,0.);
  vec2 slope=vec2(field(p-e.xy).x-field(p+e.xy).x,field(p-e.yx).x-field(p+e.yx).x)/.09;
  vec2 drift=p+vec2(.09*sin(t*3.),.15*cos(t*4.))+.09*slope;
  vec2 chop=vec2(noise(drift*9.),noise(drift*12.+32.))-.5;
  slope+=gain*(.156*chop+.079*(vec2(noise(drift*39.),noise(drift*43.))-.5));
  if(kind==2.){
   vec4 ripples=texture2D(rainMap,.5+.1*(p+.012*chop));
   slope+=(ripples.rg-ripples.ba)*gain*(1.-smoothstep(4.4,5.,max(abs(p.x),abs(p.y))));
  }
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  vec3 v=normalize(cameraPosition-wp),r=reflect(-v,n);
  float z=texture2D(depthMap,uv).r;
  vec3 first=receiver(uv,z);
  float gap=length(first-wp);
  vec3 ray=refract(-v,n,.7502);
  vec3 probe=wp+ray*min(1.5,gap*.57);
  vec4 projected=projectionMatrix*viewMatrix*vec4(probe,1.);
  vec2 st=mix(uv,projected.xy/projected.w*.5+.5,.57);
  if(any(greaterThan(abs(st-.5),vec2(.499)))||texture2D(depthMap,st).r<clip.z/clip.w*.5+.5)st=uv;
  vec3 hit=receiver(st,texture2D(depthMap,st).r);
  float d=min(length(hit-wp),3.);
  vec3 bed=texture2D(base,st).rgb;
  vec3 terrain=texture2D(coast,p*.1+.5).rgb;
  float shadow=smoothstep(-.045,.045,wp.y-(terrain.b*2.-1.));
  float openSky=1.-.47*terrain.g;
  vec2 focusUv=.5+.1*(hit.xz+lightDir.xz*(.72+hit.y)*.91);
  float bundle=texture2D(focused,focusUv).r/.22;
  float caustic=mix(1.,clamp(bundle,.28,3.7),smoothstep(.015,.25,-hit.y));
  bed*=mix(1.,.32+.68*caustic,smoothstep(.006,.064,bed.g));
  vec3 trans=exp(-vec3(1.27,.56,.48)*d);
  vec3 water=mix(vec3(.009,.078,.084),bed,trans);
  vec4 rc=reflection*vec4(wp,1.);
  vec2 ru=rc.xy/rc.w*.5+.5+(mat3(viewMatrix)*vec3(slope.x,0.,slope.y)).xy*.24*min(1.,gap*2.);
  vec4 plumeField=texture2D(column,.5+.1*mix(p,hit.xz,.23));
  vec2 pathVelocity=(plumeField.rg*255.-128.)/36.;
  vec3 streak=texture2D(spume,hit.xz*.67-pathVelocity*.13+chop*.08).rgb;
  float loadSand=texture2D(column,.5+.1*hit.xz).a;
  float cloud=min(.38,loadSand*1.9)*(.55+.65*streak.g);
  if(kind==3. && strike.z>.12 && strike.z<2.7){
   float life=(strike.z-.12)/2.58;
   vec2 delta=hit.xz-strike.xy-pathVelocity*life*.31;
   cloud+=sin(3.14159*life)*exp(-dot(delta,delta)/(.018+life*.31))*(.28+.51*streak.r);
  }
  water=mix(water,vec3(.24,.197,.122)*(.53+.47*shadow),smoothstep(.37,.77,-hit.y)*cloud);
  float voids=min(.56,plumeField.b*1.42)*smoothstep(.02,.38,d);
  water=mix(water,vec3(.32,.59,.57)*(.6+.4*shadow),voids*(.31+.81*streak.b));
  vec3 env=texture2D(mirrorMap,clamp(ru,.002,.998)).rgb;
  float fres=.0204+.9796*pow(1.-clamp(dot(n,v),0.,1.),5.);
  // Scattered air follows the stone under the surface, then rises and expands.
  if(kind==3. && strike.z>0. && strike.z<2.){
   float age=strike.z;
   vec2 center=strike.xy+.11*vec2(cos(heading),sin(heading));
   vec2 b=wp.xz+ray.xz*min(d,.25+.39*age)-center;
   float plume=smoothstep(0.,.13,age)*exp(-1.73*age-dot(b,b)/(.023+.124*age));
   float beads=texture2D(spume,b*.96+chop*.04+vec2(.07,-.19)*age).g;
   water=mix(water,vec3(.43,.69,.66),clamp(plume*(.52+beads),0.,.78));
  }
  vec3 color=mix(water,env,fres);
  color*=openSky*mix(.58,1.,shadow);

 vec3 halfDir=normalize(v+lightDir);
 float nl=max(0.,dot(n,lightDir)),nv=max(.012,dot(v,n)),nh=clamp(dot(n,halfDir),0.,1.);
 float variance=dot(dFdx(n),dFdx(n))+dot(dFdy(n),dFdy(n));
 float alpha2=.00039+min(.012,variance*.11);
 float denom=1.-nh*nh*(1.-alpha2);
 float D=alpha2/(3.14159*denom*denom);
 float G=.5/max(.001,nl*sqrt(alpha2+nv*nv*(1.-alpha2))+nv*sqrt(alpha2+nl*nl*(1.-alpha2)));
 float F=.0204+.9796*pow(1.-clamp(dot(v,halfDir),0.,1.),5.);
 color+=vec3(3.1,2.65,2.13)*(nl*D*F*G*shadow);

  vec4 offset=(texture2D(current,p*.1+.5)*255.-128.)/(19.*6.4);
  float blend=.5-.5*cos(6.2831853*clock/1.5);
  vec2 q=p+.017*chop;
  vec3 detail=mix(texture2D(spume,(q+offset.zw)*.72).rgb,texture2D(spume,(q+offset.xy)*.72+.4).rgb,blend);
  float energy=field(p).y*(kind==1.?1.6:1.25);
  vec3 rim=contactLace(spume,wp,clock);
  float contact=1.-smoothstep(.003,.045+.14*rim.r,gap);
  // As the wet line retreats, carry the last patches out onto the surface.
  float lastWash=(texture2D(tideMap,.5+p*.1).a*255.-128.)*gain/450.;
  float returnFlow=smoothstep(.008,.13,lastWash-wp.y);
  float cover=energy+contact*(.016+.29*rim.g+.11*rim.b+returnFlow*.38*detail.r);
  float threads=smoothstep(.46,.86,detail.r+.19*chop.x);
  float film=smoothstep(.12,.78,cover*(.52+1.26*threads)+.24*detail.g);
  float froth=film*(.28+.84*detail.g+.23*threads)+detail.b*min(1.,cover*2.);
  float milk=smoothstep(.025,.59,cover)*(.08+.21*threads);
  vec3 lit=vec3(.79,.86,.85)*openSky*mix(.41,1.,shadow);
  color=mix(color,lit*vec3(.58,.84,.85),milk);
  color=mix(color,lit,clamp(froth,0.,1.));
  gl_FragColor=vec4(mix(color,vec3(.53,.65,.72),smoothstep(10.,24.,clip.w)),1.);
 `+finish,{clock:0,gain:1,kind:0,heading:0,strike:new T.Vector4(),tideMap:flow.map,
 spume,coast,column:flow.column,current:flow.current,rainMap:null,focused:null,base:rt.texture,depthMap:rt.depthTexture,mirrorMap:mirror.texture,reflection,inv,lightDir:sun.position.clone().normalize()})
 const rain=shower(mobile,waves,m.uniforms)
 m.uniforms.rainMap.value=rain.map
 const rollers=surf(mobile,flow,reef.folds,m.uniforms)
 const caustics=sunlight(mobile,waves,m.uniforms)
 m.uniforms.focused.value=caustics.map
 const water=mesh(plane,m,0,0,0,fx);water.castShadow=false
 const size=new T.Vector2(),clipPlane=[new T.Plane(V(0,1,0),.035)]
 let dynamic=false
 const previous=new T.Matrix4()
 return {get sky(){return loaded?sky:null},coastDetail,
 async warm(camera){
  // Link the screen, refraction and clipped reflection variants behind playback.
  await caustics.warm(renderer)
  await renderer.compileAsync(scene,camera)
  // Upload the largest maps in separate tasks, so the preview remains responsive.
  for(const map of [spume,bed.material.map,bed.material.normalMap]){
   if(globalThis.scheduler?.yield)await scheduler.yield()
   renderer.initTexture(map)
  }
  renderer.setRenderTarget(rt)
  await renderer.compileAsync(world,camera,scene)
  renderer.clippingPlanes=clipPlane
  await renderer.compileAsync(world,camera,scene)
  renderer.clippingPlanes=[]
  renderer.setRenderTarget(null)
 },
 target:V(0,.08,0),distance:4.48,angle:.13,elev:.46,
 update(t,g,k,elapsed=t){
  const shift=s=>{
   const a=Math.max(0,s-18)
   return (1-Math.exp(-a*.4))*(.6*Math.sin(a*.39)+.36*Math.sin(a*.91))
  }
  const sea=(t+shift(elapsed)+18)%18
  // Keep the preview take frame-accurate. Let later sets wax and wane
  // continuously, including at wrap. Each stone samples its own entry time.
  const intensity=s=>{
   const a=Math.max(0,s-18)
   return g*(k===1?2.2:1.35)*(1+.158*Math.sin(.424*a)+.083*Math.sin(.872*a))
  }
  level.value=intensity(elapsed)
  const cycle=Math.round((elapsed-t)/18)
  const events=k===3?reef.events.map(([start,x,z,r,seed])=>{
   const at=start+(start>15?.23:.57)*Math.sin(cycle*(1.7+4*seed))
   const moment=18*cycle+at
   return {x,z,r,seed,age:t-at,y:intensity(moment)*flow.contact(at+shift(moment),x,z)}
  }):[]
  washTime.value=sea
  flow.update(sea,events,level.value)
  rollers.update(sea,elapsed,level.value,events)
  impact(t,events,g)
  spray(sea,level.value)
  const u=m.uniforms
  u.clock.value=sea;u.gain.value=level.value;u.kind.value=k
  const event=events.filter(e=>e.age>=0).pop()
  u.strike.value.set(event?.x||0,event?.z||0,event?.age??-1,event?.r||0)
  u.heading.value=(event?.seed||0)*Math.PI*2
  // Settled stones no longer need a fresh mirror or shadow each frame.
  const moving=events.some(e=>e.age>=-1.15&&e.age<.62)
  const settled=events.filter(e=>e.age>=.62).length
  dynamic=moving||settled!==this.lastSettled
  this.lastSettled=settled
 },
 before(renderer,camera){
  renderer.getDrawingBufferSize(size)
  rollers.size(size.y)
  camera.updateMatrixWorld()
  inv.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  const changed=!previous.equals(inv)||rt.width!==size.x||rt.height!==size.y
  previous.copy(inv)
  rt.setSize(size.x,size.y)
  fx.visible=false
  renderer.shadowMap.autoUpdate=false
  rain.draw(renderer,m.uniforms.clock.value,m.uniforms.kind.value===2)
  caustics.draw(renderer)
  renderer.shadowMap.needsUpdate=changed||dynamic||this.wasDynamic
  renderer.setRenderTarget(rt);renderer.render(scene,camera)
  if(changed||dynamic||this.wasDynamic){
   const scale=mobile?.36:.5
   mirror.setSize(Math.ceil(size.x*scale),Math.ceil(size.y*scale))
   reflected.copy(camera);reflected.position.y*=-1
   reflected.up.set(0,-1,0);reflected.lookAt(0,-this.target.y,0)
   reflected.updateMatrixWorld()
   reflection.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
   renderer.clippingPlanes=clipPlane
   // A stationary mirror uses mean wetness. Its distortion remains live.
   const savedLevel=level.value
   level.value=0
   const show=rollers.under.visible
   rollers.under.visible=gravel.visible=bed.visible=false
   renderer.setRenderTarget(mirror);renderer.render(scene,reflected)
   rollers.under.visible=show
   gravel.visible=bed.visible=true
   level.value=savedLevel
   renderer.clippingPlanes=[]
  }
  this.wasDynamic=dynamic
  renderer.setRenderTarget(null);fx.visible=true
 }}
}
