import * as shared from './common.js'
import {T,V,shader} from './common.js'
import {vesselInverse,frontVent,flue,seamHeight} from './boiler-motion.js?v=pressure10n'
import {cinders} from './boiler-cinders.js?v=pressure10n'

// Ray distances, not view z. Each layer is premultiplied linear radiance plus
// its opacity moment, so soft vapor and bright flame can carry focus depth.
// Compile the roof with steam on float-capable hardware. During a
// rupture, its radiance and first moment feed the shorter release shader.
const raymarch = (roof=false,composite=false) => `
precision highp sampler3D;
varying vec2 st;
uniform sampler3D flow;
uniform sampler2D surface;${roof?'\nuniform bool roofOnly;':''}
#ifdef RELEASE
 uniform sampler2D previousLayer,previousDepth;
#endif
uniform mat4 lens,eye,vesselInverse;
uniform vec3 controls,frontVent,flue;
uniform float seamHeight;
uniform vec2 planes;
uniform float t,age,quality;
uniform vec4 drive; // low band, hiss, seam opening, flash
uniform vec3 floorReturn;
uniform float valveReturn;
vec3 ro,rd,localRo,localRd;
float farT,jitter;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
vec4 eddy(vec3 p){return 2.*textureLod(flow,p,0.)-1.;}
vec2 segment(vec3 lo,vec3 hi){
 vec3 u=(lo-ro)/rd, v=(hi-ro)/rd;
 vec3 a=min(u,v), b=max(u,v);
 return vec2(max(.001,max(a.x,max(a.y,a.z))),min(farT,min(b.x,min(b.y,b.z))));
}
struct Layer {vec4 light; float moment;};
Layer emptyLayer(){return Layer(vec4(0.),0.);}
void sampleGas(inout Layer gas,vec3 radiance,float extinction,float dist){
 float w=(1.-gas.light.a)*(1.-exp(-max(extinction,0.)));
 gas.light+=w*vec4(radiance,1.);
 gas.moment+=w*dist;
}
void merge(inout Layer a,Layer b){
 if(b.light.a<.00001)return;
 // Cross-fade the two valid over operations where centres overlap.
 // Both orders have identical transmittance. The transition spans less
 // than a roll radius to avoid a moving seam in the illuminated smoke.
 float separation=a.moment*b.light.a-b.moment*a.light.a;
 float width=max(.000001,.61*a.light.a*b.light.a);
 float order=smoothstep(-width,width,separation);
 float wa=1.-b.light.a*order;
 float wb=1.-a.light.a*(1.-order);
 a.moment=a.moment*wa+b.moment*wb;
 a.light=a.light*wa+b.light*wb;
}

// Scattering relative to an isotropic medium. Both vectors point away
// from the camera toward the light in the forward scattering case.
float phaseHG(float mu,float g){
 float a=1.+g*g-2.*g*mu;
 return (1.-g*g)/(a*sqrt(a));
}
// Dry vapor just beyond the seat, condensation along the mixing layer,
// rolling entrainment downstream. Advect the closure as well as the onset.
Layer jet(bool upper){
 Layer gas=emptyLayer();
 float on=upper?4.04:1.53;
 float off=upper?7.465:7.244;
 if(controls.x==0.||t<on||t>off+.81)return gas;
 vec3 origin=upper?vec3(-.455,3.49,1.05):frontVent;
 vec2 s=upper?segment(origin-vec3(.99,0.,.98),origin+vec3(.99,3.1,1.)):
              segment(origin-vec3(2.22,1.15,0.),origin+vec3(1.42,1.35,4.19));
 if(s.y<=s.x)return gas;
 float opening=1.-smoothstep(2.36,3.72,t);
 float early=1.-smoothstep(3.54,5.28,t);
 float kick=smoothstep(3.91,4.63,t);
 float ease=smoothstep(5.81,6.67,t);
 float returnAir=smoothstep(5.19,7.64,t);
 float reach=upper?2.75:2.125+.301*(1.-smoothstep(3.57,4.8,t))-.046*returnAir;
 vec3 start=ro-origin;
 float axis=upper?start.y:start.z,slope=upper?rd.y:rd.z;
 float entry=axis+s.x*slope,exitZ=axis+s.y*slope;
 if(max(entry,exitZ)<=0.||min(entry,exitZ)>=reach+(upper?.08:0.))return gas;
 // March only the chord between the mouth and the dissipating head.
 if(abs(slope)>.0001){
  vec2 ends=(vec2(0.,reach+(upper?.08:0.))-axis)/slope;
  s=vec2(max(s.x,min(ends.x,ends.y)),min(s.y,max(ends.x,ends.y)));
 }
 // If the whole chord lies beyond either edge of the spreading
 // cone, reject it before the march. Bound the stagger and use the
 // maximum possible width during shutoff. Leave sample spacing intact.
 vec3 a=start+rd*s.x,b=start+rd*s.y;
 float zMax=min(reach,max(entry,exitZ)),zMin=max(0.,min(entry,exitZ)-(upper?.08:0.));
 if(t-on<=zMin*(.042+.02*zMin))return gas;
 float span=upper?.021+zMax*(.09+.022*zMax):.05+zMax*(.107+.006*zMax);
 span*=3.5;
 float drift=upper?.11+.009*zMax:.024+zMax*(.052*zMax+.155*opening);
 if(min(a.x,b.x)>span+drift||max(a.x,b.x)<-span-drift)return gas;
 vec2 crossPlane=upper?vec2(a.z,b.z):vec2(a.y,b.y);
 float bend=upper?.124:.059+.284*zMax;
 if(min(crossPlane.x,crossPlane.y)>span+bend||max(crossPlane.x,crossPlane.y)<-span-bend)return gas;
 float stepSize=(s.y-s.x)/mix(27.,41.,quality);
 float forward=phaseHG(dot(rd,normalize(vec3(-.39,.69,-.61))),.38);
 for(int i=0;i<41;i++){
  float dist=s.x+stepSize*(float(i)+jitter);
  if(dist>=s.y)break;
  vec3 p=ro+dist*rd-origin;
  if(upper)p=p.xzy;
  bool high=upper&&p.x>0.;
  float d=p.z-(high?.08:0.);
  if(d<=0.||d>=reach)continue;
  float u=d/reach;
  float front=t-d*(.042+.02*d);
  float end=off-(upper&&!high?.123:0.);
  float shut=smoothstep(end,end+(upper?.451:.539),front);
  float valve=smoothstep(on,on+.185,front)*(1.-shut);
  if(valve<=0.)continue;
  // Humid air entrained around the fast stream coasts past the
  // pressure drop. Its velocity falls with distance from the bore.
  float r;
  if(upper){
   p.x=abs(p.x)-(.11+.009*d);
   p.y-=.124*u*u;
   r=.021+.09*d+.022*d*d;
  }else{
   p.x+=.052*d*d+.155*opening*d-.024*smoothstep(.02,.55,d);
   float lift=.048+.019*early+.043*kick-.003*ease;
   p.y-=d*(lift-.024*d-.011*opening-.075*returnAir+.07*shut
        +smoothstep(.49,.96,u)*(.034+.059*kick+.031*ease))
        +.059*smoothstep(.0,.51,d)*kick*(1.-smoothstep(.75,1.53,d));
   r=.016+d*(.078-.031*early-.011*opening+.029*ease+.006*d);
   r+=.034*kick*smoothstep(.025,.366,d)*(1.-smoothstep(.41,1.23,d));
  }
  r*=1.+.25*shut;
  if(dot(p.xy,p.xy)>sq(2.8*r))continue;
  float travel=d*(.213+.036*d);
  vec3 advect=vec3(p.xy*.97,travel-t*.83);
  vec4 n=eddy(advect);
  vec4 f=eddy(advect*2.69+.187*n.xyz+vec3(0.,0.,.263*t));
  vec4 g=eddy(advect*6.09+f.xyz*.18);
  float shear=.103+(upper?.438:.616)*u+.35*shut;
  vec2 w=p.xy/r+(n.xy+.41*f.xy+.14*g.xy)*shear;
  float wet=smoothstep(.024,.174,d+.013*n.a);
  float edge=dot(w,w)-(.58*n.a+.291*f.a+.131*g.a)*(.38+shear);
  float tail=smoothstep(.17,.8,u);
  float core=smoothstep(-.42,1.08,1.06-edge);
  float veil=exp(-1.19*max(0.,edge))*(.723+.531*n.a+.27*f.a);
  float density=mix(core,veil,.38+.36*tail);
  // The slower entrained edge rolls up over the leeward shoulder.
  if(!upper&&u>.32){
   vec2 billow=w-vec2(.102,.337+.9*tail);
   billow+=.696*vec2(f.y,-n.y);
   float cap=exp(-.81*dot(billow,billow))*smoothstep(.32,.77,u);
   density+=cap*(.196+.167*ease)*sat(.641+.93*n.a+.481*f.a);
  }
  density*=wet*valve*(.81+.28*drive.y)*(1.-smoothstep(.674,1.,u));
  if(upper)density*=mix(18.7,2.13,sqrt(u));
  else density*=mix(16.72,6.04,u)*(1.-.316*returnAir*tail);
  if(density<=0.)continue;
  float lit=exp(-.47*sat(1.-w.y)*core);
  float scatter=(.53+.26*forward)*(.685+.366*lit+.236*n.a+.117*g.a);
  vec3 light=mix(vec3(.377,.352,.388),vec3(.415,.336,.296),.16+.495*u)*scatter;
  // Warm light returning from the wet stone below the forward jet
  // catches its underside. The bright core screens the upper lip.
  if(!upper&&valveReturn>0.){
   float underside=smoothstep(-.42,.85,-w.y)*smoothstep(.04,.34,u);
   float transmission=exp(-.74*core-.42*u);
   light+=vec3(1.,.37,.094)*valveReturn*underside*transmission;
  }
  sampleGas(gas,light*(upper?1.04:.818+.211*u-.037*early-.073*tail),density*stepSize*controls.x,dist);
 }
 return gas;
}

// Temperature proxy in linear light. Dim red at the edge, amber flame
// sheets, and a very small white-hot region near the fuel.
vec3 emission(float energy){
 float e=sat(energy);
 vec3 chroma=mix(vec3(1.,.058,.004),vec3(1.,.291,.048),smoothstep(.13,.69,e));
 chroma=mix(chroma,vec3(1.,.58,.218),smoothstep(.62,1.,e));
 return chroma*(.12+21.*e*e*e*e);
}

// Inside the box the flame rises through the grate. The rolling orange
// exhaust has forward momentum and a separate, delayed buoyancy term.
Layer hearth(){
 Layer gas=emptyLayer();
 // Exclude the long empty volume while there is no outward pressure.
 float run=smoothstep(3.79,3.94,t)*(1.-smoothstep(9.84,10.17,t));
 // The first pressure surge develops a long, cooler tail. The second
 // bends up earlier as it encounters the already rising exhaust.
 float early=1.-smoothstep(4.44,5.13,t);
 float later=smoothstep(6.86,7.65,t);
 // The opening discharge is directed upward before the jet loses
 // pressure. The second ejection carries more entrained, cooler smoke.
 float launch=1.-smoothstep(4.58,6.27,t);
 float returnFlow=smoothstep(7.46,7.99,t)*(1.-smoothstep(8.72,9.36,t));
 // The late exhaust rolls back across the sill as the upper jet stalls.
 float downdraft=smoothstep(10.25,12.68,t);
 float recirculation=smoothstep(10.22,12.92,t);
 // The hot liner keeps a thin updraft against the hinge-side lip,
 // separate from the horizontal pressure pulse entraining colder air.
 float bed=smoothstep(2.54,2.99,t)*(1.-smoothstep(9.18,9.74,t));
 float pilot=1.-smoothstep(3.59,4.06,t);
 float hood=bed*smoothstep(2.82,3.08,t)*(1.-.84*smoothstep(4.73,5.64,t))*(1.-.82*smoothstep(6.07,6.93,t));
 hood+=.786*smoothstep(7.26,7.73,t)*(1.-smoothstep(7.79,8.21,t));
 vec2 s=segment(vec3(-.87-.32*run,.17,1.29),vec3(.87+.32*run,2.84,4.07+1.79*run));
 if(controls.y==0.||s.y<=s.x)return gas;
 float ds=max((s.y-s.x)/mix(45.,68.,quality),mix(.061,.043,quality));
 for(int i=0;i<68;i++){
  float dist=s.x+ds*(float(i)+jitter);
  if(dist>=s.y||gas.light.a>.993)break;
  vec3 world=ro+rd*dist;
  vec3 p=mix(localRo+dist*localRd,world,smoothstep(2.49,3.27,world.z));
  p.y=1.11+(p.y-1.11)/mix(.85,1.,smoothstep(2.34,2.91,p.z));
  float z=p.z-2.34;
  if(z<.13&&p.y<1.46&&abs(p.x)<.49&&p.y>.77){
   float h=(p.y-.78)*1.47;
   vec3 q=p*vec3(1.7,.81,1.3)-vec3(0.,1.73*t,t*.21);
   vec4 n=eddy(q);
   vec4 f=eddy(q*2.6+.23*n.xyz);
   float strand=sin(32.*p.x+9.*p.z+2.7*n.x+1.2*sin(8.1*t));
   float tongue=.7946-h*.8022+.91*n.a+.42*f.a+.15*strand-2.4*p.x*p.x;
   float flame=smoothstep(.04,.19,h)*smoothstep(-.14,.23,tongue)*
      (1.-smoothstep(-.39,.16,z))*(1.-smoothstep(.31,.405,abs(p.x)));
   // The arched iron lintel is solid. Die out inside its profile.
   flame*=1.-smoothstep(1.368-.39*p.x*p.x,1.45-.39*p.x*p.x,p.y);
   float core=.603+.1829*tongue+.0425*downdraft+.084*drive.x+.027*f.y;
   // Keep glowing faces visible below the hottest interior sheet.
   float heat=bed*smoothstep(.933,1.121,p.y+.038*f.x);
   core+=heat*(.013+.331*smoothstep(.062,.136,p.x));
   flame*=1.-.975*bed*(1.-smoothstep(.97,1.063,p.y));
   vec3 color=mix(vec3(1.,1.11,.6529),vec3(.927,.661,.331),returnFlow);
   color+=bed*vec3(.986,-.195,.048);
   sampleGas(gas,emission(core)*color*controls.y,(3.72+7.0805*downdraft)*ds*flame*controls.y,dist);
  }
  if(z<0.||t<2.82)continue;
  if(hood>0.&&z<.714&&p.x<.17&&p.y>1.02&&p.y<2.07){
   vec3 w=vec3(p.x+.042+.135*z+.125*pilot,p.y-1.326-.135*pilot,z-.213-.162*(p.y-1.27))*vec3(7.15,3.43,6.24);
   if(dot(w,w)<4.77){
    vec4 gust=eddy(.181*w-vec3(0.,.84,.241)*t);
    w+=.239*gust.xyz;
    float mist=exp(-1.24*dot(w,w))*(.79+.54*gust.a);
    vec3 shine=vec3(3.781,1.102,.213)*exp(-1.84*max(0.,p.y-1.223));
    sampleGas(gas,shine,mist*ds*controls.y*hood*2.59,dist);
   }
  }
  // Outside the return eddy the radius is at most 0.123 + 0.0863z.
  // Skip empty chords before evaluating the pressure and shear terms.
  if(recirculation==0.&&(z>3.04||abs(p.x)>.28+.20*z))continue;
  // The leading parcel decelerates as it mixes with the cool return.
  float u=z/4.12, pulse=t-z*(.061+.021*z+(.045*z-.054)*early+.017*later);
  float first=smoothstep(3.841,4.022,pulse)*(1.-smoothstep(6.65,7.04,pulse));
  float second=smoothstep(7.648,7.984,pulse)*(1.-smoothstep(9.037,9.42,pulse));
  float push=first+second;
  // Without thrust the buoyant body is zero past sqrt(2.74/3.46)
  // metres. Keep the separate eddy by the sill during the late return.
  if(push==0.&&z>.9&&(recirculation==0.||z>=1.35||p.y>=1.824))continue;
  // Old exhaust coasts clear while the new hot column turns upward.
  // Blending their densities avoids bending the entire jet at once.
  float r=.112+.0863*z+.011*drive.x;
  r*=1.-.213*early+.043*early*smoothstep(1.15,2.12,z);
  float drift=.016*sin(z*3.-t*6.)*z;
  float jetY=p.y-1.0749-.024*z*z+(.101-.018*early+.022*later-.1325*launch)*z+(.72-.56*early)*drift
    -(.096+.058*early+.016*later)*smoothstep(.0,.49,z);
  jetY+=.049*second+.018*first*(1.-early)*(1.-smoothstep(.71,1.47,z));
  jetY+=early*(.04*smoothstep(.22,.77,z)-.039*smoothstep(1.04,1.64,z)+.021*smoothstep(1.73,2.18,z));
  float upY=p.y-1.157-.956*z*z+drift;
  float rise=1.-smoothstep(.24,.78,push);
  float y=mix(jetY,upY,rise*(1.-smoothstep(.29,.84,z)));
  if(recirculation>0.&&z<1.35&&p.y<1.824){
   vec3 w=vec3(p.x-0.0251,p.y-1.0238,z-.363)*vec3(1.6879,2.251,2.57);
   vec4 gust=eddy(.23*w-vec3(.0,-.39,.28)*t);
   w+=.297*gust.xyz;
   float fume=sat(1.252-dot(w,w)+.641*gust.a);
   vec3 scatter=vec3(2.7436,0.7201,.187)*(.62+gust.a*.48)*(.48+.46*p.y);
   sampleGas(gas,scatter,fume*ds*controls.y*recirculation*1.97,dist);
  }
  if(push==0.&&z>.9)continue;
  if(abs(p.x)>r*2.25||min(abs(jetY),abs(upY))>r*2.65)continue;
  vec3 q=vec3(p.x*.59,y*.58,z*(.24+.045*z)-t*1.18);
  // Roll the leading shear layer back toward the grate as momentum drops.
  float turn=.38*sin(5.5*z-t*8.4)*u+.27*rise;
  q.yz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*vec2(q.y,.31*z)+vec2(-.19*t,q.z-.31*z);
  vec4 n=eddy(q);
  vec4 f=eddy(q*2.81+.21*n.xyz+vec3(0.,.37*t,0.));
  float grit=eddy(q*6.4+.23*f.xyz).a;
  vec2 offset=(.17+.33*u)*n.xy+.169*f.xy;
  vec2 v=vec2(p.x-.055*smoothstep(.0,.59,z),jetY)/r+offset;
  vec2 vUp=vec2(p.x,upY)/(r+.09*z)+offset;
  // Roll the mixing layer with the accelerating leading edge.
  v.y+=early*(.081*n.a-.092*f.a)*smoothstep(.5,1.52,z);
  float dsq=dot(v,v);
  float curl=1.18+.69*n.a+.39*f.a+.17*grit;
  float body=push*smoothstep(-.31,.96,curl-dsq)
    +(1.-push)*smoothstep(-.31,.96,curl-dot(vUp,vUp)-3.46*z*z);
  dsq=min(dsq,dot(vUp,vUp)+.74*z*z);
  // Keep the buoyant curtain over the sill during the weaker surge.
  float lift=smoothstep(.075,.29,z)*(1.-smoothstep(.33,.76,z));
  body+=second*.284*lift*smoothstep(-.28,.97,curl-dot(vUp,vUp));
  float density=body*(1.-smoothstep(.156-.014*early,.696+.02*early-.151*second,u))*(4.31-1.63*u);
  float plume=smoothstep(2.82,3.18,t)*mix(.342,1.179,push)*(1.-.2078*second);
  // Once the blowback subsides the throat draws in cold air.
  plume*=1.-.085*downdraft;
  plume*=mix(.54,1.,smoothstep(3.787,4.035,pulse));
  plume*=1.-.94*smoothstep(6.78,7.17,pulse)*(1.-smoothstep(7.57,7.87,pulse));
  if(density<=0.||plume<=0.)continue;
  float hot=exp(-z*(1.465+.576*second+.4462*rise))*sat(.98-.23*dsq+.21*n.a+.098*f.a);
  float shade=exp(-.73*body*(1.-.52*sat(v.y+.43)));
  vec3 smoke=vec3(.2068,.116,.103)*(.56+shade);
  vec3 light=vec3(4.5911,2.1712,.555)*hot*(.46+.75*shade+.21*grit);
  light+=emission(hot+.13*f.a)*(.12+.055*push);
  light+=vec3(1.29,.47,.127)*push*exp(-1.24*dsq-1.97*z);
  // The radiant throat heats the shoulder. Entrained soot reflects
  // cooler light further along the stream.
  light*=1.+first*(vec3(.913,-.249,-.041)*(1.-smoothstep(.58,1.79,z))+vec3(.044,.155,.407)*smoothstep(.58,1.87,z));
  plume*=1.-.572*first*(1.-smoothstep(.21,.865,z));
  plume*=1.+early*.116*smoothstep(1.01,1.92,z);
  plume*=1.-.448*early*(1.-smoothstep(3.88,4.131,t));
  plume*=1.-.183*first*(1.-early)*smoothstep(.34,1.4,z);
  plume*=1.-.79*bed*rise*(1.-pilot)*(1.-returnFlow)*(1.-push);
  smoke+=first*smoothstep(1.35,2.07,z)*vec3(.061,.036,.059)*(1.-early*.781);
  light*=1.-second*vec3(.043,.273,.079);
  sampleGas(gas,smoke+light*mix(vec3(1.),vec3(.708,.539,.324),second),density*ds*controls.y*plume,dist);
 }
 return gas;
}


// The fast twin vents merge overhead. Share the retarded valve and
// crown bleed envelopes with the wet volume so seeking reproduces each roll.
float reliefFlow(float height){
 return smoothstep(7.48,9.52,t)*(1.-smoothstep(9.1,10.7,t-.27*height));
}
vec2 reliefAxis(float height){return vec2(-.11*height,.73);}
const vec2 rearAxis=vec2(.31,-1.88);

// Backtrace a rising jet into an outward sheet and a descending lip.
// xy carries the lateral displacement, z the lift and w the clear core.
vec4 impact(vec2 delta,float roof,float power,float phase){
 if(power<=0.)return vec4(0.);
 float radius=length(delta);
 float wave=phase-5.6*radius-2.1*roof;
 float ring=exp(-sq((radius-.79-.12*sin(wave))*2.3));
 float core=exp(-3.4*dot(delta,delta));
 float roll=ring*(.68+.32*cos(wave));
 vec2 sweep=delta*(core*1.9+roll*(.63-.68*roof))
           +vec2(-delta.y,delta.x)*roll*.29*sin(wave);
 return power*vec4(sweep,.49*core-.34*roll,core);
}

// The flue turns into a radial ceiling jet. Advect the compression wave
// through the throat, then roll its edge back underneath the roof layer.
void pool(inout Layer gas,vec3 center,vec3 scale,vec3 radiance,float strength);
Layer stack(){
 Layer gas=emptyLayer();
 if(t<5.8||controls.y==0.)return gas;
 vec2 s=segment(vec3(-3.95,4.72,-4.96),vec3(4.26,6.25,2.66));
 // Unlit corner where the returning current meets the gauge wall.
 // Its diffuse mass can be integrated in one depth-clipped chord.
 float decay=1.-smoothstep(.05,.51,age);
 Layer corner=emptyLayer();
 if(t>7.42&&decay>0.)pool(corner,vec3(-1.56,4.71,3.92),vec3(1.89,1.79,1.53),
   vec3(.003,.005,.006)*(1.+1.09*smoothstep(11.28,13.31,t)),
   2.61*controls.y*smoothstep(7.42,9.33,t)*decay);
 if(s.y<=s.x)return corner;
 float ds=max(.042,(s.y-s.x)/mix(23.,38.,quality));
 float spread=1.7142+2.02*smoothstep(7.65,12.21,t);
 float steam=sat(controls.x)*decay*(.87+.13*drive.y);
 float load=smoothstep(10.02,11.24,t);
 float poolLight=(.26+.74*smoothstep(9.46,11.49,t))*(1.+.29*smoothstep(12.297,13.8,t))*decay;
 for(int i=0;i<38;i++){
  float dist=s.x+ds*(float(i)+jitter);
  if(dist>=s.y||gas.light.a>.994)break;
  vec3 p=ro+dist*rd;
  vec3 q=localRo+dist*localRd-flue;
  float h=max(q.y,0.);
  vec2 axis=p.xz-flue.xz;
  float roof=6.25-p.y;
  if(dot(axis,axis)>sq(spread+.65))continue;
  float height=p.y-3.3;
  vec4 wake=vec4(0.);
  if(steam>0.){
   float travel=height*(.039+.017*height);
   float fast=1.-smoothstep(7.42,7.856,t-travel);
   vec2 center=mix(reliefAxis(height),vec2(-.105,.83),fast);
   wake=impact(p.xz-center,roof,fast+.89*reliefFlow(height),8.7*(t-travel))
       +impact(p.xz-rearAxis,roof,.72*smoothstep(4.25,6.13,t),6.3*t);
   wake*=.76*steam;
  }
  // The rupture sends a wider pulse up to the roof after the valve jets die.
  float shock=smoothstep(.08,.3,age)*(1.-smoothstep(.34,.95,age));
  wake+=impact((p.xz-vec2(1.42,.8))*.62,roof,shock*sat(controls.z),age*14.);
  axis-=.51*wake.xy;
  float r=length(axis);
  float pulse=t-.46*h;
  float chuff=.51+.33*sin(10.4*pulse)+.15*sin(16.3*pulse);
  float width=.306+h*(.1272+.135*chuff+.015*(1.-load));
  float outlet=length(q.xz-vec2(-.0534*h,.0704*h))/width;
  float turn=smoothstep(.37,1.24,r);
  // Use radius as the streamwise coordinate after the bend. The material
  // at the roof travels faster than the returning underside.
  vec3 flowPos=vec3(axis.x,.68*h,axis.y);
  vec3 radial=vec3(roof,.48*r+.21*roof,axis.y+.17*axis.x);
  vec3 advect=mix(flowPos,radial,turn)-vec3(.0,.69*t,.0);
  advect-=vec3(wake.x,wake.z,wake.y);
  vec4 n=eddy(.194*advect);
  float shear=length(wake.xyz);
  advect+=.48*shear*n.xyz;
  vec4 f=eddy(.61*advect+.156*n.xyz);
  float textureWeight=.79+.4*n.a+.19*f.a;
  float throat=(1.-smoothstep(.493,1.16,outlet-(.08+.213*h)*(n.a+.43*f.a)))*
    smoothstep(-.029,.038,q.y)*smoothstep(5.8,6.36,pulse)*decay;
  float head=spread-r+.53*n.a+.29*f.a;
  float rim=exp(-sq((head-.44)*1.84));
  float depth=.58+.09*rim+.5839*n.y+.18*f.a;
  depth+=shear*(.45*f.y+.29*n.a)-wake.z;
  float cap=smoothstep(-.24,.54,head)*smoothstep(-.18,.37,depth-roof)*
    smoothstep(6.23,7.65,t)*smoothstep(.56,1.14,r)*(1.-.93*smoothstep(.32,1.46,axis.y));
  // Dense soot keeps its own momentum while the rim turns outward.
  float black=throat*(10.3+6.4*chuff);
  // Thin, overturning edges catch the fixture through the steam.
  float fringe=exp(-sq(4.1*(depth-roof+.16*f.a)))*sat(.76+n.z+.62*f.a);
  float packedSoot=smoothstep(.01,.64,depth-roof+.24*f.a);
  black+=cap*(.0928+.19*packedSoot);
  float bank=cap*(1.52+.72*rim+.65*shear);
  // Light enters the rolling layer from the rim fixture beside the
  // jacket. Model a shorter path through the entrained outer folds.
  float fold=smoothstep(.849,1.28,outlet+.09*f.a-.072*n.y)*smoothstep(.06,.384,h);
  float facing=smoothstep(-.33,.62,axis.x-.46*axis.y);
  // A stream of soot flows along the roof toward the door. Shorter
  // paths through the sides of that stream catch the warm rim light.
  float across=.827*axis.x-.562*axis.y;
  float along=.562*axis.x+.827*axis.y;
  float eddyWidth=.056*sin(6.1*along-6.34*t+.91*n.z);
  float skin=abs(across+.085*n.x+.021)+eddyWidth;
  float right=smoothstep(-.08,.62,across)*(1.-load);
  float terrace=exp(-sq((along-1.137+.49*right)*.92)-sq((roof-.055-.21*right-.055*load)*2.27));
  float band=terrace*smoothstep(.4061,.689,skin)*(1.-smoothstep(1.83,3.29,skin));
  float curl=fold*band*poolLight*(.753+.36*facing);
  // The warm side reaches the far girders later than the flue.
  curl*=1.-.413*(1.-smoothstep(10.67,11.33,t))*smoothstep(1.,1.25,across);
  float packet=.62+.32*sin((along+.51*roof)*7.8-8.55*t+.64*f.a);
  float sheet=terrace*(1.-smoothstep(.277,.612,skin))*decay*packet*smoothstep(6.6,7.82,t);
  black+=sheet*3.41*smoothstep(.5,1.,along);
  bank+=curl*3.9938;
  float spill=smoothstep(.83,2.11,-across)*smoothstep(.65,1.48,along)*
    smoothstep(-.12,.34,depth+.41-roof)*smoothstep(7.1,8.75,t);
  black+=spill*3.1766*decay;
  float displaced=1.-.95*smoothstep(.14,.93,wake.w+.34*shear*f.a);
  black*=displaced;
  bank*=displaced;
  if(black+bank<.00001)continue;
  float shade=.71+.54*n.a+.23*f.a-.19*roof;
  vec3 ash=vec3(.001,.0015,.0015)*(.52+.47*textureWeight);
  // The centre of each packet outruns its shell. The resulting
  // bowed ridges move up the flue and turn over under the roof.
  float crest=17.4*(t-.784*h-.105*sq(across/width))+.96*n.a+.52*f.a;
  float ridge=sq(.5+.5*cos(crest));
  ash+=vec3(.0093,.013,.012)*fold*(.19+.59*chuff+.32*packet);
  ash+=vec3(.013,.014,.012)*ridge*throat;
  ash+=vec3(.051,.056,.045)*exp(-sq((outlet-1.089)*10.0))*(.59+.62*ridge)*(.47+.88*facing);
  vec3 light=vec3(.151,.131,.104)*mix(.39,.8777,smoothstep(9.5,11.64,t))*max(.18,shade)*(.78+.24*rim);
  light+=vec3(.622,.592,.521)*curl*sat(.71+.41*n.y+.3*f.a);
  light+=vec3(.34,.32,.29)*fringe*(.095+1.32*shear);
  // Incident rays pass through very different lengths of soot above
  // each branch. Roll the lit edge under as the return flow develops.
  float shadow=smoothstep(.14,.63,roof)*smoothstep(.35,.83,-across);
  light*=1.-.41*shadow;
  light*=1.-.36*smoothstep(.95,1.81,along)*right;
  light*=1.-.16*smoothstep(.65,1.19,across)*(1.-smoothstep(1.06,1.66,across))*smoothstep(12.,13.41,t);
  light+=vec3(.61,.565,.47)*(1.-.86*load)*curl*
    smoothstep(.65,.98,1.-roof)*smoothstep(.12,.66,-across);
  light+=vec3(.56,.177,.036)*drive.w;
  vec3 color=mix(light,ash,black/max(.001,bank+black));
  sampleGas(gas,color,(bank+black)*textureWeight*ds*controls.y,dist);
 }
 merge(gas,corner);
 return gas;
}

// The three longitudinal bleeds part around the barrel. The fast, hot
// flow from the grate cools into a slower and broader exhaust column.
Layer condensate(){
 Layer gas=emptyLayer();
 float plume=controls.x*smoothstep(4.25,6.13,t);
 float relief=smoothstep(7.48,9.52,t);
 if(plume==0.&&(t<7.48||controls.y==0.))return gas;
 vec2 s=segment(vec3(-2.14,.29,-2.92),vec3(2.62,6.25,4.29));
 if(s.y<=s.x)return gas;
 // A long ray through the empty space between the barrel and the
 // wall can miss all three volumes. Test chord bounds in each frame
 // of reference once before looking for turbulence along the ray.
 vec3 startRoom=ro+s.x*rd,endRoom=ro+s.y*rd;
 vec3 hi=max(startRoom,endRoom),lo=min(startRoom,endRoom);
 vec3 startRig=localRo+s.x*localRd,endRig=localRo+s.y*localRd;
 vec2 jointSpan=vec2(startRig.y,endRig.y)-seamHeight-.087*(1.984-vec2(startRig.z,endRig.z));
 bool nearJoint=max(startRig.x,endRig.x)>.61&&min(startRig.x,endRig.x)<2.12
    &&max(jointSpan.x,jointSpan.y)>-1.41&&min(jointSpan.x,jointSpan.y)<1.98;
 bool nearDoor=relief>0.&&hi.y>1.03&&lo.y<5.84&&hi.z>1.8&&hi.x>-1.35&&lo.x<1.35;
 bool nearCrown=hi.y>2.23&&lo.z<1.95&&hi.x>-1.32&&lo.x<1.86;
 if(!nearJoint&&!nearDoor&&!nearCrown)return gas;
 float ds=max(.079,(s.y-s.x)/mix(30.,48.,quality));
 float split=drive.z*min(1.,controls.y*1.5);
 // The initial pressure front lights the wet steam before the broad,
 // slower luminous rolls surround the vessel.
 float onset=smoothstep(.003,.04,age)*(1.-smoothstep(.057,.19,age));
 for(int i=0;i<48;i++){
  float dist=s.x+ds*(float(i)+jitter);
  if(dist>=s.y||gas.light.a>.994)break;
  vec3 p=ro+dist*rd;
  vec3 attached=localRo+dist*localRd;
  float lift=p.y-1.31;
  float h=attached.y-seamHeight-.087*(1.984-attached.z);
  // Reject samples outside the support of all three flows before
  // fetching noise. Include the maximum .267 m curl displacement.
  bool ventBand=attached.x>.61&&attached.x<2.12&&h> -1.41&&h<1.98;
  bool updraft=relief>0.&&lift>-.28&&p.y<5.84&&p.z>1.8&&abs(p.x)<1.35;
  bool crown=(p.y>3.23&&p.z<1.7&&abs(p.x)<1.32)||
    (t>9.58&&p.y>2.23&&p.y<4.88&&p.x>.4&&p.x<1.86&&abs(p.z-1.)<.95);
  if(!(ventBand||updraft||crown))continue;
  vec4 n=eddy(p*.186-vec3(.02,.219,.03)*t);
  vec4 f=eddy(p*.73+.16*n.xyz-vec3(.02,.49,.03)*t);
  vec3 turbulence=.172*n.xyz+.095*f.xyz;
  vec3 q=p+turbulence;
  float textureWeight=sat(.68+.79*n.a+.38*f.a);
  float height=max(0.,p.y-3.3);
  vec2 valve=q.xz-reliefAxis(height);
  vec2 rear=q.xz-rearAxis;
  float top=sat(1.-dot(rear,rear)/sq(.231+.15*height));
  float reliefGas=sat(1.-dot(valve,valve)/sq(.19+.17*height))*reliefFlow(height);
  float pressure=smoothstep(12.92,13.53,t);
  vec2 shoulder=q.xz-.48*pressure*turbulence.xz-vec2(1.21968+.128*height,1.0707-.151*height);
  float mist=sat(1.-dot(shoulder,shoulder)/sq(.442+.092*height+.086*pressure))*smoothstep(9.58,13.38,t-.09*height);
  vec3 vent=attached+turbulence*vec3(.83,1.,.73);
  // Opening pressure is highest near the forward cap. Eddies shed
  // from its edge, turning the first bleed toward the front ring.
  float front=smoothstep(.19,.99,vent.z);
  float drift=front*(.121+.161*smoothstep(.11,.72,h));
  float d=min(abs(vent.z-1.38-drift),min(abs(vent.z+.36),abs(vent.z+2.18)));
  float ring=sin(4.31*h-4.81*t+1.68*vent.z);
  float bend=1.301+.386*h-.14868*h*h+.036*ring;
  // Dense droplets stay outside the steel as they fall around the curve.
  bend+=0.08*(1.-smoothstep(-.74,.47,h))*(1.-smoothstep(8.,10.6,t));
  // Follow the barrel curvature upward and downward from each bleed.
  // A little longitudinal drift keeps the three veils distinct.
  float side=sat(1.-sq((vent.x-bend)/(.5534+.074*abs(h)+.026*ring))-sq(d/(.3049+.051*abs(h)+.027*ring)))*
    (1.-smoothstep(.84,1.69,abs(h-.286)));
  float warm=smoothstep(.0,.62,h);
  side*=.56+warm*(1.03+1.07*front)+front*.32;
  // Air entrained along the seam cools faster before the jacket heats.
  float hotSide=smoothstep(8.14,10.92,t);
  // Condensate sinks below the lap joint until the barrel warms.
  float skirt=1.-smoothstep(-.45,.39,h);
  float cold=mix(1.1391,1.6529,skirt);
  float steam=side*mix(cold,0.7623,hotSide)+(top*0.0706+reliefGas*.074)*smoothstep(3.23,3.49,p.y);
  steam+=3.8255*mist*smoothstep(2.23,2.83,p.y)*(1.-smoothstep(3.38,3.51,p.y-.257*pressure));
  // Retarded phase keeps the exhaust attached to the door as each
  // successive billow is pushed up into the next one.
  float curl=3.7936*lift-5.37435*t;
  float swell=smoothstep(1.2,3.34,lift);
  float draw=smoothstep(-.14,.79,lift)*(1.-smoothstep(1.31,3.39,lift));
  vec2 stem=vec2(-.021-0.107*draw+.049*swell,2.5482+.179*draw-.109*swell);
  vec2 trail=p.xz-stem+turbulence.xz*(.52+.48*swell)-
             vec2(.069*sin(curl),.122*cos(curl))*swell;
  // Successive hot pulses carry a wider stem away from the grate.
  float surge=smoothstep(12.63,13.52,t);
  trail+=vec2(.051,.0219)*surge*draw;
  trail-=vec2(.095,-.074)*surge*smoothstep(2.25,3.53,lift);
  float exhaust=relief*smoothstep(-.28,.426,lift)*
    sat(1.-dot(trail,trail)/sq(0.3457+.082*max(lift,0.)+.112*swell*sin(curl+1.72)+.046*swell*surge+.072*surge*draw));
  float seam=sat(1.-sq((attached.x-1.42)/.20)-sq(h/.068))*smoothstep(1.77-4.5*sat(split),2.08-4.5*sat(split),attached.z)*(1.-smoothstep(1.74,2.11,attached.z));
  seam*=.14+.86*smoothstep(-2.3,1.98,attached.z);
  float headLift=smoothstep(9.43,11.42,t-.125*lift);
  float carbon=controls.y*3.91*exhaust*(1.-.91*(1.-headLift)*smoothstep(1.65,2.88,lift))*(1.-.286*swell)*(1.-smoothstep(4.76,5.84,p.y));
  // The forward bleeder throws a wet veil over the crack. The hot
  // end lifts faster than the falling condensation below the seam.
  float hiss=smoothstep(10.12,13.39,t);
  vec2 fogAxis=vent.xz-vec2(1.5195+.07054*h*h,1.44-.02854*h);
  float puff=sat(1.-dot(fogAxis,fogAxis)/sq(0.6061+.082*ring)-sq((h-0.7785)*1.013));
  float cloud=hiss*puff;
  float droplets=plume*(steam+cloud*1.73)+split*seam;
  if(carbon+droplets<.001)continue;
  float shade=mix(0.8473,.647,hotSide)+n.a*.41+f.a*.176;
  vec3 pale=mix(vec3(0.189,0.169,0.1547),vec3(.256,.236,.202),hotSide)*shade*(1.+.301*mist);
  pale+=vec3(.27214,.22,.112)*hiss*mist;
  pale+=vec3(0.232,.07895,.04)*cloud*split*exp(-sq((h-.17)*1.23));
  pale+=vec3(.106,.023,.031)*split*side*exp(-sq((h-.145)*3.12));
  vec3 ash=mix(vec3(.041,.037,.034),vec3(.257,.211,.17),smoothstep(.267,1.212,lift))*shade;
  ash*=1.+.85*smoothstep(11.95,13.76,t)*smoothstep(1.39,2.71,lift);
  ash+=vec3(1.265,.467,.121)*exp(-5.24*max(0.,lift));
  ash+=vec3(.181,.105,.052)*sat(drive.w*2.3);
  // Orange light catches the first curl where the exhaust turns up
  // against the door. Carbon higher up screens the ceiling.
  float hearth=sat(1.-sq((lift-0.124)*2.5149)-sq((p.z-2.88)*2.16));
  ash+=vec3(0.18,0.155,.054)*hearth*hearth*relief;
  vec3 color=mix(pale,ash,carbon/max(.001,droplets+carbon));
  color+=vec3(.55,.108,.012)*split*seam;
  color+=vec3(.405,.28,.146)*onset*sat(1.53-.37*abs(h))
    *sat((p.x+.9)*.84)*(.66+.22*n.a);
  sampleGas(gas,color,(droplets+carbon)*textureWeight*ds,dist);
 }
 return gas;
}

// Pressure front. Uplift is slower at the cold edge. The ground surge
// gathers into rolls on both sides of a hotter, low-density central wake.
#ifdef RELEASE
float bulb(vec3 p,vec3 rad){
 vec3 d=p/rad;
 return 1.-dot(d,d);
}
float deckDrag(vec3 p,float eddyValue,float lead){
 return (1.-smoothstep(.19,.87,p.y))*smoothstep(lead-.37,lead+.48,p.z+.53*abs(p.x)+.22*eddyValue);
}
Layer rupture(){
 Layer gas=emptyLayer();
 vec2 s=segment(vec3(-5.4,.003,-4.75),vec3(8.6,8.,10.));
 if(s.y<=s.x||controls.z<=0.||age<=0.)return gas;
 // Time ramps are independent of the sample lattice. Evaluate four per vector.
 vec4 ageWindows0=smoothstep(vec4(.38,.062,.346,.001),vec4(.655,.29,.69,.021),vec4(age));
 vec4 ageWindows1=smoothstep(vec4(.071,.061,.257,.42),vec4(.162,.218,.503,1.04),vec4(age));
 vec4 ageWindows2=smoothstep(vec4(.359,.591,.013,.065),vec4(.487,.883,.055,.129),vec4(age));
 vec4 ageWindows3=smoothstep(vec4(.06,.2662,.018,.066),vec4(.1549,.5651,.055,.144),vec4(age));
 vec4 ageWindows4=smoothstep(vec4(.031,.23,0.11376,.296),vec4(.106,.36,.264,.368),vec4(age));
 vec4 ageWindows5=smoothstep(vec4(0.022,.171,.027,.105),vec4(0.08312,.351,.065,.201),vec4(age));
 vec4 ageWindows6=smoothstep(vec4(.44,.383,.352,0.24229),vec4(.79,.748,.461,0.46404),vec4(age));
 vec4 ageWindows7=smoothstep(vec4(.413,.575,.002,.09438),vec4(.851,.995,.0414,.17108),vec4(age));
 vec4 ageWindows8=smoothstep(vec4(.016,.057,.0,.061),vec4(.057,.114,.046,.173),vec4(age));
 vec4 ageWindows9=smoothstep(vec4(.034,.105,.002,.083),vec4(.1054,.267,.058,.194),vec4(age));
 vec4 ageWindows10=smoothstep(vec4(.05617,.04238,.118,.025),vec4(.129,.08446,.229,.052),vec4(age));
 vec4 ageWindows11=smoothstep(vec4(.0952,.109,.181,.383),vec4(.17195,.165,.257,.414),vec4(age));
 vec4 ageWindows12=smoothstep(vec4(.438,.56353,.711,.38),vec4(.501,.9526,1.073,.94),vec4(age));
 vec4 ageWindows13=smoothstep(vec4(.0204,.058,.003,.27),vec4(.0901,.163,.058,.407),vec4(age));
 vec4 ageWindows14=smoothstep(vec4(.005,.104,.0,.0911),vec4(.0873,.264,.016,.36),vec4(age));
 vec4 ageWindows15=smoothstep(vec4(.384,.615,.39,.29),vec4(.536,.775,.76,.93),vec4(age));
 vec4 ageWindows16=smoothstep(vec4(.33,.048,.085,.231),vec4(.75,.171,.21,.399),vec4(age));
 vec4 ageWindows17=smoothstep(vec4(.505,-.004,.43,.022),vec4(.677,.033,.725,.086),vec4(age));
 vec4 ageWindows18=smoothstep(vec4(.212,.49,.16,.027),vec4(.423,.81,.69,.068),vec4(age));
 vec4 ageWindows19=smoothstep(vec4(.27,.11,.39,.09),vec4(.93,.34,.78,.27),vec4(age));
 vec4 ageWindows20=smoothstep(vec4(.47,.57,.125,.68),vec4(.73,.81,.38,.88),vec4(age));
 float w=1.-exp(-age*2.0976);
 float kick=1.-exp(-age*4.3012);
 float shock=1.-exp(-age*4.0719);
 float flash=exp(-age*4.5)*(.76+.24*drive.x);
 float late=ageWindows0.x;
 // The leading sheet reaches the valve stand before the central
 // flow. The front curls up the jamb and breaks into spray.
 float contactWave=ageWindows0.y*(1.-ageWindows0.z);
 float pressure=ageWindows0.w*(1.-ageWindows1.x);
 float burst=ageWindows1.y*(1.-ageWindows1.z);
 float cooling=ageWindows1.w;
 float shoulderTurn=ageWindows2.x*(1.-ageWindows2.y);
 float rebound=ageWindows2.z*(1.-ageWindows2.w);
 // On a short chord the original samples can be closer than the
 // smallest supported turbulence. Keep full integration at film size.
 float ds=quality>.5 ? (s.y-s.x)/76. : max(.074,(s.y-s.x)/47.);
 float charge=ageWindows3.x*(1.-ageWindows3.y);
 // The gas escaping the torn lip precedes the reflected flow off the
 // deck. Leave a gap between the two feet until the pressure builds.
 float peel=ageWindows3.z*(1.-ageWindows3.w);
 float wrapTime=ageWindows4.x*(1.-ageWindows4.y);
 // The far roll first shades the seam. It then overtakes the jet as
 // the fresh gas bends out around the rising end of the vessel.
 float sweepOut=ageWindows4.z;
 float travel=sweepOut*(1.-ageWindows4.w);
 float acrossFlow=.3818*wrapTime*(1.-sweepOut)-0.35384*travel;
 float rearPulse=ageWindows5.x*(1.-ageWindows5.y);
 float skimPulse=ageWindows5.z*(1.-ageWindows5.w);
 float drift=age*(1.-ageWindows6.x);
 float forwardRoll=ageWindows6.y;
 float overturn=ageWindows6.z;
 // The shoulder follows a curved path round the bent lip, then
 // accelerates upward. The entrained leading face cools first.
 float curling=ageWindows6.w;
 float advance=ageWindows7.x;
 float spent=ageWindows7.y;
 float rollPhase=3.54*advance-.96;
 vec2 pivotYZ=vec2(2.516+.39*advance,3.253+.564*advance)+
              vec2(-0.03871*sin(rollPhase),0.30565*cos(rollPhase));
 // Heat reaches the two ends of the seam before the suspended
 // material starts to turn. The jets feed the existing outer rolls.
 float grateTurn=ageWindows7.z*(1.-ageWindows7.w);
 float skinPhase=ageWindows8.x*(1.-ageWindows8.y);
 float tipBurn=ageWindows8.z*(1.-ageWindows8.w);
 float outerBurn=ageWindows9.x*(1.-ageWindows9.y);
 float curlTime=ageWindows9.z*(1.-ageWindows9.w);
 float skirtTurn=1.-ageWindows10.x;
 float drawIn=ageWindows10.y*(1.-ageWindows10.z);
 float shroud=ageWindows10.w*(1.-ageWindows11.x);
 // The burning front draws in fresh air as the leading pressure
 // sheet expands. The slower deck roll receives this pulse later.
 float reaction=ageWindows11.y*(1.-ageWindows11.z);
 float echo=ageWindows11.w*(1.-ageWindows12.x);
 float returnFlow=ageWindows12.y;
 float settle=ageWindows12.z;
 float radius=4.02+3.41*shock;
 float lead=4.3+3.39*ageWindows12.w;
 float altitude=3.36+3.22*kick;
 float start=ageWindows13.x;
 float spill=1.-ageWindows13.y;
 // The hottest inflow is behind the entrained dust. Keep the two
 // extinction minima moving apart until the outer plumes cool.
 float ignition=ageWindows13.z*(1.-ageWindows13.w);
 float gust=ageWindows14.x*(1.-ageWindows14.y);
 vec3 direction=vec3(.87*rd.x-.493*rd.z,rd.y,.493*rd.x+.87*rd.z);
 // The pressure front entrains cooler steam ahead of the flare.
 float fog=ageWindows14.z*(1.-ageWindows14.w);
 float lift=ageWindows15.x*(1.-ageWindows15.y);
 // Clip in the two horizontal directions of the outgoing front and
 // at the upper edge of the hot gas. Keep the original sample lattice
 // and one guard sample at each end for grazing rays.
 vec3 origin=vec3(.87*ro.x-.493*ro.z,ro.y,.493*ro.x+.87*ro.z);
 vec3 inv=1./mix(vec3(1.e-8),direction,greaterThan(abs(direction),vec3(1.e-8)));
 vec3 lo=(vec3(-radius,-1.,-12.)-origin)*inv;
 vec3 hi=(vec3(radius,altitude,3.34+5.47*w)-origin)*inv;
 vec3 enter=min(lo,hi),leave=max(lo,hi);
 float first=max(s.x,max(enter.x,max(enter.y,enter.z)));
 float last=min(s.y,min(leave.x,min(leave.y,leave.z)));
 if(last<=first)return gas;
 int skip=int(max(0.,floor((first-s.x)/ds)-1.));
 for(int i=skip;i<76;i++){
  float dist=s.x+ds*(float(i)+jitter);
  if(dist>=s.y||dist>last+ds||gas.light.a>.995)break;
  vec3 p=ro+dist*rd;
  // Local lateral and longitudinal coordinates along the escape route.
  vec3 q=vec3(.87*p.x-.493*p.z,p.y,.493*p.x+.87*p.z);
  if(p.y>altitude||abs(q.x)>radius||q.z>3.34+5.47*w)continue;
  float side=2.*smoothstep(-1.78,1.78,q.x)-1.;
  vec3 c=vec3(1.3923+w*1.017+.143*side,1.15152+.358*w+.12*sq(age)+side*.062,
              1.4416+w*2.0031+age*.45);
  // The blast starts with lateral spread, then the advancing fronts
  // roll forward over the slowing ground sheet.
  c+=forwardRoll*vec3(.131-.047*w-.097*side,.094+.1528*w,-.45+w*1.1169);

  c.x+=.016*contactWave*side;
  c.y+=.13408*contactWave;
  c.x-=ignition*(.08974+.07518*side);
  c.y-=ignition*(.15164+.107*side);
  vec3 offset=vec3(abs(q.x),q.yz)-c;
  float curl=age*mix(2.0043,1.64,ageWindows15.z)+.11*offset.z;
  vec3 v=vec3(q.x,offset.yz);
  v.yz=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*v.yz;
  vec4 n=eddy(v*.183+vec3(.14*side,.09*age,.12*w));
  vec4 f=eddy(v*.65+n.xyz*.145+vec3(.15,.12*age,0.));
  float grit=eddy(v*2.25+f.xyz*.23).a;
  float breakup=.43+.57*kick;
  float crust=breakup*(.37*n.a+.194*f.a+.093*grit);
  // Compress gas into a turbulent rim. Offset the two halves so the
  // mushroom fronts do not grow and turn in mirror symmetry.
  crust+=.093*sin(3.17*q.x+q.z-5.3*age)*kick;
  vec3 b=q+breakup*(.34*n.xyz+.12*f.xyz);
  vec3 rollRadius=vec3(.653+kick*.55+w*.69,.573+kick*.22+w*.69,.525+kick*.7897+.68*w);
  float roll=bulb(vec3(abs(b.x)-c.x,b.yz-c.yz),rollRadius+side*vec3(.045,.09,0.));
  float surge=bulb(offset+vec3(.26,.69,-.43)+.14*f.rgb,vec3(.64+w*.87,.41+w*.68,.29+w*.7));
  float foot=bulb(vec3(abs(b.x)-1.46,b.y-.15,b.z-1.85-w*3.-age),vec3(.41+1.38*shock,.14+.56*w,.52+1.53*w));
  float back=bulb(b-vec3(1.96+kick*1.64,1.71345+age*.59,-.94),vec3(.66154+1.30664*shock,.78+1.77*w,.57+2.65*w));
  float skirt=bulb(vec3(b.x,b.y-.09,b.z-1.-w*3.44),vec3(.6+2.87*shock,.08+.54*kick,.12+2.17*kick));
  float cap=bulb(b-vec3(-1.321+w*.26,2.63+.98*age,1.56+w*1.71),vec3(.31+w*1.05,.23+w*.71,.53+w*.73));
  float flank=bulb(b-vec3(-1.87-kick*1.705,.88+.46*w,1.12+.71*w),vec3(.69+1.775*shock,.63+1.27*shock,.47+1.35*shock));
  float wall=max(max(max(roll,foot),max(back,flank)),max(surge,max(skirt*.47,cap-1.8*(1.-ageWindows15.w))));
  // Flash burning outward at the opening, through the side, and at the rear.
  float hatch=bulb(b-vec3(-.96208-.13*cooling,1.633+1.761*age-.276*spent,2.65+.42*w),vec3(.51832+.71*kick,.092+.73*kick,.45+1.13*w));
  float columnFire=bulb(b-vec3(-1.04,1.38+.57*age,3.24),vec3(1.13,1.21,1.06));
  hatch=max(hatch,columnFire-1.3*(1.-ageWindows16.x));
  float tear=bulb(b-vec3(1.51,1.13,.53),vec3(.54+1.13*kick,.27+.98*kick,.92+1.19*kick));
  float crown=bulb(b-vec3(.86426,3.87+1.89*age,-1.72),vec3(.24+.57*kick,.27+.52*kick,.48+.54*kick));
  float plume=bulb(b-vec3(.927,3.392+1.25*age,-1.69),vec3(.41+.12*w,.61+.83*age,.46));
  crown=max(crown,plume);
  // Flame vents through the upper opening into the receding steam.
  if(cooling>.25){
   float spout=bulb(b-vec3(.524,4.296,-.39),vec3(.366,1.309,.573));
   crown=max(crown,spout-1.5*(1.-cooling));
  }
  float underside=bulb(b-vec3(.08,.43,1.72+w),vec3(.31+1.69*shock,.07+.64*kick,.32+1.66*shock));
  // The first tongue comes through the side seam. The deck surge, grate
  // and far wall respond a beat later, so no floating bulbs precede it.
  // The first flame wraps around the lower quadrant of the shell.
  // Fold the tip toward the floor and leave the root at the split.
  float openingJet=1.-ageWindows16.y;
  vec3 jet=p+.11*f.xyz+.097*n.xyz*openingJet;
  float run=clamp((seamHeight-p.y)*.81,-.14,1.);
  jet.x-=openingJet*(.37*run-.125);
  jet.z-=openingJet*run*(.48+.13*f.a);
  float sideJet=bulb(jet-vec3(1.50752+0.47107*kick,seamHeight-.31-.25*kick,1.36072),
                     vec3(0.06537+1.12*kick,0.4639+.51*kick,.47+kick));
  float rearJet=bulb(jet-vec3(1.40157+.57*kick,1.47801-.19*kick,-2.54146),
                     vec3(0.65547+1.03*kick,0.80086+.55*kick,.63+kick));
  float pilot=bulb(p+.13*f.xyz-vec3(-.11,.56,2.55),vec3(.52,.29,.37))-.69*(1.-start);
  float vent=bulb(jet-vec3(1.47,seamHeight,1.62),vec3(.19+.63*kick,.091+.36*kick,.63));
  sideJet=max(sideJet,vent);
  if(openingJet>0.){
   // A short upward branch runs along the torn lip before the jet
   // turns over into the lower discharge.
   vec3 edgeJet=b-vec3(.5442+.42*kick,1.232+.65*kick,2.194+.38*kick);
   edgeJet.x-=.23*edgeJet.y;
   float slot=bulb(edgeJet,vec3(.27812+.482*kick,.323+.354*kick,.434));
   sideJet=max(sideJet,slot-1.65*(1.-openingJet));
  }
  float core=max(max(max(hatch,tear),max(underside,crown-1.3*(1.-ageWindows16.z)))-2.0124*(1.-start),
                 max(max(sideJet,rearJet),pilot))+crust;
  wall-=1.64*(1.-start);
  // Pressure escapes around the lower arc of the drum and turns at
  // the deck. Keep the denser material behind the leading sheet.
  // A short tongue follows the curling lip toward the gap under
  // the front plate. In barrel coordinates the tip bends outward.
  float tongue=0.;
  if(peel>0.){
   vec3 lipFlow=b-vec3(-.348,1.168,2.058+.53*kick);
   lipFlow.x-=.31*lipFlow.z+.076*lipFlow.y;
   lipFlow.x+=.047+.81524*min(0.,lipFlow.y+.083);
   tongue=sat(bulb(lipFlow,vec3(.29065,.79707,.53))+.41*crust)*peel;
   core=max(core,.77*tongue-.266);
  }
  float sootArc=0.;
  if(rebound>0.){
   // The return from the split runs back beneath the grate. A
   // narrower hot tip climbs the curl before it leaves the door.
   vec3 crescent=q+.09*f.xyz-vec3(-.388,.86088,2.4116+.45*kick);
   crescent.x-=.008*crescent.y+.126*crescent.z;
   float fork=bulb(crescent,vec3(.12,.335,.628));
   sootArc=sat(.163+fork+.476*crust)*rebound;
  }
  if(pressure>0.){
   // A branch forced under the door separates from the hearth.
   vec3 bulbPoint=b-vec3(-1.4152,.75314+.64*kick,1.90369+1.92*kick);
   bulbPoint.y+=.336*bulbPoint.z;
   float spurt=bulb(bulbPoint,vec3(.32402+.62*kick,.281+.58*kick,.71));
   core=max(core,spurt+.68*crust-2.2968*(1.-pressure));
  }
  float spillway=0.;
  if(gust>0.){
   vec3 arc=b-vec3(-.01,1.61346+.44*kick,2.2966+.64*kick);
   float band=length(arc.xy)-1.72883-.73*kick;
   float fan=1.-sq(band/(.11+.61*kick))-sq(arc.z/(.6277+.44*kick));
   fan-=smoothstep(-.24,.16,arc.y)*1.75;
   float turn=bulb(b-vec3(.50192,.36808,2.07184+1.35*kick),vec3(.96+1.76*kick,.0992+.89*kick,.61+.74*kick));
   spillway=max(fan,turn);
   wall=max(wall,spillway-1.88022*(1.-gust));
  }
  float entrained=0.;
  if(fog>0.){
   vec3 axis=vec3(abs(b.x-.4151)-1.5385-1.2235*kick,b.y-.99646-.39*kick,b.z-2.6539-1.1292*kick);
   float rimSoot=bulb(axis,vec3(.30195+.5159*kick,1.08678+.1736*kick,.2902+.72*kick));
   float rise=bulb(b-vec3(.74004,2.21+.65*kick,2.24276+.41*kick),vec3(.6022+.52*kick,1.3548,.54+.62*kick));
   entrained=sat(.51+max(rise,rimSoot)+.78*crust)*fog;
  }
  // Backflow under the two curling crests. The front shoulder is
  // fed by the hatch. The far shoulder rises over the split seam.
  float ridge=0.;
  float eddyWake=0.;
  float face=0.;
  if(curling>0.){
   vec3 shoulder=b-vec3(-.866-.093*advance,pivotYZ);
   shoulder.x+=0.20744*shoulder.y-.115*shoulder.z;
   shoulder.y+=0.0298*shoulder.z;
   float fold=bulb(shoulder,vec3(1.258-.129*spent,.746+.023*advance,.972));
   face=smoothstep(-.411,.342,fold+.44*crust)*curling;
   vec3 chimney=b-vec3(.811,3.391+.25*returnFlow,1.774+.54*forwardRoll);
   chimney.x-=.15*chimney.y;
   float billow=bulb(chimney,vec3(.49002+.09*returnFlow,.4168+.13*returnFlow,.76));
   // Grow the transport envelope before the flame burns through.
   float hood=max(fold-1.612*(1.-curling),billow-1.93*(1.-overturn));
   wall=max(wall,hood);
   ridge=max(face,smoothstep(-.46,.31,billow+.58*crust)*overturn);
   // A thinner return crosses the wake and sinks as the drum falls.
   vec3 loop=b-vec3(0.211,2.616-.741*settle,4.827+.35*returnFlow);
   loop.x-=.24*loop.y;
   eddyWake=sat(bulb(loop,vec3(.751,.899,.711))+.51*crust)*returnFlow;
   // Shear peels a strand from the inner face, illuminating the
   // open lower return before the main fold crosses the sleeve.
   vec3 strand=b-vec3(.46,1.547-.273*advance,3.90983+.321*advance);
   strand.x-=.346*strand.y;
   float tonguePath=bulb(strand,vec3(.566,0.695,.732));
   eddyWake+=sat(tonguePath+.331*crust)*shoulderTurn*1.037;
  }
  // Pressure escapes under the casting and spills round the jamb.
  // Advect the cross section of the moving drum out along the jets.
  float collar=0.,drain=0.,branchRoll=0.;
  if(tipBurn>0.&&p.x>.61&&p.x<2.53&&p.z>1.21&&p.z<3.02){
   vec3 flange=localRo+dist*localRd-vec3(1.2488,seamHeight,2.108);
   // A thin luminous tongue bends at the ruptured helical joint.
   flange.y+=.321*flange.x+.177*flange.z;
   flange.x-=.158+.316*kick;
   collar=sat(.261+bulb(flange+.026*f.xyz,vec3(.189+.216*kick,.059,.3644)))*tipBurn;
  }
  // The grate discharge curls over its own slower core. The
  // lower half of the loop stretches as it reaches the deck.
  if(grateTurn>0.&&q.x<-.42&&q.z>1.31&&q.y<2.75){
   vec3 fold=b-vec3(-1.43909-1.1542*kick,1.09445+.09277*kick,2.536+.84*kick);
   fold.x+=.25209*fold.z-.09981*fold.y;
   vec2 torus=fold.xy*vec2(1.045,1.298);
   float ring=length(torus)-.466-.517*kick;
   float head=sat(1.-sq(ring/.2635)-sq(fold.z/.403)+.379*crust);
   drain=head*grateTurn;
  }
  // A short plume separates from the rear-of-shell jet and rolls
  // toward the other branch before the two pressure fronts merge.
  if(outerBurn>0.&&q.x>.26&&q.z>-.52&&q.y>.39&&q.y<3.34){
   vec3 spray=b-vec3(1.377+.439*kick,1.533+.285*kick,1.63674+.531*kick);
   spray.y-=.1886*spray.x+.124*spray.z;
   float fold=bulb(spray,vec3(.6824+.381*kick,.4554+.286*kick,1.38));
   branchRoll=outerBurn*sat(.127+fold+.142*crust);
  }
  float discharge=0.,leeShade=0.,hatchFlare=0.,furl=0.,jamb=0.;
  if(age<.229&&p.z>1.51&&p.z<4.95&&p.y<3.59&&p.x<3.72&&p.x>-1.12){
   vec3 seat=localRo+localRd*dist-vec3(.034,1.61,2.212);
   float travelZ=max(0.,seat.z);
   seat.x-=.7045*travelZ;
   seat.y+=.191*travelZ;
   vec2 lipXY=seat.xy+.099*n.xy+.048*f.xy;
   float lipRadius=length(lipXY*vec2(.961,1.));
   float inside=smoothstep(-.438,.103,seat.z)*(1.-smoothstep(1.112,2.553,seat.z));
   float quadrant=smoothstep(-.238,.188,lipXY.x)*(1.-smoothstep(-.224,.18,lipXY.y));
   // Close to the lower arc the jet has not yet mixed with the
   // slower soot. Keep the iron visible on the inside of the turn.
   float band=lipRadius-1.47499-.093*travelZ;
   float upperSide=(1.-smoothstep(-.126,.036,band))*quadrant;
   float rimLee=smoothstep(-.50205,-.094,band);
   leeShade=upperSide*inside*max(skirtTurn*rimLee,.2502*curlTime);
   // Soot driven across the edge of the casting scatters little
   // light along the protected side until the lid is thrown clear.
   vec3 shield=vec3(seat.x-.204+.29*seat.y,seat.y-.16038,seat.z-.9187);
   jamb=sat(.181+bulb(shield,vec3(.29055,.8588,.6756))+.133*crust)*skirtTurn;
   float halfWidth=.064+.226*kick;
   float ring=sat(1.-sq((band-.11096)/halfWidth)-sq((seat.z-.396-.48*kick)/.886));
   discharge=ring*quadrant*curlTime;
   // Fresh gas rises along the front. The expanding tongue turns
   // away from the lip and fills the old wake after the plate gives.
   vec3 branch=vec3(lipXY.x-.782-.118*lipXY.y,lipXY.y+.619-.273*kick,seat.z-.293-.901*kick);
   float arc=bulb(branch,vec3(.1694+.592*kick,.5374+.648*kick,.61753+.61*kick));
   hatchFlare=sat(.163+arc+.298*crust)*drawIn;
   // Fine ash from the opening folds up the cooler side of the jet.
   vec3 dustRay=vec3(seat.x-.025+.17717*seat.y,seat.y-.227,seat.z-1.3542);
   furl=sat(.112+bulb(dustRay,vec3(.41649,.7788,.718))+.241*crust)*drawIn;
  }
  float shell=wall+crust+.09*kick*(1.-abs(f.g));
  float lip=.092+smoothstep(-.5,.6,n.y+.4*f.r)*.31;
  float contact=smoothstep(.0,lip,p.y);
  if(overturn>0.){
   // The rising wake scours the deck between the denser side rolls.
   float scour=1.07*smoothstep(.076,.86,abs(q.x-.32))-.16;
   contact=smoothstep(.0,lip*(1.-overturn*scour),p.y);
  }
  float driftAsh=0.;
  if(overturn>0.){
   // The two shoulders entrain soot as they roll past the uprights.
   // The outer crest leads its foot and spills forward past the post.
   vec3 outflow=b-vec3(1.74,.891+.152*forwardRoll,5.966+.26*forwardRoll);
   outflow.x+=.268*outflow.z;
   float spray=bulb(outflow,vec3(.603,.733+.23*returnFlow,.91));
   vec3 bank=b-vec3(-1.16-.025*forwardRoll,1.221+.11*returnFlow,5.21+.547*forwardRoll);
   bank.x-=.393*bank.z;
   float ejecta=bulb(bank,vec3(.702,.702,.745));
   driftAsh=sat(max(spray,ejecta-.99*(1.-forwardRoll))+.26*crust)*overturn;
  }
  if(max(shell,core)<-.25&&sootArc<.002&&entrained<.002&&eddyWake<.002&&
     driftAsh<.002&&discharge+hatchFlare+furl+collar+drain+branchRoll+jamb<.002)continue;
  float soot=smoothstep(-.22,.53,shell);
  float fire=smoothstep(-.2,.62,core);
  // Keep an oblique low-density path above the ground surge. The
  // boiler remains visible through this gap as the lobes roll past it.
  float wake=exp(-sq((q.x+.036-.18*cooling)*1.688)-sq((q.y-2.764+.14*q.z+.35*q.x)*.71));
  float channel=ageWindows16.w*(1.-ageWindows17.x);
  float openingWidth=q.x-0.065+.126*(1.86-q.y)-.059*n.x;
  float wedge=exp(-sq(openingWidth*3.27473)-sq((q.y-2.41486)*1.373));
  float rho=(2.84*soot+2.26*fire)*contact*controls.z*ageWindows17.y;
  // Only the ground sheet feels deck drag. A cutoff at every height
  // used to erase a roll while its shadow continued to cross the fire.
  // Density falls on the upstream side of the manifold wall.
  // Slow the ground flow at the foot while its top spills over.
  float screen=smoothstep(3.62,4.26,p.z+.131*n.x)*
   (1.-smoothstep(-1.16,-.127,p.x+.083*f.x));
  float floorMask=max(deckDrag(q,n.a,lead),screen*(1.-ageWindows17.z));
  // Low lateral spray is swept up under the heads. Leave the cold
  // feet and reflected layer visible beneath the hot curtain.
  float turned=smoothstep(1.688,2.47339,abs(q.x)+.088*n.x);
  float clearance=.19759*turned*ageWindows17.w*(1.-ageWindows18.x);
  floorMask=max(floorMask,1.-smoothstep(-.166,.14,q.y-clearance+.069*f.a));
  float skim=1.-smoothstep(.029,.45672,p.y);
  rho*=1.-.437*contactWave*skim;
  rho*=1.-floorMask;
  rho*=1.-(.997-.098*ageWindows18.y)*smoothstep(.17,.66,wake)*ageWindows18.z;
  // Open a wake in the lee of the lifting front plate. The front
  // narrows at the lip and widens as the two rolls draw apart.
  rho*=1.-.983*wedge*channel;
  float cleft=sq((q.x-0.70394+.0141*q.z)*2.014)+sq((q.y-2.987+.3649*q.z)*1.98);
  rho*=1.-.997*cooling*(1.-smoothstep(.368,1.83,cleft));
  if(overturn>0.){
   float venting=smoothstep(1.84,2.81,q.y+.14*n.y)*sat(1.-sq((q.x-.461)*1.86));
   rho*=1.-.946*returnFlow*venting;
  }
  // Only the first gap remains unlit. The thin sheet starts to
  // transmit the returning light before it reaches the next foot.
  float joinDelay=peel*(1.-.354*ageWindows18.w)*sat(1.12-sq((b.x-.27)*.5364))*sat(1.31-1.25*b.y);
  rho*=1.-.80716*joinDelay;
  float reach=length(vec3((q.x-.24-.31*cooling)*.84,q.y*1.23-1.69,q.z-1.73));
  // Approximate the shadow along the chord through the nearest moving
  // roll. Sample the advected profile in the same basis as the view ray.
  vec3 lightDir=normalize(vec3(0.,1.41,1.76)-q);
  vec3 delta=lightDir;
  delta.yz=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*delta.yz;
  float column=.26*soot;
  for(int j=0;j<2;j++){
   float l=.241+float(j)*.67;
   vec3 ahead=q+lightDir*l;
   vec4 field=eddy((v+delta*l)*.183+vec3(.14*side,.09*age,.12*w));
   ahead+=kick*.34*field.rgb;
   float extent=bulb(vec3(abs(ahead.x)-c.x,ahead.yz-c.yz),
                   rollRadius);
   float drag=deckDrag(ahead,field.a,lead);
   column+=sat(extent+.38*field.a*kick+.2)*(.43+.25*float(j))*(1.-drag);
  }
  float scatter=phaseHG(clamp(dot(lightDir,direction),-1.,1.),.099);
  float falloff=exp(-.55*reach-.8008*column)*(.6005+.1449*scatter);
  float top=sat(.52+.3*offset.y+.31*n.a+.24*f.a);
  float carve=sat(.54+n.y*.48+f.r*.36+grit*.23);
  float edge=sat(1.13-soot-.22*fire);
  float ground=.4+.6*smoothstep(.0,.47,p.y);
  vec3 ambient=vec3(.31,.315,.331)*top*ground*(.71+.43*carve)*exp(-.36*column);
  vec3 halo=vec3(1.,.235,.063)*(8.12+flash*18.)*falloff*(.62+.37*carve+.62*edge);
  float temp=sat(.62+.45*n.a+.41*f.a+.21*grit-.33*age);
  vec3 lit=mix(vec3(1.,.149,.022),vec3(1.,.255,.102),temp);
  vec3 burning=(emission(temp)*.18+lit*(3.12+9.1*flash))*(.51+.52*temp)*fire*exp(-1.89*column);
  burning+=lit*max(0.,max(back,flank)+crust)*27.844*flash*exp(-.7254*column);
  // Warm back-scattering under the rolling fronts. Keep the tops cool
  // while the floor sheds a band of light into the advancing soot.
  float under=sat(1.087-.54*p.y+.28*n.a+.11*f.a);
  float hotEdge=sat(1.21-column+.38*edge);
  halo+=vec3(1.,.223,.063)*(.22+5.68*flash)*under*(.11+1.26*hotEdge);
  // The flame at the hatch cools before the opened seam on the right.
  float front=.78*cooling*(1.-smoothstep(-.91,.16,q.x))*smoothstep(.61,2.4,q.y);
  burning*=(1.-.93*front)*(1.-.27*cooling);
  halo*=1.-.8*front;
  vec3 incandescent=vec3(1.,.245,.074)*max(0.,flash-.13)*(.14+carve*1.48);
  float embers=smoothstep(.14,.75,n.a+.57*f.a)*exp(-sq((p.y-.94)*.67));
  halo+=vec3(1.,.31,.034)*(.19+.68*embers)*sat(1.18-abs(q.x)*.49)*ageWindows19.x;
  float baseGlow=exp(-sq(p.y-.16)*3.5)*sat(1.32-abs(q.x)*.33);
  halo+=vec3(1.,.23,.041)*baseGlow*(.068+2.0188*flash)*(.27+.58*carve+.52*edge);
  float leak=exp(-sq((q.x-1.27)*1.22)-sq((q.y-1.43)*1.2)-sq((q.z-2.13)*.63));
  halo+=vec3(1.,.28,.057)*leak*(2.85*cooling+12.*flash);
  float rim=smoothstep(.44,1.24,column);
  // Dust is entrained above the ground rush, then cools in the lee
  // of each rising head, ahead of the hot core.
  vec3 radiation=halo+burning+incandescent;
  radiation*=1.-.3843*rim;
  radiation*=1.+burst*(.733+.26*edge);
  radiation+=vec3(1.,.253,.092)*3.378*sat(max(hatch,crown))*fire*
    (1.-rim)*(1.-.85*cooling)*ageWindows19.y;
  vec3 color=ambient+max(radiation,vec3(0.))*(1.+.301*reaction+.12*echo)*(1.-.765*late*smoothstep(2.,5.32,q.z));
  float afterglow=exp(-1.53*sq(p.y-1.4929)-.53*sq(q.x-.14)-.087*sq(q.z-3.76));
  color+=vec3(1.,.42,.102)*late*(.004+(1.51+.779*settle)*afterglow);
  float capLight=smoothstep(.096,1.38,offset.y)*ageWindows19.z*smoothstep(.4,1.29,abs(q.x));
  color=mix(color,vec3(.296,.279,.255)*(.69+.43*carve),capLight);
  // Fresh light at the rim is amber. The more distant smoke absorbs
  // blue first, and the dark pockets turn over with the moving roll.
  float coals=1.-smoothstep(.55,1.93,p.y);
  color*=mix(vec3(1.),vec3(.844,.99,.88)*(.74+.29*carve+.12*n.a),late);
  color+=vec3(1.,.49,.117)*.091*coals*late*sat(1.3-.62*abs(q.x));
  color+=vec3(1.,.351,.128)*max(0.,crown+crust)*ageWindows19.w*(4.51-2.3*late);
  // Low ash sees the warm return from the disturbed wet film.
  // The raised lip and dense core screen the opposite side.
  if(floorReturn.z>0.){
   vec2 fromImpact=p.xz-floorReturn.xy;
   float reflected=exp(-.81*dot(fromImpact,fromImpact)-2.54*p.y*p.y);
   color+=vec3(1.,.414,.183)*floorReturn.z*reflected*exp(-.78*column);
  }
  // The near rolls scatter light from the cavity beneath the lifted
  // drum. Leave the upper edge cool as the gas sweeps past the crack.
  float bounce=exp(-sq((p.y-1.42)*1.31)-sq((abs(q.x)-.76)*1.46));
  color+=vec3(1.,.36,.091)*bounce*(.77*lift+.181*late)*(.77+.38*carve);
  color+=vec3(1.,.37,.088)*sat(1.25-abs(q.x+.83))*(lift+late)*sat(hatch+.13);
  float opening=exp(-sq(q.x*1.36)-sq((q.y-1.24)*1.48));
  color+=vec3(1.,.34,.095)*opening*.44224*ageWindows20.x;
  color*=max(.16,1.+ageWindows20.y*(.43*n.a+.24*f.a+.22*(hotEdge-.5)-.267));
  // Faster side flow wraps the cooler head in a backlit rim.
  // Advect the variation with the same curl as the opaque shell.
  float headCharge=max(charge,wrapTime);
  if(headCharge>0.){
   vec2 d=vec2(abs(q.x)-c.x+.18332+.5782*side*drift,q.y-c.y+.15718-.3007*drift);
   d+=.1266*n.xy+.062*f.xy;
   // The two sides clear different parts of the saddle. Broaden
   // the right shadow before its head rolls off the lip.
   d.y-=.35192*wrapTime;
   d.x+=.06231*side*wrapTime+acrossFlow*smoothstep(.04,.81,side);
   vec2 span=vec2(1.99612,1.969)-wrapTime*(.64+.36*side)*vec2(.49,.37);
   vec2 chord=d*span;
   float path=exp(-dot(chord,chord)*(1.-.14464*ignition));
   float atten=sat(column*.853+soot*.533+.141*f.a);
   float flankHeat=smoothstep(-.71,.83,side);
   float extinction=2.713+.591*wrapTime-(2.68-.66*ignition)*contactWave*(1.-flankHeat);
   extinction*=1.-.45*travel*flankHeat;
   color*=exp(-extinction*headCharge*path*atten);
   float arch=exp(-sq((length(d*vec2(1.,.8459))-.83472)*2.6244));
   color+=vec3(1.,.5644,.134)*headCharge*(.47898+.324*carve)*arch;
  }
  // Radiance returning from the side leaks around the lower lip.
  // The low sunken band of ash shades the gap between the two rolls.
  if(contactWave>0.){
   float trench=exp(-sq((q.x-.5463)*1.043)-sq((q.y-.28804)*2.34));
   color*=1.-.969*contactWave*trench;
   float bow=exp(-sq((q.x+1.5338)*.88)-sq((q.y-2.328)*1.45));
   color+=vec3(1.,.359,.119)*bow*2.88*contactWave*(.52+.48*carve);
  }
  float shadeBand=ageWindows20.z*(1.-ageWindows20.w);
  color*=1.-shadeBand*soot*rim*.2522*sat(.93+.44*carve-.78*under);
  color+=vec3(.25,.123,.046)*shadeBand*sat(under)*hotEdge;
  // The central pulse lights the advancing edge through the soot.
  // Darken the cores first and let the lower curl stay incandescent.
  color*=1.-.229*spill*sat(column*.78+soot*.76)*smoothstep(.23,1.28,p.y);
  color+=vec3(1.,.316,.088)*gust*sat(.49+spillway)*(.2349+1.3637*under);
  color*=1.-.1776*cooling*smoothstep(.3229,.98,offset.y)*sat(1.07-.43*carve);
  color+=vec3(.3938,.3718,.3449)*cooling*smoothstep(.09,1.09,offset.y);
  if(cooling>0.){
   // Ash above the lifted sleeve catches the cooler roof light.
   // The bent rim blocks most of the flash from the upper rolls.
   float shade=smoothstep(1.6398,2.4679,q.y+.121*q.z+.136*n.y)*smoothstep(.151,.564,abs(q.x-.48));
   color=mix(color,vec3(.213,.201,.193)*(.96+.19*carve),shade*cooling*.5362);
   float gap=sq((q.x+.07)*1.7707)+sq((q.y-1.9603+.0927*q.z)*1.453);
   float curlLight=sq((q.x-2.1474)*2.0514)+sq((q.y-3.0173+.0746*q.z)*1.886);
   color+=vec3(1.,.367,.105)*cooling*(1.4757*exp(-gap)+.7761*exp(-curlLight));
  }
  color*=1.-.98*joinDelay;
  color+=vec3(1.,.364,.109)*2.324*tongue;
  if(ignition>0.){
   // The underside is illuminated by two escape paths until the
   // fast-moving ground flow catches up to the suspended cloud.
   float hotFoot=exp(-sq((q.y-.411)*2.813)-sq((q.x+.16)*.663));
   color+=vec3(1.,.398,.122)*hotFoot*ignition*.7398*(.65+.6*edge);
   color*=1.-ignition*(.2384*fire+.3089*sat(soot*column))*sat(1.66-.56*q.y);
  }
  if(entrained>.002){
   float dust=.791*entrained*controls.z*contact*(1.-floorMask);
   float grey=shadeBand*.42+.58;
   float wrap=exp(-sq((q.y-.9496)*1.136)-sq((abs(q.x)-1.82)*1.3649));
   vec3 cold=vec3(.288,.275,.246)*grey*(.66+.43*carve);
   cold+=vec3(1.,.378,.128)*wrap*(1.4686+.432*carve+.9264*burst)*exp(-.71*column);
   // The outside of the advancing spray sees the flank fires directly.
   float skirtLight=smoothstep(-.081,.469,abs(q.x)-c.x+.19*n.x)*sat(1.6-.74*p.y);
   cold+=vec3(1.,.39,.142)*skirtLight*(1.6952*peel+.461*wrapTime);
   color=mix(color,cold,dust/(rho+dust+.0001));
   rho+=dust;
  }
  if(rebound>0.){
   // The iron door blocks direct light behind the first return.
   float lee=exp(-sq((q.x+.964)*2.758)-sq((q.y-1.677)*1.57));
   color*=1.-.783*lee*rebound;
  }
  if(sootArc>.002){
   // The curling tip carries hot ash with a thin incandescent edge.
   float sootMass=1.371*sootArc*controls.z*contact*(1.-floorMask);
   vec3 amber=vec3(1.,.353,.141)*1.15*(.65+1.21*carve+.262*edge);
   color=mix(color,amber,sootMass/(rho+sootMass+.0001));
   rho+=sootMass;
  }
  if(rearPulse>0.){
   // The moving shoulder screens the hot seam before rolling under.
   float shoulderAsh=exp(-sq((q.x-0.85481-.733*kick)*1.17609)-sq((q.y-1.17439)*1.76));
   color*=1.-0.63415*shoulderAsh*rearPulse;
   // On the far side, the outside of the advancing fold sees hot
   // gas from the open rear seam. The head still shades the interior.
   float outerFold=smoothstep(0.073,0.631,q.x-c.x+.142*n.x);
   float backlit=outerFold*sat(1.329-.574*q.y)*
     exp(-.077*sq(q.z-1.46)-.88*column);
   color+=vec3(1.,.529,.256)*rearPulse*backlit*(5.85+2.93*carve);
   // Cooler spray still lies below the incandescent arc.
   color*=1.-.221*rearPulse*sat(1.09-.461*abs(q.x))*skim;
  }
  if(skimPulse>0.){
   // Ash caught in the expanding ground layer screens the incandescent
   // underside. The warm rebound is limited to the turned-up lip.
   float suspended=smoothstep(.12,.62,soot+.38*fire);
   float ashPath=(1.-smoothstep(.131,.799,q.y+.117*n.y))*suspended;
   color*=exp(-.694*skimPulse*ashPath);
  }
  if(overturn>0.){
   // The leading foot gets little direct light. Thick material on
   // the outside of the turn intercepts most of the low bounce.
   float low=1.-smoothstep(.16,.94,q.y);
   float outer=smoothstep(.52,1.94,abs(q.x-.18)+.13*f.a);
   float footShade=low*(.339+.291*outer)*(1.-.47*settle);
   float flankShade=smoothstep(1.25,2.76,-q.x+.29*n.x)*(.86-.44*settle);
   color*=1.-overturn*max(footShade,flankShade)*smoothstep(2.11,3.72,q.z);
   // Backlight follows the advected folds, leaving a cool cap as
   // fresh smoke reaches the ceiling.
   vec3 emberLight=vec3(1.,.43,.146);
   // Blue is absorbed first as the hot gases approach the colder jacket.
   vec3 mantle=mix(emberLight,vec3(1.128,.423,.079),face*(1.-spent));
   color+=mantle*ridge*(2.43-1.489*returnFlow)*(.648+.82*carve);
   color+=vec3(.243,.233,.227)*ridge*returnFlow;
   float below=sat(1.21-sq((q.y-.61)*1.28)-sq((q.x-.54)*.94));
   color+=emberLight*settle*below*(.364+.267*carve);
   // Advect the suspended ash independently of the source term.
   float mist=eddyWake*(.484+.793*settle)*controls.z;
   vec3 ashLight=emberLight*(1.48-.80352*settle)*(.76+.42*carve);
   color=mix(color,ashLight,mist/(rho+mist+.0001));
   rho+=mist;
   // The lower curl catches the reflected pulse, shaded by the
   // advancing ash. Backlight the outer skin with the nearest fire.
   float belly=exp(-sq((q.y-.426)*1.84)-sq((q.x+.76)*1.22));
   float brow=smoothstep(.82,2.53,q.y+.25*n.y);
   float shoulder=smoothstep(.52,1.71,-q.x+.19*f.a);
   color+=emberLight*echo*.204*(1.-brow)*shoulder;
   color*=mix(vec3(1.),vec3(1.127,.942,.823),overturn);
   color*=1.-.217*overturn*shoulder*brow;
   color+=vec3(1.,.355,.09)*overturn*belly*(.108+1.84*(1.-forwardRoll))*(.68+.64*carve);
   float cavity=exp(-sq((q.x-.897)*1.84)-sq((q.y-1.86+.111*q.z)*1.58));
   color+=vec3(1.,.391,.114)*overturn*cavity*(.013+1.06808*returnFlow);
   float dark=shoulder*sat(.97-.58*brow)*smoothstep(3.25,4.72,q.z);
   color*=1.-overturn*.844*dark;
   float tinder=exp(-sq((q.x+.89)*1.94)-sq((q.y-2.25)*1.09));
   color+=vec3(1.,.31,.062)*tinder*overturn*.9044*(1.-.42*settle);
   float loss=(.495+.13*column)*forwardRoll*(1.-.692*settle);
   color*=1.-loss*exp(-sq((q.x+.536)*1.34)-sq(q.y-2.05));
   color+=vec3(1.,.392,.105)*(.32+.73*carve)*overturn*exp(-sq((q.x+.284)*1.49)-sq((q.y-3.3)*1.4));
   // The lower fold sees the fire reflected from the lifted jacket.
   // The opaque crest intercepts this return above its rolling axis.
   float inner=exp(-sq((abs(q.x-.131)-1.52324)*1.916)-sq((q.y-1.0606)*1.83));
   float crestAsh=smoothstep(1.143,2.667,q.y+.185*n.a);
   float ashColumn=sat(.3*column+.61*soot+.21*f.a);
   color*=1.-.134*crestAsh*ashColumn*shoulderTurn;
   color+=vec3(1.,.397,.102)*inner*shoulderTurn*(.32676+.552*carve);
   // Charring in the head advances from the cool side of the bend
   // into the wake. This leaves the fresh gas below it incandescent.
   float upper=smoothstep(1.81656,2.81182,q.y+.139*n.y-.144*crust);
   float crustShade=sat(.572+.552*column+.33*n.a-.22*f.r);
   float cover=upper*smoothstep(-.187,.649,-q.x+.123*n.x);
   float heatLoss=cover*(.036*shoulderTurn+.998*spent)*crustShade;
   color=mix(color,vec3(.311,.27,.225)*(.694+.486*carve),sat(heatLoss));
   float coldDust=2.81*driftAsh*controls.z*contact;
   float topAsh=smoothstep(.94,1.89,q.y+.195*n.a);
   vec3 dustLight=vec3(.22,.206,.185)*(.731+.62*carve)*(.37+.973*topAsh);
   dustLight+=vec3(1.,.318,.064)*(.867-.587*forwardRoll)*(1.-.9*topAsh)*(.77+.39*carve);
   float skin=smoothstep(.57,1.62,-q.x-.16*f.a);
   dustLight*=1.-.416*skin*(1.-.52*topAsh);
   color=mix(color,dustLight,coldDust/(rho+coldDust+.0001));
   rho+=coldDust;
   // The torn jacket shields a pocket of ash low on the return.
   // Later the core shines through the thinner wake on either side.
   float recess=exp(-sq((q.x-.72)*1.496)-sq((q.y-.761)*2.627));
   color*=1.-.526*shoulderTurn*recess;
   // Backlit material on the returning arc follows the leading front
   // down the side of the saddle before the spray cools.
   float slotGlow=exp(-sq((abs(q.x+.049)-1.065)*1.982)-sq((q.y-0.601)*1.761));
   color+=vec3(1.,.392,.128)*slotGlow*shoulderTurn*(0.014+.162*carve);
   float windowGlow=exp(-sq((abs(q.x-.19)-.892)*1.741)-sq((q.y-1.487)*2.117));
   color+=vec3(1.,.419,.124)*windowGlow*returnFlow*(.168+.127*carve)*(1.-.75*settle);
   color*=1.-.56012*settle*low*outer;
  }
  if(age<.267){
   // Gas at the advancing edge rolls inward, with the jet core
   // radiating through an uneven, cooler sleeve of entrained soot.
   vec2 turn=vec2(abs(q.x)-1.3304-.412*kick,q.y-1.08241-.459*kick)+.065*n.xy;
   float shaft=sq((turn.x+.4298*turn.y)*2.36683)+sq(turn.y*2.743);
   float skinCool=exp(-shaft)*skinPhase;
   color*=1.-.389*skinCool*sat(soot+.472+column*.639);
   // A cooler core travels out with the lower branch. Sample the
   // path across it after advecting with the same breakup as the jet.
   vec2 stem=vec2(q.x-.404-.471*kick,q.y-1.12215-.26*kick)+.066*n.xy;
   stem.x-=.1878*stem.y;
   float shield=exp(-sq(stem.x*2.988)-sq(stem.y*2.68996));
   color*=1.-.99*shroud*shield;
   float outerBend=exp(-sq((abs(q.x)-1.594-.37975*kick)*2.13416)-sq((q.y-2.278)*1.98873));
   color+=vec3(1.,.488,.184)*outerBurn*outerBend*1.405*(.687+.474*carve);
   float seamGas=(2.6616*collar+1.199*drain+1.992*branchRoll)*controls.z*contact;
   vec3 seamHeat=vec3(1.,.472,.177)*(1.262+10.341*collar+1.145*carve+1.458*drain+.287*branchRoll);
   color=mix(color,seamHeat,seamGas/(rho+seamGas+.0001));
   rho+=seamGas;
   // The leading tongue is whiter inside the arch. Its shadow
   // persists in the slower ground flow until the faces separate.
   float flame=(discharge*.57+hatchFlare*1.36862)*controls.z*contact*(1.-floorMask);
   vec3 radiance=vec3(1.,.433,.153)*(2.012+1.674*carve+1.574*hatchFlare);
   color=mix(color,radiance,flame/(rho+flame+.0001));
   rho+=flame;
   rho*=1.-.996*leeShade;
   color*=1.-.53643*leeShade;
   float dustMass=(furl*1.2616+2.0592*jamb)*controls.z;
   vec3 dustColor=vec3(.11,.062,.041)*(.82+.385*carve)*(1.-.986*jamb);
   color=mix(color,dustColor,dustMass/(rho+dustMass+.0001));
   rho+=dustMass;
  }
  sampleGas(gas,color,rho*ds,dist);
 }
 return gas;
}
#endif
// A depth-clipped chord through dusty air around each caged lamp. The
// anisotropy makes the suspended dust brighten as the lens faces the source.
void pool(inout Layer gas,vec3 center,vec3 scale,vec3 radiance,float strength){
 if(strength<=0.)return;
 vec3 a=(ro-center)/scale,b=rd/scale;
 float mid=-dot(a,b)/dot(b,b);
 vec3 local=a+b*mid;
 float r=1.-dot(local,local);
 if(r<=0.)return;
 float halfPath=sqrt(r/dot(b,b));
 float lo=max(0.,mid-halfPath),hi=min(farT,mid+halfPath);
 if(hi<=lo)return;
 float d=.5*(lo+hi);
 vec3 p=ro+rd*d;
 vec3 lamp=center+vec3(0.,.65*scale.y,0.);
 float scatter=phaseHG(dot(rd,normalize(lamp-p)),.36);
 float dust=.71+.43*eddy(.38*p-vec3(.017,.062,.012)*t).a;
 Layer haze=emptyLayer();
 sampleGas(haze,radiance*(.53+.46*scatter),strength*dust*r*r*(hi-lo),d);
 merge(gas,haze);
}
${composite?`uniform highp sampler2D stagedLight,stagedMoment;
Layer stagedLayer(){
 ivec2 pixel=ivec2(gl_FragCoord.xy);
 return Layer(texelFetch(stagedLight,pixel,0),texelFetch(stagedMoment,pixel,0).r*256.);
}
`:''}void main(){
 vec4 q=lens*vec4(st*2.-1.,-1.,1.);
 vec3 dir=normalize(q.xyz);
 ro=eye[3].xyz;
 rd=mat3(eye)*dir;
 localRo=(vesselInverse*vec4(ro,1.)).xyz;
 localRd=mat3(vesselInverse)*rd;
 float depth=texture2D(surface,st).r;
 float nearZ=planes.x,farZ=planes.y;
 farT=nearZ*farZ/((farZ-(farZ-nearZ)*depth)*-dir.z);
 jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 Layer gas=emptyLayer();
 #ifdef RELEASE
 ${composite?'merge(gas,stagedLayer());':'merge(gas,stack());'}
 merge(gas,rupture());
 if(age<.42){
  // Reconstruct the first moment of the preceding steam, in ray metres.
  vec4 cloud=texture2D(previousLayer,st);
  float z=texture2D(previousDepth,st).r;
  float dist=nearZ*farZ/((farZ-(farZ-nearZ)*z)*-dir.z);
  merge(gas,Layer(cloud,dist*cloud.a));
 }
 #else
 Layer remaining=emptyLayer();
${roof?` if(!roofOnly){
  merge(remaining,jet(false));
  merge(remaining,jet(true));
  merge(remaining,hearth());
  merge(remaining,condensate());
 }
 if(age>0.&&!roofOnly){
  float fade=1.-smoothstep(.0,.42,age);
  gas.light=remaining.light*fade;
  gas.moment=remaining.moment*fade;
 }else{
  Layer roof=stack();
  if(roofOnly){
   gl_FragColor=roof.light;
   gl_FragDepth=roof.moment*(1./256.);
   return;
  }
  merge(gas,roof);
  merge(gas,remaining);
 }
