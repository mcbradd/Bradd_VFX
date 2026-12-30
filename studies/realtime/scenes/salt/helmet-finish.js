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
// Volume noise keeps scuffs the same size across the crown and cheeks.
float coat(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec2 uv=i.xy+i.z*vec2(37.,113.);
  return mix(helmetNoise(uv+fract(p.xy)),helmetNoise(uv+vec2(37.,113.)+fract(p.xy)),f.z);
}
float plate(vec2 p,vec2 b,float r){
  vec2 d=abs(p)-b+r;
  return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
}
float paint(float d,float aa){return 1.-smoothstep(-aa,aa,d);}
float stencil(vec2 p,float aa){
  vec2 q=p+vec2(.020,0.);
  float zero=max(abs(plate(q,vec2(.012,.023),.005))-.0048,.0015-abs(q.x));
  q=p-vec2(.019,0.);
  float seven=min(plate(q-vec2(0.,.022),vec2(.016,.005),.0005),
    max(abs(q.y+.002)-.025,abs(q.x-.46*q.y)-.0056));
  float d=min(zero,seven);
  q=vec2(abs(p.x),p.y);
  for(int i=0;i<3;i++){
    float l=.026-.004*float(i);
    d=min(d,plate(q-vec2(.049+l,.009-.010*float(i)),vec2(l,.0027),.0006));
  }
  return paint(d,aa);
}
`

export function enamel(T){
  const material=new T.MeshPhysicalMaterial({
    color:0xc35108,roughness:.38,metalness:.08,clearcoat:.41,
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
      vec3 p=helmetPoint-vec3(.009,0.,0.);
      float foot=length(fwidth(p));
      float aa=clamp(.43*foot,.00024,.0032);
      float grain=coat(p*176.);
      float salt=coat(p*47.+18.);
      float scuff=coat(p*361.+3.);
      float fine=mix(coat(p*841.),.5,smoothstep(.0011,.0031,foot));
      float noise=.46*grain+.26*scuff+.28*salt;
      float breakup=(noise-.52)*.0047+(fine-.5)*.0013;
      // Stencilled racing number and crown stripe. The seat and the
      // fasteners shield thin bands of oxide paint from abrasion.
      float x=abs(p.x);
      float rear=1.-smoothstep(.03,.075,p.z);
      float line=min(x-.013,abs(x-.021)-.0019);
      float stripe=paint(line-.13*breakup,aa)*smoothstep(.266,.268,p.y);
      float mark=stencil(vec2(-p.x,p.y-.23),aa)*rear;
      float decal=max(stripe,mark)*(1.-.55*smoothstep(.63,.80,noise));
      float ear=length(p.zy-vec2(.112,.138))-.0545;
      float air=length(p.zy-vec2(.163,.017))-.026;
      float port=length(p.xy-vec2(0.,-.04))-.035;
      float flange=length(vec2(p.x/(.160*(1.+.172*pow(abs((p.y-.134)/.124),2.))),(p.y-.134)/.124))-.092-1.;
      float ledge=min(ear,air);
      ledge=min(ledge,mix(.5,min(port,flange*.14),smoothstep(.17,.215,p.z)));
      ledge=min(ledge,p.y+.018+.27*(p.z-.045)-.005);
      ledge=min(ledge,mix(.5,plate(p.xy-vec2(0.,.103),vec2(.084,.041),.012),rear));
      float seam=1.-smoothstep(.001,.012,ledge);
      float dust=smoothstep(.61,.82,noise+.08*seam);
      // Broken paint around the outside of the fittings. Both the
      // abrasion and tiny islands of primer follow the curved substrate.
      vec2 top=vec2(p.z-.45*p.x,p.y);
      float crown=plate(top-vec2(.054,.304),vec2(.008,.009),.006);
      crown=min(crown,plate(top-vec2(.102,.315),vec2(.014,.002),.002));
      crown=min(crown,length(top-vec2(.070,.290))-.003);
      crown=max(crown,.086-p.x);
      float cheek=plate(vec2(p.z-.117,p.y-.044-.42*(p.z-.117)),vec2(.022,.010),.009);
      cheek=min(cheek,length(vec2(p.z-.107,p.y-.054))-.010);
      cheek=min(cheek,length(vec2(p.z-.132,p.y-.061))-.007);
      cheek=max(cheek,.132-p.x);
      float blemish=min(crown,cheek)+breakup*3.6+.0013;
      float patina=paint(length(vec2(p.x-.080,p.y+.022+.31*(p.x-.080)))-.007+breakup*2.,aa)*smoothstep(.21,.25,p.z);
      float coating=paint(blemish,aa);
      float pits=smoothstep(.74,.805,noise+.115*seam);
      float specks=smoothstep(.805,.909,scuff*.52+salt*.31+fine*.17);
      float abrasion=max(coating,max(pits*.65,specks*.54));
      vec3 base=mix(diffuseColor.rgb,vec3(.79,.66,.43),decal);
      base*=.77+.32*salt+.14*grain+.08*(fine-.5);
      base*=1.-.24*dust-.53*seam;
      vec3 undercoat=mix(vec3(.42,.333,.22),vec3(.58,.54,.44),paint(blemish+.002,aa));
      diffuseColor.rgb=mix(mix(base,undercoat*(.7+.43*grain),abrasion),vec3(.025,.29,.28),patina);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.265+.157*grain+.066*fine+.16*abrasion+.075*seam,.26,.65);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor=mix(metalnessFactor,.68,abrasion);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float relief=grain+.35*scuff-1.4*abrasion;
      vec2 roughnessGradient=vec2(dFdx(relief),dFdy(relief));
      normal=normalize(normal+vec3(roughnessGradient*.048,0.));
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float back=smoothstep(.037,.133,p.z);
      outgoingLight*=.32+.37*back-.12*seam;
      outgoingLight*=mix(vec3(.65,.5,.48),vec3(1.),smoothstep(-.16,.085,p.z));
      outgoingLight+=vec3(.055,.046,.025)*abrasion;
      if(!gl_FrontFacing)outgoingLight=vec3(.008,.006,.005)*(.6+.6*grain);
      #include <opaque_fragment>
    `)
  }
  return material
}

