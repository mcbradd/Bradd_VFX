// The relief is evaluated in the helmet frame. Flaking exposes a cooler
// alloy below the oxide paint, and the same mask drives roughness and clearcoat.
const wearGLSL=`
float helmetHash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float helmetNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(helmetHash(i),helmetHash(i+vec2(1.,0.)),f.x),
             mix(helmetHash(i+vec2(0.,1.)),helmetHash(i+vec2(1.)),f.x),f.y);
}
float helmetFB(vec2 p){
  return .55*helmetNoise(p)+.27*helmetNoise(p*2.1)+.13*helmetNoise(p*4.3)+.05*helmetNoise(p*8.7);
}
float chip(vec2 p,vec2 center,vec2 radius){
  vec2 q=(p-center)/radius;
  float distortion=helmetFB(p*435.)*.65-.29;
  return 1.-smoothstep(.78,1.05,length(q)+distortion);
}
`

export function enamel(T){
  const material=new T.MeshPhysicalMaterial({
    color:0xc44b04,roughness:.42,metalness:.08,clearcoat:.34,
    clearcoatRoughness:.31,envMapIntensity:.33,side:T.DoubleSide
  })
  material.name='Aged signal-orange enamel'
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 helmetPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      helmetPoint=position;
    `)
    shader.fragmentShader='varying vec3 helmetPoint;\n'+wearGLSL+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=helmetPoint;
      vec2 uv=vec2(p.x-.18*p.z,p.y+.32*p.z);
      float grain=helmetFB(uv*184.);
      float salt=helmetFB(uv*46.);
      float scuff=helmetNoise(uv*310.+vec2(p.z*92.,p.x*142.));
      float fine=mix(helmetNoise(uv*1300.),.5,smoothstep(.7,2.8,length(fwidth(uv*1300.))));
      vec2 top=vec2(abs(p.x-.009),p.y+.021);
      float flake=chip(top,vec2(.151,.314),vec2(.008,.005));
      flake=max(flake,chip(top,vec2(.150,.310),vec2(.005,.006)));
      flake=max(flake,chip(top,vec2(.077,.320),vec2(.014,.003)));
      flake=max(flake,chip(top,vec2(.097,.307),vec2(.005,.003)));
      flake=max(flake,chip(top,vec2(.106,.309),vec2(.005,.004)));
      flake=max(flake,chip(top,vec2(.050,.292),vec2(.006,.003)));
      float crown=smoothstep(.235,.323,p.y)*smoothstep(.095,.170,p.z);
      float fleck=smoothstep(.83,.93,grain+.18*scuff)*crown;
      float cheek=chip(vec2(p.z,p.y),vec2(.135,.029),vec2(.022,.012));
      float collar=chip(vec2(p.z,p.y),vec2(.238,-.035),vec2(.009,.012));
      float abrasion=max(flake*smoothstep(.10,.16,p.z),max(.98*cheek,.98*collar));
      float skySide=smoothstep(.06,.18,p.z)*smoothstep(.215,.30,p.y);
      float oxidation=helmetFB(p.xy*76.)*.6+helmetNoise(p.yz*172.)*.4;
      abrasion+=.22*skySide*smoothstep(.67,.87,oxidation);
      abrasion=clamp(abrasion+fleck*.61,0.,1.);
      float dark=1.-smoothstep(.04,.23,p.z);
      vec3 base=diffuseColor.rgb*(.82+.19*salt+.07*grain+.08*fine);
      base*=1.-.65*dark-.12*smoothstep(.20,.33,p.y);
      float tiny=helmetNoise(uv*800.);
      float wear=smoothstep(.48,.76,grain)*smoothstep(.09,.26,p.y);
      base*=1.-wear*.26+.075*(tiny-.5);
      vec3 substrate=mix(vec3(.42,.39,.33),vec3(.58,.57,.50),scuff);
      substrate=mix(substrate,vec3(.025,.246,.232),collar*.89);
      diffuseColor.rgb=mix(base,substrate,abrasion);
      float pitting=smoothstep(.745,.81,scuff*.57+salt*.43);
      diffuseColor.rgb*=1.-.46*pitting;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.30+.15*grain+.06*fine+.12*abrasion,.26,.65);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=mix(metalnessFactor,.68,abrasion);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 roughnessGradient=vec2(dFdx(grain),dFdy(grain));
      normal=normalize(normal+vec3(roughnessGradient*.06,0.));
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight*=(.56-.33*dark+.055*smoothstep(.25,.31,p.y));
      outgoingLight+=vec3(.155,.142,.116)*abrasion*abrasion*smoothstep(.27,.305,p.y);
      outgoingLight+=vec3(.01,.084,.089)*collar;
      #include <opaque_fragment>
    `)
  }
  return material
}

