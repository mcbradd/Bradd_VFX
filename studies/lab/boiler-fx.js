import {T,V,shader} from './common.js'
import {cinders} from './boiler-cinders.js?v=8'

// Ray distances, not view z. Each layer is premultiplied linear radiance plus
// its opacity moment, so soft vapor and bright flame can carry focus depth.
const volume = `
precision highp sampler3D;
varying vec2 st;
uniform sampler3D flow;
uniform sampler2D surface;
uniform mat4 lens,eye;
uniform vec3 controls;
uniform vec2 planes;
uniform float t,age;
uniform vec4 drive; // low band, hiss, seam opening, flash
vec3 ro,rd;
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
 if(a.moment*b.light.a<b.moment*a.light.a){
  a.moment+=(1.-a.light.a)*b.moment;
  a.light+=(1.-a.light.a)*b.light;
 }else{
  a.moment=b.moment+(1.-b.light.a)*a.moment;
  a.light=b.light+(1.-b.light.a)*a.light;
 }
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
 float off=upper?7.76:7.26;
 if(controls.x==0.||t<on||t>off+1.82)return gas;
 vec3 origin=upper?vec3(-.105,3.32,.73):vec3(-.37,2.27,2.74);
 vec2 s=upper?segment(origin-vec3(.98,0.,.88),origin+vec3(.98,3.1,1.)):
              segment(origin-vec3(1.94,.85,0.),origin+vec3(.99,1.16,3.82));
 if(s.y<=s.x)return gas;
 float stepSize=(s.y-s.x)/42.;
 float reach=upper?3.02:2.53+1.16*smoothstep(3.82,5.91,t);
 float forward=phaseHG(dot(rd,normalize(vec3(-.39,.69,-.61))),.38);
 for(int i=0;i<42;i++){
  float dist=s.x+stepSize*(float(i)+jitter);
  vec3 p=ro+dist*rd-origin;
  if(upper)p=p.xzy;
  float d=p.z-((upper&&p.x>0.)?.08:0.);
  if(d<=0.||d>reach)continue;
  float u=d/reach;
  float front=t-d*(.061+.036*d);
  float shut=smoothstep(off,off+.58,front);
  float valve=smoothstep(on,on+.185,front)*(1.-shut);
  if(valve<=0.)continue;
  float r=(.026+.086*d+.014*d*d)*(1.+.22*shut);
  if(upper){
   p.x=abs(p.x)-(.105+.019*d);
   p.y-=.1*u*u;
   r*=.63;
  }else{
   p.x+=.036*d*d;
   p.y-=.022*d*d+.14*shut*d;
  }
  if(length(p.xy)>2.15*r)continue;
  vec3 advect=vec3(p.xy*.95,(.19*d+.052*d*d)-t*1.56);
  vec4 n=eddy(advect);
  vec4 f=eddy(advect*2.92+n.xyz*.17+vec3(0.,0.,.61*t));
  vec4 g=eddy(advect*6.85+f.xyz*.18);
  float shear=.21+1.04*u+.33*shut;
  float h=length(p.xy/r+(n.xy+.32*f.xy+.16*g.xy)*shear);
  float wet=smoothstep(.033,.225,d+.023*h+.01*n.a);
  float edge=1.12-h*h+(.54*n.a+.31*f.a+.15*g.a)*(.38+shear);
  float density=smoothstep(-.26,.94,edge)*wet*valve;
  density*=(.81+.28*drive.y)*mix(11.6,1.09,sqrt(u))*(1.-smoothstep(.28,.99,u));
  float lit=exp(-.42*sat(1.-p.y/r)*sat(edge));
  float scatter=(.52+.32*forward)*(.56+.61*lit+.39*n.a+.21*g.a);
  vec3 light=mix(vec3(.49,.493,.51),vec3(.54,.45,.344),.23+.55*u)*scatter;
  sampleGas(gas,light,density*stepSize*controls.x,dist);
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
 vec2 s=segment(vec3(-1.25,.12,1.33),vec3(1.25,3.9,6.46));
 if(controls.y==0.||s.y<=s.x)return gas;
 float ds=min(.068,(s.y-s.x)/25.);
 ds=max(ds,(s.y-s.x)/68.);
 for(int i=0;i<68;i++){
  float dist=s.x+ds*(float(i)+jitter);
  if(dist>=s.y||gas.light.a>.993)break;
  vec3 p=ro+rd*dist;
  float z=p.z-2.34;
  if(z<.13&&p.y<1.46&&abs(p.x)<.49&&p.y>.77){
   float h=(p.y-.78)*1.47;
   vec3 q=p*vec3(1.7,.81,1.3)-vec3(0.,1.73*t,t*.21);
   vec4 n=eddy(q);
   vec4 f=eddy(q*2.6+.23*n.xyz);
   float strand=sin(32.*p.x+9.*p.z+2.7*n.x+1.2*sin(8.1*t));
   float tongue=.74-h*.88+.91*n.a+.42*f.a+.15*strand-2.4*p.x*p.x;
   float flame=smoothstep(.04,.19,h)*smoothstep(-.14,.23,tongue)*
      (1.-smoothstep(-.39,.16,z))*(1.-smoothstep(.31,.405,abs(p.x)));
   // The arched iron lintel is solid. Die out inside its profile.
   flame*=1.-smoothstep(1.368-.39*p.x*p.x,1.45-.39*p.x*p.x,p.y);
   float core=.33+.56*tongue+.23*drive.x+.14*f.y;
   sampleGas(gas,emission(core)*controls.y,6.85*ds*flame*controls.y,dist);
  }
  if(z<0.)continue;
  float u=z/4.12, pulse=t-z*(.059+.021*z);
  float first=smoothstep(3.94,4.04,pulse)*(1.-smoothstep(6.56,6.91,pulse));
  float second=smoothstep(7.49,7.69,pulse)*(1.-smoothstep(9.14,9.51,pulse));
  float push=first+second;
  // Old exhaust coasts clear while the new hot column turns upward.
  // Blending their densities avoids bending the entire jet at once.
  float r=.148+.105*z+.019*drive.x;
  float drift=.034*sin(z*3.-t*6.)*z;
  float jetY=p.y-1.11-.011*z*z+drift;
  float upY=p.y-1.11-1.17*z*z+drift;
  float rise=1.-smoothstep(.24,.78,push);
  float y=mix(jetY,upY,rise*(1.-smoothstep(.29,.84,z)));
  float downdraft=smoothstep(10.36,12.95,t);
  if(downdraft>0.&&z<1.77&&p.y<1.64){
   vec3 w=vec3(p.x,p.y-.86,z-.49)*vec3(2.67,2.62,1.83);
   vec4 gust=eddy(.23*w-vec3(.0,-.39,.28)*t);
   w+=.45*gust.xyz;
   float fume=sat(1.31-dot(w,w)+.91*gust.a);
   vec3 scatter=vec3(1.47,.445,.122)*(.45+gust.a*.28)*(.25+.7*p.y);
   sampleGas(gas,scatter,fume*ds*controls.y*downdraft*1.85,dist);
  }
  if(abs(p.x)>r*2.25||min(abs(jetY),abs(upY))>r*2.65)continue;
  vec3 q=vec3(p.x*.59,y*.58,z*(.24+.045*z)-t*1.18);
  // Roll the leading shear layer back toward the grate as momentum drops.
  float turn=.69*sin(5.5*z-t*8.4)*u+.27*rise;
  q.yz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*vec2(q.y,.31*z)+vec2(-.19*t,q.z-.31*z);
  vec4 n=eddy(q);
  vec4 f=eddy(q*2.81+.21*n.xyz+vec3(0.,.37*t,0.));
  float grit=eddy(q*6.4+.23*f.xyz).a;
  vec2 offset=(.28+.88*u)*n.xy+.35*f.xy;
  vec2 v=vec2(p.x,jetY)/r+offset;
  vec2 vUp=vec2(p.x,upY)/(r+.12*z)+offset;
  float dsq=dot(v,v);
  float curl=1.13+.91*n.a+.59*f.a+.24*grit;
  float body=push*smoothstep(-.31,.96,curl-dsq)
    +(1.-push)*smoothstep(-.31,.96,curl-dot(vUp,vUp)-1.07*z*z);
  dsq=min(dsq,dot(vUp,vUp)+.74*z*z);
  float density=body*(1.-smoothstep(.08,.83,u))*(2.71-1.6*u);
  float plume=smoothstep(2.81,3.4,t)*mix(.87,1.09,push);
  float hot=exp(-z*(1.17+.96*rise))*sat(.88-.31*dsq+.35*n.a+.18*f.a);
  float shade=exp(-.73*body*(1.-.52*sat(v.y+.43)));
  vec3 smoke=vec3(.044,.040,.037)*(.47+shade);
  vec3 light=vec3(3.21,1.11,.33)*hot*(.46+.75*shade+.21*grit);
  light+=emission(hot+.13*f.a)*(.14+.24*push);
  sampleGas(gas,smoke+light,density*ds*controls.y*plume,dist);
 }
 return gas;
}


// Drifting steam around the shoulders and the stack. At the seam the
// leakage picks up the longitudinal glow before the surrounding air lights.
Layer condensate(){
 Layer gas=emptyLayer();
 vec2 s=segment(vec3(-3.19,.14,-3.96),vec3(3.72,6.35,4.29));
 if(s.y<=s.x)return gas;
 float ds=(s.y-s.x)/48.;
 float plume=controls.x*smoothstep(4.25,6.25,t);
 float relief=smoothstep(7.34,8.83,t);
 if(plume==0.&&t<10.4)return gas;
 float split=drive.z*min(1.,controls.y*1.5);
 for(int i=0;i<48;i++){
  float dist=s.x+ds*(float(i)+jitter);
  vec3 p=ro+dist*rd;
  vec4 n=eddy(p*.29-vec3(.02,.33,.03)*t);
  vec4 f=eddy(p*1.14+.16*n.xyz-vec3(.02,.89,.03)*t);
  vec3 q=p+.25*n.xyz+.12*f.xyz;
  float textureWeight=sat(.41+1.12*n.a+.55*f.a);
  float h=max(p.y-4.9,0.);
  vec2 a=q.xz-vec2(.19*h,-1.31);
  float soot=sat(1.17-dot(a,a)/sq(.31+.41*h))*smoothstep(4.89,4.95,p.y);
  float top=sat(1.-dot(q.xz-vec2(.31,-1.88),q.xz-vec2(.31,-1.88))/.36);
  float height=p.y-3.3;
  vec2 valve=q.xz-vec2(-.11*height,.73);
  float reliefGas=sat(1.-dot(valve,valve)/sq(.21+.24*max(0.,height)))*relief;
  float side=sat(1.-sq((q.x-1.63)/.58))*sat(1.-sq((q.y-1.53)/1.82))*
    (sat(1.-sq((q.z-1.57)/.63))+sat(1.-sq((q.z+.15)/.51)));
  float steam=side*.58+(top*.68+reliefGas*1.42)*smoothstep(3.23,3.49,p.y);
  // Cool exhaust pools against the ceiling. The firebox sheds a slower
  // carbon-rich trail after the second horizontal pulse loses momentum.
  float bank=smoothstep(7.51,10.06,t)*sat(1.-sq((q.y-5.99)/.88))*
    sat(1.-sq((q.x-.18)/3.34)-sq((q.z+.52)/3.68));
  float lift=q.y-1.31;
  vec2 trail=q.xz-vec2(-.21*lift,2.57+.076*lift);
  float exhaust=smoothstep(7.38,9.87,t)*smoothstep(.03,.51,lift)*
    sat(1.-dot(trail,trail)/sq(.29+.155*max(lift,0.)));
  soot+=.81*bank;
  soot*=1.-smoothstep(6.09,6.3,p.y);
  float seam=sat(1.-sq((p.x-1.42)/.29)-sq((p.y-1.64)/.147))*smoothstep(1.77-4.5*sat(split),2.08-4.5*sat(split),p.z)*(1.-smoothstep(1.74,2.11,p.z));
  seam*=.14+.86*smoothstep(-2.3,1.98,p.z);
  float carbon=plume*soot*1.65+controls.y*.98*exhaust;
  float droplets=plume*steam+split*seam;
  float shade=.69+n.a*.45+f.a*.21;
  vec3 pale=vec3(.34,.34,.35)*shade;
  vec3 ash=mix(vec3(.024,.021,.019),vec3(.131,.129,.128),sat(shade-.3*carbon));
  ash+=vec3(.71,.184,.034)*exhaust*exp(-2.4*max(0.,lift));
  vec3 color=mix(pale,ash,carbon/max(.001,droplets+carbon));
  color+=vec3(2.8,.56,.045)*split*seam;
  float density=(droplets+carbon)*textureWeight;
  sampleGas(gas,color,density*ds,dist);
 }
 return gas;
}

// Pressure front. Uplift is slower at the cold edge. The ground surge
// gathers into rolls on both sides of a hotter, low-density central wake.
float bulb(vec3 p,vec3 rad){
 vec3 d=p/rad;
 return 1.-dot(d,d);
}
Layer rupture(){
 Layer gas=emptyLayer();
 vec2 s=segment(vec3(-5.4,.003,-4.75),vec3(8.6,8.,10.));
 if(s.y<=s.x||controls.z<=0.||age<=0.)return gas;
 float w=1.-exp(-age*1.48);
 float kick=1.-exp(-age*4.51);
 float shock=1.-exp(-age*3.83);
 float flash=exp(-age*4.5)*(.76+.24*drive.x);
 float cooling=smoothstep(.42,1.04,age);
 float ds=(s.y-s.x)/76.;
 for(int i=0;i<76;i++){
  float dist=s.x+ds*(float(i)+jitter);
  if(gas.light.a>.995)break;
  vec3 p=ro+dist*rd;
  // Local lateral and longitudinal coordinates along the escape route.
  vec3 q=vec3(.87*p.x-.493*p.z,p.y,.493*p.x+.87*p.z);
  float side=2.*smoothstep(-1.78,1.78,q.x)-1.;
  vec3 c=vec3(1.31+w*.79+.17*side,.51+.86*w+.38*sq(age)+side*.18,1.74+w*3.47+age*.81);
  vec3 offset=vec3(abs(q.x),q.yz)-c;
  float curl=age*2.47+.22*offset.z;
  vec3 v=vec3(q.x,offset.yz);
  v.yz=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*v.yz;
  vec4 n=eddy(v*.183+vec3(.14*side,.09*age,.12*w));
  vec4 f=eddy(v*.65+n.xyz*.145+vec3(.15,.12*age,0.));
  float grit=eddy(v*2.25+f.xyz*.23).a;
  float wisps=eddy(v*4.7+f.xyz*.36).a;
  float breakup=.43+.57*kick;
  float crust=breakup*(.73*n.a+.46*f.a+.26*grit+.142*wisps);
  // Compress gas into a turbulent rim. Offset the two halves so the
  // mushroom fronts do not grow and turn in mirror symmetry.
  crust+=.132*sin(3.17*q.x+q.z-5.3*age)*kick;
  vec3 b=q+breakup*(.52*n.xyz+.26*f.xyz);
  float roll=bulb(vec3(abs(b.x)-c.x,b.yz-c.yz),vec3(.21+kick*.68+w*.78+.045*side,.27+kick*.72+w*.77+.10*side,.26+kick*.88+.68*w));
  float surge=bulb(offset+vec3(.26,.73,-.43)+.24*f.rgb,vec3(.28+w*.87,.21+w*.68,.19+w*.7));
  float foot=bulb(vec3(abs(b.x)-1.46,b.y-.15,b.z-1.85-w*3.-age),vec3(.2+1.48*shock,.12+.52*w,.52+1.53*w));
  float back=bulb(b-vec3(2.15+kick*1.67,.72+age*.87,-.94),vec3(.27+2.44*shock,.28+2.55*w,.42+2.65*w));
  float skirt=bulb(vec3(b.x,b.y-.09,b.z-1.-w*3.44),vec3(.6+2.87*shock,.08+.54*kick,.12+2.17*kick));
  float cap=bulb(b-vec3(-.95+w*.88,3.24+.97*age+b.x*.6,1.56+w*2.48),vec3(.34+w*.99,.16+w*.48,.53+w*.73));
  float flank=bulb(b-vec3(-1.49-kick*2.03,.42+.79*w,1.12+.71*w),vec3(.13+2.24*shock,.19+1.44*shock,.27+1.35*shock));
  float wall=max(max(max(roll,foot),max(back,flank)),max(surge,max(skirt*.47,cap-1.8*(1.-smoothstep(.29,.93,age)))));
  // Flash burning outward at the opening, through the side, and at the rear.
  float hatch=bulb(b-vec3(-1.33-.19*cooling,1.33+1.19*age,2.09+.29*w),vec3(.42+.71*kick,.42+1.21*kick,.37+1.17*w));
  float tear=bulb(b-vec3(1.51,1.13,.53),vec3(.66+1.13*kick,.27+.98*kick,.92+1.19*kick));
  float crown=bulb(b-vec3(1.27,2.78+1.35*age,-1.28),vec3(.08+.76*kick,.22+1.13*kick,.59+1.12*kick));
  float underside=bulb(b-vec3(.08,.43,1.72+w),vec3(.31+1.69*shock,.07+.64*kick,.32+1.66*shock));
  // The first tongue comes through the side seam. The deck surge, grate
  // and far wall respond a beat later, so no floating bulbs precede it.
  float sideJet=bulb(p+breakup*.27*f.xyz-vec3(1.42+.84*kick,1.58-.57*kick,.82),
                      vec3(.24+1.39*kick,.088+.91*kick,1.24+kick));
  float origin=1.-smoothstep(.017,.096,age);
  float core=max(max(max(hatch-.9*origin,tear-1.24*origin),crown-1.22*origin),
                 max(underside-1.41*origin,sideJet))+crust;
  wall-=1.64*origin;
  float shell=wall+crust+.09*kick*(1.-abs(f.g));
  float lip=.035+smoothstep(-.5,.6,n.y+.4*f.r)*.21;
  float contact=smoothstep(.0,lip,p.y);
  if(max(shell,core)<-.25)continue;
  float soot=smoothstep(-.22,.53,shell);
  float fire=smoothstep(-.2,.62,core);
  // Keep an oblique low-density path above the ground surge. The
  // boiler remains visible through this gap as the lobes roll past it.
  float wake=exp(-sq((q.x+.05)*.93)-sq((q.y-1.90+.12*q.z+.35*q.x)*.97));
  float rho=(3.31*soot+2.53*fire)*contact*controls.z*smoothstep(-.012,.061,age);
  rho*=1.-.976*smoothstep(.23,.95,wake)*smoothstep(.22,.81,age);
  float reach=length(vec3((q.x-.24-.31*cooling)*.84,q.y*1.23-1.69,q.z-1.73));
  // Approximate the shadow along the chord through the nearest moving
  // roll. Sample the advected profile in the same basis as the view ray.
  vec3 lightDir=normalize(vec3(0.,1.41,1.76)-q);
  vec3 delta=lightDir;
  delta.yz=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*delta.yz;
  float column=.26*soot;
  for(int j=0;j<3;j++){
   float l=.165+float(j)*(.18+.14*float(j));
   vec3 ahead=q+lightDir*l;
   vec4 field=eddy((v+delta*l)*.183+vec3(.14*side,.09*age,.12*w));
   ahead+=kick*.52*field.rgb;
   float extent=bulb(vec3(abs(ahead.x)-c.x,ahead.yz-c.yz),
                   vec3(.21+kick*.68+w*.78,.27+kick*.72+w*.77,.26+kick*.88+.68*w));
   column+=sat(extent+.64*field.a*kick+.2)*(.36+.19*float(j));
  }
  float falloff=exp(-.65*reach-1.52*column);
  float top=sat(.52+.3*offset.y+.31*n.a+.24*f.a);
  float carve=sat(.54+n.y*.48+f.r*.36+grit*.23);
  float edge=sat(1.13-soot-.22*fire);
  float ground=.4+.6*smoothstep(.0,.47,p.y);
  vec3 ambient=vec3(.174,.189,.207)*top*ground*(.49+carve)*exp(-.4*column);
  vec3 halo=vec3(1.,.269,.062)*(11.6+flash*49.)*falloff*(.58+.66*carve+1.03*edge);
  float temp=sat(.62+.45*n.a+.41*f.a+.21*grit-.33*age);
  vec3 lit=mix(vec3(1.,.135,.009),vec3(1.,.40,.094),temp);
  vec3 burning=(emission(temp)*.69+lit*(2.67+25.*flash))*(.25+temp)*fire*exp(-.42*column);
  burning+=lit*max(0.,max(back,flank)+crust)*22.*flash;
  // The flame at the hatch cools before the opened seam on the right.
  float front=cooling*(1.-smoothstep(-.91,.16,q.x))*smoothstep(.61,2.4,q.y);
  burning*=(1.-.93*front)*(1.-.27*cooling);
  halo*=1.-.8*front;
  vec3 incandescent=vec3(1.,.265,.039)*max(0.,flash-.13)*(.14+carve*1.48);
  float embers=smoothstep(.14,.75,n.a+.57*f.a)*exp(-sq((p.y-.94)*.67));
  halo+=vec3(1.,.31,.034)*(.24+.71*embers)*sat(1.18-abs(q.x)*.49)*smoothstep(.27,.93,age);
  float baseGlow=exp(-sq(p.y-.16)*3.5)*sat(1.32-abs(q.x)*.33);
  halo+=vec3(1.,.23,.041)*baseGlow*(.36+3.42*flash)*(.27+carve+.83*edge);
  float leak=exp(-sq((q.x-1.27)*1.22)-sq((q.y-1.43)*1.2)-sq((q.z-2.13)*.63));
  halo+=vec3(1.,.28,.057)*leak*(2.85*cooling+12.*flash);
  sampleGas(gas,ambient+halo+burning+incandescent,rho*ds,dist);
 }
 return gas;
}
// A depth-clipped chord through dusty air around each caged lamp. The
// anisotropy makes the suspended dust brighten as the lens faces the source.
void pool(inout Layer gas,vec3 center,vec3 scale,vec3 radiance,float strength){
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
void main(){
 vec4 q=lens*vec4(st*2.-1.,-1.,1.);
 vec3 dir=normalize(q.xyz);
 ro=eye[3].xyz;
 rd=mat3(eye)*dir;
 float depth=texture2D(surface,st).r;
 float nearZ=planes.x,farZ=planes.y;
 farT=nearZ*farZ/((farZ-(farZ-nearZ)*depth)*-dir.z);
 jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 Layer gas=emptyLayer();
 if(age>0.){
  merge(gas,rupture());
 }
 if(age<.42){
  Layer remaining=emptyLayer();
  merge(remaining,jet(false));
  merge(remaining,jet(true));
  merge(remaining,hearth());
  merge(remaining,condensate());
  float fade=1.-smoothstep(.0,.42,age);
  remaining.light*=fade;remaining.moment*=fade;
  merge(gas,remaining);
 }
 pool(gas,vec3(-2.43,2.61,1.68),vec3(1.45,1.65,1.53),vec3(.58,.436,.28),.059*smoothstep(.95,2.22,t));
 pool(gas,vec3(1.27,3.79,-3.29),vec3(1.74,2.01,1.72),vec3(.48,.347,.226),.064);
 pool(gas,vec3(.09,3.57,.26),vec3(2.78,3.01,2.86),vec3(.18,.215,.272),.016);
 if(age>0.)pool(gas,vec3(.4,1.31,1.95),vec3(6.15,5.53,5.44),vec3(2.41,.93,.366),.047*drive.w);
 float focus=gas.moment*-dir.z/max(.0001,gas.light.a);
 gl_FragDepth=gas.light.a<.001?depth:clamp((farZ-farZ*nearZ/max(focus,.001))/(farZ-nearZ),0.,1.);
 gl_FragColor=gas.light;
}`

