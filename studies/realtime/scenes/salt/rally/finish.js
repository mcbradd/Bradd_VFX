import {coatingGLSL} from '../../../../principles/salt-circuit.mjs?v=143483916336023'
import {noiseGLSL} from './desert.js?v=8'

/** Separate factory finishes share the same measured world-space occlusion volumes. */
export function coat(T,m,u,far){
 for(const [name,mat] of Object.entries(m)){
   const fieldIndex=['enamel','fold','edge','underside','arch','rubber','tread','sidewall','bead','rim','steel','hub','frame','vent','cabin','glass','windshield','lamp','chrome','spring','seat'].indexOf(name)
   const rubber=['tread','rubber','sidewall'].includes(name)
   const paint=['enamel','fold','edge','rim'].includes(name)
   const glass=['glass','windshield'].includes(name)
   const trim=['bead','chrome','hub','steel'].includes(name)
   const cavity=['arch','underside','hub','frame','vent'].includes(name)&&!far
   // Only distinct injected GLSL needs a separate program. The atlas row is
   // per material and Three still keys physical settings such as clearcoat.
   const family=paint?'paint':glass?'glass':rubber&&name!=='tread'?'rubber':
     ['bead','lamp','tread'].includes(name)?name:trim?'trim':'plain'
   mat.customProgramCacheKey=()=>['salt',family,cavity,(paint||name==='bead')&&far].join('-')+(paint&&u.panelSalt?'-crystals':'')
   mat.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,u)
     shader.uniforms.pigmentRow={value:fieldIndex}
     shader.vertexShader='varying vec3 vRallyWorld,vRallyLocal,vLocalNormal; varying mat3 vPartBasis;\n'+shader.vertexShader
     shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
     vRallyWorld=(modelMatrix*vec4(transformed,1.)).xyz;vRallyLocal=position;
     vLocalNormal=normal; vPartBasis=mat3(modelViewMatrix);`)
     shader.fragmentShader=`varying vec3 vRallyWorld,vRallyLocal,vLocalNormal; varying mat3 vPartBasis;
       uniform mat4 shadowMatrix,toRig;
       uniform float pigmentRow;${paint&&u.panelSalt?`
       uniform float panelSalt; ${coatingGLSL}`:''}
       uniform sampler2D tireShadow,coatCorrection,surfaceGrain,lacquer;
       vec3 pigmentAt(vec3 P){
         vec3 q=clamp((P-vec3(-1.68,-.12,-2.9))/vec3(3.36,2.64,5.82),0.,1.);
         q.x=abs(q.x-.5)*2.;q*=vec3(20.,16.,29.);
         float iz=floor(q.z);
         vec2 st=(vec2(iz*21.+q.x,pigmentRow*17.+q.y)+.5)/vec2(630.,357.);
         vec3 a=texture2D(coatCorrection,st).rgb;
         vec3 b=texture2D(coatCorrection,st+vec2(iz<29.?21./630.:0.,0.)).rgb;
         return exp2(mix(a,b,fract(q.z))*5.-2.5);
       }
       uniform highp sampler3D visibilityField;
       uniform float lightAngle,chase;
       ${noiseGLSL}
       float contactShadow(vec3 P){
         vec4 clip=shadowMatrix*vec4(P,1);vec3 q=clip.xyz/clip.w*.5+.5;
         if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 0.;
         vec2 texel=vec2(.0014);float s=0.;
         for(int k=0;k<4;k++){
           vec2 jitter=vec2((k==0||k==3)?.63:-.63,k<2?.63:-.63);
           s+=step(texture2D(tireShadow,q.xy+texel*jitter).r+.0006,q.z)*.25;
         }
         return s;
       }\n`+shader.fragmentShader
     shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
       vec3 worldN=inverseTransformDirection(normal,viewMatrix);
       vec3 surface=(toRig*vec4(vRallyWorld+worldN*.064,1.)).xyz;
       vec3 coord=(surface-vec3(-1.68,-.12,-2.9))/vec3(3.36,2.64,5.82);
       vec2 vis=texture(visibilityField,clamp(coord,.001,.999)).rg;
       float hemi=mix(vis.y,vis.x,clamp(worldN.y*.39+.63,0.,1.));
       float sunBlock=contactShadow(vRallyWorld+worldN*.012);
       vec3 fittedPigment=pigmentAt((toRig*vec4(vRallyWorld,1.)).xyz);
       diffuseColor.rgb*=mix(vec3(1.),clamp(fittedPigment,vec3(.35),vec3(2.)),.55);
       ${rubber||paint||trim?`
         // Blend three object-space projections to avoid seams at the shoulder.
         vec3 localNormal=normalize(vLocalNormal);
         vec3 weights=pow(abs(localNormal),vec3(4.));
         weights/=max(.001,dot(weights,vec3(1.)));
         vec3 uv3=vRallyLocal*${rubber?'4.5':trim?'7.0':'3.1'};
         vec4 xTex=texture2D(surfaceGrain,uv3.yz);
         vec4 yTex=texture2D(surfaceGrain,uv3.xz);
         vec4 zTex=texture2D(surfaceGrain,uv3.xy);
         vec4 grainTex=xTex*weights.x+yTex*weights.y+zTex*weights.z;
         vec3 slope=weights.x*vec3(0.,xTex.rg-.502)+weights.y*vec3(yTex.r-.502,0.,yTex.g-.502)+weights.z*vec3(zTex.rg-.502,0.);
         vec3 localSlope=vPartBasis*slope;
         normal=normalize(normal+localSlope*${rubber?'.22':trim?'.17':'.09'});
         roughnessFactor=clamp(roughnessFactor+(grainTex.b-.5)*${rubber?'.23':trim?'.18':'.095'},.15,.96);
       ` : ''}
       ${rubber?`
         vec2 fineUV=vRallyLocal.yz*630.+vRallyLocal.x*319.;
         float grain=mix(grainTex.a,.5,smoothstep(.7,2.7,length(fwidth(fineUV))));
         float radius=length(vRallyLocal.yz);float a=atan(vRallyLocal.z,vRallyLocal.y);
         float siping=sin(a*149.+vRallyLocal.x*9.)*.5+.5;
         float filtering=1.-smoothstep(.008,.034,fwidth(radius));
         float molded=filtering*(1.-smoothstep(.0005,.003,abs(radius-(.444+floor((radius-.444)/.011+.5)*.011))))*
             smoothstep(.416,.440,radius)*(1.-smoothstep(.49,.52,radius));
         diffuseColor.rgb*=.73+.20*grain+.07*molded;
         float onTop=smoothstep(-.12,.92,worldN.y)*(.65+.35*grain);
         float dust=onTop*(.65+.25*siping*filtering);
         diffuseColor.rgb+=vec3(.105,.119,.123)*dust*(1.-sunBlock*.83);
         roughnessFactor=clamp(roughnessFactor+.08*grain-.085*molded,.3,.95);
       ` : ''}
       ${paint?`
         vec2 fineUV=vRallyLocal.xz*1220.+vRallyLocal.y*855.;
         float grain=mix(grainTex.a,.5,smoothstep(.65,2.4,length(fwidth(fineUV))));
         // Project the baked enamel in the part frame. The metal channel
         // reveals a cooler substrate wherever the lacquer has chipped.
         vec3 metalUV=vRallyLocal*1.65+vec3(.17,.63,.33);
         metalUV+=.062*sin(metalUV.yzx*4.6+metalUV.zxy*2.3);
         vec4 a=texture2D(lacquer,metalUV.yz);
         vec4 b=texture2D(lacquer,metalUV.xz);
         vec4 c=texture2D(lacquer,metalUV.xy);
         vec4 finish=a*weights.x+b*weights.y+c*weights.z;
         vec3 embossed=weights.x*vec3(0.,a.rg-.5)+weights.y*vec3(b.r-.5,0.,b.g-.5)+weights.z*vec3(c.rg-.5,0.);
         normal=normalize(normal+vPartBasis*embossed*.72);
         float wear=(1.-smoothstep(.85,1.45,surface.y))*.56+.18;
         float chip=smoothstep(.12,.88,finish.a)*wear;
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.155,.143),chip);
         metalnessFactor=mix(metalnessFactor,.96,chip);
         roughnessFactor=clamp(roughnessFactor*.58+finish.b*.32,.18,.78);
         roughnessFactor*=.96+grain*.10;
         diffuseColor.rgb*=.975+.045*grain;${u.panelSalt?`
           // Salt remains in the pits of the chipped lacquer. Suppress
           // specular response where crystals sit over the metal.
           float crystals=coatingFraction(surface.y,finish.a,panelSalt);
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.55,.43),crystals);
           roughnessFactor=mix(roughnessFactor,.92,crystals);
           metalnessFactor*=1.-crystals;
         `:''}
         ${far?'diffuseColor.rgb*=vec3(1.35,1.16,1.08);':''}
       ` : ''}
       ${trim?`
         float brushed=grainTex.a;
         roughnessFactor=clamp(roughnessFactor+(.14*brushed-.07),.21,.84);
         diffuseColor.rgb*=.93+.14*brushed;
       ` : ''}
     `)
     if(paint)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>',`
       #include <lights_physical_fragment>
       material.clearcoat*=1.-chip;${u.panelSalt?'\n       material.clearcoat*=1.-crystals;':''}
       material.clearcoatRoughness=clamp(material.clearcoatRoughness+.16*wear+.26*chip,.18,.86);`)
     shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
       reflectedLight.directDiffuse*=1.-.88*sunBlock;
       reflectedLight.directSpecular*=1.-.98*sunBlock;
       reflectedLight.indirectDiffuse*=mix(.095,1.,pow(hemi,1.45));
       reflectedLight.indirectSpecular*=mix(.12,1.,hemi*hemi);
     `)
     if(rubber)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       float radialFraction=smoothstep(.327,.46,radius)*(1.-smoothstep(.55,.63,radius));
       float exposed=abs(worldN.x)*(.44+.56*max(.0,worldN.y))+.63*max(0.,worldN.y);
       float grazing=pow(1.-abs(dot(worldN,normalize(cameraPosition-vRallyWorld))),2.);
       float powderReflect=(.018+.071*radialFraction)*pow(clamp(exposed,0.,1.),1.1)+.072*max(0.,worldN.y);
       float topEdge=smoothstep(.46,.565,radius)*smoothstep(.12,.73,worldN.y);
       float shoulder=smoothstep(.11,.19,abs(vRallyLocal.x));
       float crest=smoothstep(.573,.634,radius+.062*shoulder);
       float sector=dot(normalize(vRallyLocal.yz),normalize(vLocalNormal.yz));
       float face=clamp(sector,0.,1.);
       float lug=crest*face;
       powderReflect+=topEdge*.105*lug;
       float rimLight=pow(max(0.,worldN.y),2.)*smoothstep(.50,.62,radius);
       powderReflect+=rimLight*.105*lug;
       outgoingLight+=vec3(.93,.98,1.)*(powderReflect+.049*grazing)*(.42+.58*hemi)*(1.-.79*sunBlock);
       outgoingLight*=mix(vec3(1.),vec3(.74,.81,.89),smoothstep(.45,.59,radius)*(1.-topEdge));
       // The shoulder blocks stand proud of the dark rubber. Diffuse light
       // falls off inside a recess, with salt retained on the outer corners.
       float side=smoothstep(.15,.20,abs(vRallyLocal.x));
       float recess=smoothstep(.46,.57,radius)*(1.-crest);
       float dark=1.-.79*recess-.22*(1.-face)*smoothstep(.48,.59,radius);
       outgoingLight*=max(.24,dark);
       ${name==='tread'?`
         float dustBand=smoothstep(.49,.555,radius)*smoothstep(.155,.216,abs(vRallyLocal.x));
         outgoingLight+=vec3(.18,.165,.14)*dustBand*max(.35,face)*(.32+.68*max(0.,worldN.y));
         outgoingLight*=mix(vec3(.69,.68,.67),vec3(1.),smoothstep(.38,.89,face));
       `:`
         float line=smoothstep(.364,.382,radius)*(1.-smoothstep(.432,.452,radius));
         float print=fb(vRallyLocal.yz*vec2(102.,83.));
         float label=smoothstep(.39,.64,print)*line*side;
         outgoingLight+=vec3(.062,.052,.040)*label*(.4+.6*max(0.,worldN.y));
       `}
       // Opposite wheels sit in the cast shadow of the armored body.
       vec3 tirePoint=(toRig*vec4(vRallyWorld,1.)).xyz;
       float occluded=smoothstep(.12,.85,dot(tirePoint.xz,vec2(cos(lightAngle),-sin(lightAngle))))*(1.-chase);
       outgoingLight*=1.-occluded*(.51+.27*sunBlock);
       float rear=smoothstep(.54,1.41,-tirePoint.z)*(1.-chase);
       float broadBounce=.36+.64*max(0.,worldN.y);
       outgoingLight+=vec3(.075,.081,.088)*rear*broadBounce*(1.-.74*occluded);
       #include <opaque_fragment>`)
     if(name==='bead')shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       outgoingLight+=vec3(.119,.123,.127)*(.35+.65*hemi)*(1.-.88*sunBlock);
       ${far?'':'outgoingLight*=1.-.78*smoothstep(.55,.91,surface.x);'}
       #include <opaque_fragment>`)
     if(paint)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       float litFace=clamp(worldN.y*.72+.27,0.,1.);
       outgoingLight*=vec3(1.19,.85,.60);
       outgoingLight*=mix(vec3(.96,.95,.91),vec3(1.09,1.02,.98),litFace);
       ${far?'':`
         float door=smoothstep(.51,.76,abs(surface.x))*(1.-smoothstep(.34,.72,abs(surface.z)));
         float rocker=smoothstep(1.02,1.20,surface.y)*(1.-smoothstep(1.33,1.53,surface.y));
         float hood=smoothstep(.82,1.24,surface.z)*smoothstep(1.30,1.48,surface.y);
         float post=smoothstep(1.55,1.74,surface.y)*smoothstep(.28,.51,surface.z);
         outgoingLight*=1.+door*vec3(.16,.29,.25)+rocker*vec3(.045,.15,.15);
         outgoingLight*=mix(vec3(1.),vec3(.96,.9,.77),hood);
         // The curved screen pillar and hood have a satin lacquer, with broad glare.
         float glare=max(hood,post);
         outgoingLight=mix(outgoingLight,min(outgoingLight,vec3(.94,.29,.11)),glare*.66);
       `}
       #include <opaque_fragment>`)
     if(cavity)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       float cavity=smoothstep(.32,.75,abs(surface.x))*smoothstep(.85,1.05,surface.z)*(1.-smoothstep(1.51,1.73,surface.y));
       outgoingLight*=1.-.72*cavity;
       #include <opaque_fragment>`)
     if(name==='lamp')shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       outgoingLight+=vec3(.32,.34,.34)*(1.-.7*sunBlock);
       #include <opaque_fragment>`)
     if(glass)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec3 V=normalize(cameraPosition-vRallyWorld);float fres=pow(1.-abs(dot(worldN,V)),3.);
       outgoingLight=outgoingLight*vec3(.71,.90,1.21)+vec3(.011,.020,.032)*(.19+.60*fres);
       diffuseColor.a=clamp(diffuseColor.a+fres*.34,.1,.94);
       #include <opaque_fragment>`)
   }
 }
}