export function metal(T,name,color,metalness,roughness){
  const material=new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:.52,side:T.DoubleSide})
  material.name=name
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 helmetPart;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      helmetPart=position;
    `)
    shader.fragmentShader='varying vec3 helmetPart;\n'+wearGLSL+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=vec2(helmetPart.x+helmetPart.z*.64,helmetPart.y+helmetPart.z*.31);
      float grain=helmetFB(p*510.);
      float polish=helmetNoise(p*vec2(123.,1611.));
      diffuseColor.rgb*=.66+.23*grain+.16*polish;
      diffuseColor.rgb*=.65;
      ${name==='Braided gasket'?`
        float theta=atan(helmetPart.y-.133,helmetPart.x-.009);
        float strand=cos(theta*301.+helmetPart.z*289.);
        diffuseColor.rgb*=.87+.29*strand+.14*(grain-.5);
      `:''}
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.09*(grain-.5)+.08*(polish-.5),.14,.95);
    `)
  }
  return material
}

export function visorMaterial(T){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{sun:{value:new T.Vector3(-.64,.72,.32).normalize()}},
    vertexShader:`
      varying vec3 eye,worldNormal,glassPoint;
      void main(){
        vec4 pos=modelMatrix*vec4(position,1.);
        eye=cameraPosition-pos.xyz;
        worldNormal=normalize(mat3(modelMatrix)*normal);
        glassPoint=position;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:wearGLSL+`
      uniform vec3 sun;
      varying vec3 eye,worldNormal,glassPoint;
      void main(){
        vec3 n=normalize(worldNormal),v=normalize(eye);
        if(dot(n,v)<0.)n=-n;
        float incidence=clamp(dot(n,v),0.,1.);
        vec3 reflected=reflect(-v,n);
        // Dielectric Fresnel for a clear acrylic sheet, IOR 1.49.
        float reflectance=.0387+.9613*pow(1.-incidence,5.);
        float horizon=smoothstep(-.14,.08,reflected.y);
        vec3 sky=mix(vec3(.071,.127,.146),vec3(.045,.162,.223),smoothstep(.02,.74,reflected.y));
        vec3 salt=mix(vec3(.21,.19,.16),vec3(.115,.11,.097),(1.-smoothstep(-.82,-.15,reflected.y)));
        vec3 reflectedColor=mix(salt,sky,horizon);
        float d=max(0.,dot(reflected,normalize(sun)));
        float halo=pow(d,38.);
        float peak=pow(d,460.);
        float mist=helmetFB(glassPoint.xy*81.);
        float freckle=helmetNoise(glassPoint.xy*629.);
        float dirt=smoothstep(.70,.94,mist+.18*freckle)*.22;
        float coverage=clamp(.052+reflectance*1.56+.28*halo+.79*peak+dirt,.025,.89);
        vec3 highlight=vec3(1.,.91,.67);
        vec3 radiance=reflectedColor*(.052+reflectance*1.56)+highlight*(.28*halo+.79*peak);
        radiance+=vec3(.28,.30,.28)*dirt;
        gl_FragColor=vec4(radiance/max(.001,coverage),coverage);
        #include <colorspace_fragment>
      }`
  })
}
