import {gustTracks,squalls,blownGrains} from './squalls.js?v=1'
import {smokeTracks} from './impact-smoke.js?v=1'
import {decodeWind} from './wind-codec.js?v=1'
import {flightPoint,flightRadius,panePoint} from './flight-world.js?v=64508'

// One 3D atlas per scale. A snapshot occupies a single brick. Constrain
// trilinear filtering to cell centres in that brick, then interpolate time.
const velocity=`
float shardHeat(vec3 p,vec3 bomb){
 float core=exp(-3.5*length(p-bomb))*(1.-smoothstep(181.,185.,frame));
 for(int i=0;i<2;i++){
   vec4 load=lavaLoads[i];
   core+=.62*load.w*exp(-5.*length(p-load.xyz));
 }
 return core;
}
uniform sampler3D localAir, valleyAir;
uniform vec4 localMin, valleyMin;
uniform vec3 localSize, valleySize;
vec3 tile(float n,vec3 counts){
 return vec3(mod(n,counts.x),mod(floor(n/counts.x),counts.y),floor(n/(counts.x*counts.y)));
}
vec4 unpackWind(vec4 q){
 vec3 v=(q.rgb*255.-128.)/127.;
 return vec4(6.*v*abs(v),q.a);
}
vec4 readWind(sampler3D grid,vec3 p,float time,vec4 corner,vec3 shape,vec3 counts,float period){
 vec3 cell=clamp((p-corner.xyz)/corner.w,vec3(.5),shape-.5)/shape;
 float key=clamp(time,0.,360.)/period;
 vec3 a=(tile(floor(key),counts)+cell)/counts;
 vec3 b=(tile(ceil(key),counts)+cell)/counts;
 return mix(unpackWind(textureLod(grid,a,0.)),unpackWind(textureLod(grid,b,0.)),fract(key));
}
vec4 localFlow(vec3 p,float f){
 return readWind(localAir,p,f,localMin,localSize,vec3(6),2.);
}
vec4 valleyFlow(vec3 p,float f){
 return readWind(valleyAir,p,f,valleyMin,valleySize,vec3(5,4,5),4.);
}
float localWeight(vec3 p){
 vec3 d=p-localMin.xyz;
 vec3 m=min(d,localSize*localMin.w-d);
 return smoothstep(.0,.43,min(m.x,min(m.z,p.y-localMin.y)));
}
`

