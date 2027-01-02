import {T,V,tau,mesh,mat,put,prepareSurface,world} from './common.js'
import {mergeGeometries} from './vendor/BufferGeometryUtils.js'

const {sin,cos,PI}=Math
export const pivot=(...args)=>put(new T.Group(),...args)
export const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const geometries=new Map()
function shared(key,build){
 if(!geometries.has(key))geometries.set(key,build())
 return geometries.get(key)
}

export function metals(){
 const loader=new T.TextureLoader()
 const floor=prepareSurface('damaged_concrete_floor',11,0x68645f)
 const rust=prepareSurface('rusty_metal_02',1.3,0x655f58)
 const stone=floor.material,iron=rust.material
 const pending=[floor.ready,rust.ready]
 const [casting,tooling,oxide,dial,enamel]=['casting','tooling','oxide','dial','normal'].map(name=>{
  const url='assets/boiler-'+name+'.webp'+(name==='dial'?'?v=pressure10n':'')
  let texture
  pending.push(new Promise((resolve,reject)=>{
   texture=loader.load(url,resolve,undefined,reject)
  }))
  return texture
 })
 const ready=Promise.all(pending)
 for(const tex of [casting,tooling,oxide,dial,enamel]){
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
 }
 casting.colorSpace=dial.colorSpace=T.SRGBColorSpace
 dial.anisotropy=8
 function cast(color,metalness,roughness,strength){
  return mat(color,metalness,roughness,{map:casting,metalnessMap:oxide,roughnessMap:oxide,aoMap:oxide,
   normalMap:tooling,normalScale:new T.Vector2(strength,strength)})
 }
 const furnace={value:0},stress={value:0},wave={value:0},veil={value:0}
 const grate={value:new T.Vector3()}
 const wake={value:new T.Vector4()},wakeShape={value:new T.Vector3()}
 const secondWake={value:new T.Vector4()},valveFilm={value:0}
 const returnLight={value:0},spill={value:0},rearTear={value:new T.Vector3()}
 stone.roughness=.69;stone.normalScale.setScalar(1.46)
 iron.normalScale.setScalar(.42)
 const wall=cast(0x524f4b,.49,1.12,.44)
 // Vary the amount of accumulated dirt across wall seams. In the larger
 // panels blend out some of the strong vertical mill marks.
 wall.onBeforeCompile=s=>{
  s.uniforms.stress=stress;s.uniforms.rearTear=rearTear;s.uniforms.returnLight=returnLight;s.uniforms.spill=spill
  s.vertexShader='varying vec3 wallPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 localWall=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     localWall=instanceMatrix*localWall;
    #endif
    wallPoint=(modelMatrix*localWall).xyz;`)
  s.fragmentShader='varying vec3 wallPoint;uniform float returnLight,spill,stress;uniform vec3 rearTear;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 panel=min(vMapUv,1.-vMapUv);
    float seam=smoothstep(0.,.065,min(panel.x,panel.y));
    // Scale, streaks and pits share a metric texture density across panels.
    // Blend down the existing mill marks at a coarse finish before layering.
    vec2 sheetUV=vec2(wallPoint.z+wallPoint.x,wallPoint.y);
    vec2 streakUV=sheetUV*vec2(.475,.417);
    vec3 stain=texture2D(map,streakUV).rgb;
    vec3 rust=texture2D(roughnessMap,streakUV).rgb;
    float ferric=1.-smoothstep(.49,.84,rust.b);
    float stipple=texture2D(roughnessMap,sheetUV*1.44,-.85).g;
    float grit=clamp(stipple*2.94-1.26,.23,1.05);
    float worn=clamp(.76*grit+.24*(stain.r+.21),.28,1.);
    vec3 finish=mix(.404*diffuse,diffuseColor.rgb,.45);
    finish=mix(finish,stain*diffuse,.262);
    finish=mix(finish,vec3(.03,.041,.043),.24*ferric);
    diffuseColor.rgb=finish*(.42+.58*seam)*(.51+.83*worn);
    diffuseColor.rgb*=.61+.39*smoothstep(.14,1.54,wallPoint.y);
    // Enamel and the valve bank eclipse the reflected light on the
    // lower panel. Keep this gradient on the iron as the camera pans.
    if(abs(wallPoint.x+1.43)<.11){
     vec2 bank=(wallPoint.yz-vec2(2.29,5.28))*vec2(1.28,1.34);
     float recess=1.-smoothstep(.18,.96,abs(bank.y+0.04));
     float shade=smoothstep(-1.14,-.57,bank.y)*(1.-smoothstep(.32,.93,bank.y));
     diffuseColor.rgb*=.29+.71*shade;
     float opening=smoothstep(-.66,.38,bank.x)*recess;
     float panelLight=smoothstep(-1.09,-.52,bank.y);
     diffuseColor.rgb*=mix(vec3(.39,.25,.17),vec3(1.),panelLight);
     vec3 wash=vec3(0.1637,0.105,.063)*opening;
     float reflection=exp(-2.0466*abs(bank.y+0.4626))*smoothstep(-.92,-.4859,bank.x)
       *(1.-smoothstep(-.48,.2423,bank.x));
     wash+=vec3(0.7493,0.176,.036)*spill*reflection;
     // The narrow return falls across the web between the gauge stems.
     float band=exp(-6.748*abs(bank.y+0.6794))*
      (1.-smoothstep(-.54,.016,bank.x))*smoothstep(-1.25,-.331,bank.x);
     wash+=vec3(1.,0.31,.046)*spill*0.6508*band;
     // The warm return reaches the lower instrument panel below
     // the handwheels. Dust on the rolled sheet breaks up the light.
     float sill=1.-smoothstep(-.9,.05,bank.x);
     wash+=vec3(1.,.246,.057)*0.29*stress*sill;
     totalEmissiveRadiance+=wash*(.52+.48*seam)*(.332+diffuseColor.r*12.)*
       (.51+.49*grit)*(.88+.25*stain.r);
    }
    // Soft light escaping underneath the door onto the service wall.
    // The heater shadow shields the upper half of this pool.
    vec3 toDoor=(wallPoint-vec3(-2.75,1.08,2.29))*vec3(1.4,.79,.53);
    totalEmissiveRadiance+=vec3(.711,.211,.049)*returnLight*
      exp(-dot(toDoor,toDoor))*(.7+.3*seam);`)
    .replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     vec3 coat=texture2D(normalMap,sheetUV*.62,-.87).xyz*2.-1.;
     // The rolled sheet on the far wall has shallower pits than the
     // unpainted iron at the gauges. Leave streaks in the vertical grain.
     float patina=1.-smoothstep(-3.83,-3.41,wallPoint.z);
     normal=normalize(mix(normal,nonPerturbedNormal,.681*patina));
     coat*=1.-.74*patina;
     normal=normalize(normal+.38*tbn*vec3(coat.xy,0.));`)
    .replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(roughnessFactor+.16*ferric+.094*(grit-.66),.38,.94);`)
   .replace('#include <opaque_fragment>',`
    // Frame members and the vertical return shade the far service bay.
    float bay=1.-smoothstep(-3.91,-3.51,wallPoint.z);
    float lee=smoothstep(1.67,2.736,wallPoint.x+.08*stain.g);
    float uplight=1.-smoothstep(.57,1.77,wallPoint.y);
    float recessShade=smoothstep(2.088,3.714,wallPoint.y);
    // The reverse light path from the rear seam clears the shoulder
     // of the boiler before the overhead layer absorbs the bounce.
     float backlit=rearTear.x*bay;
     // The grate illuminates the standing return beside the gauge bank.
     // The opposite edge remains shaded underneath the channel.
     vec2 upright=(wallPoint.xz-vec2(-2.28,3.421))*vec2(1.8,5.1);
     float web=exp(-dot(upright,upright))*smoothstep(.22,.98,wallPoint.y)*
       (1.-smoothstep(2.8603,2.8603+.931,wallPoint.y));
     outgoingLight+=vec3(1.,0.302,.036)*1.177*spill*web*(.48+.52*worn);
     // The flood through the growing fissure travels up the back wall.
     // The riser casts a penumbra which widens away from the footing.
     vec2 toSeam=(wallPoint.xy-vec2(0.7523,2.3012))/vec2(1.9364,1.6449);
     float hose=abs(wallPoint.x-2.624-.088*(wallPoint.y-2.47));
     float shadow=1.-.66*exp(-hose*hose*26.)*smoothstep(1.41,2.51,wallPoint.y);
     float scatter=bay*(.47+.53*seam)*(.53+.47*worn)*shadow;
     outgoingLight+=vec3(0.4746,0.1149,.016)*stress*scatter*exp(-dot(toSeam,toSeam));
     outgoingLight+=vec3(.025,.022,.019)*bay*smoothstep(1.43,3.93,wallPoint.y)*(.36+.64*worn);
     vec2 offset=(wallPoint.xy-vec2(2.1,4.6766))/vec2(1.288,2.7);
     // Light misses the far side of the riser and the bottom of the service wall.
    float alcove=(1.-smoothstep(-2.73,-2.38,wallPoint.x))*
      (1.-smoothstep(.49,1.47,wallPoint.y))*smoothstep(.12,1.94,wallPoint.z);
    outgoingLight*=1.-.76*alcove;
    outgoingLight*=1.-bay*((.3159*lee+.36*recessShade)*(1.-.6984*min(1.,backlit))+.23*uplight);
     outgoingLight+=vec3(.394,.133,.029)*exp(-dot(offset,offset))*backlit*(.55+.45*seam)*(.58+.42*shadow);
    #include <opaque_fragment>`)
 }
 // A soft footprint at the saddle and corners preserves contact even with
 // only the main directional shadow map. World coordinates are in metres.
 stone.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 floorPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   floorPoint=(modelMatrix*vec4(transformed,1.)).xyz;`)
  s.uniforms.rearTear=rearTear;s.uniforms.furnace=furnace;s.uniforms.wave=wave;s.uniforms.veil=veil;s.uniforms.grate=grate;s.uniforms.stress=stress
  s.uniforms.wake=wake;s.uniforms.wakeShape=wakeShape
  s.uniforms.secondWake=secondWake;s.uniforms.valveFilm=valveFilm
  s.fragmentShader='varying vec3 floorPoint;uniform float furnace,wave,stress,veil;uniform vec3 grate,rearTear;uniform vec4 wake,secondWake;uniform vec3 wakeShape;uniform float valveFilm;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   // Dark, smoother tracks along the base and in the spill below the grate.
   float grit=texture2D(roughnessMap,vRoughnessMapUv*.41).g;
   float tracks=abs(abs(floorPoint.x)-1.34);
   float drip=length((floorPoint.xz-vec2(-.08,2.54))*vec2(1.35,.68));
   float pool=1.-smoothstep(1.,4.5,abs(floorPoint.x));
   float wet=.24+.76*smoothstep(.043,.58,1.-grit+.27*exp(-tracks*4.)+.26*exp(-drip)+.24*pool);
   // Water collects below the forward jet. The runnel spreads away
   // from the outlet, following the low tracks between the stones.
   vec2 underJet=floorPoint.xz-vec2(-.35,3.34);
   float stream=exp(-4.6*underJet.x*underJet.x-1.13*underJet.y*underJet.y);
   float deposit=valveFilm*stream*smoothstep(.13,.73,1.-grit);
   wet=mix(wet,1.,.58*deposit);
   float gritBank=smoothstep(.74,1.63,floorPoint.x)*(1.-smoothstep(1.,2.57,floorPoint.z));
   roughnessFactor=mix(roughnessFactor,.213+.219*gritBank,.87*wet);
   roughnessFactor*=1.-.27*deposit;
   diffuseColor.rgb*=1.-.34*wet;
   diffuseColor.rgb*=1.-.14*deposit;`)
   .replace('#include <opaque_fragment>',`
   vec3 viewDir=normalize(cameraPosition-floorPoint);
   // Tangent-scale ripples break up the reflected image at grazing angles.
   vec3 gritN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
   gritN+=.47*(texture2D(normalMap,floorPoint.xz*.78).xyz*2.-1.);
   // The rear practical is screened by the drum at the saddle and the
   // patch of concrete immediately beneath it.
   float shade=smoothstep(2.32,4.68,floorPoint.x);
   outgoingLight*=1.-.99*min(stress,1.)*(1.-shade)*smoothstep(.0,1.7,2.2-floorPoint.z);
   // A low shard lands in the condensate. The contact stays in world
   // space while the fragment slides on. Only the wet facets tip.
   vec2 slope=gritN.xy*.247;
   if(wake.w>0.||secondWake.w>0.)for(int i=0;i<2;i++){
    vec4 source=i==0?wake:secondWake;
    if(source.w<=0.)continue;
    vec2 radial=floorPoint.xz-source.xy;
    float range=length(radial);
    float phase=(range-source.z)/(i==0?wakeShape.x:wakeShape.z);
    float width=max(1.,fwidth(phase));
    float crest=exp(-phase*phase/width);
    float hollow=exp(-.56*(phase+1.6)*(phase+1.6)/width);
    float trail=exp(-.74*(phase+3.6)*(phase+3.6)/width);
    float response=(crest-hollow*.74+trail*wakeShape.y)*source.w*wet;
    slope+=.19*response*radial/max(range,.001);
   }
   vec3 reflected=reflect(-viewDir,normalize(vec3(slope.x,1.,slope.y)));
   vec3 lobe=grate-floorPoint;
   float glint=max(dot(reflected,normalize(lobe)),0.);
   float fresnel=.04+.96*pow(1.-clamp(viewDir.y,0.,1.),5.);
   float wallT=(floorPoint.z+3.956)/max(.01,-reflected.z);
   vec3 hit=floorPoint+reflected*wallT;
   vec2 wallSpot=(hit.xy-vec2(1.433,1.32))*vec2(.812,.86);
   float falloff=exp(-dot(wallSpot,wallSpot));
   outgoingLight+=vec3(1.,.267,.058)*wet*fresnel*clamp(stress,0.,1.)*
     (.327*falloff+.001)*smoothstep(1.61,3.04,floorPoint.x);
   outgoingLight+=vec3(1.,.36,.079)*furnace*wet*fresnel*
     (2.86*pow(glint,77.)+1.0172*pow(glint,10.))/(1.+dot(lobe,lobe)*.24);
   // A long hot seam near the floor lights the wet slab on the release.
   vec3 flash=vec3(2.21,.73,1.13)-floorPoint;
   // Near the wall the burner casts a wide image of the hatch in
   // the wet tracks. Occlude the reflection behind the saddle.
   vec2 lowImage=(hit.xy-vec2(2.1397,.8567))*vec2(.97,1.35);
   float streak=exp(-dot(lowImage,lowImage))*smoothstep(.95,2.61,floorPoint.x);
   outgoingLight+=vec3(.242,.094,.035)*wet*fresnel*stress*streak;
   // Broad and narrow reflections share a broken wet surface. The
   // tighter return concentrates on facets facing the advancing edge.
   float sheen=clamp(.49+.71*gritN.x-1.35*gritN.y+.26*(grit-.48),.04,.99);
   float roll=max(0.,dot(reflected,normalize(flash)));
   float screened=1.-.1087*rearTear.z*smoothstep(.9,2.5,floorPoint.x);
   outgoingLight+=vec3(1.,.375,.102)*wave*wet*(.06+fresnel)*screened*
     (5.76*pow(roll,5.)+29.7*sheen*pow(roll,57.))/(1.+dot(flash,flash)*.057);
   if(rearTear.y>0.){
    vec3 rear=vec3(1.5,.51,-2.45)-floorPoint;
    float echo=max(0.,dot(reflected,normalize(rear)));
    outgoingLight+=vec3(1.,.488,.163)*wet*rearTear.y*(.06+fresnel)*
      (2.1*pow(echo,9.)+20.466*sheen*pow(echo,64.))/(1.+dot(rear,rear)*.057);
   }
   // The front lobe opens below the grate and reflects towards the camera.
   vec3 front=vec3(-.95,.86,2.65)-floorPoint;
   float flare=max(dot(reflected,normalize(front)),0.)*smoothstep(-1.33,-.54,floorPoint.x);
   outgoingLight+=vec3(1.,.415,.118)*wave*wet*(.19+fresnel)*
     (1.03*pow(flare,6.)+7.65*sheen*pow(flare,42.))/(1.+dot(front,front)*.041);
   float edgeMask=smoothstep(-.84,.21,floorPoint.x);
   outgoingLight*=1.-.64*(1.-edgeMask)*smoothstep(.05,.49,wave);
   vec2 a=abs(floorPoint.xz+vec2(0.,.31))-vec2(1.085,2.32);
   float foot=length(max(a,vec2(0.)));
   float edge=min(min(abs(floorPoint.x+2.766),abs(floorPoint.z+3.956)),min(abs(6.5-floorPoint.x),abs(10.46-floorPoint.z)));
   float pillar=length(floorPoint.xz-vec2(4.651,4.123));
   float panel=length(max(abs(floorPoint.xz-vec2(-1.38,6.132))-vec2(.19,2.),0.));
   float clearance=min(min(foot,edge),min(pillar-.2,panel));
   outgoingLight*=1.-veil*mix(.56,.683,wet);
   outgoingLight*=.16+.53*smoothstep(-.01,.28,clearance)+.31*smoothstep(.06,1.,clearance);
   vec2 slab=floorPoint.xz;
   float sill=length(max(abs(slab-vec2(-1.315,4.865))-vec2(.155,.664),0.));
   float riser=length(slab-vec2(-1.60,2.704))-.175;
   float pier=length(max(abs(slab-vec2(-2.497,2.648))-vec2(.21,.22),0.));
   float pipeBase=length(slab-vec2(3.205,-3.62))-.092;
   float fixture=min(min(sill,riser),min(pier,pipeBase));
   float margin=min(clearance,fixture);
   // The broad band of broken stone gathers in the lee of each foot.
   // Two scales of concrete grain break up the reflected pool even
   // when the camera is almost level with the deck.
   vec2 chip=(texture2D(normalMap,slab*.097,-1.15).rg-.5)*43.;
   vec2 gritFine=gritN.xy*12.+chip;
   float lane=smoothstep(.045,.79,margin+.076*chip.x);
   float sparkle=smoothstep(.11,.91,gritFine.x-.63*gritFine.y);
   float pebble=clamp(.62*gritFine.x+.51*gritFine.y,-.55,.65);
   float occlusion=.19+.51*smoothstep(-.02,.19,fixture)+.30*smoothstep(.03,.9,fixture);
   float spillway=smoothstep(1.29,2.69,slab.x)*(1.-smoothstep(-2.1,1.45,slab.y));
   float shadeBank=1.-.3617*spillway*(1.-veil);
   vec3 returnSky=vec3(.024,.020,.015)*(.17+.82*fresnel)*(.12+.88*lane);
   returnSky+=vec3(.044,.048,.052)*sparkle*(.156+.6*(1.-lane));
   // A finer layer of small facets catches the practicals at low
   // angles. The two scales have independent mill directions.
   vec2 rake=mat2(.855,.519,-.519,.855)*slab;
   vec2 facets=texture2D(normalMap,rake*vec2(.177,.134),-1.36).rg-.5;
   float cuts=clamp(dot(facets,vec2(112.,83.)),-1.61,1.61);
   float exposed=smoothstep(.52,1.61,cuts);
   float drag=smoothstep(-1.29,-.19,cuts);
   float shoulder=1.-smoothstep(.2,1.03,margin);
   float skimming=smoothstep(.47,.906,fresnel);
   // The reflected faces of the low gauge columns eclipse the
   // workshop fill where the slab is highly reflective.
   float bankT=(slab.x+1.192)/max(.01,-reflected.x);
   vec2 bankHit=slab+reflected.xz*bankT;
   float bankShade=(1.-smoothstep(.26,.86,abs(bankHit.y-4.859)))*smoothstep(.05,.72,bankT);
   float edgeSoil=max(shoulder,bankShade);
   // Spilled condensate picks up the light through the lower gap.
   // Dust breaks up the reflected hearth and gathers in the drier strip.
   float fromDoor=smoothstep(2.15,3.12,slab.y)*(1.-smoothstep(3.65,4.67,slab.y));
   float shaftFalloff=exp(-1.86*abs(slab.x-.16));
   returnSky+=vec3(.064,.023,.006)*fromDoor*shaftFalloff*furnace*(.4+.6*exposed);
   returnSky+=vec3(.014,.01,.006)*smoothstep(.52,1.,fresnel)*(1.-bankShade)*lane;
   float granular=(.065+.935*skimming)*(.246+.27*edgeSoil);
   returnSky*=1.-.55*edgeSoil;
   returnSky+=vec3(.073,.081,.086)*exposed*(.31+.69*edgeSoil)*granular;
   // Light escaping around the hinge warms the floor near the
   // service wall. The low smoke shades it during the release.
   vec2 hearthSpill=(slab-vec2(-1.42,2.88))*vec2(.92,.63);
   returnSky+=vec3(.038,.012,.004)*furnace*exp(-dot(hearthSpill,hearthSpill));
   outgoingLight*=1.-.68*bankShade*fresnel;
   outgoingLight*=1.+granular*(.87*exposed-.42*(1.-drag));
   float underDoor=1.-smoothstep(.54,1.32,abs(slab.x+1.31));
   float damp=smoothstep(1.01,1.93,slab.y)*(1.-smoothstep(3.48,5.19,slab.y));
   vec2 warmPatch=(slab-vec2(.07,2.9105))*vec2(2.09,.97);
   returnSky+=vec3(.101,.024,.008)*furnace*exp(-dot(warmPatch,warmPatch));
   // Fine stone catches cold overhead light on both sides of the bearer.
   float ballast=(1.-smoothstep(.12,.73,foot))*smoothstep(-.7,.39,slab.x);
   returnSky+=vec3(.002,.011,.014)*ballast*(.25+.52*exposed+.23*sparkle);
   // Grazing return from the hot manifold across the wet edge at the back.
   vec2 seamGlow=(slab-vec2(2.03,-2.127))*vec2(1.14,.78);
   returnSky+=vec3(.31,.089,.021)*stress*exp(-dot(seamGlow,seamGlow));
   outgoingLight*=1.-.48*underDoor*damp;
   // The first light through the rupture travels along the wet edge.
   // It reaches the jamb before the rolling front hides the slab.
   if(rearTear.x>0.){
    vec2 path=(slab-vec2(2.22,3.18))*vec2(0.7709,0.96);
    float breakup=.47+.27*sparkle+.26*exposed;
    outgoingLight+=vec3(1.,0.3007,.19)*2.21*rearTear.x*exp(-dot(path,path))*
     (.28+.72*fresnel)*breakup*(.39+.61*lane);
   }
   outgoingLight*=shadeBank*occlusion*(.83+.17*lane)*max(.47,1.+pebble*(.84-.49*lane));
   outgoingLight+=returnSky*(.612+.53*wet)*(.65+.35*occlusion)*(1.-.71*veil);
   #include <opaque_fragment>`)
 }
 const bankIron=cast(0x67635f,.78,.83,.21)
 bankIron.onBeforeCompile=s=>{
  s.uniforms.spill=spill;s.uniforms.stress=stress
  s.fragmentShader='uniform float spill,stress;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
   // Broad return from the opposite side of the room on the shoulders
   // of the two tees. The underside of the manifold stays in shadow.
   vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
   float bounce=.006+.85*smoothstep(.15,.96,nWorld.y);
   outgoingLight+=bounce*(vec3(.034,.031,.029)+spill*vec3(.026,.013,.004));
   float edge=smoothstep(0.74,.96,-nWorld.z);
   outgoingLight+=vec3(1.,0.32,.052)*stress*(0.035*edge+0.04*bounce);
   #include <opaque_fragment>`)
 }
 const plate=cast(0x414042,.72,1.03,.105)
 plate.normalMap=enamel
 // The iron beside the open hatch catches grazing light from the first
 // discharge. The later pulse lifts a hotter pool onto the crown.
 const hatchReturn={value:new T.Vector3()}
 plate.onBeforeCompile=s=>{
  s.uniforms.hatchReturn=hatchReturn;s.uniforms.rearTear=rearTear
  s.vertexShader='varying vec3 platePoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vec4 plateVertex=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    plateVertex=instanceMatrix*plateVertex;
   #endif
   platePoint=(modelMatrix*plateVertex).xyz;`)
  s.fragmentShader='varying vec3 platePoint;uniform vec3 hatchReturn,rearTear;\n'+s.fragmentShader
  .replace('#include <map_fragment>',`
   #include <map_fragment>
   // Laid-over scale on the thicker sand casting has no axial mill finish.
   vec3 pock=texture2D(map,vMapUv.yx*vec2(.557,.412)).rgb;
   diffuseColor.rgb=diffuse*mix(vec3(.465),.54*pock+.46*diffuseColor.rgb/max(diffuse,vec3(.0001)),.58);`)
  .replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(.55+.65*(roughnessFactor-.53),.34,.91);`)
  .replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   metalnessFactor=mix(.8,metalnessFactor,.52);`)
  .replace('#include <opaque_fragment>',`
   vec3 q=platePoint-vec3(0.,1.13,2.126);
   float sheet=1.-smoothstep(.03,.15,abs(q.z));
   vec2 shoulder=(q.xy-vec2(-.86,.38))*vec2(2.3,3.4);
   vec2 crown=(q.xy-vec2(-.07,.49))*vec2(2.4,4.6);
   float bounce=hatchReturn.x*exp(-dot(shoulder,shoulder))+
                hatchReturn.y*exp(-dot(crown,crown));
   vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
   float face=smoothstep(.62,.97,nWorld.z);
   float door=(1.-smoothstep(.178,.732,abs(q.x)))*(1.-smoothstep(.35,.88,abs(q.y)));
   // Scattered orange light across the lip, screened above the arch.
   vec2 jamb=q.xy*vec2(1.52,1.38);
   float warmEdge=sheet*exp(-dot(jamb,jamb));
   outgoingLight+=vec3(.005,.002,.001)*hatchReturn.z*warmEdge;
   // The cold plate is screened from the orange pool by the arch.
   outgoingLight*=1.-.92*face*smoothstep(1.8,2.14,platePoint.z)*(.42+.58*door);
   outgoingLight+=vec3(0.007,.0095,.0081)*face*(.58+.42*smoothstep(.3,2.8,platePoint.y));
   outgoingLight+=sheet*bounce*vec3(1.,.24,.038);
   // The escaping front silhouettes the cast-iron brow above the door.
   outgoingLight*=1.-.65*sheet*face*rearTear.x;
   #include <opaque_fragment>`)
 }
 const shell=cast(0x686968,.94,.873,.17)
 // Cylindrical UVs stay on the sheet during failure. Oxide is a dielectric
 // coating, while water running from the upper unions smooths the surface.
 shell.onBeforeCompile=s=>{
  s.uniforms.rearTear=rearTear;s.uniforms.stress=stress
  s.fragmentShader='uniform vec3 rearTear;uniform float stress;\n'+s.fragmentShader
   .replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    float z=vMapUv.x/.59, a=vMapUv.y/1.1;
    float h=sin(a),side=cos(a);
    float mill=texture2D(roughnessMap,vMapUv*vec2(1.73,.52)).g;
    float oxide=1.-smoothstep(.48,.83,texture2D(metalnessMap,vMetalnessMapUv).b);
    float track=min(abs(z-1.54),min(abs(z-.73),abs(z+1.83)));
    float wet=(1.-smoothstep(.03,.4,track+.48*(mill-.6)))*smoothstep(-.8,.35,h);
    float line=exp(-abs(h)*24.)*max(side,0.);
    float bloom=stress*line*smoothstep(1.65-4.55*stress,2.35-4.55*stress,z);
    float band=min(abs(z-.428),abs(z+1.142));
    float joint=min(band,min(abs(z-2.),abs(z+2.59)));
    float grime=exp(-11.*joint)*(.64+.36*mill);
    float soot=1.-smoothstep(-.44,.62,h);
    // Burnished high spots break up the long highlight. Mark the
    // crown-side rain line and let grime collect below the bands.
    float polish=texture2D(roughnessMap,vec2(z*.443,a*1.51)).g;
    float streak=texture2D(map,vec2(z*.314,a*.149)).r;
    float worn=smoothstep(.37,.81,polish+.43*(streak-.52));
    float stain=clamp(.38*oxide+.28*line+.2*mill+.82*grime+.14*(1.-worn),0.,1.);
    metalnessFactor=mix(.93,.07,stain);
    roughnessFactor=clamp(mix(.4927,roughnessFactor,.59)+.21*stain-.209*wet+.088*soot-.038*worn,.28,.89);
    diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.062,.066,.069),.53),vec3(.058,.041,.032),stain);
    diffuseColor.rgb*=(1.-.17*wet-.45*grime)*(1.-0.85*soot);
    totalEmissiveRadiance+=vec3(.23,.038,.006)*bloom*bloom;`)
   .replace('#include <opaque_fragment>',`
    // A broad overhead return moves with the sheet normals during rupture.
    vec3 skyN=inverseTransformDirection(normal,viewMatrix);
    float sky=smoothstep(.4112,.97,skyN.y);
    float mid=smoothstep(0.0575,.72,skyN.y);
    outgoingLight+=vec3(.0565,.0449,.046)*(mid+sky*3.38)*(1.-.47*min(1.,stress))*
      (1.-0.74*grime)*(.68+.4224*polish);
    // The long window reflects along the wet crown. Follow the
    // reflected ray, so the highlight slides as the camera passes.
    vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
    vec3 reflected=reflect(-eye,skyN);
    float high=smoothstep(0.79,.99,reflected.y);
    float glint=smoothstep(0.79,.96,skyN.y);
    outgoingLight+=vec3(1.,.88,.76)*(0.037*high+0.036*glint)
      *(.46+.84*polish)*(1.-.72*grime)*(1.-.77*stress);
    outgoingLight*=1.-.143*stress*soot*(1.-.84*bloom);
    outgoingLight*=1.-.51*min(1.,rearTear.x)*smoothstep(.05,.72,h);
    #include <opaque_fragment>`)
 }
 return {ready,stone,iron,plate,dial,shell,bankIron,rearTear,
  update({t,heat,puff,pulse,crack,strain,fireCentre,gain,variant,blast,wake:impact,secondWake:second,valveFilm:film}){
   wake.value.set(impact.x,impact.z,impact.radius,impact.energy)
   wakeShape.value.set(impact.width,impact.trailing,second.width)
   secondWake.value.set(second.x,second.z,second.radius,second.energy)
   valveFilm.value=film
   spill.value=variant===1?0:gain*ease(.69,2.03,t)*(1-.65*ease(4.2,7.3,t))
   grate.value.copy(fireCentre)
   hatchReturn.value.set(
    .009*heat*ease(3.6,3.94,t)*(1-ease(5.11,7.42,t)),
    .48*heat*ease(7.65,8.24,t)*(1-ease(8.46,9.13,t)),
    heat*(.76+crack+.56*puff)*(1-ease(.012,.109,blast))
   )
   // The deck catches the first discharge directly. The rolling soot
   // screens the return well before the roof stops glowing.
   const screen=ease(.288,.605,blast)*(1-ease(.798,1.104,blast))
   const surge=ease(.009,.054,blast)*(1-ease(.051,.211,blast))
   const hot=variant===1?0:gain
   rearTear.value.set(
    hot*ease(0,.052,blast)*(1-ease(.221,.362,blast)),
    hot*ease(0,.023,blast)*(1-ease(.0603,.109,blast)),
    Math.min(1,hot)*ease(.155,.226,blast)*(1-ease(.322,.446,blast))
   )
   veil.value=variant===1?0:screen*Math.min(gain,1)
   wave.value=variant===1?0:gain*pulse*(1.4993+1.9302*surge)*(1-.979*screen)
   returnLight.value=heat*(.0187+.13*puff+.59*crack+1.453*pulse)
   furnace.value=heat*(.73+.53*puff+2.8*pulse)
   stress.value=heat>0?crack+.18*strain:0
  },
  wall,caseMetal:cast(0x433d37,.74,.84,.35),
  cool:cast(0x625e5b,.77,.89,.29),
  rim:cast(0xd7cfc6,.98,.59,.12),steel:cast(0x908b86,.93,.73,.23),
  bronze:cast(0x826847,.89,.68,.32),graphite:cast(0x292928,.38,1.12,.57),
  black:mat(0x100f10,.16,.83),slag:cast(0x272527,.37,.93,.91)}
}

