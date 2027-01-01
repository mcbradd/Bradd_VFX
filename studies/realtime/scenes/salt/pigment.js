import {fetchData} from './base/stage.js?v=27010101'

// Vertex-local absorbance and pigment under the production illuminant.
// Preserve the high frequency normal, coat and moving wet reflections.
export function surfaces(root){
  const meshes=[]
  root.traverse(o=>{
    if(o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent &&
       !/lash|iris|sclera|meniscus/i.test(o.name))meshes.push(o)
  })
  return meshes
}

export async function pigments(stage,url,signal){
  const data=await fetchData(url('data/salt-circuit/station/pilot/pilot-dye-v2.bin'),'arrayBuffer',signal)
  const unpack=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  const atlas=new Uint8Array(await new Response(unpack).arrayBuffer())
  signal?.throwIfAborted()
  const materials=new Set()
  let start=0
  for(const mesh of surfaces(stage.groups.head)){
    const count=mesh.geometry.attributes.position.count
    const part=atlas.subarray(start,start+count*3)
    start+=part.length
    if(part.length!==count*3)throw Error('Incomplete portrait pigment bake')
    mesh.geometry.setAttribute('dye',new stage.T.BufferAttribute(part,3,true))
    materials.add(mesh.material)
  }
  if(start!==atlas.length)throw Error('Portrait topology changed')
  for(const mat of materials){
    const compile=mat.onBeforeCompile
    const key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'-mineral'
    mat.onBeforeCompile=function(s,r){
      compile.call(this,s,r)
      s.vertexShader='attribute vec3 dye; varying vec3 logPigment;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        logPigment=(dye*255.-128.)/32.;
      `)
      s.fragmentShader='varying vec3 logPigment;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        diffuseColor.rgb*=exp2(logPigment*.35);
        #include <roughnessmap_fragment>
      `).replace('#include <opaque_fragment>',`
        outgoingLight*=exp2(logPigment*.65);
        #include <opaque_fragment>
      `)
    }
  }
}
