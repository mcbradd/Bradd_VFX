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
      vec2 uv=vec2(p.x-.50*p.z,p.y-.47*p.z+.23*p.x);
      float grain=helmetFB(uv*184.);
      float salt=helmetFB(uv*46.);
      float scuff=helmetNoise(uv*310.+vec2(p.z*92.,p.x*142.));
      float fine=mix(helmetNoise(uv*1300.),.5,smoothstep(.7,2.8,length(fwidth(uv*1300.))));
      // Follow the curvature of the crown and jaw in separate local charts.
      vec2 top=vec2(p.z-.45*abs(p.x-.009),p.y);
      float flake=chip(top,vec2(.069,.285),vec2(.0055,.0085));
      flake=max(flake,chip(top,vec2(.077,.277),vec2(.010,.003)));
      flake=max(flake,chip(top,vec2(.072,.271),vec2(.0045,.007)));
      flake=max(flake,chip(top,vec2(.084,.267),vec2(.0037,.006)));
      flake=max(flake,chip(top,vec2(.130,.296),vec2(.013,.0025)));
      flake=max(flake,chip(top,vec2(.169,.308),vec2(.004,.0026)));
      flake=max(flake,chip(top,vec2(.103,.283),vec2(.006,.002)));
      float crown=smoothstep(.23,.31,p.y)*smoothstep(.075,.16,p.z);
      flake*=smoothstep(.04,.091,p.x);
      float fleck=smoothstep(.78,.89,grain+.18*scuff)*crown;
      vec2 panel=vec2(p.z,p.y-.29*(p.z-.145));
      float cheek=chip(panel,vec2(.144,.026),vec2(.021,.012));
      cheek=max(cheek,chip(panel,vec2(.158,.029),vec2(.008,.009)));
      cheek=max(cheek,chip(panel,vec2(.127,.034),vec2(.004,.006)));
      cheek=max(cheek,chip(panel,vec2(.123,.039),vec2(.0025,.0023)));
      vec2 under=vec2(p.z-.54*p.x,p.y);
      float collar=chip(under,vec2(.171,-.036),vec2(.0058,.0095));
      collar=max(collar,chip(under,vec2(.178,-.026),vec2(.005,.0055)));
      float abrasion=max(flake*smoothstep(.10,.14,p.z),max(.98*cheek,.98*collar));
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
      normal=normalize(normal+vec3(roughnessGradient*.048,0.));
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight*=(.56-.33*dark+.055*smoothstep(.25,.31,p.y));
      float lower=(1.-smoothstep(-.012,.03,p.y))*smoothstep(.18,.24,p.z);
      outgoingLight*=mix(vec3(1.),vec3(.76,.68,.65),lower);
      outgoingLight+=vec3(.16,.13,.088)*abrasion*abrasion*smoothstep(.23,.276,p.y);
      outgoingLight+=vec3(.043,.029,.014)*cheek;
      outgoingLight+=vec3(.008,.049,.052)*collar;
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
      ${name==='Brushed steel'?`
        float lip=(1.-smoothstep(-.034,.015,helmetPart.y))*smoothstep(.045,.190,helmetPart.z);
        diffuseColor.rgb*=1.+1.48*lip;`:''}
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
    // Render the far side before the near side. At the silhouette both
    // can cover the same pixel, and a single blended pass can change
    // the edge color when the driver reschedules adjacent triangles.
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:false,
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
        float horizon=smoothstep(-.075,.015,reflected.y);
        vec3 sky=mix(vec3(.044,.108,.132),vec3(.018,.078,.138),smoothstep(.02,.74,reflected.y));
        vec3 salt=mix(vec3(.21,.19,.16),vec3(.115,.11,.097),(1.-smoothstep(-.82,-.15,reflected.y)));
        vec3 reflectedColor=mix(salt,sky,horizon);
        float d=clamp(dot(reflected,normalize(sun)),0.,1.);
        float halo=pow(d,30.);
        float peak=pow(d,286.);
        float mist=helmetFB(glassPoint.xy*81.);
        float freckle=helmetNoise(glassPoint.xy*629.);
        float dirt=smoothstep(.70,.94,mist+.18*freckle)*.128;
        // Warm the grazing return from the salt crust.
        reflectedColor=mix(reflectedColor,vec3(.24,.193,.141),.42*(1.-horizon));
        float coverage=clamp(.038+.045*horizon+reflectance*1.74+.27*halo+.68*peak+dirt,.025,.89);
        vec3 highlight=vec3(1.,.91,.67);
        vec3 radiance=reflectedColor*(.038+.045*horizon+reflectance*1.74)+highlight*(.27*halo+.68*peak);
        radiance+=vec3(.28,.30,.28)*dirt;
        gl_FragColor=vec4(radiance/max(.001,coverage),coverage);
        #include <colorspace_fragment>
      }`
  })
}