// A seed identifies a sequence of finite-lived particles. Only sample the
// interval from birth to the requested exposure. No previous frame state.
const grains=velocity+`
uniform highp sampler2D sources;
uniform vec3 bomb;
uniform float budget;
out vec4 pigment;
out vec4 shape;
out vec3 facet;
uint mixBits(uint v){
 v^=v>>16;v*=0x7feb352du;v^=v>>15;v*=0x846ca68bu;v^=v>>16;
 return v;
}
uint state;
float rnd(){state=mixBits(state+0x9e3779b9u);return float(state>>8u)/16777216.;}
vec3 noise3(){float x=rnd();float y=rnd();return vec3(x,y,rnd());}
vec3 emission(int f,int row){
 return texelFetch(sources,ivec2(clamp(f,0,360),row),0).xyz;
}
// Resolve contacts smaller than the 11.25 cm flow cells. The carrier
// already contains solid motion. Correct the remaining inward slip.
void slide(inout vec3 p,inout vec3 v,vec3 a,vec3 b,float radius){
 vec3 arm=b-a;
 float t=clamp(dot(p-a,arm)/max(.000001,dot(arm,arm)),0.,1.);
 vec3 d=p-(a+t*arm);
 if(dot(d,d)<radius*radius){
   vec3 n=d*inversesqrt(max(.000001,dot(d,d)));
   p+=radius*n-d;
   v-=min(0.,dot(v,n))*n;
 }
}
bool insideLab(vec3 p){
 vec2 q=p.xz+vec2(1.28,.94);
 vec2 lab=vec2(dot(q,vec2(.31,.951)),dot(q,vec2(.951,-.31)));
 return abs(lab.x+1.116)<1.793&&abs(lab.y+1.107)<1.181&&p.y> -2.536;
}
${blownGrains}
void main(){
 gl_Position=vec4(3.,3.,3.,1.);
 gl_PointSize=1.;
 if(gl_VertexID>=BLOWN){scud(gl_VertexID-BLOWN);return;}
 state=mixBits(uint(gl_VertexID)+11939u);
 float roll=rnd();
 float big=rnd();
 bool nearSet=roll<.52;
 bool spout=roll>.79;
 float life=nearSet?mix(22.,48.,rnd()):mix(42.,73.,rnd());
 float offset=rnd()*life;
 float cycle=floor((frame+offset)/life);
 float birth=cycle*life-offset;
 if(!spout&&roll>=.024)state=mixBits(state^uint(int(cycle)+37));
 vec3 seed=noise3();
 vec3 p,impulse=vec3(0.);
 float opacity=1.,thermal=0.;
 bool puff=false;
 // Correlated emissions make streamlines legible. Each little filament
 // shares a release region and pulse but straddles multiple wind cells.
 // Vary the drag within the packet so fines peel away from the clinker.
 bool filament=gl_VertexID>=ORDINARY;
 float entrain=0.;
 if(filament){
   uint chip=state;
   state=mixBits(uint(gl_VertexID-ORDINARY)/36u+6217u);
   float band=rnd();
   float period=mix(32.,51.,rnd());
   float skew=period*rnd();
   float onset=frame+skew-13.*seed.z;
   float packet=floor(onset/period);
   birth=packet*period-skew+13.*seed.z;
   state=mixBits(state^uint(int(packet)+135));
   vec3 src=noise3();
   float gust=rnd();
   int k=int(clamp(birth,0.,359.));
   nearSet=true;
   spout=true;
   life=period;
   float lane=seed.z-.5;
   if(band<.48){
     // Trace the shear layer at the upstream glove, elbow, shoulder,
     // helmet and pack. The release is carried by the moving surface.
     int part=band<.18?4+int(src.x*2.):band<.29?10+int(src.x*2.):
              band<.39?12+int(src.x*2.):band<.45?9:6;
     vec3 a=emission(k,part),b=emission(k+1,part);
     vec3 velocity=(b-a)*24.;
     entrain=smoothstep(.09,1.14,length(velocity));
     float radius=part==9?.211:part==6?.19:.124;
     float theta=(src.z-.5)*4.7+lane*.8;
     vec3 normal=normalize(vec3(cos(theta),src.y*1.6-.86,sin(theta)));
     p=mix(a,b,clamp(birth-float(k),0.,1.))+normal*radius;
     vec3 shear=cross(normal,velocity-vec3(-.81,.07,-.32));
     impulse=velocity*.65+shear*(.53+.42*gust)+normal*.21;
     opacity=.36+.88*entrain;
   }else if(band<.72){
     // Wind hits the pressure wall and turns along the reveal, then
     // curls round its upper and side edges in the pressure solve.
     vec3 n=vec3(.951,0.,-.31),along=vec3(.31,0.,.951);
     float edge=mix(-1.67,.65,src.x);
     p=vec3(-1.28,-.27-2.19*src.y,-.94)+along*edge+n*(.16+.23*src.z);
     impulse=along*(-.47-.64*gust)+vec3(0.,-.37-.32*src.x,0.);
     opacity=.47+.45*gust;
   }else{
     // A ribbon of airborne dust upstream. Shear stretches it around
     // the worker even when he is standing still.
     vec3 torso=emission(k,7);
     p=torso+vec3(.36+src.x*.91,.97-1.66*src.y,.35+(src.z-.5)*1.85);
     p.y=min(p.y,-.096);
     impulse=vec3(-.85-.45*gust,-.17+.31*src.z,-.29);
     opacity=.65+.45*gust;
   }
   state=chip;
   p+=vec3(.15,.082,.142)*(noise3()-.5)+vec3(.012,.052,.09)*lane;
   puff=rnd()<.17;
 }else if(spout){
   // Emission follows the pose, the incoming meteor and the hard
   // fragment. Flecks leave the lee side of the shock.
   float event=rnd();
   vec3 radial=normalize(noise3()-.5+vec3(.0001));
   float extent=rnd();
   puff=rnd()<.32;
   if(event<.49){
     birth=112.+68.9*seed.x;
     if(frame<birth||frame>birth+56.)return;
     life=mix(19.,56.,seed.y);
     int f=int(birth);
     vec3 a=emission(f,0),b=emission(f+1,0);
     vec3 tangent=normalize(b-a);
     vec3 radius=normalize(radial-dot(radial,tangent)*tangent);
     p=mix(a,b,fract(birth))+radius*(.17+extent*.19)-tangent*.065;
     impulse=14.*(b-a)+cross(radius,tangent)*(.44+1.26*seed.z)+radius*.39;
     // The gas leaving the shell is optically thin at first. As it
     // slows, soot and larger fragments collect in the wake.
     float entrained=smoothstep(7.,23.,frame-birth);
     opacity=mix(puff?0.02:.28,1.,entrained);
     thermal=.72;
     nearSet=birth>172.;
   }else if(event<.72){
     bool windowHit=seed.x<.49;
     birth=(windowHit?181.:203.)+seed.y*(windowHit?4.:3.);
     life=26.+seed.z*39.;
     vec3 n=vec3(.951,0.,-.31);
     p=windowHit?emission(181,3)+n*.08:emission(203,0)+vec3(0.,.055,0.);
     p+=radial*(.03+.142*extent);
     impulse=radial*(.38+1.98*rnd());
     if(windowHit)impulse+=n*(1.41-dot(impulse,n)*.68);
     else{
       // The chip ploughs the powder outward before the gust picks it
       // up. Spread a fixed mass over the growing projected area.
       impulse.xz*=vec2(1.49,1.33);
       impulse.y=-abs(impulse.y)*.87-.19;
       if(puff){
         float radius=.028+.054*seed.x;
         float scale=radius/(radius+.124*max(0.,frame-birth)/life);
         opacity*=0.72*scale*scale;
       }
     }
     nearSet=true;
     thermal=windowHit?.2:0.;
   }else if(event<.88){
     int stride=int(floor(seed.x*4.));
     int f=stride==0?48:stride==1?64:stride==2?81:96;
     birth=float(f)+seed.y*5.;
     p=emission(f,1+(stride%2))+radial*.115;
     p.y=clamp(p.y,-.129,-.054);
     impulse=vec3(radial.x,-.53*abs(radial.y)-.14,radial.z)*(.57+extent);
     life=20.+seed.z*24.;
     nearSet=true;
     opacity=.84;
   }else{
     // Fine powder carried on the moving gauntlets and backpack.
     // A mixture of steady fallout and short, correlated packets
     // dislodged when the gloves come free and the arms recoil.
     birth=seed.x*359.;
     if(seed.z<.64)birth=(seed.x<.42?31.:seed.x<.76?181.:295.)+extent*16.;
     int part=4+int(seed.y*3.);
     vec3 a=emission(int(birth),part),b=emission(int(birth)+1,part);
     p=mix(a,b,fract(birth))+radial*(part==6?.25:.122);
     impulse=18.*(b-a)+radial*.29;
     if(part!=6 && seed.z<.64)impulse.y-=.18;
     opacity=.49+.51*min(1.,length(impulse));
     nearSet=true;
     life=15.+31.*extent;
   }
 }else if(nearSet){
   if(roll<.024){
     // Loose ash comes off the sill as the leading pressure wave
     // strikes. Stagger the shedding along the edge of the casting.
     float edge=mix(-.47,.22,seed.x);
     birth=181.+4.6*abs(edge+.16)+4.7*seed.y;
     if(frame<birth||frame>birth+32.)return;
     float reach=.087+.024*seed.z;
     p=vec3(-1.28+.31*edge+.951*reach,-.981-.09*edge,-.94+.951*edge-.31*reach);
     p+=.026*(noise3()-.5);
     spout=true;
     puff=big<.35;
     opacity=puff?.52:.84;
     impulse=vec3(.62+2.12*rnd(),-.24-.92*seed.z,-.29+1.6*rnd());
     impulse.x+=1.49;
     life=14.+18.*seed.z;
   }else if(roll<.112){
     // Narrow ribbons lift from the apron. Vary the release point
     // along each crest, then let the same flow carry every grain.
     float stripe=floor(seed.x*5.);
     float phase=birth*.066+stripe*3.47;
     float x=.72+stripe*.24+.31*sin(phase);
     float z=(stripe-2.)*.87+.47*cos(phase*.81)+.31*(seed.x*5.-stripe);
     p=vec3(x,-.052-.17*seed.y,z)+.214*(noise3()-.5);
     float scour=smoothstep(-.6,.85,sin(phase)+.47*cos(phase*1.6));
     opacity=.26+.69*scour;
     puff=big<.34;
     impulse=vec3(-.53-.44*scour,-.23-.42*scour,-.23)*(1.+seed.y);
   }else{
     p=localMin.xyz+seed*localSize*localMin.w;
     if(big>.77 && rnd()<.31)p.y=-.36*seed.y-.07;
     if(rnd()<.27)p.z-=2.2;
   }
 }else{
   p=mix(vec3(-9.,-7.9,-8.),vec3(10.4,-.06,15.5),seed);
 }
 float age=frame-birth;
 if(age<0.||age>=life||insideLab(p))return;
 // Exact exponential drag with piecewise constant carrier speed. Accumulate
 // displacement analytically inside each fixed interval. Coarser particles
 // retain more inertia, settle faster, and turn more slowly in the curls.
 float mass=big*big;
 float drag=filament?mix(14.,7.,mass):mix(11.,3.5,mass);
 float settling=puff?.026:mix(.043,.245,mass);
 float stride=filament?2.4:nearSet?3.:5.;
 vec3 v=impulse;
 float omega=0.,spinAngle=0.;
 for(int i=0;i<22;i++){
   float t=float(i)*stride;
   if(t>=age)break;
   float h=min(stride,age-t);
   float f=birth+t+.5*h;
   vec4 u;
   float blend=localWeight(p);
   if(blend>.0){
     u=localFlow(p,f);
     if(blend<1.)u=mix(valleyFlow(p,f),u,blend);
   }else u=valleyFlow(p,f);
   vec3 w=u.xyz+vec3((wind-.5)*.32,settling,0.);
   if(i==0)v+=w*(filament?.82:spout?.26:.91);
   if(filament&&blend>.0){
     // Resolve a smaller curl where the coarse wake rolls up. Its
     // amplitude is gated by measured vorticity, and it travels with
     // the carrier. Each pair of transverse waves is divergence free.
     vec3 q=p*16.+vec3(.53,-.09,.28)*f;
     vec3 a=sin(q.yzx+vec3(1.21,2.65,.46));
     vec3 b=cos(q.zxy+vec3(.24,1.1,3.21));
     w+=(a+b)*(.065+.29*smoothstep(.072,.62,u.w))*blend;
   }
   float dt=h/24.,loss=1.-exp(-drag*dt);
   p+=w*dt+(v-w)*(loss/drag);
   // Deposited particles stop moving for the rest of this lifetime.
   if(p.y>=0.)return;
   if(insideLab(p)){
     if(!filament)return;
     // Catch sub-cell crossings of the pressure wall. Remove the
     // inward normal and keep the tangential velocity along the jamb.
     vec3 n=vec3(.951,0.,-.31);
     float gap=dot(p+vec3(1.28,0.,.94),n);
     if(gap<-.048)return;
     p+=n*(.086-gap);
     v-=n*min(0.,dot(v,n));
     w-=n*min(0.,dot(w,n));
   }
   v=mix(v,w,loss);
   int k=int(max(0.,birth+t+h+.5));
   if(k>=111&&k<=232){
     vec4 rock=texelFetch(sources,ivec2(k,0),0);
     slide(p,v,rock.xyz,rock.xyz,rock.w+.003);
   }
   if(blend>.0&&p.y> -2.22&&p.y<-.026){
     vec3 chest=emission(k,7);
     if(length(p.xz-chest.xz)<1.13){
       vec3 hips=emission(k,8);
       vec3 helmet=emission(k,9);
       slide(p,v,helmet,helmet,.185);
       slide(p,v,hips,chest,.189);
       slide(p,v,emission(k,6),emission(k,6)+vec3(0.,.17,0.),.138);
       for(int side=0;side<2;side++){
         vec3 elbow=emission(k,10+side);
         slide(p,v,emission(k,12+side),elbow,.10);
         slide(p,v,elbow,emission(k,4+side),.088);
         vec3 boot=emission(k,side==0?1:2);
         slide(p,v,boot,hips,.095);
       }
     }
   }
   omega=max(omega*.82,u.w);
   spinAngle+=h*u.w;
 }
 float floorFade=smoothstep(.0,.041,-p.y);
 if(floorFade<=0.)return;
 if(insideLab(p))return;
 vec3 world=anchored(p);
 vec4 clip=project(world);
 float z=clip.w;
 if(z<.19||max(abs(clip.x),abs(clip.y))>1.15*z)return;
 gl_Position=clip;
 float phase=age/life;
 float appear=smoothstep(0.,spout?.075:.17,phase)*(1.-smoothstep(.68,1.,phase));
 // Fog belongs to the grain's own distance. A flake crossing the
 // skyline stays just as close as it was in front of the helmet.
 float depthFade=smoothstep(.34,.97,z)*exp(-.026*z-.006*z*z)*(1.-smoothstep(10.,21.,z));
 // Tumbling irregular ash, with a rare softly defocused nearby fragment.
 float size=mix(.00138,.00648,pow(big,5.3))*(nearSet?1.:2.04);
 if(!spout&&big>.991)size*=1.21;
 if(spout)size*=1.33;
 if(filament)size=.00134+.00262*big*big;
 float aspect=resolution.x/resolution.y;
 float lens=(1152./704.)*resolution.y*min(1.,.55*aspect)*mix(1.,1.48,1.-smoothstep(.54,1.16,aspect));
 float radius=size*lens/z;
 float angle=6.283185*seed.y+age*(.032+seed.z*.17)+spinAngle*.24;
 float edge=abs(sin(angle));
 vec3 cv=turnCamera(v);
 vec2 screenMotion=cv.xy-cv.z*cameraPoint(world).xy/z;
 float exposure=length(screenMotion)*lens*(.0063+.004*big)/z;
 if(filament)exposure=clamp(length(screenMotion)*lens*(.014+.012*seed.x)/z,0.,14.*resolution.y/704.);
 float blur=.55+resolution.y/704.*1.83*max(0.,1.4/z-.64);
 float major=radius+.5*exposure+blur;
 float minor=radius*(.24+.69*edge)+blur;
 if(puff){
   major=(.028+.054*seed.x+.124*phase)*lens/z;
   minor=major*(.38+.52*big);
 }
 if(filament&&puff){
   major=(.023+.041*seed.x+.045*phase)*lens/z+.75*exposure;
   minor=major*(.23+.38*big);
 }
 float a=atan(screenMotion.y,screenMotion.x+.00001)-angle;
 float heading=angle+(mod(a+1.570796,3.141593)-1.570796)*smoothstep(.3,1.75,exposure);
 if(filament&&puff)heading=angle+a+.32*(seed.y-.5);
 float diameter=clamp(2.*major,1.,puff?108.:30.);
 gl_PointSize=diameter;
 shape=vec4(cos(heading),sin(heading),major/max(.01,minor),puff?1.:0.);
 facet=vec3(seed.y,edge,seed.z);
 float cover=clamp(radius*radius/(major*minor),.0,1.);
 float sun=pow(max(0.,dot(normalize(turnCamera(vec3(.46,-.26,.85))),normalize(cameraPoint(world)))),4.);
 float rim=smoothstep(.54,.997,edge)*(.27+.73*rnd());
 float heat=thermal*exp(-age*.09)+(.1+.91*energy)*smoothstep(110.,120.,frame)*shardHeat(p,bomb);
 float light=clamp(.12+.42*sun+.53*rim+.68*heat,0.,1.);
 bool dark=rnd()<.42;
 vec3 ash=dark?vec3(.062,.052,.052):mix(vec3(.294,.249,.227),vec3(.96,.76,.57),light);
 ash+=vec3(.89,.31,.064)*heat*(.39+.61*rim);
 float alpha=opacity*floorFade*appear*depthFade*budget;
 alpha*=puff?.258*(.56+omega):min(.96,(.41+rim*.47+.24*omega)*sqrt(cover)*1.39);
 if(puff){
   // Fine powder catches the incandescent wake in transmission.
   float inner=smoothstep(.24,.87,heat);
   ash=mix(vec3(.172,.159,.157),vec3(.77,.42,.21),.08+.30*sun+.51*heat);
   ash=mix(ash,vec3(1.12,0.5,.067),inner);
   alpha*=1.-0.77*inner;
 }
 // Accumulated soot veils pale flakes away from direct furnace
 // light. Leave lofted powder and hot debris lit from within.
 if(!dark && !puff){
   float soot=smoothstep(60.,136.,frame)*(1.-smoothstep(222.,287.,frame));
   float shadow=soot*(1.-smoothstep(.075,.58,heat));
   ash*=1.-shadow*vec3(.31,.33,.34);
 }
 if(filament){
   float churn=smoothstep(.054,.51,omega);
   float streak=smoothstep(.18,1.1,length(v));
   vec3 powder=mix(vec3(.42,.375,.33),vec3(.92,.783,.615),.24+.29*sun+.26*rim+.17*churn);
   ash=mix(powder,vec3(.077,.062,.055),dark?.87:.04);
   ash+=vec3(.47,.162,.028)*heat;
   float film=puff?.079+.072*churn:.37+.24*edge;
   alpha=film*opacity*floorFade*appear*depthFade*budget*(.49+.54*streak+.42*churn);
 }
 // The suit shadows airborne powder. Keep the scattering brighter
 // at the edges of a gust and let hot grains emit their own light.
 if(pass!=2 && p.y<-.12 && p.y> -2.4){
   vec3 body=emission(int(frame),7);
   vec3 hood=emission(int(frame),9);
   vec3 axis=hood-body;
   vec3 nearest=body+axis*clamp(dot(p-body,axis)/max(.001,dot(axis,axis)),-1.45,1.);
   vec3 toSuit=nearest-p;
   vec3 sunDir=normalize(vec3(.46,-.26,.85));
   float reach=clamp(dot(toSuit,sunDir),0.,1.3);
   float shade=1.-smoothstep(.17,.59+.19*reach,length(toSuit-sunDir*reach));
   shade*=1.-smoothstep(.36,1.48,length(toSuit));
   shade*=1.-smoothstep(.045,.39,heat);
   ash*=1.-vec3(.64,.67,.69)*shade;
 }
 if(pass==2)ash=ash*1.18+vec3(.14,.122,.099);
 pigment=vec4(ash,alpha);
}`
const grainPixel=`
uniform highp sampler2D sceneDepth;
in vec4 pigment;
in vec4 shape;
in vec3 facet;
out vec4 pixel;
void main(){
 if(view()==1)discard;
 float d=texelFetch(sceneDepth,ivec2(gl_FragCoord.xy),0).r;
 if(gl_FragCoord.z>=d)discard;
 vec2 q=gl_PointCoord*2.-1.;
 q=mat2(shape.x,-shape.y,shape.y,shape.x)*q;
 q.y*=shape.z;
 float r=dot(q,q);
 if(r>1.)discard;
 float a;
 if(shape.w>.5){
   float gap=.03/max(.0002,1.0002-d)-.03/max(.0002,1.0002-gl_FragCoord.z);
   float fold=sin(q.x*8.+4.*facet.x+q.y*3.)*cos(q.y*5.-facet.z*11.+q.x*2.);
   a=(1.-r)*(1.-r)*(.86+.29*fold)*smoothstep(0.,.088,gap);
 }else{
   q.x+=.19*q.y*(facet.x-.5);
   float chip=max(q.y*.93-.49*q.x,abs(q.x+.23*q.y)+.61*abs(q.y-facet.x*.12));
   float edge=mix(chip,max(abs(q.x),abs(q.y+.48*q.x)),facet.z);
   a=1.-smoothstep(.24,1.,mix(r,edge,.54));
 }
 pixel=vec4(pigment.rgb,pigment.a*a);
}`