// Primitive axis for turned components and fasteners is +Z, seats at Z=0.
export function turn(profile,m,x,y,z,p=world,n=48){
 const g=shared('turn'+JSON.stringify([profile,n]),()=>{
  const g=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n)
  const uv=g.attributes.uv
  // Parameterize by distance along the profile so rolled lips retain their grain.
  let d=0
  const v=profile.map(([r,h],i)=>i?d+=Math.hypot(r-profile[i-1][0],h-profile[i-1][1]):0)
  for(let i=0;i<uv.count;i++)uv.setY(i,v[i%v.length]/d)
  return g.rotateX(PI/2)
 })
 return mesh(g,m,x,y,z,p)
}
export function shaft(r,h,m,x,y,z,p=world,n=24){
 const g=shared('shaft'+n,()=>new T.CylinderGeometry(1,1,1,n).rotateX(PI/2))
 const o=mesh(g,m,x,y,z,p);o.scale.set(r,r,h)
 return o
}
export function stem(...args){
 const o=shaft(...args);o.rotation.x=-PI/2;return o
}
export function bead(r,s,m,x,y,z,p=world,n=40){
 const g=shared('bead'+[r,s,n],()=>new T.TorusGeometry(r,s,8,n))
 return mesh(g,m,x,y,z,p)
}
export function bar(w,h,d,m,x,y,z,p=world){
 const o=mesh(shared('box',()=>new T.BoxGeometry()),m,x,y,z,p)
 o.scale.set(w,h,d);return o
}
export function pipe(points,r,m,p=world){
 const path=new T.CurvePath()
 let last=V(...points[0])
 for(let i=1;i<points.length;i++){
  const a=V(...points[i])
  if(i===points.length-1){path.add(new T.LineCurve3(last,a));break}
  const next=V(...points[i+1])
  const b=a.clone().lerp(last,Math.min(.46,2.2*r/last.distanceTo(a)))
  const c=a.clone().lerp(next,Math.min(.46,2.2*r/next.distanceTo(a)))
  path.add(new T.LineCurve3(last,b));path.add(new T.QuadraticBezierCurve3(b,a,c));last=c
 }
 // Concentrate cross-sections on bends, even on long straight runs.
 const points3=path.getPoints(7),positions=[],indices=[],normals=[],uv=[]
 const count=r<.01?8:16
 let side=V(0,0,1),d=0
 for(let i=0;i<points3.length;i++){
  const a=points3[i],b=points3[Math.min(i+1,points3.length-1)],c=points3[Math.max(i-1,0)]
  const tangent=b.clone().sub(a).normalize().add(a.clone().sub(c).normalize()).normalize()
  if(Math.abs(side.dot(tangent))>.995)side=V(1,0,0)
  const normal=V().crossVectors(tangent,side).normalize()
  side.crossVectors(normal,tangent).normalize()
  d+=a.distanceTo(c)
  for(let j=0;j<=count;j++){
   const angle=tau*j/count
   const offset=side.clone().multiplyScalar(cos(angle)).addScaledVector(normal,sin(angle))
   positions.push(...a.clone().addScaledVector(offset,r).toArray())
   normals.push(...offset.toArray());uv.push(j/count,d)
   if(i&&j){
    const k=i*(count+1)+j
    indices.push(k-count-2,k-count-1,k,k-count-2,k,k-1)
   }
  }
 }
 return mesh(geometry(positions,indices,uv,normals),m,0,0,0,p)
}
export function geometry(positions,indices,uv,normals){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices)
 if(normals)geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 else geo.computeVertexNormals()
 return geo
}
export function extrude(shape,h,m,x,y,z,p=world,b=.008){
 return mesh(new T.ExtrudeGeometry(shape,{depth:h,bevelSegments:2,bevelThickness:b,bevelSize:b,curveSegments:32}),m,x,y,z,p)
}
export function rivet(r,m,x,y,z,p=world){
 const o=turn([[1,-.14],[1,.1],[.83,.47],[.49,.68],[.001,.77]],m,x,y,z,p,8)
 o.scale.setScalar(r);return o
}
export function nut(r,m,x,y,z,p=world,n=6){
 const o=turn([[1,-.04],[1,.72],[.89,.84],[.001,.84]],m,x,y,z,p,n)
 // Preserve the flats at the corners of the nut.
 if(!geometries.has('nut'+n)){
  const g=o.geometry.toNonIndexed()
  g.computeVertexNormals()
  geometries.set('nut'+n,g)
 }
 o.geometry=geometries.get('nut'+n)
 o.scale.setScalar(r);return o
}
export function flange(r,h,m,x,y,z,p=world,inner=.62*r){
 // Inner radius is in metres. An inverted annulus hides the connecting pipe.
 if(!(inner>=0&&inner<r))throw new RangeError('Flange bore exceeds its outer radius')
 const q=inner/r
 const o=turn([[q,0],[.94,0],[.99,.05],[1,.14],[1,.86],[.99,.95],[.94,1],[q,1],[q,0]],m,x,y,z,p,36)
 o.scale.set(r,r,h);return o
}
export function wheel(r,m,x,y,z,p=world,n=4){
 const g=pivot(x,y,z,p)
 g.scale.setScalar(r)
 bead(.93,.093,m.steel,0,0,0,g,48)
 bead(.927,.029,m.rim,0,0,.065,g,48)
 turn([[.25,-.33],[.25,-.09],[.205,.04],[.18,.092],[.001,.092]],m.steel,0,0,0,g,20)
 nut(.119,m.caseMetal,0,0,.093,g)
 for(let i=0;i<n;i++){
  const arm=pivot(0,0,0,g);arm.rotation.z=tau*i/n+.26
  const s=new T.Shape()
  s.moveTo(-.08,.145);s.lineTo(-.058,.7);s.lineTo(-.061,.905)
  s.lineTo(.061,.905);s.lineTo(.058,.7);s.lineTo(.08,.145);s.closePath()
  const spoke=extrude(s,.063,m.steel,0,0,-.142,arm,.018)
  spoke.rotation.x=.126
 }
 return g
}

