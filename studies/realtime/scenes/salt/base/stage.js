import {packedBuffer} from '../../../packed.js'

export function interpolate(rows, frame) {
  let right=rows.findIndex(row=>row[0]>=frame)
  if(right<0)right=rows.length-1
  const a=rows[Math.max(0,right-1)],b=rows[right]
  const t=Math.max(0,Math.min(1,(frame-a[0])/(b[0]-a[0] || 1)))
  return a.map((value,i)=>value+(b[i]-value)*t)
}
export async function fetchData(url,kind,signal) {
  const res=await fetch(url,{signal})
  if(!res.ok)throw Error('Missing Salt station asset '+url)
  return res[kind]()
}
export async function loadStage({THREE:T,renderer,assetURL,signal},shot,loadExtras) {
  const url=name=>assetURL('data/salt-circuit/station/'+shot+'/'+name)
  const scene=new T.Scene(),resources=new Set(),entries=[],loader=new T.TextureLoader()
  const textures=new Map()
  let disposed=false
  function dispose(){
    if(disposed)return
    disposed=true
    resources.forEach(item=>item.dispose())
    resources.clear()
    textures.clear()
  }
  const json=name=>fetchData(url(name),'json',signal)
  function texture(name,anisotropy=1){
    signal?.throwIfAborted()
    if(disposed)throw Error('Salt stage released')
    if(!textures.has(name))textures.set(name,loader.loadAsync(url(name)).then(async map=>{
      // Decode independent images while the other shots assemble. A failed
      // decode hint still leaves Three's normal upload path available.
      if(map.image.decode)await map.image.decode().catch(()=>{})
      // TextureLoader cannot cancel an in-flight image on sibling failure.
      if(disposed||signal?.aborted){
        map.dispose()
        throw signal?.reason??Error('Salt stage released')
      }
      map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=anisotropy
      retain(map)
      return map
    }))
    return textures.get(name)
  }
  // Images depend only on their manifest. Overlap them with geometry,
  // motion and any independent shot assets, preserving the manifest indices.
  let surface,data,motion,maps,extras
  try{
    const manifest=json('surface.json')
    ;[surface,data,motion,maps,extras]=await Promise.all([
      manifest,packedBuffer(url('surface.bin'),signal),json('motion.json'),
      // The rebuilt bar uses a procedural material and drops its survey UVs.
      manifest.then(spec=>Promise.all(spec.objects.map(part=>
        part.map&&!(shot==='flats'&&part.name==='tidal-bar')?texture(part.map,4):null))),
      loadExtras?.({json,texture})
    ])
    signal?.throwIfAborted()
  }catch(error){dispose();throw error}
  const groups={head:new T.Group(),suit:new T.Group(),set:new T.Group()};scene.add(...Object.values(groups))
  const camera=new T.PerspectiveCamera(2*Math.atan(360/surface.focal)*180/Math.PI,16/9,.01,2200)
  camera.setViewOffset(1280,720,0,360-surface.cy,1280,720)
  const sunlight=new T.DirectionalLight(0xffedd2,Math.PI*.64)
  const axis=new T.Vector3(0,1,0);scene.add(new T.HemisphereLight(0xdeeeff,0xffdfb8,Math.PI*.68),sunlight,sunlight.target)
  function retain(...items){items.forEach(item=>resources.add(item))}
  function register(mesh,final,group='set',effect=false) {
    const i=[...mesh.name].reduce((sum,c)=>(sum*33+c.charCodeAt(0))%8191,17)
    const mats={final,clay:new T.MeshStandardMaterial({color:0xaaaaaa,side:T.DoubleSide}),
      mesh:new T.MeshBasicMaterial({wireframe:true,color:0xa1c8cc}),
      ids:new T.MeshBasicMaterial({color:new T.Color().setHSL((i*.618+.15)%1,.76,.48),side:T.DoubleSide}),
      effects:effect?final:new T.MeshBasicMaterial({color:0x111014,side:T.DoubleSide})}
    mesh.material=final
    retain(mesh.geometry,...Object.values(mats));groups[group].add(mesh);entries.push({mesh,mats})
    return mesh
  }
  // Decode in parallel, then allocate IDs in authored order. Material and
  // object IDs break depth ties, so network completion must never choose them.
  for(const [index,part] of surface.objects.entries()){
    const map=maps[index]
    const geometry=new T.BufferGeometry();retain(geometry)
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(data,...part.pos),3))
    geometry.setAttribute('uv',new T.BufferAttribute(new Uint16Array(data,...part.uv),2,true))
    // The source stores all indices as uint32. Narrow each independent
    // stream before the first upload, reserving 65535 for primitive restart.
    const indices=new Uint32Array(data,...part.index)
    const count=geometry.attributes.position.count
    if(count<=65535){
      const small=new Uint16Array(data,indices.byteOffset,indices.length)
      for(let i=0;i<indices.length;i++){
        if(indices[i]>=count)throw Error('Invalid Salt Circuit index in '+part.name)
        small[i]=indices[i]
      }
      geometry.setIndex(new T.BufferAttribute(small,1))
    }else geometry.setIndex(new T.BufferAttribute(indices,1))
    geometry.computeVertexNormals()
    const material=new T.MeshPhysicalMaterial({map,color:part.map?0xffffff:new T.Color(...part.color.map(v=>v/255)).convertSRGBToLinear(),
      envMapIntensity:.025,roughness:part.name.includes('shell')?.54:.9,metalness:0,specularIntensity:.015,side:T.DoubleSide})
    // A pale painted reflector, bare support metal and chalky towers
    // must remain distinct under a rotated desert sun.
    if(shot==='flats'){
      const reflector=part.name.endsWith('-reflector')
      const alloy=/-(ribs|receiver|yoke)$/.test(part.name)
      material.metalness=alloy?.91:0
      material.roughness=alloy?.39:reflector?.43:.94
      material.specularIntensity=reflector?.76:.34
      material.envMapIntensity=alloy?.56:.095
    }
    const mesh=new T.Mesh(geometry,material);mesh.name=part.name;register(mesh,material,part.group)
  }
  const orbitTarget=shot==='pilot'?new T.Vector3(.236,1.617,-.925):new T.Vector3(-4.90,.73,-24)
  function update({frame,light=0,pass='final'}){
    const c=interpolate(motion.cameras,frame)
    camera.position.fromArray(c,1);camera.quaternion.fromArray(c,4).normalize()
    sunlight.position.set(-.64,.72,.32).applyAxisAngle(axis,light)
    for(const {mesh,mats} of entries)mesh.material=mats[pass]||mats.final
  }
  return {T,renderer,scene,camera,orbitTarget,groups,surface,motion,extras,register,retain,dispose,update,url}
}