`:` merge(remaining,jet(false));
 merge(remaining,jet(true));
 merge(remaining,hearth());
 merge(remaining,condensate());
 if(age>0.){
  float fade=1.-smoothstep(.0,.42,age);
  gas.light=remaining.light*fade;
  gas.moment=remaining.moment*fade;
 }else{
  merge(gas,stack());
  merge(gas,remaining);
 }
`} #endif
 #ifndef RELEASE
 if(age<=0.){
 #endif
 // Settling exhaust below the door. The low cloud screens the black web
 // of the saddle, then breaks up as the first pressure front passes.
 float settling=controls.y*smoothstep(3.23,4.32,t)*(1.-smoothstep(.012,.13,age));
 if(settling>0.){
  float curl=smoothstep(8.61,12.75,t);
  pool(gas,vec3(-.137,.543,2.581),vec3(1.094,.64,1.089),
    mix(vec3(.069,.057,.051),vec3(.386,.123,.039),curl),settling*(.48+.116*drive.x));
 }
 pool(gas,vec3(-1.71,2.27,1.92),vec3(1.45,1.65,1.53),vec3(.58,.436,.28),.059*smoothstep(.95,2.22,t));
 pool(gas,vec3(1.051,3.765,-3.52),vec3(1.74,2.01,1.72),vec3(.48,.347,.226),.064);
 pool(gas,vec3(.09,3.57,.26),vec3(2.78,3.01,2.86),vec3(.18,.215,.272),.016);
 float burstPower=1.-smoothstep(.32,.59,age);
 // The first coiling flame lights the dust carried into the rafters.
 if(age>0.)pool(gas,vec3(-1.9438,5.51,1.56),vec3(2.11,1.12,1.2183),
  vec3(1.288,0.968,.169),0.2928*drive.w*smoothstep(.034,.22,age)*(1.-smoothstep(.501,.91,age)));
 if(age>0.)pool(gas,vec3(-.454,1.365,2.24224),vec3(5.16636,4.53227,4.21),vec3(1.87397,.93208,.2059),(.033+.031*burstPower)*drive.w);
 #ifndef RELEASE
 }
 #endif
 float focus=gas.moment*-dir.z/max(.0001,gas.light.a);
 gl_FragDepth=gas.light.a<.001?depth:clamp((farZ-farZ*nearZ/max(focus,.001))/(farZ-nearZ),0.,1.);
 gl_FragColor=gas.light;
}`

