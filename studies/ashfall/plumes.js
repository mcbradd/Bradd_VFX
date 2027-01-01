import {flankVent} from './caldera.js?v=27010139'
import {ventPoint} from './flight-world.js?v=64508'
// Raymarch the gases above the fixed caldera vents. Each box is an
// integration domain in world metres. The opaque summit hides the roots.
// The shorter summit box uses the same number of samples over a
// shorter path, resolving the thin overhang above the lava.
const domain=`
uniform vec3 origin;
uniform bool summit;
uniform bool breach;
vec3 extent(){
 if(breach)return vec3(.91,.72,.53);
 return summit?vec3(3.5,1.9,2.8):vec3(5.2,4.,4.);
}
vec3 offset(){
 if(breach)return vec3(0.,-.54,0.);
 return vec3(0.,summit?-1.51:-3.72,0.);
}
`
const vs=domain+`
out vec3 location;
void main(){
 int face=gl_VertexID/6;
 int iv=gl_VertexID%6;
 int axis=face/2;
 float signFace=face%2==1?1.:-1.;
 vec3 q=vec3(0.);
 q[axis]=signFace;
 q[(axis+1)%3]=iv==1||iv==2||iv==4?1.:-1.;
 q[(axis+2)%3]=iv==2||iv==4||iv==5?1.:-1.;
 location=origin+offset()+q*extent();
 gl_Position=project(anchored(summit||breach?summitPoint(location):location));
}`
const fs=domain+`
uniform sampler3D field;
uniform float activity;
in vec3 location;
out vec4 pixel;
float n(vec3 x){return texture(field,x/64.).r;}
float turb(vec3 q){
 return .49*n(q)+.28*n(q*2.1)+.14*n(q*4.47)+.07*n(q*9.3)+.02*n(q*18.8);
}
void main(){
 if(view()==1)discard;
 vec3 v=normalize(cameraPoint(anchored(summit||breach?summitPoint(location):location)));
 vec3 ray=vec3(dot(v,turnCamera(vec3(1,0,0))),dot(v,turnCamera(vec3(0,1,0))),dot(v,turnCamera(vec3(0,0,1))));
 vec3 p=location-origin;
 vec3 toEdge=(sign(ray)*extent()-p+offset())/ray;
 float farT=min(toEdge.x,min(toEdge.y,toEdge.z));
 // Only integrate from the entry face. The camera stays outside each box.
 if(farT<.01)discard;
 float t=frame/24.;
 // A small stationary stratum offset breaks up slice edges without
 // introducing a moving screen door at the lower touch sample count.
 vec3 hash=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
 hash+=dot(hash,hash.yzx+33.33);
 float start=.3+.4*fract((hash.x+hash.y)*hash.z);
 // Small gas pockets break through the west wall. Integrate them
 // separately from the tall column because the fuel bed is very thin.
 if(breach){
   const int count=STEPS>30?16:9;
   float ds=farT/float(count);
   float trans=1.;
   vec3 light=vec3(0.);
   float boil=1.+.22*sin(14.*t)+.1*sin(31.*t);
   float vigor=activity*(.62+.62*energy);
   for(int i=0;i<count;i++){
     vec3 q=p+ray*((float(i)+start)*ds);
     float level=-q.y+.132*q.x;
     if(level<-.16||level>1.13)continue;
     float h=max(.0,level);
     vec3 loft=q*vec3(8.8,5.1,7.2)+vec3(-.52*t,4.51*t,0.);
     float curl=n(loft);
     vec2 local=q.xz+vec2(.14+(.5-wind)*.32,.1)*h;
     local+=vec2(.34,-.17)*h*(curl-.5);
     float left=length((local+vec2(.079,.015))*vec2(.81,1.13));
     float right=length((local-vec2(.226,.066))*vec2(.89,1.));
     float r=min(left,right+.029);
     float body=(1.-smoothstep(.09,.38+.11*h,r))*smoothstep(-.16,-.015,level);
     if(body<.003)continue;
     float grain=.56*curl+.3*n(loft*2.64+curl)+.14*n(loft*6.7);
     float mist=body*(1.-smoothstep(.12,1.1,h))*smoothstep(.18,.68,grain);
     float envelope=.216*boil*(.43+.57*vigor)-r-.69*h;
     float burning=smoothstep(-.022,.078,envelope+(grain-.5)*.58)*body;
     float core=smoothstep(-.018,.15,envelope+(grain-.5)*.42);
     float density=(0.4*mist+9.*burning)*vigor;
     float a=1.-exp(-ds*density);
     vec3 hot=vec3(1.62,.45,.031)+vec3(.51,.76,.37)*core;
     vec3 soot=mix(vec3(.24,.127,.094),vec3(1.26,.39,.089),exp(-3.5*h)*vigor);
     vec3 emission=mix(soot,hot,smoothstep(.04,.64,burning));
     light+=trans*a*emission;
     trans*=1.-a;
   }
   pixel=vec4(light,1.-trans);
   return;
 }
 float stepT=farT/float(STEPS);
 vec3 sum=vec3(0.);
 float tr=1.;
 float rush=activity*(.69+.47*energy);
 for(int i=0;i<STEPS;i++){
   vec3 q=p+ray*((float(i)+start)*stepT);
   float height=-q.y;
   if(height<-.38||height>7.46)continue;
   float base=smoothstep(-.09,.55,height);
   float cap=1.-smoothstep(4.65,7.45,height);
   float spread=.58+height*.231+.17*rush;
   q.x+=(.238+(.5-wind)*.41)*height;
   q.z-=.08*height;
   float r=length(q.xz)/spread;
   if(!summit && r>2.6)continue;
   if(summit && (height>=3.3||r>3.9))continue;
   // Leave room for turbulence to displace the outline of the plume.
   // Beyond this padded radius the taper gives exactly zero density.
   if(summit && length(vec2(q.x-.162*height,q.z))>2.58)continue;
   // A fresh release travels faster through the low lobes. Use a
   // continuous displacement so reverse seeks and manual launches
   // follow the same motion as playback.
   float lift=summit ? .007*clamp(frame-123.,0.,66.)+.015*max(frame-331.,0.) : 0.;
   vec3 uv=q*vec3(1.23,.93,1.23)+vec3(.08*t,.59*t+lift,.046*t);
   vec3 warp=vec3(n(uv*.82),n(uv.zxy*.81),n(uv.yzx*.91))-.5;
   float f=turb(uv*1.8+warp*1.64);
   float shape;
   if(summit){
     // A high, detached ash cloud drifts with the crosswind as the
     // shorter, denser release wells up inside the crater.
     float rise=smoothstep(111.,184.,frame);
     float loft=smoothstep(152.,230.,frame);
     float dispersal=smoothstep(181.,305.,frame);
     float onset=smoothstep(123.,163.,frame);
     float fall=smoothstep(331.,354.,frame);
     // A low taper supplies two rolling lobes. The stem expands
     // while cooling, then receives a separate short pulse.
     vec3 w=vec3(q.x-.162*height,height,q.z);
     w+=warp*.42;
     w.x+=.058*rise-.041*dispersal;
     // The central updraft turns outwards under the inversion. Entrained
     // air rolls down the outside of each shoulder, stretching the fine
     // filaments as they move around the sides of the column.
     float liftPhase=t*(.53+.76*flow);
     float entrain=smoothstep(147.,218.,frame);
     vec2 axis=w.xz-vec2(.095,.02);
     float dist=length(axis);
     vec2 outward=axis/max(.16,dist);
     float swash=sin(w.y*4.8-liftPhase+warp.y*1.9);
     float rollPhase=dist*4.3+w.y*3.7-liftPhase;
     float torus=cos(rollPhase+swash*.56);
     float curlStrength=entrain*smoothstep(.17,.75,height)*smoothstep(.23,.85,dist);
     w.xz+=outward*(.043*torus+.044*swash)*curlStrength;
     w.y+=.058*sin(rollPhase)*curlStrength;
     vec3 sheetUV=uv*4.37+.74*warp;
     sheetUV.xz+=outward*swash*.47*curlStrength;
     sheetUV.y+=torus*.64*curlStrength;
     float ventRush=smoothstep(331.,349.,frame);
     float front=smoothstep(146.,181.,frame)*(1.-smoothstep(194.,234.,frame));
     float h=.055+rise*.043+fall*.26+.23*front;
     float l=length((w-vec3(.12,h,.12))*vec3(1.04,1.08,1.06));
     float ruff=length((w-vec3(-.395,h-.12,-.14))*vec3(1.26,1.11,1.22));
     float skirt=length((w-vec3(.51,h-.14,.16))*vec3(1.04,1.36,.96));
     float bowl=max(max(.59-l,.58-ruff),.49+.12*loft-skirt);
     // A pair of fast scoria rolls rides over the rim as the
     // fountain collapses. The late jet lifts both sides again.
     float surge=smoothstep(135.,172.,frame)*(1.-smoothstep(181.,210.,frame))+.82*fall;
     float bank=length((vec3(abs(w.x-.11),w.y,w.z)-vec3(.85,.08+.32*surge,.09))*vec3(1.05,.93,1.33));
     vec3 curlPos=vec3(abs(w.x-.11),w.y,w.z);
     curlPos.x-=.56+.24*ventRush;
     curlPos.y-=.39+.45*ventRush+.29*front;
     float pocket=smoothstep(283.,328.,frame)*(1.-smoothstep(336.,352.,frame));
     float ring=.42*ventRush+.43*front+.45*pocket-length(curlPos*vec3(1.13,1.08,.88));
     bowl=max(bowl,ring);
     bowl=max(bowl,.14+.378*surge-bank);
     float drift=-.152+loft*.07+dispersal*.09;
     // A stem column mushrooms under the inversion layer. The upper
     // lobe rises through the first burst and detaches in the crosswind.
     float capY=.73+loft*.13+dispersal*.415+.42*smoothstep(251.,336.,frame);
     vec3 crown=w-vec3(-.48-drift-.024*dispersal,capY,.06);
     crown.y-=.043*sin(crown.x*4.1+liftPhase*.58);
     crown.x+=.03*sin(crown.z*5.7+liftPhase);
     crown.x+=.069*sin(crown.y*4.+t*.87);
     crown.y+=.042*sin(crown.x*3.-t*.82);
     float pillar=.47+.14*dispersal-length(crown*vec3(.94,1.09,1.15));
     float ear=.46+.119*dispersal-length((crown-vec3(1.035+.035*dispersal,.18*dispersal-.15,-.11))*vec3(.94,1.02,1.03));
     float curl=.23+.123*loft-.247*dispersal;
     float wisp=curl-length((crown-vec3(.53,.89,.35))*vec3(.69,1.28,1.02));
     float fold=.54*dispersal-length((crown-vec3(.6,-.17,-.42))*vec3(.77,1.05,1.12));
     // Smaller folds turn up from the neck into the mushroom cap.
     float knot=.42*dispersal-length((crown-vec3(.26,-.49,.02))*vec3(.87,1.01,1.1));
     float crest=.37*dispersal-length((crown-vec3(.83,.39,.12))*vec3(1.1,1.19,.97));
     float swell=smoothstep(178.,201.,frame)*(1.-smoothstep(232.,287.,frame));
     float escape=.42*swell-length((crown-vec3(.48,.81,.11))*vec3(.73,1.19,1.13));
     float eddy=.51*swell-length((crown-vec3(1.23,-.35,-.08))*vec3(.96,1.09,1.19));
     fold=max(fold,max(escape,eddy));
     fold=max(fold,max(knot,crest));
     float billow=max(max(pillar,ear),max(wisp,fold))-1.6*(1.-smoothstep(142.,188.,frame));
     float chute=.39+.13*surge-.088*dispersal-length(w.xz-vec2(.04,0.))*.92;
     chute-=.029*smoothstep(.47,.95,height)*dispersal;
     float mass=max(bowl, max(billow,chute-1.6*smoothstep(1.36,2.32,height)));
     // The fresh updraft turns under the old cap and fans across
     // the rim. Its lee side stays in the shadow of the fountain.
     float pressure=ventRush*(.64+.13*rush);
     vec3 jet=w-vec3(.02,.85+.14*pressure,.04);
     float mantle=.63*pressure-length(jet*vec3(1.24,.86,1.18));
     float side=.46*pressure-length((vec3(abs(jet.x),jet.y,jet.z)-vec3(.67,-.24,-.08))*vec3(1.16,1.1,1.33));
     mass=max(mass,max(mantle,side));
     float detail=turb(sheetUV);
     float fine=n(sheetUV*2.5+warp*2.06);
     float shear=sin(rollPhase+.66*swash+1.64*detail);
     float turbulent=mass+.53*(f-.5)+.42*(detail-.5);
     turbulent+=.118*(fine-.5)*entrain+.024*shear*curlStrength;
     shape=smoothstep(-.056,.18,turbulent)*(.75+.62*f);
     shape*=mix(.75,1.,rise)*onset;
     float taper=1.-smoothstep(2.65,3.3,height);
     shape*=smoothstep(-.34,.07,height-.127*length(w.xz)+.089*warp.y);
     taper*=1.-smoothstep(1.55,2.3,length(w.xz));
     // Backlit fines spill around the far side of the column.
     vec3 hazePos=w-vec3(.96,1.31,.70);
     float haze=1.-smoothstep(.71,2.01,length(hazePos*vec3(.65,.94,1.18)));
     haze*=smoothstep(.12,.82,w.z)*smoothstep(.09,.53,height)*(1.-smoothstep(1.08,2.09,height));
     haze*=(.43+.57*f)*smoothstep(-.98,.88,w.x+.34*warp.y);
     if(taper<=0. || (shape<=0. && haze<=0. && (crown.y<.18 || entrain<=0.)))continue;
     // The exposed ledge lies in front of the stem. Keep the roots
     // inside the bowl and light the rolling ash from the lava below.
     float pour=smoothstep(111.,133.,frame)*(1.-smoothstep(166.,211.,frame))
               +smoothstep(331.,347.,frame);
     shape*=smoothstep(-.053,.56,height-.12*warp.y);
     float density=shape*6.84*(1.-.63*swell*smoothstep(.44,.79,crown.y));
     // Fines escape through the top of the rising cap. They remain
     // suspended above the dense layer as the hot ash curls below.
     vec3 driftUV=crown-vec3(.24,.68,.11);
     float veil=1.-smoothstep(.38,1.44,length(driftUV*vec3(1.03,.91,1.23)));
     density+=veil*entrain*(.32+.53*f)*smoothstep(.18,.7,crown.y)*(.42+.58*detail);
     float fines=haze*onset*(.66+.43*entrain);
     density+=fines;
     float scatter=fines/max(.0001,density);
     density*=stepT*taper;
     if(density<=0.)continue;
     float roll=n(w*3.4+warp+vec3(0.,-.57*t,1.));
     // Sample the incident light side of the same fold. A pocket
     // facing the sun is brighter than an adjacent recessed pocket.
     float shadow=n(sheetUV+vec3(.61,-.31,-.34));
     float a=1.-exp(-density);
     float edge=smoothstep(-.18,1.25,w.x+.57*warp.x-.35*w.z);
     float curlLight=smoothstep(.36,.76,roll+.13*warp.x+.47*(.5-shadow));
     float thickness=exp(-max(0.,turbulent)*4.27);
     vec3 ash=vec3(.031,.014,.009)+vec3(.119,.059,.032)*f;
     ash+=vec3(.125,.066,.033)*(.31+.69*edge)*curlLight;
     ash+=vec3(.61,.301,.151)*thickness*(.25+.75*edge)*(.29+.71*detail);
     ash+=vec3(.29,.14,.071)*curlLight*smoothstep(.46,.95,height)*thickness;
     // The thin sunlit banks pick up the high-frequency folds, while
     // the unlit interior remains opaque.
     float ridge=smoothstep(.22,.55,detail-.43*shadow+.09*fine);
     ash+=vec3(.179,.089,.046)*ridge*(.26+.74*edge)*(.47+.53*thickness)*entrain;
     ash+=vec3(.112,.056,.022)*smoothstep(.13,.72,height)*(.12+.88*edge)*thickness*(.5+.5*shear);
     float wisps=smoothstep(.28,.71,detail+.51*warp.y-.11*shadow);
     ash+=vec3(.105,.054,.03)*wisps*(.52+.48*edge)*smoothstep(.21,.88,height)*thickness;
     float reflected=exp(-abs(w.y-.75)*2.2);
     ash+=vec3(.115,.044,.012)*reflected*(.28+.72*detail)*(.6+.8*ventRush);
     ash+=vec3(.04,.018,.01)*swell;
     ash*=1.-.17*smoothstep(.6,1.47,height)*smoothstep(241.,314.,frame);
     ash=mix(ash,vec3(.33,.151,.078),.55*veil*smoothstep(.16,.81,crown.y));
     float fire=exp(-max(0.,height+.096)*2.51)*(.3+.69*rush+.46*ventRush);
     fire*=1.-smoothstep(.24,1.46,length(w.xz)*.81);
     ash+=vec3(1.,.29,.022)*fire*(.43+.58*f+.41*detail);
     // Approximate the incident path through neighboring folds with
     // two spaced probes along the diagonal backlight direction.
     float cover=n(sheetUV*.48+vec3(.69,-.27,-.64));
     float exposed=smoothstep(.17,.68,detail+.21*fine-.36*shadow-.27*cover);
     float shade=exp(-max(turbulent,0.)*5.8);
     float sun=shade*(.46+.72*edge)*(.31+.89*exposed);
     float heat=exp(-1.49*length((w-vec3(.04,.42,.05))*vec3(1.26,1.03,1.)));
     ash*=.21+.24*exposed+.23*shade;
     ash+=vec3(.34,.20,.12)*sun*(.54+.53*detail);
     ash+=vec3(1.42,.48,.064)*pressure*heat*(.33+.89*detail)*(.60+.85*shade);
     ash+=vec3(.64,.19,.022)*exp(-max(height+.09*warp.y,0.)*3.21)*(.47+.53*detail)*smoothstep(-.33,.08,height-.09*warp.y);
     ash+=vec3(.17,.071,.031)*shade*smoothstep(.55,1.18,height)*(.48+.61*edge);
     // Catch the low firelight on the curled underside, keeping
     // the interior of the rolling crown in shadow.
     float crownShade=smoothstep(.62,1.05,height)*smoothstep(183.,220.,frame);
     ash*=1.-.15*crownShade*(1.-.64*shade);
     float capLight=smoothstep(.21,1.05,w.x)*smoothstep(.58,1.15,height);
     ash+=vec3(.09,.055,.032)*capLight*shade*(.33+.57*detail);
     float glow=exp(-2.55*length((w-vec3(.03,-.18,0.))*vec3(1.03,1.,1.1)));
     ash+=vec3(.42,.15,.037)*glow*(.44+.86*detail);
     float bounce=pour*exp(-.86*height-.45*length(w.xz));
     ash+=vec3(1.68,.32,.028)*bounce*(.35+.81*detail)*(.63+.51*shade);
     ash=mix(ash,vec3(2.13,1.17,.56)*(.66+.34*detail),scatter);
     if(view()==2)ash*=.06+fire;
     sum+=tr*a*ash;
     tr*=1.-a;
     if(tr<.026)break;
     continue;
   }
   // Separate billows shear apart as they rise. The low shoulder is
   // fed by the vent while the upper lobe stretches in the crosswind.
   float body=height+warp.y*.51;
   float lobe=sin(body*3.4+origin.x+t*.37);
   vec2 off=q.xz+vec2(.31*lobe+.12*warp.x,.5*warp.z);
   float radius=spread*(1.14+.19*lobe);
   float windward=smoothstep(.5,2.4,height);
   // A low eddy rises upwind on each pulsing vent. The smaller
   // knuckles erupt through the outer bank as the main column rolls.
   float phase=height-.13*sin(t*.71+origin.x);
   float swell=.32*sin(phase*3.48-.4*t);
   off.x+=.32*windward-.24*swell;
   vec3 puff=vec3(q.x+.22*swell,phase,q.z)+.21*warp;
   float climb=smoothstep(16.,84.,frame);
   float baseLobe=.87+.13*climb-length((puff-vec3(.62+.15*climb,.82,-.25))*vec3(1.12,1.12,1.45));
   float midLobe=1.+.158*climb-length((puff-vec3(.66+.55*climb,2.34,-.2))*vec3(.84,1.11,1.04));
   float lean=.31+.67*climb+.26*smoothstep(152.,272.,frame);
   float bud=.73+.46*climb+.187*smoothstep(170.,283.,frame)
             -length((puff-vec3(lean,3.36,.21))*vec3(.87,1.25,.98));
   float shoulder=.62*climb-length((puff-vec3(1.335,2.76,-.34))*vec3(1.4,.98,1.32));
   float rolls=max(max(baseLobe,midLobe),max(bud,shoulder));
   vec2 local=off/radius;
   float d=length(local);
   float capNoise=turb(uv*3.9+warp*1.96);
   float windLift=smoothstep(119.,225.,frame);
   float mushroom=.77*climb+.46*windLift-length((puff-vec3(1.72,3.74,.06))*vec3(.82,1.13,1.14));
   // Knuckles on the lee side leave open channels between eddies.
   float toe=.58-length((puff-vec3(1.4,.8,.23))*vec3(1.08,1.28,1.3));
   float bank=1.04-length((puff-vec3(-1.06,1.44,.12))*vec3(.88,.88,1.1));
   float billow=max(max(rolls,max(toe,bank)),mushroom);
   // Overlapping shoulder eddies tumble out from the updraft.
   float shoulderRoll=.59*climb-length((puff-vec3(2.11,2.42,.16))*vec3(1.12,1.22,1.03));
   float breakaway=.63*climb-length((puff-vec3(1.56,1.62,-.37))*vec3(.95,1.22,1.11));
   billow=max(billow,max(shoulderRoll,breakaway));
   float core=max(1.-d,billow)+.64*(f-.5)+.48*(capNoise-.5);
   float fine=n(uv*7.63+warp*3.2);
   // Fine shears cut into the outer folds. Preserve a dense core.
   float eddy=n(uv*13.82+2.2*warp+vec3(1.76*fine,.81*capNoise,0.));
   core+=.26*(fine-.5)+.183*(eddy-.5);
   float opacity=smoothstep(-.058,.32,core);
   if(opacity==0.)continue;
   float density=opacity*base*cap*(1.06+rush)*1.85;
   float a=1.-exp(-stepT*density);
   // Light penetrates the thinner, sunward edges, with each pocket
   // of ash attenuating the next. A separate warm bounce rises from
   // the lava below the column.
   float shadow=n(uv*1.8+warp*1.64+vec3(.52,-.19,-.17));
   float rim=smoothstep(-.50,1.41,local.x+.54*local.y+.68*(.52-shadow));
   rim*=.55+.45*(1.-smoothstep(2.33,4.82,height));
   float scatter=exp(-4.02*max(core,0.))*rim;
   float roll=smoothstep(.19,.78,shadow+.32*warp.y);
   scatter*=.32+1.28*roll;

   float low=exp(-max(0.,height-.39)*.83);
   vec3 c=vec3(.039,.019,.015)+vec3(.119,.066,.044)*f;
   c+=vec3(.99,.51,.26)*scatter*(.08+.86*f+.84*fine);
   c+=vec3(.16,.084,.038)*smoothstep(.47,.79,capNoise)*roll*exp(-2.1*max(0.,core));
   c+=vec3(.66,.31,.15)*low*(.34+rush)*(.2+f+.73*fine);
   float spill=smoothstep(3.65,6.4,height)*(.13+.87*capNoise);
   c+=vec3(.154,.071,.036)*spill;
   // The far bank receives bounce from the vent. The closer updraft
   // is in its shadow, except along the sun-facing shoulder.
   float back=step(4.,origin.x);
   float lee=smoothstep(.2,.85,puff.x);
   float lip=exp(-abs(billow-.09)*6.)*lee;
   // Only the sunward edge of the outer roll sees the sky.
   // Shade the core without flattening the little incandescent eddies.
   float shelter=smoothstep(.85,2.36,height)*(1.-.53*climb);
   float cavity=smoothstep(-.09,.31,core+.14*shadow);
   c*=mix(.87,1.,back)*(1.-shelter*(.19+.42*cavity));
   // Thin, sun-facing layers are lit before the pockets below.
   c+=vec3(.36,.174,.079)*lip*(.3+.7*roll)*smoothstep(.9,1.94,height)*(1.-.68*back);
   c*=1.-.18*smoothstep(.14,.44,billow)*lee;
   c+=vec3(.195,.092,.042)*back*climb*(1.-smoothstep(1.85,3.6,height))*(.5+.64*fine);
   // A low, backlit updraft feeds the bank before the crest of
   // the cone appears. Shade its thin outer break against the core.
   float valley=(1.-smoothstep(40.,112.,frame));
   float bounce=exp(-.75*max(0.,height-.29));
   float contour=smoothstep(.26,.73,capNoise+.28*warp.y-.23*(fine-.5));
   float lowSun=exp(-max(0.,core)*1.88)*smoothstep(-.18,.59,off.x+.52*warp.z);
   c+=vec3(.354,.168,.085)*valley*(.29+.71*back)*(.21+.81*contour)*(bounce+.49*lowSun);
   c+=vec3(.162,.082,.034)*valley*bounce*(.34+.89*roll);
   c+=vec3(.149,.066,.028)*lowSun*(.81*contour+.19)*(1.-smoothstep(1.71,4.22,height));
   float fold=smoothstep(.33,.72,.49*capNoise+.32*fine+.19*eddy);
   float sunward=smoothstep(.21,.71,shadow+.13*(eddy-.5));
   float ember=(.37+.63*valley)*bounce*sunward;
   c*=.78+.39*fold;
   c+=vec3(.24,.124,.059)*ember*fold;
   c+=vec3(.118,.061,.03)*scatter*fold*(.43+.74*valley);
   float skylight=1.-smoothstep(24.,88.,frame);
   float deep=exp(-abs(height-1.81)*.77);
   c+=vec3(.34,.158,.073)*deep*skylight*(.13+.89*fold)*(.19+.81*smoothstep(.62,1.97,height))*0.63;
   float depth=exp(-3.44*max(core,0.));
   float shade=smoothstep(.47,.92,.45*shadow+.34*capNoise+.21*fine);
   float cover=smoothstep(1.7,3.7,height);
   c*=1.-cover*(.5+.29*cavity);
   c*=.76+.23*fold;
   c+=vec3(.42,.196,.081)*depth*(.33+.67*shade)*(.39+.61*rim);
   c+=vec3(.15,.073,.038)*bounce*(.42+.58*fold)*(.68+.32*back);
   if(view()==2)c*=max(.12,exp(-abs(height))*rush);
   sum+=tr*a*c;
   tr*=1.-a;
   if(tr<.026)break;
 }
 pixel=vec4(sum,1.-tr);
}`
export function createPlumes(api,field){
 const {gl,program,bind}=api
 const steps=matchMedia('(pointer:coarse)').matches?24:42
 const shader=program(vs,fs.replaceAll('STEPS',String(steps)))
 let u
 api.afterLinks(()=>{
   u=Object.fromEntries(['field','origin','activity','summit','breach'].map(k=>[k,gl.getUniformLocation(shader,k)]))
 })
 return s=>{
   if(s.pass===1||s.pass===4)return
   bind(shader,s)
   gl.bindVertexArray(null)
   gl.depthMask(false)
   gl.enable(gl.BLEND)
   // Encode each gas column's share of the optical path in alpha.
   // The summit leaves a shorter foreground path than the far bank.
   gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.CONSTANT_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.uniform1i(u.field,2)
   const ramp=(a,b,f)=>Math.min(1,Math.max(0,(f-a)/(b-a)))
   const burst=Math.exp(-Math.abs(s.frame-126)*.041)+Math.exp(-Math.abs(s.frame-348)*.072)
   gl.uniform1i(u.breach,0)
   for(const [x,y,z,a] of [[-8.2,-1.8,15.,.36],[4.54,-1.04,14.3,.26],[1.15,-1.09,12.8,.26],[...ventPoint,(.062+.31*ramp(110,124,s.frame))+burst]]){
     // Summit density is zero until ash reaches the rim.
     if(x===ventPoint[0] && s.frame<=123)continue
     gl.blendColor(0,0,0,x===ventPoint[0] ? .31 : .42)
     gl.uniform1i(u.summit,x===ventPoint[0]?1:0)
     gl.uniform3f(u.origin,x,y,z)
     gl.uniform1f(u.activity,a)
     gl.drawArrays(gl.TRIANGLES,0,36)
   }
   // The small breach draws last, in front of the older gas columns.
   const release=ramp(22,66,s.frame)
   const pressure=1.-.84*release*release*(3.-2.*release)
   gl.blendColor(0,0,0,.48)
   gl.uniform1i(u.breach,1)
   gl.uniform1i(u.summit,0)
   gl.uniform3fv(u.origin,flankVent)
   gl.uniform1f(u.activity,0.53*(pressure+.18*burst))
   gl.drawArrays(gl.TRIANGLES,0,36)
   gl.activeTexture(gl.TEXTURE0)
   gl.blendColor(0,0,0,0)
   gl.blendFunc(gl.ONE,gl.ZERO)
   gl.disable(gl.BLEND)
   gl.depthMask(true)
 }
}