// Composite transmittance in a small buffer. March in metres along the
// inverse camera ray and stop at the depth of the closest opaque surface.
// R is extinction, G the warm fraction, B a depth guide, A cloud discharge.
const fullscreen=`
void main(){
 vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(q*2.-1.,0.,1.);
}`
const suspension=velocity+`
uniform highp sampler2D sceneDepth;
uniform sampler3D field;
uniform vec2 fogSize;
uniform vec3 bomb;
layout(location=0) out vec4 pixel;
vec3 inverseTurn(vec3 v){
 return vec3(dot(v,turnCamera(vec3(1,0,0))),dot(v,turnCamera(vec3(0,1,0))),dot(v,turnCamera(vec3(0,0,1))));
}
float noiseAt(vec3 p){return textureLod(field,p/64.,0.).r;}
${squalls}
void main(){
 vec2 uv=gl_FragCoord.xy/fogSize;
 float aspect=resolution.x/resolution.y;
 float lens=1152./352.*min(1.,.55*aspect)*mix(1.,1.48,1.-smoothstep(.54,1.16,aspect));
 vec3 slope=inverseTurn(vec3((uv*2.-1.)*vec2(aspect,-1.)/lens,1.));
 vec3 dir=normalize(slope);
 vec3 eye=focus-anchor+inverseTurn(vec3(0.,0.,-distanceToTarget));
 // At quarter-pixel ties a normalized nearest sample may round to
 // a different row after driver specialization. Use integer centres.
 ivec2 tap=(2*ivec2(gl_FragCoord.xy)+1)*textureSize(sceneDepth,0)/(2*ivec2(fogSize));
 float z=.03/max(.0002,1.0002-texelFetch(sceneDepth,tap,0).r);
 // The near-field grid ends well before the remote cone. Recover
 // the geological depth for the thin air above the turbulent basin.
 float rangeDepth=texelFetch(sceneDepth,tap,0).r;
 float farZ=.024891/max(.000004,1.0000035-rangeDepth);
 float ridge=smoothstep(410.,820.,farZ)*(1.-smoothstep(2000.,2500.,farZ));
 float stop=mix(min(z*length(slope),26.),clamp(farZ/96.,12.,19.),ridge);
 // Decode the rock's approach in the same scale as its wake.
 // The distance-to-camera field alone would bury the entire shell
 // behind the valley's maximum optical length until it reached us.
 float crustShade=0.;
 if(frame>=111. && frame<159.){
   vec3 center=approachPoint(bomb,frame)-eye;
   float r=.19*(1.+95.*pow(1.-smoothstep(111.,159.,frame),2.));
   float offset=length(center-dir*dot(dir,center));
   float nearBody=smoothstep(.68,.94,(rangeDepth>.999045?farZ:z)*length(slope)/length(center));
   // The survey scale changes nonlinearly. Recover the front surface
   // along this ray before integrating the illuminated ash in front.
   float travel=1.-smoothstep(154.,159.,frame);
   float shell=(1.-smoothstep(r*.73,r*.99,offset))*nearBody;
   float front=sqrt(max(0.,.163*.163-pow(offset*.19/r,2.)));
   crustShade=travel*shell*step(0.,dot(dir,center));
   stop=mix(stop,min(stop,length(bomb-eye)-front),crustShade);
 }
 powder=ashStreams(eye,dir,stop);
 float t=frame/24.;
 float phase=pow(max(0.,dot(dir,normalize(vec3(.52,-.20,.83)))),5.);
 float pulse=exp(-abs(frame-127.)*.056)+exp(-abs(frame-346.)*.065);
 // The overcast moves downwind. Directional fill drops
 // under the cloud bank while grazing light from the vent survives.
 float lee=1.-smoothstep(.064,.42,dir.x+.05*dir.z);
 float lid=smoothstep(.015,.21,-dir.y)*lee*(1.-.78*smoothstep(183.,263.,frame));
 float strength=(.53+.73*energy);
 // Ionised pockets jump between lobes of an ash cloud. The two
 // discharges have different origins and propagation directions.
 float strike=frame<161.?frame-65.:frame-261.;
 float arc=exp(-.31*abs(strike))+.87*exp(-.41*abs(strike-6.));
 vec3 cell=frame<161.?vec3(2.69,-4.28,9.45):vec3(5.86,-6.24,11.67);
 vec3 fork=frame<161.?vec3(1.78,-.57,.44):vec3(-3.41,.81,-.51);
 float ion=0.;
 // Low light passes between the two old vents. The cloud bank
 // cuts across it as scoria overtakes the upper valley.
 float opening=smoothstep(3.,55.,frame)*(1.-smoothstep(113.,145.,frame));
 opening+=.26*smoothstep(192.,251.,frame)*(1.-smoothstep(288.,353.,frame));
 float tr=1.,light=0.,heat=0.;
 // Midpoint samples avoid stippling across the fast, hot wake.
 float span=stop/float(STEPS);
 for(int i=0;i<STEPS;i++){
   // Allocate more intervals to the close cloud of entrained fines.
   float x=(float(i)+.5)/float(STEPS);
   float dt=span*(.45+1.1*x);
   vec3 p=eye+dir*(stop*x*(.45+.55*x));
   float local=localWeight(p);
   vec4 u=local>=1.?localFlow(p,frame):valleyFlow(p,frame);
   if(local>0. && local<1.)u=mix(u,localFlow(p,frame),local);
   float spin=smoothstep(.03,.54,u.w);
   // Windrows shear off the bank. The weather volume carries material
   // across the valley while the finer grid pulls it around the suit.
   vec3 advect=p-vec3(-.56+.26*(wind-.5),.038,-.245)*t;
   vec3 v=advect*vec3(1.19,2.51,1.07)-u.xyz*.48;
   float n=noiseAt(v);
   float m=noiseAt(v*2.93+vec3(.31*t,2.3*n,.22*t)-u.xyz*.71);
   float dust=smoothstep(.36,.77,.68*n+.32*m);
   float ground=exp(-abs(p.y+.19+.09*max(0.,p.z)) * 2.96);
   float lifted=smoothstep(.095,.92,-u.y)*(.19+.81*dust);
   float gust=spin*(.16+1.3*dust)+lifted;
   float bank=sin(1.85*advect.z+.93*advect.x+1.47*n);
   float sheet=exp(-abs(p.y+.24+.15*bank+.21*u.y+.12*spin)*6.4);
   float strata=smoothstep(.29,.69,n*.53+m*.47)*sheet;
   // Dense, self-shadowed lobes with a ragged underside roll across
   // the old cone. Keep the larger eddies in lab space during orbits.
   vec3 high=advect*vec3(.255,.431,.229)+vec3(5.78,10.16,2.46);
   float swell=noiseAt(high+vec3(.018*t,.57*n,.11*t));
   float tuft=noiseAt(high*2.3+vec3(swell*1.37,.67*m,.062*t));
   float cloud=smoothstep(.24,.78,.54*swell+.32*tuft+.14*n);
   float ceiling=smoothstep(1.46,4.78,-p.y+2.92*cloud-1.3);
   float basin=smoothstep(2.9,10.8,length(p.xz));
   float layer=max(basin,.92*ceiling);
   float fine=.007+.018*dust+.041*ground*dust;
   // Powder peels away in intermittent coherent gusts. Erosion
   // exposes dark basalt under the leading edge of each veil.
   float wall=smoothstep(.31,.71,swell*.52+tuft*.48+.18*(m-.5));
   // Low powder rolls from the right bank into the lee of the sill.
   // Crossing a sheet with a boot or sleeve reveals the grid curl.
   float front=sin(2.17*advect.z-1.51*advect.x+.83*swell);
   float peeled=exp(-4.9*abs(p.y+.38+.19*front+.34*u.y));
   float sheetLoad=.36*peeled*smoothstep(.42,.77,.49*n+.31*tuft+.20*m);
   float eddy=.092*gust+.42*strata+.059*ground*wall+.28*wall*layer*cloud+sheetLoad;
   // The denser edge of a rolling gust only shows where the wind
   // grid measures rotation. Keep this separate from distance haze.
   float curlDust=local*smoothstep(.056,.46,u.w)*smoothstep(.33,.69,.52*n+.48*m);
   eddy+=.52*curlDust;
   float air=fine+eddy+layer*(.064+.197*cloud)+.093*ceiling*cloud;
   // Fines caught between the saddle and the bottom of the storm.
   float slopeZ=max(0.,p.z);
   float west=smoothstep(3.,9.,p.z)*(1.-smoothstep(.4,3.4,p.x))*
       smoothstep(-5.3,-2.2,p.x+.24*p.z);
   float slot=-p.y-.083*slopeZ-.31*(tuft-.48);
   float shaft=west*smoothstep(-.53,1.08,slot)*(1.-smoothstep(2.51,4.13,slot));
   float veil=shaft*(.76+.24*opening);
   air*=1.-.799*veil;
   // The cone screens the low sun. Project its broad shoulder
   // downwind and soften the shadow as ash blows across the face.
   vec3 offset=p-vec3(5.845,-2.77,10.6);
   float leeDist=dot(offset.xz,vec2(-.45,-.893));
   float crosswind=abs(dot(offset.xz,vec2(.893,-.45)));
   float ridge=.38*max(0.,crosswind-.63)+.067*max(0.,leeDist);
   float shadow=smoothstep(-.27,.31,offset.y-ridge+.24*(tuft-.5))
         *smoothstep(-.46,.62,leeDist)*(1.-smoothstep(6.,13.,leeDist));
   float crater=exp(-.45*length(offset+vec3(0.,.35,0.)));
   float lost=tr*(1.-exp(-air*dt*strength));
   // Silver dust in shadow, copper forward scatter on a sunward lip.
   // Sample optical cover along the same fixed light direction.
   float cover=noiseAt(high+vec3(.35,-.31,.64)+vec3(.018*t,.57*n,.11*t));
   float clear=1.-smoothstep(.18,.85,.67*cover+.33*cloud);
   // The low sun is below the cloud deck. Dense banks bury their
   // interior, leaving a translucent rim on the side facing the vent.
   float skylight=.023+1.37*clear*clear;
   float underside=smoothstep(-1.56,.1,p.y-.13*max(0.,p.z));
   float shelter=1.-.69*underside;
   float bounce=(.062+.81*phase+.132*dust)*(1.-.56*lid);
   bounce*=mix(1.,skylight,layer);
   bounce+=.074*ground+.19*lifted+.035*(1.-cloud)+.19*layer*smoothstep(.51,.89,tuft)*clear;
   // Fines in the near field sit inside the mountain shadow. Gusts
   // carry some particles out into the low, warm grazing light.
   float lip=smoothstep(.24,.68,cloud)*(1.-smoothstep(.69,.92,cloud))*clear;
   bounce*=mix(0.54,1.04,smoothstep(1.1,5.3,-p.y))*shelter;
   bounce+=.29*lip*layer*phase+.15*lifted*clear;
   // Light catches the bank from behind the western peak.
   float trough=west*exp(-1.13*abs(slot-.47-.23*(m-.5)));
   bounce+=.172*shaft*(.12+opening)*(.39+1.31*clear);
   bounce+=.48*trough*(.32+opening)*(.6+.75*clear);
   bounce+=.48*curlDust;
   light+=lost*min(1.,bounce)*(1.-0.82*shadow);
   heat+=lost*crater*(.39+2.97*pulse)*(1.-0.87*shadow);
   if(arc>.016){
     vec3 delta=p-cell-fork*clamp(.14*strike,0.,1.);
     delta.y+=.41*(tuft-.5);

     // The hot core is largely hidden by ash. Escaping skylight
     // outlines the windward curls before decaying into the valley.
     float charge=noiseAt(high*4.1+vec3(0.,swell*.82,.062*t));
     delta.y+=.87*(charge-.45)+.63*(n-.5)+.14*delta.x;
     delta.x*=.63;
     float d2=dot(delta,delta);
     float discharge=1.53*exp(-.33*d2)+2.26*exp(-2.7*d2);
     ion+=arc*discharge*lost*(.21+.59*tuft+1.86*charge*charge);
   }
   tr-=lost;
 }
 // Integrate the compact sources separately to avoid flicker between samples.
 if(frame>=111.){
   for(int i=0;i<3;i++){
     vec4 source=i<2?lavaLoads[i]:vec4(bomb,1.-smoothstep(181.,185.,frame));
     if(source.w<=0.)continue;
     vec3 delta=source.xyz-eye;
     float hit=dot(delta,dir);
     float separation=length(delta-dir*hit);
     float range=smoothstep(-.44,.38,hit)*smoothstep(-.55,.51,stop-hit);
     // Stop the bright exhaust at the crust rather than adding the
     // same billow on top of the shadowed leading face of the clast.
     float exposed=smoothstep(-.21,.024,stop-hit);
     float glow=i<2?.119:.264*(.08+.92*exposed);
     if(i==2){
       // A backlit object also screens the incandescent cloud behind it.
       float rim=(1.-smoothstep(.132,.245,separation))*(1.-exposed);
       float dark=source.w*rim*smoothstep(-.31,-.125,stop-hit);
       heat*=1.-.89*dark;
       light*=1.-.53*dark;
     }
     heat+=glow*exp(-3.7*separation)*range*source.w*strength;
   }
 }
 // Store both sources in the warm band. The independent fourth
 // channel carries the cold light inside the cloud.
 // Backlit ash behind the approaching crust is screened by the rock.
 light+=1.19*heat;
 light*=1.-.78*crustShade;
 tr=mix(tr,1.,.55*crustShade);
 // The sunlit crown is higher than the densest ground suspension.
 tr=mix(tr,1.,.26*ridge);
 light*=1.-.37*ridge;
 pixel=vec4(1.-tr,light,z/(z+4.),ion);
}`