export async function atmosphere(){
 const data=await fetch(new URL('./assets/boiler-flow.rgba',import.meta.url))
 if(!data.ok)throw new Error(`Boiler flow request failed (${data.status})`)
 const bytes=new Uint8Array(await data.arrayBuffer())
 if(bytes.byteLength!==64**3*4)throw new Error('Missing or incomplete boiler turbulence field')
 const field=new T.Data3DTexture(bytes,64,64,64)
 field.format=T.RGBAFormat
 field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping
 field.minFilter=field.magFilter=T.LinearFilter
 field.needsUpdate=true
 const gas=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const mat=shader(`
 varying vec2 st;
 void main(){
  st=uv;gl_Position=vec4(position.xy,0.,1.);
 }`,volume,{flow:field,surface:null,lens:null,eye:null,planes:new T.Vector2(),controls:V(),drive:new T.Vector4(),t:0,age:-1},
 {depthFunc:T.AlwaysDepth,blending:T.NoBlending})
 const u=mat.uniforms,embers=cinders()
 gas.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 return {
  update({t,gain,variant,blast:age,heat,low,air,crack,pulse,puff}){
   embers(t,gain,age,heat,puff)
   u.drive.value.set(low,air,crack,pulse)
   u.t.value=t
   u.age.value=age
   u.controls.value.set(variant>=2?0:gain,variant===1?0:heat,gain)
  },
  render(renderer,camera,opaque,scale=1){
   target.texture.type=opaque.texture.type
   const k=Math.min(.78*scale,Math.sqrt((scale>1?1580000:465000)/(opaque.width*opaque.height)))
   target.setSize(Math.ceil(opaque.width*k),Math.ceil(opaque.height*k))
   u.surface.value=opaque.depthTexture
   u.lens.value=camera.projectionMatrixInverse
   u.eye.value=camera.matrixWorld
   u.planes.value.set(camera.near,camera.far)
   renderer.setRenderTarget(target)
   renderer.render(gas,ortho)
   target.texture.depthTexture=target.depthTexture
   return target.texture
  }
 }
}
