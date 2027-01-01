import {portraitGeometry} from './portrait.js?v=27010101'
import {fetchData} from './base/stage.js?v=27010101'
import {eyes} from './ocular.js?v=4'

const noise=`
  vec3 hash33(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.xxy+p.yzz)*p.zyx);
  }
  vec3 tissue(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    vec3 a=mix(mix(hash33(i),hash33(i+vec3(1,0,0)),f.x),
               mix(hash33(i+vec3(0,1,0)),hash33(i+vec3(1,1,0)),f.x),f.y);
    i.z+=1.;
    vec3 b=mix(mix(hash33(i),hash33(i+vec3(1,0,0)),f.x),
               mix(hash33(i+vec3(0,1,0)),hash33(i+vec3(1,1,0)),f.x),f.y);
    return mix(a,b,f.z);
  }
  float radial(vec2 p){return exp(-dot(p,p));}`

export function skinMaterial(T,maps){
  const mat=new T.MeshPhysicalMaterial({map:maps[0],roughnessMap:maps[1],
    roughness:1,metalness:0,ior:1.41,specularIntensity:.83,envMapIntensity:.23})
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
      float side=sign(p.x);
      p.x=abs(p.x);
      // Soften the residual photographed lashes behind the moving lid
      // and the narrow falloff where the brow crosses the UV seam.
      vec2 eye=p.xy-vec2(.047,.0009*side);
      float strip=1.-smoothstep(.004,.008,abs(eye.y-.005+.001*eye.x/.02));
      float canthus=radial((eye-vec2(.023,-.002))/vec2(.007,.007));
      float tail=radial((eye-vec2(.029,.017))/vec2(.014,.009));
      float blend=smoothstep(.165,.20,p.z)*max(strip*(1.-smoothstep(.016,.025,abs(eye.x))),canthus);
      blend=max(blend,smoothstep(.125,.17,p.z)*tail);
      if(blend>.01)diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,vMapUv,2.6).rgb,.84*blend);
      // Restore some warm skin between the sweeps of dark brow hair.
      float brow=radial((eye-vec2(.005,.019))/vec2(.025,.006));
      diffuseColor.rgb+=vec3(.018,.006,.002)*brow*smoothstep(.155,.206,p.z);
      // Suppress residual neutral highlights at the baked brow seam.
      float browBand=smoothstep(.061,.075,p.x)*(1.-smoothstep(.115,.135,p.x))*
        (1.-smoothstep(.013,.027,abs(p.y-.019)))*smoothstep(.089,.135,p.z);
      float chalk=1.-smoothstep(.18,.37,diffuseColor.r-diffuseColor.b);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.183,.076,.040),browBand*chalk*smoothstep(.075,.19,diffuseColor.r));
      float face=smoothstep(.12,.20,p.z);
      // Retain individual freckles but soften the deep shadows of the captured pigment.
      vec3 softened=texture2D(map,vMapUv,1.8).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,softened,.34*face);
      float skin=smoothstep(.042,.19,diffuseColor.r)*smoothstep(.01,.15,diffuseColor.r-diffuseColor.b);
      float lip=face*radial(vec2(p.x/.038,(p.y+.091-.006*smoothstep(.01,.043,p.x))/.011));
      diffuseColor.rgb*=1.+lip*vec3(.16,-.11,-.038);
      float nasal=face*radial(vec2(p.x/.021,(p.y+.042)/.034));
      // Deep recesses under the alae receive little skylight. Gate on
      // depth so this falloff cannot travel across the tip in profile.
      float nostril=radial((p.xy-vec2(.013,-.054))/vec2(.009,.0067))*
        smoothstep(.218,.236,p.z)*(1.-smoothstep(.253,.265,p.z));
      float cheek=face*radial((p.xy-vec2(.065,-.041))/vec2(.042,.026));
      float orbit=face*radial((p.xy-vec2(.047,.001))/vec2(.031,.017));
      float temple=face*radial((p.xy-vec2(.0,.042))/vec2(.068,.029));
      float ear=smoothstep(.108,.129,p.x)*smoothstep(.06,.10,p.z)*(1.-smoothstep(.16,.20,p.z));
      vec3 micro=tissuePoint*1020.;
      float fine=1.-smoothstep(.55,2.3,length(fwidth(micro)));
      // A single trilinear field drives both pore colour and surface relief.
      vec3 grain=(tissue(micro)-.5)*fine;
      float pore=grain.x;
      float blush=(tissue(tissuePoint*119.).x-.5)*.115;
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.02,1.03,.94)+vec3(.112,-.041,-.022)*cheek+
                         vec3(.72,-.48,-.31)*blush+.10*pore,skin);
      float shade=max(smoothstep(.028,.063,p.y),smoothstep(.075,.136,p.x));
      shade=max(shade,1.-smoothstep(-.131,-.067,p.y));
      diffuseColor.rgb*=1.-.62*shade*hood;
      // Contact with the elliptical cushion above the brows. Its
      // centre is in the helmet frame, one millimetre left of the scan.
      float padGap=length((p-vec3(0.,.073,.162))/vec3(.130,.034,.066))-1.;
      float contact=hood*(1.-smoothstep(.0,.31,padGap));
      diffuseColor.rgb*=1.-.07*orbit-.04*canthus*face;
      diffuseColor.rgb*=1.-.07*tail*face;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.166,.082),.32*orbit*face);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.153,.082),.39*brow*face);
      diffuseColor.rgb*=1.-.87*nostril;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.007,.003),.87*smoothstep(.35,.93,nostril));
      diffuseColor.rgb*=1.-.22*(1.-smoothstep(-.148,-.092,p.y));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,clamp(.52-.13*nasal-.22*lip-.052*temple+
                .065*orbit+.023*cheek+.14*pore+.31*blush,.28,.66),skin);`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+mat3(viewMatrix)*skinBasis*grain*relief*(.16-.07*lip)*skin);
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
        // Change only the key's diffuse contribution, preserving rim lights.
        reflectedLight.directDiffuse+=incoming*(direct-s0+vec3(.52,.095,.043)*transmission)*skin*dermalWeight;
      #endif
      // Preserve the sharp GGX lobe. A second broad reflection follows the
      // shallow layer and the sebum distribution across the T-zone.
      #if NUM_DIR_LIGHTS > 0
        vec3 hSkin=normalize(geometryViewDir+directionalLights[0].direction);
        reflectedLight.directSpecular+=directionalLights[0].color*skin*sebum*(.006+.009*nasal+.011*lip)*
          pow(max(0.,dot(normalize(shallowN),hSkin)),24.)*s1;
        float browHair=radial((eye-vec2(.005,.021))/vec2(.035,.011));
        reflectedLight.directSpecular*=(1.-.97*nostril)*(1.-.8*browHair);
        reflectedLight.indirectSpecular*=(1.-.97*nostril)*(1.-.8*browHair);
        // Low, warm return from the salt fills the cheek under the brow.
        reflectedLight.indirectDiffuse+=skin*face*diffuseColor.rgb*
          vec3(.21,.202,.177)*(.53+.50*cheek+1.08*orbit+.24*lip);
        reflectedLight.directSpecular+=skin*cheek*vec3(.06,.048,.033)*pow(max(0.,dot(normalize(shallowN),hSkin)),8.);

      #endif
      reflectedLight.directDiffuse*=1.-.79*contact;
      reflectedLight.indirectDiffuse*=1.-.57*contact;
      reflectedLight.directSpecular*=1.-.94*contact;
      reflectedLight.indirectSpecular*=1.-.83*contact;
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