async function getWind(file){
 const version=file==='ash'?45:4
 // Native gzip streams on modern browsers. A prepacked file has its own
 // suffix so a CDN does not mistake it for an HTTP content encoding.
 if(typeof DecompressionStream==='function'){
   try{
     const r=await fetch(new URL(file+'.wind?v='+version,import.meta.url))
     if(r.ok&&r.body){
       const stream=r.body.pipeThrough(new DecompressionStream('gzip'))
       return decodeWind(new Uint8Array(await new Response(stream).arrayBuffer()))
     }
   }catch{ /* A truncated packed response can retry the raw grid. */ }
 }
 const r=await fetch(new URL(file+'.bin?v='+version,import.meta.url))
 if(!r.ok)throw Error('Missing wind cache '+file)
 return r.arrayBuffer()
}

async function loadVolume(file,frames){
 const data=await getWind(file)
 if(data.byteLength<32)throw Error('Truncated Ashfall volume')
 const [x,y,z,n]=new Uint32Array(data,0,4)
 const corner=new Float32Array(data,16,4)
 if(n!==frames||!x||!y||!z||Math.max(x,y,z)>40||data.byteLength!==32+4*x*y*z*n||
    !corner.every(Number.isFinite)||corner[3]<=0)throw Error('Invalid Ashfall velocity grid')
 return {data,x,y,z,n,corner}
}

