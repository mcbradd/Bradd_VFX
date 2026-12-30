import {portraitGeometry} from './portrait.js?v=3'
import {fetchData} from './base/stage.js?v=2'
import {eyes} from './ocular.js?v=2'

const noise=`
  float hash33(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float tissue(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec2 a=vec2(mix(hash33(i),hash33(i+vec3(1,0,0)),f.x),
                mix(hash33(i+vec3(0,1,0)),hash33(i+vec3(1,1,0)),f.x));
    i.z+=1.;
    vec2 b=vec2(mix(hash33(i),hash33(i+vec3(1,0,0)),f.x),
                mix(hash33(i+vec3(0,1,0)),hash33(i+vec3(1,1,0)),f.x));
    return mix(mix(a.x,a.y,f.y),mix(b.x,b.y,f.y),f.z);
  }
  float radial(vec2 p){return exp(-dot(p,p));}`

export function skinMaterial(T,maps){
  const mat=new T.MeshPhysicalMaterial({map:maps[0],roughnessMap:maps[1],
    roughness:1,metalness:0,ior:1.41,specularIntensity:.74,envMapIntensity:.16})
  const diffusion={value:1}
  mat.name='Epidermis and dermal diffusion'
  mat.userData.diffusion=diffusion
  mat.userData.relief={value:1}
  mat.userData.sebum={value:1}
  mat.userData.hood={value:0}
  mat.onBeforeCompile=shader=>{
    shader.uniforms.hood=mat.userData.hood
    shader.uniforms.dermalWeight=diffusion
    shader.uniforms.relief=mat.userData.relief
    shader.uniforms.sebum=mat.userData.sebum
    const vary='varying vec3 tissuePoint,shallowN,deepN;\n'
    shader.vertexShader='attribute vec3 shallow,deep;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      tissuePoint=position; shallowN=normalMatrix*shallow; deepN=normalMatrix*deep;`)
    shader.fragmentShader=vary+'uniform float dermalWeight,hood,relief,sebum;\n'+noise+'\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=tissuePoint-vec3(.010,.145,0.);
      p.x=abs(p.x);
      // Suppress residual neutral highlights at the baked brow seam.
      float browBand=smoothstep(.061,.075,p.x)*(1.-smoothstep(.115,.135,p.x))*
        (1.-smoothstep(.013,.027,abs(p.y-.019)))*smoothstep(.089,.135,p.z);
      float chalk=1.-smoothstep(.18,.37,diffuseColor.r-diffuseColor.b);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.183,.076,.040),browBand*chalk*smoothstep(.075,.19,diffuseColor.r));
      float face=smoothstep(.12,.20,p.z);
      float skin=smoothstep(.042,.19,diffuseColor.r)*smoothstep(.01,.15,diffuseColor.r-diffuseColor.b);
      float lip=face*radial(vec2(p.x/.039,(p.y+.101)/.011));
      float nasal=face*radial(vec2(p.x/.022,(p.y+.035)/.043));
      float cheek=face*radial((p.xy-vec2(.065,-.041))/vec2(.042,.026));
      float orbit=face*radial((p.xy-vec2(.047,.001))/vec2(.031,.017));
      float temple=face*radial((p.xy-vec2(.0,.042))/vec2(.068,.029));
      float ear=smoothstep(.108,.129,p.x)*smoothstep(.06,.10,p.z)*(1.-smoothstep(.16,.20,p.z));
      vec3 micro=tissuePoint*1020.;
      float fine=1.-smoothstep(.55,2.3,length(fwidth(micro)));
      float pore=(tissue(micro)-.5)*fine;
      float blush=(tissue(tissuePoint*119.)-.5)*.115;
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.02,1.03,.94)+vec3(.08,-.014,-.022)*cheek+
                         vec3(.72,-.48,-.31)*blush+.10*pore,skin);
      float shade=max(smoothstep(.028,.063,p.y),smoothstep(.075,.136,p.x));
      shade=max(shade,1.-smoothstep(-.131,-.067,p.y));
      diffuseColor.rgb*=1.-.81*shade*hood;
      diffuseColor.rgb*=1.-.15*orbit;
      diffuseColor.rgb*=1.-.32*(1.-smoothstep(-.148,-.092,p.y));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,clamp(.51-.12*nasal-.13*lip-.074*temple+
                .04*orbit+.022*cheek+.16*pore+.36*blush,.28,.66),skin);`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 grain=vec3(tissue(micro+22.),tissue(micro-7.),tissue(micro+4.))-.5;
      normal=normalize(normal+mat3(viewMatrix) * skinBasis*grain*relief*(.16-.07*lip)*skin*fine);
    `)
    shader.vertexShader='varying mat3 skinBasis;\n'+shader.vertexShader.replace('tissuePoint=position;', 'skinBasis=mat3(modelMatrix); tissuePoint=position;')
    shader.fragmentShader='varying mat3 skinBasis;\n'+shader.fragmentShader
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        // Multi-scale, object-space approximation. Replace only direct diffuse.
        vec3 L=directionalLights[0].direction;
        float s0=max(0.,dot(normal,L));
        float s1=max(0.,(dot(normalize(shallowN),L)+.083)/1.083);
        float s2=max(0.,(dot(normalize(deepN),L)+.28)/1.28);
        vec3 direct=mix(vec3(s0),mix(vec3(s1),vec3(s2),vec3(.61,.20,.09)),vec3(.86,.61,.47));
        float thin=clamp(ear*.86+nasal*.23+.12*orbit,0.,1.);
        float transmission=pow(max(0.,dot(-L,geometryViewDir)),3.)*thin;
        vec3 incoming=directionalLights[0].color*RECIPROCAL_PI*diffuseColor.rgb;
        reflectedLight.directDiffuse=mix(reflectedLight.directDiffuse,
          incoming*(direct+vec3(.52,.095,.043)*transmission),skin*dermalWeight);
      #endif
      // Preserve the sharp GGX lobe. A second broad reflection follows the
      // shallow layer and the sebum distribution across the T-zone.
      #if NUM_DIR_LIGHTS > 0
        vec3 hSkin=normalize(geometryViewDir+directionalLights[0].direction);
        reflectedLight.directSpecular+=directionalLights[0].color*skin*sebum*(.006+.009*nasal+.006*lip)*
          pow(max(0.,dot(normalize(shallowN),hSkin)),24.)*s1;
      #endif
    `)
  }
  return mat
}

export async function makeHead(stage,assetURL,signal){
  const {T}=stage
  const buffer=await fetchData(assetURL('data/salt-circuit/station/pilot/head.glb'),'arrayBuffer',signal)
  const {geometry,maps}=await portraitGeometry(T,buffer,signal)
  stage.retain(...maps,{dispose(){for(const map of maps)map.image.close()}})
  const skin=skinMaterial(T,maps)
  const mesh=new T.Mesh(geometry,skin)
  mesh.name='Pilot anatomical head and neck'
  stage.register(mesh,skin)
  const raw=await fetchData(assetURL('data/salt-circuit/station/pilot/eyelids.webp'),'blob',signal)
  const bitmap=await createImageBitmap(raw,{colorSpaceConversion:'none'})
  if(signal?.aborted){bitmap.close();signal.throwIfAborted()}
  const texture=new T.Texture(bitmap)
  texture.colorSpace=T.SRGBColorSpace
  texture.flipY=false;texture.needsUpdate=true
  stage.retain(texture,{dispose(){bitmap.close()}})
  const animate=eyes(stage,texture)
  return {mesh,skin,update(pose,closure){animate(pose,closure)}}
}