// Atmospheric colors are calibrated against a small set of height bands. Their
// physical elevation and sun azimuth remain in world space as the viewer orbits.
export function atmosphere(stage,pilot=false) {
  const {T,scene,motion,surface,retain}=stage
  const stops=motion.atmosphere
  const colors=stops.map(([,rgb])=>new T.Color(...rgb.map(n=>n/255)).convertSRGBToLinear())
  const shader=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{
    stops:{value:stops.map(r=>r[0])},colors:{value:colors},sunTurn:{value:0}
  },vertexShader:`
    varying vec3 positionW;
    void main(){positionW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(positionW,1.);}
  `,fragmentShader:`
    varying vec3 positionW;uniform float stops[${stops.length}],sunTurn;uniform vec3 colors[${stops.length}];
    void main(){
      vec3 ray=normalize(positionW-cameraPosition);
      float elevation=ray.y/max(.18,length(ray.xz));
      float row=${surface.cy.toFixed(1)}-elevation*${surface.focal.toFixed(1)};
      vec3 c=colors[0];
      for(int i=1;i<${stops.length};i++)c=mix(c,colors[i],clamp((row-stops[i-1])/(stops[i]-stops[i-1]),0.,1.));
      c*=${pilot?'1.':'.900'}+${pilot?'0.022':'0.095'}*cos(atan(ray.z,ray.x)-sunTurn+2.88);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }
  `})
  const sphere=new T.Mesh(new T.SphereGeometry(1550,60,32),shader)
  sphere.renderOrder=-100;scene.add(sphere);retain(sphere.geometry,shader)
  return ({light,pass})=>{shader.uniforms.sunTurn.value=light||0;sphere.visible=pass==='final'}
}