function upload(gl,{data,x,y,z,n,corner},cols,rows){
 const target=gl.TEXTURE_3D, map=gl.createTexture()
 gl.bindTexture(target,map)
 gl.texStorage3D(target,1,gl.RGBA8,x*cols,y*rows,z*Math.ceil(n/(cols*rows)))
 for(let i=0;i<n;i++){
   const slice=new Uint8Array(data,32+i*x*y*z*4,x*y*z*4)
   gl.texSubImage3D(target,0,i%cols*x,Math.floor(i/cols)%rows*y,Math.floor(i/(cols*rows))*z,x,y,z,gl.RGBA,gl.UNSIGNED_BYTE,slice)
 }
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(target,axis,gl.CLAMP_TO_EDGE)
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(target,key,gl.LINEAR)
 gl.bindTexture(target,null)
 return {map,corner,shape:[x,y,z]}
}

function texture2D(gl,filter){
 const map=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,map)
 for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
 for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,filter)
 return map
}

// Emitter transforms share the baked skin and metre-space collision track.
// Only these fourteen short tracks and the two vector volumes are persistent.
function emitters(gl,operator){
 const data=new Float32Array(361*14*4)
 for(let f=0;f<=360;f++){
   const points=[flightPoint([0,0,0],f),
     operator.point(f,'mixamorig:LeftFoot',.145,-.09,0),operator.point(f,'mixamorig:RightFoot',-.145,-.09,0),panePoint,
     operator.point(f,'Lhand'),operator.point(f,'Rhand'),operator.point(f,'chest',0,-1.44,-.183),
     operator.point(f,'chest',0,-1.385,0),operator.point(f,'hips',0,-1.02,0),
     operator.point(f,'head',0,-1.775,0),operator.point(f,'Lfore'),operator.point(f,'Rfore'),
     operator.point(f,'Lupper'),operator.point(f,'Rupper')]
   for(let i=0;i<points.length;i++)data.set(points[i],4*(i*361+f))
   data[4*f+3]=flightRadius(f)
 }
 const map=texture2D(gl,gl.NEAREST)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,361,14,0,gl.RGBA,gl.FLOAT,data)
 return map
}