export function metal(T,name,color,metalness,roughness){
  const material=new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:.67,side:T.DoubleSide})
  material.name=name
  material.customProgramCacheKey=()=>name==='Brushed steel'||name==='Braided gasket'?name:'pressure hardware'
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
      float side=smoothstep(.14,.195,abs(helmetPart.x-.009));
      diffuseColor.rgb*=.91-.29*side;
      float socket=length(helmetPart.zy-vec2(.112,.138));
      float bearing=side*(1.-smoothstep(.048,.058,socket));
      diffuseColor.rgb*=1.+bearing*(.17+.2*smoothstep(.105,.16,helmetPart.z));
      float seat=1.-smoothstep(-.022,.020,helmetPart.y);
      diffuseColor.rgb*=1.-.36*seat*side;
      ${name==='Brushed steel'?`
        float lip=(1.-smoothstep(-.034,.015,helmetPart.y))*smoothstep(.045,.190,helmetPart.z);
        diffuseColor.rgb*=1.+.54*lip;
        float under=1.-smoothstep(-.055,-.005,helmetPart.y);
        diffuseColor.rgb*=1.-.65*side*under;`:''}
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
        vec3 sky=mix(vec3(.055,.125,.144),vec3(.018,.078,.138),smoothstep(.02,.74,reflected.y));
        vec3 salt=mix(vec3(.21,.19,.16),vec3(.115,.11,.097),(1.-smoothstep(-.82,-.15,reflected.y)));
        vec3 reflectedColor=mix(salt,sky,horizon);
        float d=clamp(dot(reflected,normalize(sun+vec3(-.18,-.32,.207))),0.,1.);
        float halo=pow(d,30.);
        float peak=pow(d,224.);
        float mist=helmetFB(glassPoint.xy*81.);
        float freckle=helmetNoise(glassPoint.xy*629.);
        float dirt=smoothstep(.67,.90,mist+.18*freckle)*.14;
        // Warm the grazing return from the salt crust.
        reflectedColor=mix(reflectedColor,vec3(.24,.193,.141),.42*(1.-horizon));
        float coverage=clamp(.069+.072*horizon+reflectance*1.84+.27*halo+.68*peak+dirt,.025,.89);
        vec3 highlight=vec3(1.,.91,.67);
        vec3 radiance=reflectedColor*(.069+.072*horizon+reflectance*1.84)+highlight*(.27*halo+.68*peak);
        radiance+=vec3(.28,.30,.28)*dirt;
        gl_FragColor=vec4(radiance/max(.001,coverage),coverage);
        #include <colorspace_fragment>
      }`
  })
}