const volume=raymarch()

async function turbulence(){
 let bytes=await shared.unpackLighting?.('boiler-flow')
 if(!bytes){
  const data=await fetch(new URL('./assets/boiler-flow.rgba',import.meta.url))
  if(!data.ok)throw new Error(`Boiler flow request failed (${data.status})`)
  bytes=new Uint8Array(await data.arrayBuffer())
 }
 if(bytes.byteLength!==64**3*4)throw new Error('Missing or incomplete boiler turbulence field')
 const field=new T.Data3DTexture(bytes,64,64,64)
 field.format=T.RGBAFormat
 field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping
 field.minFilter=field.magFilter=T.LinearFilter
 field.needsUpdate=true
 return field
}

export async function atmosphere(){
 const {mist,ready}=prepareAtmosphere()
 await ready
 return mist
}

export function prepareAtmosphere(){
 const gas=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const layer=()=>new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const target=layer(),steam=layer()
 const mat=shader(`
 varying vec2 st;
 void main(){
  st=uv;gl_Position=vec4(position.xy,0.,1.);
 }`,volume,{previousLayer:null,previousDepth:null,flow:null,surface:null,lens:null,eye:null,vesselInverse,frontVent,flue,seamHeight,quality:0,planes:new T.Vector2(),controls:V(),drive:new T.Vector4(),floorReturn:V(),valveReturn:0,t:0,age:-1},
 {depthFunc:T.AlwaysDepth,blending:T.NoBlending})
 const u=mat.uniforms,embers=cinders(gas)
 // Compile two smaller ray marchers. The extra pass is needed only
 // while the last valve steam is still crossing the fireball.
 const release=new T.ShaderMaterial({
  vertexShader:mat.vertexShader,fragmentShader:volume,defines:{RELEASE:1},
  uniforms:u,depthFunc:T.AlwaysDepth,blending:T.NoBlending
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 gas.add(quad)
 let stage=null, steamActive=false, roofActive=false
 function prepareStage(renderer){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return
  const gl=renderer.getContext()
  const buffer=new T.WebGLRenderTarget(1,1,{type:T.FloatType,depthTexture:new T.DepthTexture(1,1,T.FloatType),
   depthBuffer:true,stencilBuffer:false,samples:0,generateMipmaps:false,
   minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  buffer.depthTexture.minFilter=buffer.depthTexture.magFilter=T.NearestFilter
  const previous=renderer.getRenderTarget()
  let ok=false
  try{
   renderer.setRenderTarget(buffer)
   ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
  }finally{renderer.setRenderTarget(previous)}
  if(!ok){buffer.dispose();return}
  // RGBA32F carries unrounded colour and alpha. Float depth stores
  // the opacity moment scaled by an exact power of two. No depth test
  // clips the gas geometry on this intermediate draw.
  const scene=new T.Scene()
  u.roofOnly={value:false}
  mat.fragmentShader=raymarch(true)
  const composite=new T.ShaderMaterial({
   vertexShader:mat.vertexShader,fragmentShader:raymarch(false,true),defines:{RELEASE:1},
   uniforms:{...u,stagedLight:{value:buffer.textures[0]},stagedMoment:{value:buffer.depthTexture}},
   depthFunc:T.AlwaysDepth,blending:T.NoBlending
  })
  scene.add(new T.Mesh(quad.geometry,mat))
  stage={scene,buffer,composite}
 }
 const mist={
  warm(renderer){
   prepareStage(renderer)
   quad.material=stage?[mat,stage.composite]:[mat,release]
   try{return renderer.compileAsync(gas,ortho)}
   finally{quad.material=mat}
  },
  update({t,gain,variant,blast:age,heat,low,air,crack,pulse,puff,wake,valveReturn}){
   u.floorReturn.value.set(wake.x,wake.z,wake.light)
   u.valveReturn.value=valveReturn
   embers(t,gain,age,heat,puff)
   u.drive.value.set(low,air,crack,pulse)
   u.t.value=t
   u.age.value=age
   u.controls.value.set(variant>=2?0:gain,variant===1?0:heat,gain)
  },
  render(renderer,camera,opaque,scale=1){
   target.texture.type=opaque.texture.type
   const k=Math.min(scale>1?1:.66,Math.sqrt((scale>1?1580000:336000)/(opaque.width*opaque.height)))
   target.setSize(Math.ceil(opaque.width*k),Math.ceil(opaque.height*k))
   u.quality.value=scale>1?1:0
   u.surface.value=opaque.depthTexture
   u.lens.value=camera.projectionMatrixInverse
   u.eye.value=camera.matrixWorld
   u.planes.value.set(camera.near,camera.far)
   embers.view(camera,opaque.depthTexture,target)
   const age=u.age.value
   if(stage&&steamActive&&!(age>0&&age<.42)){
    u.previousLayer.value=null
    u.previousDepth.value=null
    steam.dispose()
    steamActive=false
   }
   if(stage&&roofActive&&age<=0){
    stage.buffer.dispose()
    roofActive=false
   }
   if(age>0&&age<.42){
    steamActive=true
    steam.texture.type=target.texture.type
    steam.setSize(target.width,target.height)
    quad.material=mat
    renderer.setRenderTarget(steam)
    renderer.render(gas,ortho)
    u.previousLayer.value=steam.texture
    u.previousDepth.value=steam.depthTexture
   }
   if(age>0&&stage){
    roofActive=true
    stage.buffer.setSize(target.width,target.height)
    renderer.setRenderTarget(stage.buffer)
    u.roofOnly.value=true
    mat.uniformsNeedUpdate=true
    try{renderer.render(stage.scene,ortho)}
    finally{
     u.roofOnly.value=false
     mat.uniformsNeedUpdate=true
    }
   }
   quad.material=age>0?(stage?stage.composite:release):mat
   renderer.setRenderTarget(target)
   renderer.render(gas,ortho)
   target.texture.depthTexture=target.depthTexture
   return target.texture
  }
 }
 // The sampler type is declared in GLSL. No draw occurs until the
 // original verified texture has been installed on the shared uniforms.
 return {mist,ready:turbulence().then(field=>{u.flow.value=field})}
}