// Sparse leaders inside the two charged cells. Build actual branching
// paths in lab space once. The storm layer supplies their scattered light.
function leaders(api){
 const {gl,bind,program}=api
 const arc=program(`
 layout(location=0) in vec3 a;
 layout(location=1) in vec3 b;
 layout(location=2) in vec2 pulse;
 out vec2 ribbon;
 out float shine;
 void main(){
   vec4 A=project(anchored(a)),B=project(anchored(b));
   vec2 axis=(B.xy*A.w-A.xy*B.w)*resolution;
   vec2 normal=vec2(-axis.y,axis.x)*inversesqrt(dot(axis,axis)+1.e-9);
   int i=gl_VertexID%6;
   float w=(i==1||i==2||i==4)?1.:-1.;
   bool end=i==2||i==4||i==5;
   vec4 p=end?B:A;
   float age=frame-pulse.x;
   shine=pulse.y*smoothstep(-2.,0.,age)*exp(-.57*max(0.,age));
   float width=max(1.85,resolution.y*.0055);
   p.xy+=normal*w*width*2.*p.w/resolution;
   gl_Position=p;
   ribbon=vec2(w,end?1.:0.);
 }`,`
 in vec2 ribbon;
 in float shine;
 out vec4 pixel;
 void main(){
   if(view()==1)discard;
   float d=ribbon.x*ribbon.x;
   float glow=.18*exp(-3.2*d)+.93*exp(-56.*d);
   pixel=vec4(.57,.71,1.,glow*shine);
 }`)
 const vertices=[],ranges=[]
 let seed=5817
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5)
 function trace(a,b,at,strength,depth){
   if(depth===0){
     for(let i=0;i<6;i++)vertices.push(...a,...b,at,strength)
     return
   }
   const length=Math.hypot(...b.map((x,i)=>x-a[i]))
   const c=a.map((x,i)=>(x+b[i])*.5+length*rand()*(i===0?.23:.63))
   trace(a,c,at,strength,depth-1)
   trace(c,b,at+.32*length,strength*(.91+.38*rand()),depth-1)
   if(depth===3 && rand()>-.3){
     const tail=c.map((x,i)=>x+length*(rand()+(i===0?.29:.0)))
     trace(c,tail,at+.6*length,.52*strength,2)
   }
 }
 for(const [f,a,b,c] of [[65,[1.12,-4.42,9.53],[3.54,-4.29,9.87],[5.06,-4.91,10.11]],
                         [261,[7.41,-6.78,12.28],[4.45,-5.81,11.72],[1.72,-5.07,10.82]]]){
   const start=vertices.length/8
   trace(a,b,f-1.,.92,5)
   trace(b,c,f+5.,.84,5)
   ranges.push([f,start,vertices.length/8-start])
 }
 const vao=gl.createVertexArray()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW)
 for(const i of [0,1,2]){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12)
 }
 gl.bindVertexArray(null)
 gl.bindBuffer(gl.ARRAY_BUFFER,null)
 return s=>{
   for(const [f,start,count] of ranges){
     if(s.frame<f-3||s.frame>f+15)continue
     bind(arc,s)
     gl.bindVertexArray(vao)
     gl.depthMask(false)
     gl.enable(gl.BLEND)
     gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
     gl.drawArrays(gl.TRIANGLES,start,count)
     gl.blendFunc(gl.ONE,gl.ZERO)
     gl.disable(gl.BLEND)
     gl.depthMask(true)
   }
 }
}

