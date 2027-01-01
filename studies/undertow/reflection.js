// The angular response is evaluated in world space in linear radiance.
// A separate artist-supplied map bundle contributes properties in rest space.
import * as T from '../realtime/vendor/three.module.js'
import { waterGLSL } from './water-light.js?v=27010128'
import { vertexBase, position, shadows } from './lights.js?v=27010128'
export function surfaceMaterial(fields){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:fields,
    vertexShader:vertexBase+'void main(){'+position+'}',
    fragmentShader:waterGLSL+vertexBase+`
    void main(){
      vec3 D=normalize(vWorld-cameraPosition);
      gl_FragColor=vec4(seaSky(vWorld,D,normalize(vGeometric)),1.);
    }`})
}
const model=`
uniform float uEnergy,uIsolate,uPhotophores,uTissue,uBeam,uCaustic,uFlash;
uniform vec3 uRing,uOrbitL,uOrbitR;
uniform float uPulseFrame,uReturn;
// Each bank has a short rise and a slower refractory tail. Both are
// exactly dark outside the pulse, including across the 15 second seam.
float discharge(float age){
  return smoothstep(0.,7.5,age)*(1.-smoothstep(10.,34.,age));
}
float excitation(float delay){
  float t=uPulseFrame-delay;
  float first=.88*discharge(t-2.);
  float answer=1.17*discharge(t-103.)+.29*discharge((t-127.)*1.38);
  return first+answer+discharge(t-220.);
}
float sat(float v){return clamp(v,0.,1.);}
float pow5(float n){return n*n*n*n*n;}
vec3 tangentNormal(vec3 N,vec3 p,vec2 uv,vec3 normalTS){
  vec3 a=dFdx(p),b=dFdy(p);
  vec2 f=dFdx(uv),g=dFdy(uv);
  vec3 t=cross(b,N),w=cross(N,a);
  vec3 A=t*f.x+w*g.x,B=t*f.y+w*g.y;
  float m=inversesqrt(max(max(dot(A,A),dot(B,B)),1.e-14));
  return normalize(N*normalTS.z+(A*normalTS.x+B*normalTS.y)*m);
}
// Trowbridge-Reitz distribution, height-correlated Smith masking, Schlick Fresnel.
vec3 specularLobe(vec3 N, vec3 V, vec3 L, float r, vec3 F0) {
  vec3 h=normalize(L+V);
  float noV=max(.001,dot(N,V)),noL=sat(dot(N,L)),noH=sat(dot(N,h));
  float a=r*r,b=a*a;
  float k=noH*noH*(b-1.)+1.;
  float distribution=b/max(1.e-8,k*k);
  float mask=.5/max(1.e-5,noL*sqrt(b+(1.-b)*noV*noV)+noV*sqrt(b+(1.-b)*noL*noL));
  vec3 fresnel=F0+(1.-F0)*pow5(1.-sat(dot(V,h)));
  return noL*mask*distribution*fresnel;
}
vec3 sunlight(vec3 N,vec3 V,vec3 L,vec3 color,vec3 F0,float r,float metal,float thin,vec3 scatter,float coat) {
  float cosine=dot(N,L);
  float wrapped=(cosine+.12*thin)/(1.+.12*thin);
  float diffuse=sat(wrapped);
  float back=thin*sat(-cosine)*(.6+.4*pow5(sat(dot(L,-V))));
  vec3 white=specularLobe(N,V,L,r,F0);
  vec3 base=color*(1.-metal)*(diffuse*(1.-F0)+scatter*back)+white;
  if(coat<=.01)return base;
  // Lose energy to the outer film on both the incident and exit paths.
  float fin=.005+.995*pow5(1.-abs(cosine));
  float fout=.005+.995*pow5(1.-sat(dot(N,V)));
  return base*(1.-coat*fin)*(1.-coat*fout)+coat*specularLobe(N,V,L,.19,vec3(.005));
}
vec3 environment(vec3 p,vec3 R,float r,vec3 L){
  // Broad skylight reflected in the silver and corneal interfaces.
  float top=smoothstep(-.17,.87,R.y);
  float angular=1.-dot(R,normalize(mix(L,vec3(.2,1.,.24),.56)));
  float soft=exp(-angular/(.38*r*r+.034));
  vec2 pos=(p.xz+uSeaState.xy+R.xz*(34.-p.y)/max(.27,R.y))/32.;
  vec2 wave=textureLod(uSeaFlux,pos+uSeaDrift.xy,1.+r*6.).xy-.5;
  float strip=exp(-abs(R.y-.57+wave.x*.25)/(.028+r*.23));
  float sky=pow(max(0.,R.y),4.);
  vec3 deep=mix(vec3(.003,.021,.029),vec3(.035,.092,.099),top);
  return deep+vec3(.4,.72,.79)*top*strip*(1.-.7*r)
    +(soft*2.1+sky*.56)*vec3(1.08,1.19,1.15)*(.92+.65*wave.y);
}
`
export function attachMaterials(actor,bundle,shared,lights,list){
  const cache=new Map()
  const vs=vertexBase+(bundle.vertexHeader||'')+'\nvoid main(){\n'+position+(bundle.vertexBody||'')+'\n}'
  const fs=waterGLSL+vertexBase+shadows+model+(bundle.fragmentHeader||'')+`
  void main(){
    vec3 V=normalize(cameraPosition-vWorld),L=uSeaSun;
    vec3 N=normalize(vGeometric)*(gl_FrontFacing?1.:-1.);
    vec3 albedo=vec3(.45),scatter=vec3(.6,.85,.73),glow=vec3(0.),tissue=vec3(0.),specColor=vec3(.026);
    float roughness=.48,metal=0.,ao=1.,thin=0.,coat=0.,opacity=1.;
  `+(bundle.fragmentBody||'')+`
    float fx=clamp(uEnergy/.65,0.,1.8);
    vec3 p=vWorld;
    roughness=clamp(roughness,.12,1.);
    N=normalize(N);
    float NV=sat(dot(N,V));
    float elev=sat(N.y*.5+.5);
    vec3 F0=mix(specColor,albedo,metal);
    float occlusion=shadowSun(p,N);
    float dusk=seaClearing(p);
    vec3 skylight=mix(vec3(.026,.076,.081),vec3(.238,.359,.406),elev*elev);
    float exposure=.79+.10*dusk;
    vec3 diffuse=skylight*(1.-metal)*albedo*ao*(.67+.33*occlusion);
    vec3 R=reflect(-V,N);
    vec3 spec=F0+(max(vec3(1.-roughness),F0)-F0)*pow5(1.-NV);
    diffuse*=1.-spec;
    vec3 refl=environment(p,R,roughness,L)*spec*(1.-.55*roughness)*ao;
    #ifdef NACRE_IRIS
      // Light returned from the stroma through the clear cornea. Fresnel
      // weakens the pigment at the limbus. Reflect the moving wave normals
      // at a shallower angle than the direct solar highlight.
      float limbus=smoothstep(.22,.78,NV);
      vec3 trans=vec3(.58,.98,.86)*albedo*limbus;
      diffuse+=trans*(.54+.58*elev);
      vec2 windowUV=(p.xz+uSeaState.xy+R.xz*6.)/32.+uSeaDrift.xy;
      vec4 ripple=textureLod(uSeaFlux,windowUV,1.5);
      vec3 halfLight=normalize(vec3(L.x*.84,.62,.82));
      float blinkAngle=dot(R,halfLight);
      float band=exp(-max(0.,1.-blinkAngle)*24.);
      float pin=exp(-max(0.,1.-blinkAngle)*240.);
      float focus=.06+1.24*ripple.z*ripple.z;
      vec3 sheen=vec3(.09,.44,.55)*(band*.32+pin*.8)*focus;
      float glintField=smoothstep(.325,.58,ripple.a);
      float cap=exp(-3.7*dot(R.xy-vec2(.18,.32),R.xy-vec2(.18,.32)));
      vec3 arcLight=normalize(vec3(.05+.25*L.x,.355,.95));
      float ca=max(0.,1.-dot(R,arcLight));
      float film=exp(-ca*15.)*.08+exp(-ca*184.)*.21;
      float stria=exp(-abs(R.y-.37+R.x*.25+ripple.x*.18)*46.);
      float high=smoothstep(.06,.46,R.y);
      float upper=1.-smoothstep(.09,.55,vNacreIris.y);
      float overhang=smoothstep(.08,.37,vNacreIris.y);
      float center=length(vNacreIris.xy-.5);
      float shadeIris=.13+.87*smoothstep(.068,.165,center);
      float underLid=.28+.72*overhang;
      refl*=.55*underLid;
      float flare=smoothstep(.15,.53,max(ripple.z,ripple.a));
      refl+=high*shadeIris*underLid*(sheen+vec3(.24,.63,.81)*(glintField*cap*.29+film*(.17+2.4*ripple.b)+stria*flare*.91));
      refl+=vec3(.64,.93,.86)*exp(-248.*(1.-dot(R,normalize(vec3(.06,.39,.96)))))*(.33+1.4*flare)*(.26+.74*upper);
      refl+=vec3(.62,.93,.89)*exp(-544.*(1.-dot(R,normalize(vec3(-.19,.37,.96)))))*(.11+.63*flare);
      diffuse*=underLid;
      diffuse+=albedo*limbus*vec3(.49,1.21,1.16)*(.43+.31*flare)*underLid*shadeIris;
    #endif
    #ifdef DIVER_SKIN
      // Broad caustic return from the adjacent pale flank. The metal
      // cylinder reflects the upper lobe, and the wet rim catches a thread.
      vec3 veil=normalize(vec3(-.43+.5*L.x,.8,.49));
      float bandLight=exp(-3.4*(1.-dot(R,veil)));
      float broad=smoothstep(-.4,.84,dot(N,veil));
      vec3 fill=vec3(.68,1.,1.08);
      if(uDPart==17){
        refl+=fill*(.095+.69*bandLight+.14*broad)*albedo;
      }else if(uDPart==7||uDPart==32){
        float edge=pow(1.-NV,1.6);
        diffuse+=albedo*vec3(1.14,.68,.83)*(.38+.71*broad+.19*edge);
        refl+=vec3(.39,.106,.151)*(.09+.36*edge)*ao;
      }else if(uDPart==10||uDPart==30||uDPart==9){
        float upper=smoothstep(-.52,.64,N.y);
        refl+=vec3(.53,.057,.17)*(.093+.72*upper)
             +fill*(.027+.42*upper)*pow(sat(dot(N,veil)),3.);
        if(uDPart==9||uDPart==10){
          float rimGlass=length(vec2(vDP.x/.037,vDP.y/.033));
          float chamfer=smoothstep(.65,.82,rimGlass)*(1.-smoothstep(.83,.96,rimGlass));
          float facet=exp(-abs(.43-R.y+.46*R.x)*7.);
          float foreshorten=smoothstep(-.019,.025,vDP.y);
          refl+=vec3(.83,1.25,1.47)*(.03+.97*foreshorten)*(.098+3.42*facet)*chamfer;
          if(uDPart==9)refl+=vec3(.11,.22,.33)*facet*foreshorten;
        }
      }else if(uDPart==25||uDPart==27){
        refl+=vec3(.51,.294,.128)*(.42*bandLight+.15*elev)*(.28+.72*pow(1.-NV,2.));
      }else if(uDPart==24){
        float rails=smoothstep(.77,.90,abs(cos(6.2831853*vUv.x)));
        float blade=exp(-4.7*(1.-dot(R,normalize(veil+vec3(-.26,0.,.14)))));
        float load=smoothstep(.0,.95,vUv.y);
        refl=(refl+fill*(.007+.022*bandLight+.36*blade)*(.32+.68*elev)*(.37+.85*load))*(1.-.86*rails);
        diffuse*=1.-.42*rails;
      }else{
        float back=pow(1.-NV,2.)*elev;
        refl+=fill*(.03*bandLight+.19*back)*ao;
      }
    #endif
    #ifdef HABITAT
      float mistWash=smoothstep(21.,107.,length(cameraPosition-p));
      if(uPart<=2){
        float blade=float(uPart==2);
        float leaf=blade*(.045+.18*thin+.29*smoothstep(.24,1.,vUv.x));
        float scatterLeaf=(.15+.85*sat(.46+.54*dot(-N,L)))*(.56+.44*occlusion);
        float crown=1.-smoothstep(.36,3.8,age);
          float gold=clamp(.47+.47*crown+.28*phase+.14*sin(3.*age+2.*phase),.13,1.);
          float weight=(1.-.88*remote)*(1.-.92*mistWash)*gold;
        diffuse+=vec3(1.,.75,.52)*albedo*(.047+leaf*(.59+scatterLeaf))*weight*ao;
        refl*=(.16+.41*blade)*(.25+.63*gold);
          float fringe=pow(sat(1.-NV),2.);
          refl+=vec3(.73,.37,.078)*blade*crown*fringe*roughness*elev*weight;
      }else if(uPart!=5){
        float flank=1.-smoothstep(.25,.94,abs(N.y));
        float trim=pow(1.-NV,2.);
        diffuse+=albedo*vec3(.65,.56,.52)*(.18+.29*flank+.27*trim)*ao;
        float silver=pow(sat(dot(R,normalize(vec3(-.36,.58,.69)))),5.);
          float lateral=exp(-pow(abs(.016-vPigment.y+.009*sin(6.*vPigment.x))*24.,2.));
          vec3 limb=mix(vec3(.085,.25,.31),vec3(.233,.102,.058),warm);
          if(uPart==3){
            float dorsum=smoothstep(.00,.137,vPigment.y);
            float fork=1.-smoothstep(-.41,-.25,vPigment.x);
            vec3 flankTint=mix(vec3(.26,.68,.86),vec3(.78,.60,.49),warm);
            diffuse*=mix(vec3(1.),flankTint,.35+.65*dorsum);
            diffuse*=1.-.33*dorsum;
            refl*=.58;
            refl+=limb*(.155*flank+.28*lateral)*(.34+.66*NV);
            refl+=vec3(.61,.78,.83)*silver*(.37+.38*lateral);
            refl+=vec3(.35,.22,.045)*fork;
          }
        if(uPart==4)diffuse+=albedo*vec3(.82,.70,.55)*(.19+.24*thin);
      }
    #endif
    float beam=spotAt(p)*uBeam*fx;
    float flux=seaCaustic(p);
    float wave=mix(1.,.35+.65*flux,uCaustic*fx);
    #ifdef NACRE_IRIS
      wave=.48;
    #endif
    float penumbra=mix(occlusion,.68,thin*.40);
    float under=max(.25,exp(min(0.,(p.y-6.)*.042)));
    vec3 day=sunlight(N,V,L,albedo,F0,roughness,metal,thin,scatter,coat);
    vec3 direct=day*vec3(1.39,1.42,1.34)*max(.025,wave)*under*penumbra;
    #ifdef HABITAT
      if(uPart<=2){
        float old=smoothstep(.58,4.49,age);
        float faceWeight=.48+.21*phase+.31*(1.-old);
        float passLight=(.31+.56*faceWeight)*(.65+.35*thin);
        if(uPart==1){
          float thread=.5+.5*sin(age*4.4+4.8*vUv.y+sin(age*2.6));
          passLight=.16+.34*thread;
          refl+=vec3(.012,.024,.019)*(.33+.80*thread)*(1.-remote)*elev;
        }
        direct*=passLight;
        float farWater=smoothstep(13.,93.,length(p-cameraPosition));
        diffuse+=vec3(.008,.025,.018)*farWater*(.37+.63*elev);
      }else if(uPart==3){
        direct*=mix(vec3(.57,.68,.79),vec3(.95,.74,.63),warm);
      }
    #endif
    #ifdef NACRE_TISSUE
      // The second, broken image of the window comes from the opposite
      // wall of the wave field. Intersections only rise on light-facing skin.
      float lumen=1.-vNDepth.y;
      #if defined(SHEET) || defined(STRAND) || defined(SADDLE)
        glow*=.52;
      #endif
      vec3 side=normalize(vec3(L.z*1.36,.71,.48-L.x*.43));
      vec3 offset=vec3(.71*p.x+.47*p.z,.86*p.y,-.47*p.x+.71*p.z);
      float tiny=seaCaustic(offset*1.54+vec3(8.,0.,2.));
      float f=sat(dot(N,side));
      float narrow=smoothstep(.035,.88,f);
      float ridge=sat((dot(N,L)+.22)*1.7);
      float glisten=.085+.88*max(flux-.44,0.)+.29*max(tiny-.87,0.);
      vec3 bounced=albedo*vec3(1.05,.94,.91)*(.25+.75*ao)*lumen;
      float graze=(1.-smoothstep(.08,.74,NV))*elev;
      float gill=clamp(vNSkin.y,0.,1.);
      float wash=mix(1.,.35,gill);
      diffuse+=bounced*(.10+.16*elev+.11*f+.16*graze);
      diffuse+=bounced*(.12+.29*gill)*(.42+.58*elev)*vec3(.74,.99,.82);
      direct+=bounced*mix(.43,1.,penumbra)*(.31*narrow+.38*graze)*mix(1.,glisten,fx*uCaustic);
      direct+=vec3(1.29,1.25,1.21)*albedo*(.38+.62*penumbra)*smoothstep(.2,1.,ridge)*pow(sat(flux*.78),4.)*.95*fx*uCaustic*wash;
      float net=seaCaustic(offset*2.87+vec3(-6.,0.,8.));
      float tracery=smoothstep(1.1,2.68,tiny)*(.15+.85*smoothstep(.55,1.21,flux));
      float flecks=smoothstep(1.48,2.86,net);
      float micro=tracery+.36*flecks;
      float lightEdge=pow(sat(1.-NV),2.)*.34+.66*ridge;
      direct+=vec3(1.33,1.31,1.28)*micro*uCaustic*fx*lightEdge*(.36+.64*penumbra)*lumen;
      float flame=smoothstep(.32,.63,lace.b)*vNFlow.z;
      glow*=1.92;
      tissue+=vec3(.033,.094,.077)*(flame+.26*thin)*ao;
      float spectrum=sin(2.7+13.*NV+vNSkin.x*2.);
      refl+=vec3(.93+.20*spectrum,1.,1.03-.2*spectrum)*pow(1.-NV,3.)*(.235+.28*graze)*lumen*ao;
      refl+=vec3(.44,.66,.58)*specularLobe(N,V,side,.34,vec3(.028))*lumen;
    #endif
    vec3 rim=vec3(.22,.46,.41)*thin*pow(1.-NV,2.)*(.40+.6*elev)*ao;
    vec3 torch=vec3(0.);
    if(beam>.00001){
      vec3 T=normalize(uLamp-p);
      torch=sunlight(N,V,T,albedo,F0,roughness,metal,thin,scatter,coat)*vec3(.8,1.,.94)*beam;
      #ifdef THROAT
        torch*=1.49;
      #endif
    }
    // Preserve narrow moving sun pools and wet glints in the low-key pass.
    // The diver has a separate exposure for the tank, mask and lamp.
    #ifdef NACRE_TISSUE
      if(uIsolate<.5){
        vec3 cool=vec3(.61,.85,1.09);
        diffuse*=.105*cool;
        direct*=cool*(.083+.50*smoothstep(.99,2.72,wave));
        refl*=vec3(.28,.39,.46);
        rim*=.72;
      }
      tissue*=.52;
    #elif defined(NACRE_IRIS)
      diffuse*=.64;
      direct*=.36;
    #elif defined(DIVER_SKIN)
      diffuse*=.67;
      direct*=.77;
      refl*=.82;
    #else
      diffuse*=.36;
      direct*=.51;
      refl*=.51;
    #endif
    vec3 embedded=uTissue*tissue+uPhotophores*glow;
    #ifdef DIVER_SKIN
      // The nearer bank lights the edge of the diver as he clears the cheek.
      vec3 fromL=uOrbitL-p,fromR=uOrbitR-p;
      vec3 toBank=dot(fromL,fromL)<dot(fromR,fromR)?fromL:fromR;
      float falloff=1./(1.+.034*dot(toBank,toBank));
      float wrapLight=sat(dot(normalize(toBank),N)*.74+.26);
      float spill=uReturn*excitation(17.)*falloff*wrapLight;
      embedded+=vec3(.022,.83,.76)*spill*(albedo*.73+.28*pow(1.-NV,2.)+.07);
    #elif defined(NACRE_IRIS)
      float echo=excitation(17.)*uPhotophores;
      float lowerArc=exp(-83.*(R.y+.32)*(R.y+.32)-8.*R.x*R.x);
      embedded+=vec3(.01,.41,.54)*echo*lowerArc*(.10+1.2*pow(1.-NV,2.));
    #endif
    vec3 pulse=vec3(.3,1.,.82)*uFlash*exp(-.18*dot(p-uRing,p-uRing));
    vec3 outLight=(diffuse+refl+direct+rim)*exposure+torch+embedded*fx+pulse;
    #ifdef BODY
      outLight*=1.-.82*smoothstep(48.,116.,length(p-cameraPosition));
    #endif
    #ifdef SHEET
      // Scattering and transmitted downwelling light through hydrated tissue.
      // Ray path across the membrane gets longer at oblique incidence.
      float path=(.085+.57*(1.-thin)+.27*opticalDepth)/max(.24,NV);
      vec3 absorb=exp(-vec3(1.9,1.47,1.34)*path);
      vec2 lightAxis=normalize(vec2(-uSeaAperture.z,uSeaAperture.x));
      float field=seaShaft(p-V*7.,lightAxis)+.76*seaShaft(p-V*21.,lightAxis);
      float rib=1.-smoothstep(.08,.64,thin);
      float back=smoothstep(.0,.95,dot(-V,L)+.48);
      vec3 shaft=(.023+2.66*field*fx)*vec3(.83,1.,1.02)*(.16+back*.84);
      vec3 cells=embedded*fx;
      // Light travels farther along the thin illuminated rim.
      cells+=glow*fx*uPhotophores*(.48+.72*thin);
      cells*=vec3(1.18,1.,.82);
      vec3 shell=outLight-torch-embedded*fx;
      outLight=shell*(.23+.41*rib)*(.96-.77*absorb)+absorb*shaft*.41
                    +cells*mix(.34,.88,smoothstep(.025,.70,field+.35*thin))+torch;
    #endif
    #ifdef SADDLE
      float bridge=smoothstep(.0,.14,vUv.y)*(1.-smoothstep(.8,.982,vUv.y));
      float fold=.5+.5*cos(30.*vUv.y+1.1*sin(vUv.x*6.28));
      float halfLight=dot(N,normalize(vec3(.18,.78,.37)));
      float wool=.5+.5*sin(6.283185*vUv.x);
      float lines=vUv.y+.052*sin(6.28*vUv.x+2.39*vUv.y)+.14*wool;
      float arch=.5+.5*cos(lines*23.+.84*fold+3.21*nacreHeight);
      float grain=clamp(.58+capillary+.41*nacreHeight+.74*(pearl.g-.55),.1,1.);
      float lip=pow(arch,5.)*grain;
      float deep=pow(1.-arch,2.)*bridge;
      float arc=sin(3.14159*vUv.y);
      vec3 stain=(vec3(.034,.059,.064)+albedo*vec3(.132,.149,.131))*(.67+.19*elev+.33*halfLight);
      vec3 shoulder=stain*(.85+.22*ao+.35*lip-.25*deep)*(.80+.21*bridge)
              +.36*refl+.21*direct+.78*embedded*fx;
      vec3 foldLight=vec3(.18,.22,.19)*lip*(.13+.66*wave)*(.09+.68*bridge);
      vec3 wrap=albedo*vec3(.177,.19,.172)*(.81+.18*elev);
      outLight=mix(wrap,shoulder+foldLight,.29+.49*arc)*.32+embedded*fx*.82+torch;
    #endif
    #ifdef STRAND
      outLight*=vec3(.43,.53,.49)*(.66+.34*elev)*(1.-.49*smoothstep(59.,99.,length(vWorld-cameraPosition)));
    #endif
    #ifdef THROAT
      vec3 low=vec3(.037,.203,.124)*smoothstep(.088,.81,thin)*(.74+.48*f)*lumen*(.37+1.03*cutis.r);
      // The vault receives reflected light from the opposite lip and a
      // sheen on wet folds. The surface pattern cannot reach the chamber.
      float ridgeWet=sat(dot(N,normalize(vec3(.24,.49,.73))))*.64+.12;
      float ridging=.34+.21*(sin(5.*vNGrain.y+3.*vNGrain.x+4.1*nacreHeight))
                            +.46*nacreHeight+.16*cutis.r;
      float damp=pow(sat(dot(R,normalize(vec3(-.81,.37,.43)))),7.);
      vec3 vaultFill=vec3(.022,.050,.047)*(.23+.77*ridgeWet)*(.27+.83*ridging);
      vec3 wetLight=(vaultFill+.155*refl+vec3(.073,.14,.127)*damp)*(.15+.85*ao);
      outLight=mix(outLight,wetLight+torch,smoothstep(.033,.42,inside));
      outLight+=.45*low;
      outLight*=mix(1.,clamp(1.12-1.39*recess,.33,1.01),lumen);
      outLight*=1.-.19*smoothstep(.37,.94,thin)*lumen;
      outLight+=vec3(.006,.034,.017)*smoothstep(.07,.51,vNSkin.y)*ao;
    #endif
    if(uIsolate>.5){
      vec3 caustics=direct*max(0.,wave-.86)/max(.02,wave);
      outLight=.052*(diffuse+refl+direct)+torch+embedded*fx+caustics*.68+rim+pulse;
    }
    gl_FragColor=vec4(clamp(outLight,0.,24.),opacity);
  }`
  const invisible=new T.MeshBasicMaterial({visible:false})
  actor.root.traverse(o=>{
    if(!o.isMesh)return
    const config=bundle.configure?.(o)||{}
    const membrane=/^C6\.(wings|lowerFins)\.[RL]$/.test(o.name)
    const strand=/^C7\./.test(o.name)
    const shield=/^C6\.(wings.saddle|lowerFins.gularWeb)/.test(o.name)
    const throat=/^C[34]\./.test(o.name)
    const tag=!(config.defines?.NACRE_TISSUE)?'':o.name.startsWith('C5.')?'BODY':membrane?'SHEET':strand?'STRAND':shield?'SADDLE':throat?'THROAT':''
    const key=(config.key??'default')+tag
    if(!cache.has(key)){
      cache.set(key,new T.ShaderMaterial({
        vertexShader:vs,fragmentShader:fs,
        uniforms:{...shared,...bundle.uniforms,...config.uniforms},
        side:config.side??T.DoubleSide,defines:{...(actor.root.name==='A2.diverRig'?{DIVER_SKIN:1}:actor.root.name==='Habitat'?{HABITAT:1}:{}),...config.defines,...(tag?{[tag]:1}:{})},
        ...config.material
      }))
    }
    const lit=cache.get(key)
    list.push({o,lit,clay:o.material,block:config.noShadow?invisible:lights.blocker(o)})
    o.material=lit
  })
}
