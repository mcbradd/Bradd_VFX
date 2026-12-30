import {packedBuffer} from '../../../packed.js'

export async function loadSuit({texture},{url,signal}){
  const [data,base,orm]=await Promise.all([
    packedBuffer(String(url('surveyor/suit.bin')),signal),
    texture('surveyor/base.webp',4),
    texture('surveyor/material.webp',4)
  ])
  return {data,base,orm}
}

export function bindSuit(stage,suit,root,bones){
  const {T,register,retain}=stage
  const {data,base,orm}=suit
  const [count,indexCount]=new Uint32Array(data,0,2)
  if(data.byteLength!==8+count*24+indexCount*4)throw Error('Invalid surveyor skin')
  const geometry=new T.BufferGeometry()
  const attr=(name,Type,offset,width,normalized=false)=>{
    geometry.setAttribute(name,new T.BufferAttribute(new Type(data,8+count*offset,count*width),width,normalized))
  }
  attr('position',Float32Array,0,3)
  attr('uv',Uint16Array,12,2,true)
  attr('skinIndex',Uint8Array,16,4)
  attr('skinWeight',Uint8Array,20,4,true)
  geometry.setIndex(new T.BufferAttribute(new Uint32Array(data,8+count*24,indexCount),1))
  geometry.computeVertexNormals()
  orm.colorSpace=T.NoColorSpace
  const mat=new T.MeshStandardMaterial({
    map:base,metalnessMap:orm,roughnessMap:orm,metalness:.82,roughness:.96,side:T.DoubleSide
  })
  // Keep the visor and metal rims reflective while darkening the dome
  // and warming the fabric towards the original station palette.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 suitPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n suitPosition=position;')
    shader.fragmentShader='varying vec3 suitPosition;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float helmet=smoothstep(1.44,1.52,suitPosition.y);
      float fabric=smoothstep(.09,.32,diffuseColor.r-diffuseColor.g);
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.42,.64,.55),fabric);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.145,.115,.10),helmet);
    `)
  }
  const figure=new T.SkinnedMesh(geometry,mat)
  figure.name='surveyor-suit'
  figure.frustumCulled=false
  register(figure,mat)
  root.add(figure)
  root.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(bones)
  figure.bind(skeleton)
  retain(skeleton)
}