export async function prepareAir(api,field){
 const {gl,program,bind,afterLinks}=api
 const coarse=matchMedia('(pointer:coarse)').matches
 const lightning=leaders(api)
 const ordinary=coarse?36500:69400
 const blown=ordinary+(coarse?8028:15840)
 const total=blown+(coarse?4200:8400)
 const fleck=program(grains.replaceAll('ORDINARY',String(ordinary)).replaceAll('BLOWN',String(blown)),grainPixel)
 const gusts=gustTracks()
 const fog=program(fullscreen,suspension.replaceAll('STEPS',coarse?'11':'19')
      .replaceAll('PUFF_SAMPLES',coarse?'10':'16'))
 const jobs=await Promise.all([loadVolume('ash',181),loadVolume('weather',91)])
 if(!gl.isTexture(field))throw Error('Context changed while preparing ash')
 const smoke=smokeTracks(jobs[0])
 const local=upload(gl,jobs[0],6,6),valley=upload(gl,jobs[1],5,4)
 const surface=gl.createFramebuffer(),layer=gl.createFramebuffer()
 const powder=texture2D(gl,gl.LINEAR)
 const color=texture2D(gl,gl.LINEAR),depth=texture2D(gl,gl.NEAREST),mist=texture2D(gl,gl.LINEAR)
 gl.bindTexture(gl.TEXTURE_2D,null)
 const uniforms=p=>Object.fromEntries(['bomb','sources','budget','localAir','valleyAir','localMin','valleyMin','localSize','valleySize','sceneDepth','fogSize','field','gustTrack[0]','gustMotion'].map(k=>[k,gl.getUniformLocation(p,k)]))
 let particles,volume,sources,w,h,sw,sh
 afterLinks(()=>{particles=uniforms(fleck);volume=uniforms(fog)})
 function attachment(map,slot,width,height){
   gl.bindTexture(gl.TEXTURE_2D,map)
   if(slot===gl.DEPTH_ATTACHMENT)gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,width,height,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
   else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,slot,gl.TEXTURE_2D,map,0)
 }
 function check(){
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Ash surface unavailable')
 }
 function begin(s,operator){
   if(s.pass===1||s.pass===4||!gl.drawingBufferWidth||!gl.drawingBufferHeight)return
   s.smoke=smoke
   if(!sources){
     sources=emitters(gl,operator)
     gl.bindTexture(gl.TEXTURE_2D,null)
   }
   if(w!==gl.drawingBufferWidth||h!==gl.drawingBufferHeight){
     w=gl.drawingBufferWidth;h=gl.drawingBufferHeight
     const factor=Math.max(coarse?3:2.5,w/652)
     sw=Math.ceil(w/factor);sh=Math.ceil(h/factor)
     gl.bindFramebuffer(gl.FRAMEBUFFER,surface)
     attachment(color,gl.COLOR_ATTACHMENT0,w,h)
     attachment(depth,gl.DEPTH_ATTACHMENT,w,h)
     check()
     gl.bindFramebuffer(gl.FRAMEBUFFER,layer)
     attachment(mist,gl.COLOR_ATTACHMENT0,sw,sh)
     attachment(powder,gl.COLOR_ATTACHMENT1,sw,sh)
     gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
     check()
     gl.bindTexture(gl.TEXTURE_2D,null)
   }
   s.surface=surface
 }
 function setup(s,shader,u){
   const clast=flightPoint([0,0,0],s.frame)
   bind(shader,s)
   gl.uniform3fv(u.bomb,clast)
   gl.uniform1i(u.localAir,5)
   gl.uniform1i(u.valleyAir,6)
   gl.uniform4fv(u.localMin,local.corner)
   gl.uniform4fv(u.valleyMin,valley.corner)
   gl.uniform3fv(u.localSize,local.shape)
   gl.uniform3fv(u.valleySize,valley.shape)
 }
 function flakes(s){
   if(!s.surface)return
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,local.map)
   gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_3D,valley.map)
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sources)
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,depth)
   gl.activeTexture(gl.TEXTURE0)
   gl.depthMask(false)
   gl.enable(gl.BLEND)
   gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   setup(s,fleck,particles)
   gl.uniform4fv(particles['gustTrack[0]'],s.gusts.data)
   gl.uniform4fv(particles.gustMotion,s.gusts.motion)
   gl.uniform1i(particles.sceneDepth,3)
   gl.uniform1i(particles.sources,0)
   gl.uniform1f(particles.budget,(coarse?1.28:1.)*(.47+.83*s.energy))
   gl.drawArrays(gl.POINTS,0,total)
   gl.disable(gl.BLEND)
   gl.blendFunc(gl.ONE,gl.ZERO)
   gl.depthMask(true)
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,null)
   gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_3D,null)
   gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,null)
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null)
 }
 function draw(s){
   if(!s.surface)return
   lightning(s)
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,local.map)
   gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_3D,valley.map)
   gl.activeTexture(gl.TEXTURE0)
   gl.disable(gl.DEPTH_TEST)
   gl.bindFramebuffer(gl.FRAMEBUFFER,layer)
   gl.viewport(0,0,sw,sh)
   gl.bindTexture(gl.TEXTURE_2D,depth)
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_3D,field)
   setup(s,fog,volume)
   gl.uniform1i(volume.sceneDepth,0)
   gl.uniform1i(volume.field,2)
   gl.uniform2f(volume.fogSize,sw,sh)
   s.gusts=gusts(s)
   gl.uniform4fv(volume['gustTrack[0]'],s.gusts.data)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.viewport(0,0,w,h)
   gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_3D,null)
   gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,null)
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null)
 }
 return {begin,draw,flakes,color,depth,mist,powder}
}
