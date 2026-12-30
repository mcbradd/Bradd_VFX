import {fetchData,interpolate} from './base/stage.js?v=2'

// A Pixal export has a single indexed primitive. Read its explicit offsets
// so the same decoder works with both PNG and lossless WebP payloads.
export async function portraitGeometry(T,buffer,signal) {
  const header=new DataView(buffer)
  if(header.getUint32(0,true)!==0x46546c67 || header.getUint32(4,true)!==2)
    throw Error('Invalid portrait GLB')
  const length=header.getUint32(12,true)
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)))
  const binary=28+length
  const primitive=doc.meshes[0].primitives[0]
  const attr=id=>{
    const a=doc.accessors[id],view=doc.bufferViews[a.bufferView]
    const width={SCALAR:1,VEC2:2,VEC3:3}[a.type]
    const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
    const start=binary+(view.byteOffset||0)+(a.byteOffset||0)
    return new T.BufferAttribute(new Type(buffer,start,a.count*width),width)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',attr(primitive.attributes.POSITION))
  geometry.setAttribute('uv',attr(primitive.attributes.TEXCOORD_0))
  geometry.setIndex(attr(primitive.indices))
  const attrs=primitive.attributes
  if(attrs.NORMAL!==undefined)geometry.setAttribute('normal',attr(attrs.NORMAL))
  else geometry.computeVertexNormals()
  if(attrs._SHALLOW!==undefined && attrs._DEEP!==undefined){
    geometry.setAttribute('shallow',attr(attrs._SHALLOW))
    geometry.setAttribute('deep',attr(attrs._DEEP))
  }
  geometry.computeBoundingBox()
  const pbr=doc.materials[primitive.material].pbrMetallicRoughness
  const image=async texture=>{
    const target=doc.textures[texture.index]
    const source=target.source??target.extensions.EXT_texture_webp.source
    const img=doc.images[source],view=doc.bufferViews[img.bufferView]
    const blob=new Blob([new Uint8Array(buffer,binary+(view.byteOffset||0),view.byteLength)],{type:img.mimeType})
    return createImageBitmap(blob,{colorSpaceConversion:'none'})
  }
  const decoded=await Promise.allSettled([image(pbr.baseColorTexture),image(pbr.metallicRoughnessTexture)])
  const error=decoded.find(r=>r.status==='rejected')
  if(error||signal?.aborted){
    geometry.dispose()
    for(const result of decoded)result.value?.close()
    signal?.throwIfAborted()
    throw error.reason
  }
  const maps=decoded.map(({value})=>{
    const texture=new T.Texture(value)
    texture.flipY=false
    texture.anisotropy=4
    texture.needsUpdate=true
    return texture
  })
  maps[0].colorSpace=T.SRGBColorSpace
  return {geometry,maps}
}

export async function portraitStage({THREE:T,renderer,assetURL,signal}) {
  const root='data/salt-circuit/station/pilot/'
  const [motion,buffer]=await Promise.all([
    fetchData(assetURL(root+'motion.json'),'json',signal),
    fetchData(assetURL(root+'garment.glb'),'arrayBuffer',signal)
  ])
  const {geometry,maps}=await portraitGeometry(T,buffer,signal)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(2*Math.atan(1/3)*180/Math.PI,16/9,.01,2200)
  const orbitTarget=new T.Vector3(.236,1.617,-.925)
  const groups={head:new T.Group(),suit:new T.Group()}
  const resources=new Set([geometry,...maps])
  const retain=(...items)=>items.forEach(item=>resources.add(item))
  const sunlight=new T.DirectionalLight(0xfff3e1,Math.PI*.332)
  const fill=new T.HemisphereLight(0xd8e8ff,0xffe2c1,Math.PI*.534)
  const axis=new T.Vector3(0,1,0)
  scene.add(...Object.values(groups),sunlight,fill)
  const entries=[]
  function register(mesh,final,group='head',effect=false){
    const mats={final,clay:new T.MeshStandardMaterial({color:0xaaaaaa,side:T.DoubleSide}),
      mesh:new T.MeshBasicMaterial({wireframe:true,color:0xa1c8cc}),
      ids:new T.MeshBasicMaterial({color:group==='head'?0x1aa5be:0xed8333,side:T.DoubleSide}),
      effects:effect?final:new T.MeshBasicMaterial({color:0x111014,side:T.DoubleSide})}
    retain(mesh.geometry,...Object.values(mats))
    groups[group].add(mesh)
    entries.push({mesh,mats})
  }
  function update({frame,light=0,pass='final'}){
    const pose=interpolate(motion.cameras,frame)
    camera.position.fromArray(pose,1)
    camera.quaternion.fromArray(pose,4).normalize()
    sunlight.position.set(-.64,.72,.32).applyAxisAngle(axis,light)
    for(const {mesh,mats} of entries)mesh.material=mats[pass]||mats.final
  }
  function dispose(){
    for(const resource of resources)resource.dispose()
    for(const map of maps)map.image.close()
    resources.clear()
  }
  return {T,camera,scene,renderer,geometry,maps,groups,orbitTarget,motion,surface:{cy:360,focal:1080},retain,register,dispose,update}
}
