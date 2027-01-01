// The free camera can cross the forest far outside the authored lens.
// Clip vegetation softly before a blade can fill the near plane. Use the same
// deterministic coverage for Mesh, Clay, Final and the comparison divider.
export function vegetationLens() {
  const prepared=new Map()
  function filter(src){
    if(Array.isArray(src))return src.map(filter)
    if(prepared.has(src))return prepared.get(src)
    // Keep the actual study shaders and sampler references. Neutral studio
    // materials can also be used on a different actor, so make a local copy.
    const m=src.isShaderMaterial?src:src.clone()
    prepared.set(src,m)
    m.onBeforeCompile=shader=>{
      const varying='varying highp vec3 forestPoint;\n'
      const project=m.isShaderMaterial?'gl_Position=projectionMatrix*viewMatrix*world;':'#include <project_vertex>'
      const p=m.isShaderMaterial?'vWorld':'(modelMatrix*vec4(transformed,1.)).xyz'
      shader.vertexShader=varying+shader.vertexShader.replace(project,project+'\nforestPoint='+p+';')
      shader.fragmentShader=varying+shader.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/,match=>match+`
        float dTree=length(cameraPosition-forestPoint);
        float coverage=smoothstep(2.2,5.35,dTree)*(1.-smoothstep(111.,148.,dTree));
        float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(coverage<=threshold)discard;
      `)
    }
    m.customProgramCacheKey=()=> 'undertow.forest.lens'
    return m
  }
  return filter
}