// Keep independently animated subassemblies out of the static geometry bake.
// Repeated meshes share their geometry. The remaining fittings merge by finish.
export function batch(root,bake=false){
 root.updateWorldMatrix(true,true)
 const inv=root.matrixWorld.clone().invert(),byGeometry=new Map(),byFinish=new Map()
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.isInstancedMesh)return
  const key=[o.material.uuid,o.geometry.uuid,o.castShadow].join()
  if(!byGeometry.has(key))byGeometry.set(key,[])
  byGeometry.get(key).push(o)
 })
 for(const list of byGeometry.values()){
  const {geometry,material,castShadow}=list[0]
  // A handful of bolt meshes costs more to submit (twice with a
  // shadow pass) than to store alongside the parent casting. Preserve
  // instances for dense pieces and large repeated assemblies.
  if(bake||list.length<26||list.length*geometry.attributes.position.count<10300){
   const key=material.uuid+castShadow
   if(!byFinish.has(key))byFinish.set(key,[])
   byFinish.get(key).push(...list)
   continue
  }
  const result=new T.InstancedMesh(geometry,material,list.length)
  list.forEach((o,i)=>{result.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.removeFromParent()})
  result.castShadow=castShadow;result.receiveShadow=true;root.add(result)
 }
 for(const list of byFinish.values()){
  if(!bake&&list.length===1)continue
  const geometries=list.map(o=>{
   const g=o.geometry.clone()
   if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
   g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));o.removeFromParent();return g
  })
  const result=mesh(mergeGeometries(geometries),list[0].material,0,0,0,root)
  result.castShadow=list[0].castShadow
 }
}
