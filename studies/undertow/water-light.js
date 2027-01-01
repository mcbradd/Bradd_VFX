// Undertow / water • linear incident light and view-path terms.
// Positions and normals are in the same rebased world as water-fields.js.
// For WebGL2 fragment stages. Caller resolves the first-hit path and display.
export const waterGLSL = /* glsl */ `
uniform sampler2D uSeaFlux,uSeaChop;
uniform highp sampler3D uSeaFlow;
uniform vec3 uSeaSun,uSeaAperture,uSeaSigma;
uniform vec4 uSeaState,uSeaDrift;

vec3 seaTransmission(float path){
  float d=max(0.,path);
  vec3 ext=uSeaSigma*vec3(.55,.65,.70);
  return exp(-d*ext-vec3(.008,.004,.003)*max(0.,d-72.));
}
float seaDensity(vec3 p){
  vec3 coord=vec3(p.x+uSeaState.x,p.y,p.z+uSeaState.y)/vec3(64.,36.,32.);
  return textureLod(uSeaFlow,coord+uSeaDrift.xwy,0.).r;
}
// The open part of the corridor lies between two darker water masses.
// Evaluate along the local viewing segment, with no animated exposure.
float seaClearing(vec3 p){
  float channel=(p.x+uSeaState.x-43.)*.09817477;
  return smoothstep(-.58,.89,cos(channel)+.28*(seaDensity(p)-.5));
}
float seaCaustic(vec3 worldPosition){
  float d=max(0.,uSeaAperture.y-worldPosition.y);
  vec2 uv=(worldPosition.xz+d*uSeaSun.xz/uSeaSun.y+uSeaState.xy)*(1./32.)+uSeaDrift.xy;
  vec2 q=vec2(texture(uSeaChop,vec2(2.*uv.y,-uv.x)+uSeaDrift.wz).b,
              texture(uSeaChop,vec2(uv.x,2.*uv.y)+vec2(-uSeaDrift.z,uSeaDrift.w)).b);
  vec2 s=uv+(q-.5)*vec2(.042,.035);
  float curl=seaDensity(worldPosition)-.5;
  vec2 c=texture(uSeaFlux,s+vec2(.047,-.053)*curl).ba;
  float e=16.*mix(c.x*c.x,c.y*c.y,smoothstep(18.,31.,d));
  return mix(1.,e,1.-.66*smoothstep(30.,68.,d));
}
// Four depth planes approximate a softly focused column; each is integrated
// only until the first receiver. Decouple the tilt of the fan from the lens.
float seaShaft(vec3 p,vec2 axis){
  float d=max(0.,uSeaAperture.y-p.y);
  vec2 offset=p.xz+d*uSeaSun.xz/uSeaSun.y-uSeaAperture.xz;
  vec2 q=vec2(dot(offset,axis),dot(offset,vec2(-axis.y,axis.x)));
  q/=1.+vec2(.013,.008)*d;
  float r=seaDensity(p)-.5;
  vec2 uv=(q+vec2(uSeaAperture.x+uSeaState.x,uSeaAperture.z+uSeaState.y))/vec2(32.,128.)
      +uSeaDrift.xy+vec2(.032,-.022)*r;
  vec2 slope=textureLod(uSeaFlux,uv,1.08+.021*d).rg-.5;
  float line=slope.x+.29*slope.y;
  float split=textureLod(uSeaChop,uv*vec2(.5,.66)+.32*uSeaDrift.xy,2.).g;
  float lane=exp(-(37.+268.*split)*line*line)*(.18+1.21*smoothstep(.22,.72,split+.22*r));
  vec2 envelope=q/vec2(21.,26.);
  return (.038+.962*lane)*exp(-.5*dot(envelope,envelope)-.074*d)*(1.+r*.69);
}
// The depth pass supplies actual occluders. Surface samplers and tests
// can still use this medium without shadow textures.
#ifdef VOLUME_SHADOWS
float throughSea(vec3 point);
#endif
vec3 seaScatter(vec3 origin,vec3 unitRay,float path){
  float d=clamp(path,0.,185.);
  vec3 nearPoint=origin+unitRay*min(13.,d*.5);
  float openWater=seaClearing(nearPoint);
  float upper=clamp(.49+1.68*unitRay.y+.012*origin.y,0.,1.);
  float base=1.-exp(-.016*d);
  vec3 deep=mix(vec3(.00035,.00758,.0088),vec3(.0011,.034,.043),upper*upper);
  vec3 ambient=deep*base+openWater*vec3(.013,.047,.041)*smoothstep(6.,119.,d)*(.42+.96*upper);
  vec2 axis=normalize(vec2(-uSeaAperture.z,uSeaAperture.x));
  float mid=dot(uSeaAperture-origin,unitRay);
  float reach=clamp(mid-18.,16.,164.);
  float total=0.;
  for(int i=0;i<4;i++){
    float start=reach-33.+float(i)*17.;
    float endT=max(0.,start+17.);start=max(0.,start);
    float cover=max(0.,min(d,endT)-start)/17.;
    float t=max(0.,start+8.5*cover);
    vec3 q=origin+unitRay*t;
    #ifdef VOLUME_SHADOWS
      float transmit=throughSea(q);
      total+=cover*seaShaft(q,axis)*transmit;
    #else
      total+=cover*seaShaft(q,axis);
    #endif
  }
  total*=.25*smoothstep(0.,42.,mid);
  #ifdef VOLUME_SHADOWS
    total*=mix(.48,1.03,smoothstep(-.27,.04,unitRay.y));
  #endif
  float lower=smoothstep(.04,.24,-unitRay.y)*smoothstep(.38,.55,abs(dot(unitRay.xz,axis)));
  total*=1.-.74*lower;
  // Late in the track the moving eye passes the outer edge of a kelp
  // stand. A broad cloud of fine suspended matter lies in the backlight.
  float clearingX=cos(.09817477*(origin.x+uSeaState.x-61.));
  float edgeFog=smoothstep(.47,1.,clearingX);
  float diffuseWindow=exp(-3.52*pow(abs(dot(unitRay.xz,axis)),2.));
  float buildup=smoothstep(16.,110.,d);
  vec3 deepP=origin+unitRay*min(46.,d*.58);
  float vapor=seaDensity(deepP);
  float softCloud=(.60+.99*vapor)*(.26+1.5*upper*upper)*diffuseWindow;
  ambient+=vec3(.026,.048,.034)*buildup*edgeFog*softCloud;
  ambient+=vec3(.010,.013,.009)*buildup*openWater*softCloud;
  float glow=exp(-.0115*max(0.,reach-102.))*(1.-.69*smoothstep(.16,.32,unitRay.y));
  float belt=smoothstep(.36,.9,upper);
  ambient+=vec3(.28,.3,.3)*openWater*exp(-.5*pow(abs(dot(unitRay.xz,axis))*9.4,2.))*smoothstep(68.,120.,d)*belt*max(0.,2.*unitRay.y)*smoothstep(0.,65.,mid);
  float rift=1.08+edgeFog*.67+.33*openWater;
  vec3 beamColor=mix(vec3(.131,.695,.711),vec3(.49,.725,.666),max(openWater,.87*edgeFog));
  return ambient*vec3(.16,.26,.39)+beamColor*vec3(.42,.54,.72)*total*glow*rift;
}
// A broken overcast reflection and the refracted window share slope data.
// Radiance is emitted here; path attenuation and scattering happen in post.
vec3 seaSky(vec3 point,vec3 viewDirectionFromCamera,vec3 surfaceNormal){
  vec2 p=point.xz+uSeaState.xy;
  vec2 uv=p/32.+uSeaDrift.xy;
  float field=seaDensity(point)-.5;
  vec2 slope=texture(uSeaFlux,uv+field*vec2(.086,-.093)).rg-.5;
  vec2 ripple=texture(uSeaChop,uv+uSeaDrift.zw+slope*.062).rg-.5;
  vec2 crossWave=texture(uSeaChop,vec2(uv.x+1.41*uv.y,.5*uv.x-1.23*uv.y)+uSeaDrift.wx).gr-.5;
  vec2 delta=.76*slope+.37*ripple+.18*crossWave;
  vec3 n=normalize(surfaceNormal+vec3(delta.x,0.,delta.y));
  vec3 v=normalize(viewDirectionFromCamera);
  float grazing=clamp(-dot(v,n),0.,1.);
  vec2 basis=normalize(vec2(-uSeaAperture.z,uSeaAperture.x));
  vec2 a=point.xz-uSeaAperture.xz;
  vec2 q=vec2(dot(a,basis),dot(a,vec2(-basis.y,basis.x)));
  vec2 local=q+delta*vec2(20.,31.)+field*vec2(5.,8.);
  vec2 core=local/vec2(7.2,17.4);
  vec2 halo=q/vec2(23.,24.);
  // Reflection features follow both the local capillary normals and long swell.
  float airmass=smoothstep(.2,.85,v.y);
  float roll=dot(n.xz,basis)*.46+delta.y*.37+field*.14;
  float facet=mix(grazing-v.y,roll,airmass);
  vec2 uv2=(uv+vec2(2.*uSeaDrift.z,uSeaDrift.w))*.5;
  vec2 chop=texture(uSeaChop,uv2+slope*.071+ripple*.015).rg-.5;
  facet+=dot(chop,vec2(.19,-.31))+.22*(ripple.x-crossWave.y);
  float silver=smoothstep(.073,.181,facet);
  float glint=smoothstep(-.04,.14,facet);
  core.x+=.21;
  float hot=exp(-.5*dot(core,core));
  hot=mix(hot,exp(-.5*dot(q/vec2(7.8,21.),q/vec2(7.8,21.))),.50);
  float haze=exp(-.5*dot(halo,halo));
  float shimmer=exp(-910.*(facet-.042)*(facet-.042));
  float clear=seaClearing(cameraPosition+v*13.);
  vec3 water=vec3(.043,.132,.16)*(.78+.81*field+.58*grazing);
  vec3 white=vec3(5.5,2.86,2.76)*(.04*glint+.89*silver+.099*shimmer);
  vec3 high=vec3(5.68,2.78,2.24)*hot*(.25+.97*glint)+vec3(.59,.26,.25)*haze;
  high*=1.05-.21*clear;
  float pool=exp(-.5*dot(q/vec2(14.,24.),q/vec2(14.,24.)));
  high+=vec3(4.0,1.69,1.48)*pool*smoothstep(0.,26.,-q.y);
  // The broad glow through deeper water loses contrast at the steeper angles.
  vec3 scatter=vec3(.022,.068,.091)+.07*silver;
  water=mix(water,scatter,airmass);
  white*=mix(1.,.36,airmass);
  high*=mix(1.,.36,airmass);
  vec2 focus=(q+vec2(1.3,0.))/vec2(5.7,17.);
  float hotspot=exp(-.5*dot(focus,focus));
  high+=vec3(2.11,1.12,.99)*hotspot*(1.-.68*clear)*(1.-.8*airmass);
  float edge=1.-smoothstep(138.+39.*field,186.+44.*field,distance(cameraPosition,point));
  return (water*.24+white*(.22+.04*haze)*(1.-.17*clear)+high*.38)*vec3(.72,.94,1.22)*edge;
}
`
