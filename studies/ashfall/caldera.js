// Free camera set. All coordinates are in the lab frame, in metres.
// The cone has a separate, radial mesh so its fluted sides retain their
// silhouette at grazing angles. No camera-dependent surveys are sampled.
// Shared world-space origin for the exposed fissure and its gas plume.
export const flankVent=[3.23,-1.38,10.04]
// The height field and the emitting surface sample the same spillway.
// The first head of lava reaches the rim as the launch clears it. The
// second pulse runs over the partly frozen remains of the first.
const spillway=`
float pulseAge(){return frame-(frame>=331.?331.:111.);}
float fallTime(float r){
  // Short fall over the ledge, then a slower spreading apron.
  return 6.6*r+5.1*max(0.,r-1.68);
}
// Integrate a gradual slowdown as the crust sets. Restore full speed
// at the next launch without resetting the material coordinates.
float travel(){
  float t=clamp((frame-172.)/48.,0.,1.);
  float coast=24.*t*t+clamp(frame-220.,0.,111.);
  return (frame-.91*coast)*flow*.52;
}
// Return coverage, fresh supply, signed bank distance and exposed rib.
vec4 overflow(float a,float r,float rocks){
  float s=a+.39+.074*sin(3.14*r)+.084*rocks;
  float plain=smoothstep(1.45,2.34,r);
  float transit=fallTime(r)+plain*(3.8*sin(18.*s)+6.4*rocks);
  float age=pulseAge()-transit;
  float wet=smoothstep(-2.,4.,age)*step(111.,frame);
  float surge=smoothstep(2.,26.,age)*(1.-smoothstep(51.,87.,age));
  float spread=.45+.093*plain+.18*surge+.19*rocks;
  float bank=abs(s)-spread-.069*sin(5.*r+3.*s);
  // Fast tongues fork out along the old drainage below the bench.
  float runnels=min(abs(s+.62+.13*plain),abs(s-.56+.073*sin(4.*r)));
  bank=min(bank,runnels-.12+.72*(1.-plain)-.06*rocks);
  float spur=abs(s-.15*sin(4.*r)-.25*rocks);
  float fork=smoothstep(1.85,2.74,r+.13*rocks);
  bank=max(bank,fork*(.31+.14*rocks)-.071-spur);
  float flank=1.-smoothstep(2.63,3.43,r+.33*sin(14.*s)+.54*rocks);
  float apronCover=(1.-smoothstep(-.03,.047,bank))*flank;
  // A standing rib divides the first pour. The flood overtops its
  // lower end, then leaves a hot horseshoe as the supply drains.
  vec2 rock=vec2((s+.06-.062*rocks)*4.45,(r-1.41)*2.16);
  float island=1.-smoothstep(.55,1.12,length(rock)+.97*surge+.19*rocks);
  float pool=1.-smoothstep(.58,.99,r);
  float cover=mix(apronCover*(1.-island),1.,pool);
  float settled=smoothstep(169.,217.,frame-transit);
  float heat=wet*(1.-smoothstep(45.,82.,age));
  return vec4(max(wet,settled)*cover,heat,bank,island);
}
`
const vs=`
${spillway}
layout(location=0) in vec2 st;
uniform sampler3D field;
uniform int layer;
out vec3 terrain;
out vec2 coord;
out float seam;
float n(vec3 p){return textureLod(field,p*.015625,0.).r-.5;}
float ridge(vec3 p){return n(p)+.54*n(2.21*p)+.22*n(5.7*p)+.12*n(14.8*p);}
void main(){
 float a=st.x*6.283185307;
 // Concentrate existing meridians where the western peaks overlap.
 if(layer==1){
  float arc=mod(a+.21+3.14159265,6.283185307)-3.14159265;
  a-=.56*arc*(1.-smoothstep(.14,.54,abs(arc)));
 }
 vec2 dir=vec2(sin(a),cos(a));
 float t=st.y;
 vec3 p;
 seam=0.;
 if(layer==0){
  float el=(t-.5)*3.14159265;
  p=vec3(dir.x*cos(el),sin(el),dir.y*cos(el))*54.;
 }else if(layer==1){
  float radius=9.+t*22.;
  vec2 xz=dir*radius;
  float rough=ridge(vec3(xz*.65,3.7));
  float hills=ridge(vec3(dir*6.,.3))*3.8+1.53*ridge(vec3(dir*14.,2.));
  float peak=.9+abs(1.9+hills);
  float saddle=smoothstep(.12,.56,length(dir-vec2(.526,.85)));
  float rise=(.27+.73*saddle)*peak;
  float y=1.54-smoothstep(0.,.34,t)*(1.64+rough);
  y-=smoothstep(.1,.96,t)*rise;
  y+=smoothstep(.18,.6,t)*(rough*2.+.8*ridge(vec3(xz*.24,3.)));
  // Three overlapping ridges descend into the western valley. The
  // front spur runs obliquely towards the lab, with two more distant
  // peaks standing behind its shoulder.
  float west=smoothstep(.877,.944,dir.y)*(1.-smoothstep(.01,.132,dir.x));
  float spur=4.49-.682*abs(xz.x+6.04)-.51*abs(xz.y-19.4-.35*(xz.x+6.04));
  float shoulder=3.16-.412*abs(xz.x+6.8)-.6*abs(xz.y-14.+.35*(xz.x+6.8));
  float twin=max(3.56-.47*abs(xz.x+4.86),3.84-.501*abs(xz.x+1.62));
  float back=twin-.56*abs(xz.y-27.+.6*xz.x);
  float scree=ridge(vec3(xz*vec2(6.6,1.8),6.));
  // Subsidence left two offset rims in the west. Their surviving
  // buttresses drain radially into the older ravine between them.
  vec2 basin=xz-vec2(-5.8,20.6);
  float radiusOld=length(basin);
  vec2 radial=basin/max(.01,radiusOld);
  float gully=n(vec3(radial*12.,radiusOld*.24));
  float strata=radiusOld+.44*rough+.86*gully;
  float scarp=1.-smoothstep(.14,1.58,abs(strata-5.05));
  float inner=1.-smoothstep(.04,1.02,abs(strata-3.08));
  float crown=1.18+.49*smoothstep(.16,.81,radial.y)-.91*smoothstep(.45,.92,radial.x);
  float cut=smoothstep(.64,.94,radial.x)*smoothstep(-.42,.12,radial.y);
  float rim=1.28+scarp*crown+inner*(.99-.57*cut);
  float spire=4.18-.754*abs(xz.x+6.52)-.91*abs(xz.y-24.3+.31*xz.x);
  float plug=2.45-1.25*abs(xz.x+3.75)-.79*abs(xz.y-19.55);
  float relief=max(max(spur,shoulder),back);
  relief=max(relief-.46*inner,max(max(plug,spire),rim));
  relief+=.35*rough+.107*scree+.55*gully;
  relief-=.42*cut*(1.-smoothstep(4.6,7.1,radiusOld));
  y=mix(y,min(y*.44+.61,-relief),west);
  // A thick, truncated lava bench encircles the far basin.
  float bench=radius+1.56*rough+.79*n(vec3(dir*5.,8.));
  y-=.47*smoothstep(15.3,17.,bench)*(1.-smoothstep(18.,23.,bench))*(1.-west);
  p=vec3(xz.x,y,xz.y);
 }else{
  float d=.004+4.88*t*t;
  vec2 offset=dir*d;
  float ash=ridge(vec3(offset*3.34,3.));
  float ribs=ridge(vec3(dir*18.,3.));
  // The bowl dips beneath the outlet. A low saddle in the near lip
  // feeds the overflow while the broken back wall rises above the jets.
  float outer=smoothstep(.67,1.36,d);
  float bank=smoothstep(.28,1.11,d);
  float wall=smoothstep(-.6,.25,dir.y);
  float spill=exp(-pow(abs(dir.x+.14)*10.,2.))+.52*exp(-pow(abs(dir.x+.79)*12.,2.));
  float height=-2.5-bank*(-.124+.64*wall)+.48*(1.-smoothstep(.25,1.06,d));
  // The overhanging lip collapses under the first blast. The larger
  // notch carries the main spill, the smaller one drains to the west.
  float collapse=smoothstep(114.,178.,frame);
  float lip=bank*(1.-smoothstep(1.18,2.47,d));
  height+=lip*(.104*spill-.17+.165*collapse-.082*ribs);
  height-=lip*.105*smoothstep(.15,.97,dir.x);
  height+=max(0.,d-1.1)*(.46+.16*exp(-d*.51));
  height+=smoothstep(.44,1.18,d)*(.11*ash+.126*ribs);
  height+=lip*wall*(.009+.046*ash);
  // A broken shoulder carries the western fork up to the rim. The
  // talus falls away rapidly toward the steaming valley beyond it.
  height-=lip*.105*exp(-pow(abs(dir.x+.79)*8.,2.))*smoothstep(.1,.47,-dir.y);
  height+=smoothstep(.78,.99,-dir.x)*smoothstep(.93,3.15,d)*(.19+.15*ash);
  float flute=ridge(vec3(dir*33.,.72*d));
  height+=smoothstep(.98,3.5,d)*(.086*ash+.12*flute);
  height+=smoothstep(1.16,3.41,d)*(.16+.36*smoothstep(.36,.93,-dir.x));
  height+=smoothstep(1.13,3.3,d)*.15*ridge(vec3(dir*7.,d*.83));
  height+=smoothstep(3.,4.85,d)*1.24;
  height+=.18*exp(-pow(length(dir-vec2(.64,-.77))*6.,2.))*bank;
  height-=outer*.21*exp(-pow(length(dir-vec2(.78,.63))*4.,2.));
  // A raised near crest breaks into the low saddle under pressure.
  float nearLip=lip*(1.-wall);
  float ridgeTop=exp(-pow(length(dir-vec2(.26,-.97))*3.8,2.));
  height-=nearLip*(.038+.072*ridgeTop)*(1.-.84*collapse);
  height+=nearLip*.044*collapse*smoothstep(.33,.97,dir.x);
  height-=lip*.14*wall*exp(-pow(length(dir-vec2(-.46,.89))*3.6,2.))*(1.-collapse);
  // The western spur breaks the silhouette without closing the throat.
  float shoulder=exp(-pow(length(dir-vec2(-.74,.67))*2.6,2.));
  float crown=exp(-pow(length(dir-vec2(.63,.77))*3.3,2.));
  float crest=smoothstep(112.,181.,frame);
  height+=bank*((.167-.14*crest)*crown-.25*shoulder);
  height-=bank*.12*crest*exp(-pow(length(dir-vec2(.78,.62))*3.,2.));
  height-=outer*.12*smoothstep(.54,.95,-dir.x);
  height+=(.13-.161*crest)*bank*smoothstep(.37,.91,dir.x)*smoothstep(.15,.69,dir.y);
  height-=.046*lip*wall*(1.-smoothstep(.16,.56,abs(dir.x)));
  // A breached parasitic crater sits inside the old summit apron.
  // Keep the westSpill lip and the west fissure on their original bed.
  float apron=smoothstep(1.09,1.64,d)*(1.-smoothstep(3.28,4.44,d));
  float pocket=length(offset+vec2(2.615,.56));
  float flank=apron*smoothstep(.24,.91,pocket);
  vec2 bend=dir+vec2(.034*sin(d*2.17),.061*cos(d*1.51));
  float course=n(vec3(bend*7.,d*.31));
  float ravine=n(vec3(bend*21.,d*.74));
  float spur=1.-smoothstep(.04,.29,abs(course+.57*ravine+.23*flute));
  float shelf=d+.24*ash+.29*course+.23*dir.x;
  float cliff=smoothstep(1.67,1.9,shelf)*(1.-smoothstep(1.93,2.37,shelf));
  float oldMouth=length(offset-vec2(-1.48,-.98))+.14*ash;
  float broken=1.-smoothstep(.07,.32,abs(oldMouth-.56));
  float outlet=smoothstep(-.57,.05,offset.y+.77);
  float crater=broken*(1.-outlet)-.75*(1.-smoothstep(.24,.5,oldMouth));
  float streamSide=dir.x+.16*dir.y*dir.y;
  float terraces=1.-smoothstep(.06,.19,abs(streamSide));
  float breach=1.-smoothstep(.04,.17,abs(dir.x-.33));
  float westSpill=1.-smoothstep(.02,.15,abs(dir.x+.79));
  float runnels=max(max(terraces,breach),westSpill)*(1.-smoothstep(-.33,.02,dir.y));
  float relief=.19*spur-.04-.11*course-.11*ravine-.07*cliff-.19*crater;
  height+=flank*mix(relief,.02*course,runnels);
  // Remnants of a tilted stack of cooled flows stand above the rim.
  float crownBreak=1.-smoothstep(.035,.27,length(dir-vec2(-.68,.73)));
  float tooth=1.-smoothstep(.015,.19,length(dir-vec2(.77,.64)));
  height-=lip*wall*(.24*crownBreak+.17*tooth)*(.97-.44*collapse);
  // A rough lip, a short steep drop and a shelf where the sheet
  // piles up. +Y points down. Raise the free surface with the flood.
  float aFace=atan(dir.x,-dir.y);
  float scar=ridge(vec3(dir*8.,d*2.));
  vec4 water=overflow(aFace,d,scar);
  float falls=smoothstep(1.045,1.59,d+.116*scar+.039*sin(aFace*13.));
  float platform=-2.64+.46*falls+.32*max(0.,d-1.53)+.33*smoothstep(2.14,3.5,d);
  float mouth=1.-smoothstep(.48,.81,abs(aFace+.39+.16*scar));
  float bed=mouth*smoothstep(.66,1.03,d)*(1.-smoothstep(1.95,2.54,d));
  height=mix(height,platform+.1*scar+.061*ash,bed*.91);
  height-=.123*bed*water.w;
  height-=.27*smoothstep(1.72,2.33,d)*exp(-abs(aFace+.39-.11*sin(4.*d))*2.7);
  float wave=n(vec3(aFace*12.,(fallTime(d)+4.*falls-travel())*.47,5.));
  float level=platform-.054-.135*water.y+.132*scar-.12*wave;
  // Let the surface settle onto the existing flutes past the ledge.
  level=mix(level,height-.045-.061*water.y-.052*wave,smoothstep(1.74,2.46,d));
  height=mix(height,min(height-.037,level),water.x);
  p=vec3(offset.x+5.845,height,offset.y+10.6);
  seam=1.-smoothstep(.4,1.14,d);
 }
 terrain=p;
 coord=st;
 gl_Position=project(anchored(layer==0?p:summitPoint(p)));
 if(layer==0)gl_Position.z=gl_Position.w*.9999999;
}`
const fs=`
${spillway}
uniform sampler3D field;
uniform int layer;
in vec3 terrain;
in vec2 coord;
in float seam;
out vec4 pixel;
float n(vec3 p){return texture(field,p*.015625).r;}
float fbm(vec3 p){
 return n(p)*.49+n(p*2.19)*.27+n(p*4.62)*.14+n(p*9.83)*.072+n(p*21.74)*.028;
}
vec3 clouds(vec3 dir){
 // The distant ash bank sits on the outer shell. A shallow band of
 // clearer air below it catches light from the far side of the valley.
 float t=frame/24.;
 vec3 q=dir*5.6+vec3(t*(.022-.045*wind),.018*t,0.);
 float ash=fbm(q+1.3*fbm(.78*q));
 float soot=fbm(q*2.19-1.45*ash);
 float bank=fbm(q*vec3(1.6,6.8,1.6)+ash);
 float haze=exp(-abs(dir.y+.045)*6.16);
 float sun=pow(max(0.,dot(dir,normalize(vec3(.48,-.178,.86)))),46.);
 float gap=smoothstep(.38,.69,bank*.49+ash*.51);
 float shade=clamp(1.42*ash-.68*soot+.36*bank,0.,1.);
 vec3 c=mix(vec3(.035,.029,.028),vec3(.11,.082,.082),shade*shade);
 c+=vec3(.045,.018,.008)*smoothstep(156.,224.,frame)*(1.-haze);
 c+=vec3(.405,.22,.134)*haze*(.6+.8*gap);
 c+=vec3(.77,.395,.214)*sun*(.53+.83*shade);
 c+=vec3(.31,.145,.065)*sun*haze*(.54+.66*gap);
 // A deepening blanket of ash screens the low sun between the two
 // vents. The backlight leaks through as the bank blows over the ridge.
 float cover=dot(dir,normalize(vec3(.35,-.19,.91)));
 float shadow=smoothstep(.923,.998,cover+.021*(soot-.5));
 float open=smoothstep(60.,101.,frame);
 c*=1.-.49*shadow*(1.-open);
 // A narrow gap along the horizon and a sunlit veil of stratified
 // dust, with the banks of ash moving across them.
 float veil=fbm(q*vec3(1.82,14.9,2.)+soot*.39);
 // High ash catches the sunset between the billows. The same
 // backlight grazes the lower layers as a blast lights the cone.
 float ray=dot(dir,normalize(vec3(.61,-.27,.74)));
 float scatter=pow(max(0.,ray),12.);
 float ribs=fbm(q*vec3(3.,16.,2.)+vec3(.6*ash));
 float silver=smoothstep(.46,.66,.41*veil+.59*ribs);
 float light=exp(-abs(dir.y+.29)*4.5);
 float blast=exp(-abs(frame-124.)*.042)+exp(-abs(frame-342.)*.046);
 c+=vec3(.71,.37,.18)*scatter*light*(.1+.68*silver);
 c+=vec3(.43,.115,.028)*scatter*blast*(.28+soot);
 float gapY=dir.y+.061+.008*(bank-.5)+.009*(veil-.5);
 float clear=exp(-abs(gapY)*32.);
 float gradient=smoothstep(.19,.57,dir.x)*smoothstep(.35,.75,dir.z);
 float layers=smoothstep(.11,.94,veil*.52+.48*bank+.17*(ash-.5));
 float opening=(.22+.78*open)*gradient*exp(-abs(dir.y+.138)*6.7);
 c+=vec3(.75,.406,.24)*clear*(.21+.83*layers);
 c+=vec3(.27,.185,.114)*opening*(.52+1.42*layers);
 c-=vec3(.34,.172,.084)*sun*(1.-.62*layers);
 // The western slopes face away from the sun. Cold ash in the upper
 // cloud bank gives way to a narrow break of light over the saddle.
 float west=smoothstep(.78,.93,dir.z)*(1.-smoothstep(-.15,.027,dir.x));
 float drift=smoothstep(142.,200.,frame);
 float breakLight=exp(-abs(dir.y+.112-.049*drift+.009*(veil-.5))*22.);
 float passage=smoothstep(81.,129.,frame)*(1.-smoothstep(166.,232.,frame));
 float ceiling=smoothstep(.09,.3,-dir.y)*(passage+.63*smoothstep(267.,352.,frame));
 c*=1.-west*ceiling*.405;
 vec3 tint=vec3(-.043,.01,.032)*(.32+.86*haze);
 c+=west*(.28+.72*open)*(tint+vec3(.214,.126,.088)*breakLight*(.53+.46*layers));
 // As ash spreads from the summit it dims the higher eastern sky.
 // The warm lower slit stays illuminated below the drift.
 float east=smoothstep(.37,.466,dir.x)*smoothstep(.41,.85,dir.z);
 float overcast=smoothstep(.108,.275,-dir.y);
 c*=1.-east*(.49*drift+.06)*overcast;
 c+=vec3(.075,.018,-.013)*sun*open;
 c+=vec3(.102,.064,.027)*east*exp(-abs(dir.y+.137)*39.)*open;
 c+=vec3(.219,.088,.024)*east*(1.-open)*sun;
 // Suspended fines screen the sun along the east bank. The rising
 // first column travels through this sightline before the air clears.
 float shoulder=smoothstep(.27,.49,dir.x)*smoothstep(.63,.82,dir.z);
 float screen=smoothstep(85.,111.,frame)*(1.-smoothstep(150.,194.,frame));
 float extinction=shoulder*screen*(.81+.31*(soot-.5));
 float slit=exp(-abs(dir.y+.119+.014*(veil-.5))*15.);
 float cloud=exp(-abs(dir.y+.187)*9.7);
 c*=1.-extinction*vec3(.39,.39,.42)*(.93-.58*slit);
 c-=vec3(.134,.059,.027)*shoulder*screen*cloud;
 c+=vec3(.22,.186,.103)*shoulder*slit*screen;
 c+=vec3(.069,.064,.032)*exp(-abs(dir.y+.193)*26.)*shoulder*(1.-screen);
 float sootBank=smoothstep(.29,.44,dir.x)*(1.-smoothstep(.41,.52,dir.x));
 float arc=exp(-abs(dir.y+.17)*9.4);
 c*=1.-vec3(.132,.159,.187)*sootBank*arc*smoothstep(68.,95.,frame);
 float ashVeil=smoothstep(.27,.48,dir.x)*smoothstep(.1,.26,-dir.y);
 c*=1.-vec3(.092,.073,.064)*ashVeil*(1.-smoothstep(141.,173.,frame));
 c+=vec3(.086,.046,.022)*shoulder*exp(-abs(dir.y+.135)*27.)*smoothstep(189.,220.,frame);
 c+=vec3(.06,.03,.016)*shoulder*exp(-abs(dir.y+.044)*29.)*smoothstep(141.,172.,frame)*(1.-smoothstep(181.,208.,frame));
 // Low orange skylight behind the west saddle.
 float evening=(1.-smoothstep(61.,116.,frame))*smoothstep(.84,.98,dir.z);
 float lowWest=evening*exp(-abs(dir.y+.08)*9.)*(1.-smoothstep(.012,.15,dir.x));
 c+=vec3(.24,.117,.086)*lowWest*(.34+.88*gap)*0.84;
 // Ash settles over the high bank, leaving a lower slot of sunlight.
 float highBank=smoothstep(.277,.322,-dir.y)*smoothstep(.16,.31,dir.x);
 float veilDepth=smoothstep(102.,117.,frame)*(1.-smoothstep(128.,146.,frame));
 c*=1.-vec3(.26,.106,.027)*highBank*veilDepth;
 float lowGap=exp(-abs(dir.y+.178+.011*(veil-.5))*29.);
 c+=vec3(.154,.113,.052)*lowGap*shoulder*screen;
 float band=smoothstep(.86,.983,dir.z)*(1.-smoothstep(.01,.21,dir.x));
 float dusk=exp(-abs(dir.y+.093+.017*(veil-.52))*18.);
 c+=vec3(.8,.439,.257)*dusk*band*(.51+layers)*.72;
 // Ash in the eastern gap absorbs the last direct sunlight.
 float sunFilter=shoulder*smoothstep(240.,305.,frame)*smoothstep(.43,.81,c.g);
 c*=1.-sunFilter*vec3(.068,.212,.283);
 // A narrow break of direct sun over the eastern saddle.
 float slitSun=shoulder*exp(-abs(dir.y+.166+.017*(veil-.5))*14.);
 c+=vec3(.175,.106,.07)*slitSun*(.46+.68*gap);
 return c;
}
void main(){
 int mode=view();
 vec3 p=terrain;
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 float key=abs(dot(normal,normalize(vec3(.71,-.43,.56))));
 float t=frame/24.;
 vec3 c;
 if(layer==0){
  c=clouds(normalize(p));
  if(mode==2)c*=.21;
 }else{
  float chips=fbm(p*8.);
  float grain=fbm(p*37.);
  float fissure=abs(fbm(p*1.3+vec3(0.,0.,.23*chips))-.53);
  float ember=exp(-48.*fissure)*smoothstep(.39,.85,chips+.09*grain);
  float melt=fbm(p*3.4+vec3(0.,-t*flow,.21*t));
  float hot=(seam*.025+ember*.085)*(.51+melt)*(.52+energy);
  c=vec3(.139,.081,.063)*(.41+.84*key)*(.24+chips)*(.57+grain);
  c+=vec3(1.36,.315,.047)*hot+vec3(.17,.52,.119)*hot*hot;
  if(layer==2){
    vec2 offset=p.xz-vec2(5.845,10.6);
    float r=length(offset);
    vec2 unitDir=offset/max(.001,r);
    float angle=atan(unitDir.x,-unitDir.y);
    float bend=n(vec3(p.xz*2.75,3.))-.5;
    float ripples=fbm(p*10.5)-.5;
    // Flood front. Use the same frequencies as ridge() on the mesh.
    vec3 rib=vec3(unitDir*8.,r*2.);
    float scar=n(rib)+.54*n(2.21*rib)+.22*n(5.7*rib)+.12*n(14.8*rib)-.94;
    vec4 spill=overflow(angle,r,scar+.23*ripples);
    float runout=spill.x;
    float flood=spill.y;
    float collar=smoothstep(1.,1.36,r)*(1.-smoothstep(2.16,3.16,r));
    float spillLight=exp(-max(0.,spill.z)*5.)*(1.-smoothstep(2.46,3.6,r));
    // Track a parcel over the fall, stretching it down the scarp and
    // curling it around the island. Folds run across the falling sheet.
    float drop=fallTime(r)+4.*smoothstep(1.04,1.6,r)-travel();
    float arc=angle+.39+.074*sin(3.14*r);
    float fan=arc*(1.-.32*smoothstep(1.39,2.65,r));
    vec3 sheet=vec3(fan*7.,drop*.39,3.);
    float roll=fbm(sheet+vec3(.22*scar,.48*sin(arc*7.),0.))-.5;
    vec3 uvw=vec3(fan*24.+roll*3.61,drop*1.67+2.63*roll+1.48*scar,6.);
    float flakes=fbm(uvw);
    float grit=n(uvw*3.15+flakes);
    float crust=flakes+.13*(grit-.5)+.33*roll;
    float torn=1.-smoothstep(.015,.079,abs(crust-.47));
    float exposed=smoothstep(.39,.62,crust+.04*flood);
    float hydraulicJump=exp(-abs(r-1.68-.18*scar)*3.);
    float foam=(.38+.62*smoothstep(.24,.67,flakes+.18*grit))*(.37*collar+1.42*hydraulicJump);
    float chilled=smoothstep(1.93,3.51,r);
    float pool=1.-smoothstep(.85,1.23,r);
    float drain=1.-smoothstep(164.,254.,frame);
    float cooling=.29+.46*drain;
    float liquid=mix(cooling*(.18*exposed+.68*torn+.06),
                     .39+.34*exposed+.157*torn+.196*foam+.138*pool+.175*roll,flood);
    float skin=smoothstep(.564,.74,crust+.1*chilled-.033*flood);
    skin*=1.-.58*hydraulicJump*flood;
    float flowHeat=runout*(.53+.73*energy)*liquid*(1.-.83*skin)*(1.-.14*chilled);
    float flare=max(exp(-abs(frame-124.)*.054),exp(-abs(frame-343.)*.061)*smoothstep(330.,341.,frame));
    float glow=exp(-max(0.,r-.76)*2.45)*(.026+.63*flare)*(.62+.66*chips);
    float ridges=fbm(vec3(unitDir*14.,r*2.8));
    float relief=smoothstep(.23,.86,grain*.41+chips*.38+ridges*.36);
    float flutes=fbm(vec3(unitDir*38.,r*1.9)+vec3(bend*.54));
    // Dark stream beds separate the raised, older basalt lobes.
    float meander=angle+.086*sin(r*1.86)+.12*bend;
    float bed=n(vec3(meander*9.,r*.71,4.));
    float lobeEdge=bed+.36*(flutes-.5)+.13*ripples;
    float scarp=smoothstep(.39,.49,lobeEdge);
    float ashLine=smoothstep(.63,.86,flutes+.35*(grain-.5));
    float bankRock=smoothstep(1.07,1.69,r)*(1.-smoothstep(.11,.52,flowHeat));
    c*=.41+relief*.47+.53*flutes;
    c*=1.-bankRock*(.57-.46*scarp);
    c+=bankRock*vec3(.093,.055,.031)*(.24+.76*key)*scarp*(.33+ashLine);
    c+=vec3(.098,.055,.038)*relief*key;
    c+=vec3(.095,.043,.027)*(.5+.4*chips);
    float crustLight=smoothstep(.44,.81,flutes*.62+ridges*.32+grain*.27);
    c+=vec3(.089,.041,.02)*crustLight*key;
    float rimLight=smoothstep(.52,.91,key)*smoothstep(.61,.79,flutes*.48+.52*grain);
    c+=vec3(.108,.07,.042)*rimLight*(.6+.4*chips);
    float band=smoothstep(.56,.8,flutes+.42*ripples);
    c+=vec3(.14,.091,.057)*band*key*key*smoothstep(.64,1.4,r);
    c+=vec3(.031,.016,.009)*smoothstep(1.85,4.,r);
    c+=vec3(.42,.11,.019)*glow;
    float flash=smoothstep(111.,117.,frame)*(1.-smoothstep(146.,178.,frame));
    flash+=.51*smoothstep(331.,338.,frame)*(1.-.34*smoothstep(343.,360.,frame));
    float throat=exp(-abs(r-1.07)*2.22)*smoothstep(.15,.75,unitDir.y);
    float hotWall=smoothstep(111.,120.,frame)*(1.-smoothstep(127.,173.,frame));
    c+=vec3(.59,.153,.018)*flash*throat*(.54+flutes);
    c+=vec3(.27,.094,.026)*hotWall*throat*(.37+.63*chips);
    c+=vec3(.25,.07,.01)*flash*exp(-abs(r-1.12)*4.21)*(.66+chips);
    float discharge=smoothstep(110.,117.,frame)*(1.-smoothstep(150.,181.,frame));
    discharge+=.35*smoothstep(331.,338.,frame);
    float reflected=discharge*exp(-max(0.,r-.91)*1.83);
    c+=vec3(.45,.123,.018)*reflected*(.41+.62*flutes);
    c+=vec3(.29,.08,.012)*exp(-max(0.,r-.7)*3.)*smoothstep(134.,202.,frame);
    float bankHeat=spillLight*smoothstep(-6.,3.,frame-111.-fallTime(r));
    c+=vec3(.41,.083,.009)*bankHeat*(.11+.67*flood)*(.4+.76*flutes);
    // Basalt survives as dark rafts. Visible hot folds go from dull
    // red through vermilion to yellow at the boiling foot of the fall.
    vec3 basalt=vec3(.108,.057,.044)*(.53+grain+.62*key);
    c=mix(c,basalt,runout*.91);
    c+=vec3(1.96,.115,.006)*flowHeat+vec3(.27,.737,.066)*flowHeat*flowHeat;
    c+=vec3(.21,.014,.002)*runout*torn*(.58+.42*flood);
    float crack=abs(fissure+.037*(ripples-.5));
    float embers=exp(-crack*72.)*smoothstep(.46,.69,chips+.19*grain);
    c+=vec3(.46,.12,.018)*embers*(.035+spillLight*runout+.43*flare);
    hot+=embers*spillLight*runout;
    hot+=flowHeat+glow+reflected;
    c+=vec3(.06,.031,.022)*smoothstep(2.,4.2,r);
    // The sun reaches the exposed east flank. The falling scoria
    // dims the western slope as the illuminated crust begins to cool.
    float facing=smoothstep(-.02,.89,unitDir.x)*smoothstep(.77,1.39,r);
    float sleeve=smoothstep(105.,142.,frame)*(1.-smoothstep(150.,209.,frame));
    float heatGlow=(.025+.15*sleeve+.04*smoothstep(135.,181.,frame))*smoothstep(.56,1.13,r);
    c+=vec3(.09,.038,.017)*facing*(.21+.67*key);
    c+=vec3(.98,.247,.033)*heatGlow*(.52+.52*chips)*(.48+.55*key);
    c-=vec3(.0,.004,.018)*smoothstep(112.,163.,frame)*(1.-smoothstep(.43,.99,-unitDir.x));
    // Smoke and reflected light over the western lava field thin out
    // as the wind clears the near slope.
    float steam=(1.-smoothstep(39.,98.,frame))*smoothstep(.74,3.16,r);
    c+=vec3(.22,.093,.036)*steam*(.69+.45*grain)*smoothstep(.23,.99,-unitDir.x);
    float bankLight=exp(-abs(r-2.71)*1.79)*smoothstep(.61,.97,-unitDir.x);
    c+=vec3(.093,.047,.017)*bankLight*(.35+grain);
    // The far slope receives the afternoon sun through pockets
    // of drifting ash. Preserve the dark ribs between the flows.
    float lee=smoothstep(.72,1.53,r)*smoothstep(.07,.44,1.-key);
    float valley=1.-smoothstep(53.,108.,frame);
    float sidelight=smoothstep(.39,.75,flutes+.29*grain)*key*key;
    c*=1.-.25*lee*(1.-smoothstep(.27,.67,flowHeat));
    c+=vec3(.18,.094,.045)*sidelight*(.53+.75*valley);
    // The inner wall catches a narrow reflection from the fresh melt.
    float backWall=smoothstep(.19,.72,unitDir.y)*smoothstep(.8,1.3,r);
    float bank=exp(-abs(r-1.29)*1.88);
    c+=vec3(.119,.037,.008)*backWall*bank*(.52+flare)*(.61+chips);
    // The exposed face of the near lip reflects the blast. The lower
    // flank stays in shadow except for the hot cracks under the skin.
    float rim=exp(-abs(r-1.06+.14*(flutes-.5))*2.12);
    float nearFace=smoothstep(.02,.72,-unitDir.y);
    float lighting=smoothstep(114.,122.,frame)*(1.-smoothstep(126.,143.,frame));
    c+=vec3(.39,.071,.001)*rim*nearFace*lighting*(.66+.74*chips);
    float shoulder=smoothstep(.42,.93,-unitDir.x)*smoothstep(.97,1.55,r);
    c+=vec3(.113,.054,.024)*shoulder*(.35+key*.45)*lighting;
    // Thick folds break across the radial ribs as the crust buckles.
    float slope=smoothstep(.88,1.41,r);
    float folds=fbm(vec3(unitDir*15.,r*8.+.9*flutes));
    float bevel=smoothstep(.46,.69,folds+.23*(grain-.5));
    float shadow=smoothstep(.51,.71,flutes+.34*(folds-.5));
    float granite=slope*(1.-smoothstep(.16,.63,flowHeat));
    c*=1.-granite*(.21+.14*shadow-.09*bevel)*(1.-.48*smoothstep(310.,340.,frame));
    c+=vec3(.115,.063,.037)*granite*bevel*key;
    float lipGlow=exp(-abs(r-1.04+.11*bend)*4.2);
    float radiance=smoothstep(112.,118.,frame)*(1.-smoothstep(126.,149.,frame));
    radiance+=.42*smoothstep(332.,342.,frame);
    float lingering=smoothstep(164.,202.,frame);
    c+=vec3(.47,.104,.014)*lipGlow*(.26*lingering+.36*radiance)*(.42+.68*chips);
    c+=vec3(.12,.035,.004)*collar*spillLight*runout*(.36+.65*crust);
    float rimFire=exp(-abs(r-.89)*5.6)*smoothstep(.18,.7,-unitDir.y);
    c+=vec3(.43,.144,.026)*rimFire*(hotWall+.43*lingering)*(.61+.63*chips);
    float drift=fbm(vec3(p.xz*vec2(1.22,2.84)-vec2(.08*t*wind,.03*t),4.));
    float smoke=smoothstep(.34,.68,drift)*smoothstep(1.4,2.76,r);
    c+=vec3(.22,.092,.045)*smoke*(.19+.54*bankLight+.27*spillLight)*(.42+.46*flare);
    // Fissures and reflected firelight around the west vent.
    vec3 pocket=p-vec3(${flankVent.join(',')});
    float falloff=exp(-length(pocket*vec3(1.56,3.21,2.32))*2.4);
    float pressure=1.-.84*smoothstep(22.,66.,frame);
    float splitSeam=exp(-abs(pocket.z-.15*pocket.x+.22*(melt-.5)+.093*(grain-.5))*32.);
    float pocketLight=smoothstep(.18,.73,chips+.24*(grain-.5));
    float backHeat=0.32*falloff*pressure*(.56+.66*energy);
    hot+=backHeat*(.25+2.8*splitSeam)*(.18+pocketLight);
    c+=vec3(1.5,.37,.044)*backHeat*(.35+pocketLight+2.7*splitSeam)+vec3(.17,.84,.32)*backHeat*splitSeam;
  }else{
    float high=smoothstep(1.6,3.7,-p.y);
    float mist=.56*high+.26*key+.33*grain;
    c+=vec3(.193,.104,.071)*mist;
  }
  float depth=smoothstep(8.,32.,length(p.xz));
  float dust=smoothstep(1.6,4.35,-p.y)*smoothstep(9.,25.,length(p.xz));
  c+=vec3(.149,.074,.054)*dust;
  c=mix(c,vec3(.43,.223,.149),depth*(layer==2?.34:.56));
  if(layer==1){
    // The two far summits share a lighter veil of ash. Sharp ribs pick
    // up grazing sunlight along the darker intervening spur.
    vec2 dir=normalize(p.xz);
    float west=smoothstep(.88,.95,dir.y)*(1.-smoothstep(.014,.112,dir.x));
    float bank=smoothstep(16.,27.,p.z);
    vec2 old=p.xz-vec2(-5.8,20.6);
    float distanceOld=length(old);
    float furrow=n(vec3(old*12./max(.01,distanceOld),distanceOld*.24));
    float cliff=smoothstep(.38,.61,furrow+.19*(grain-.5));
    float face=abs(dot(normal,normalize(vec3(.8,-.15,.58))));
    float glint=smoothstep(.45,.77,chips+.18*grain+.19*cliff)*face*face;
    vec3 rock=vec3(.128,.078,.055)*(.78+.32*chips+.17*key);
    rock+=vec3(.168,.076,.032)*glint+vec3(.08,.069,.055)*smoothstep(1.35,3.45,-p.y);
    rock=mix(rock,vec3(.447,.269,.184),.795*bank);
    float floorMist=(1.-smoothstep(1.03,2.89,-p.y))*smoothstep(13.,24.,p.z);
    rock+=vec3(.139,.072,.043)*floorMist*(.41+chips);
    rock+=vec3(.049,.024,.011)*(1.-smoothstep(46.,97.,frame));
    // Fines collect in the saddle as the eruption crosses the
    // valley. Layer the far ridges by distance, even in orbit.
    float settle=smoothstep(104.,192.,frame);
    float depthHaze=smoothstep(13.,26.,p.z);
    rock+=vec3(.154,.116,.083)*(.69+.31*chips)*(.45+depthHaze)*(.31+.69*settle);
    rock+=vec3(.128,.071,.044)*glint*smoothstep(2.16,3.03,-p.y);
    // Hot ash trapped between the west ridges picks up a low strip of
    // sun. The higher plume cuts this light as the wind changes.
    float clearing=1.-smoothstep(63.,126.,frame);
    float bed=smoothstep(8.,17.,p.z);
    float valleySun=clearing*(.21+.79*bed)*(.43+.63*chips);
    float lip=exp(-.73*abs(p.y+2.4))*(.76+.53*key);
    rock+=vec3(.35,.179,.087)*valleySun*(.59+lip)*0.84;
    rock*=.57+.22*cliff+.2*face;
    // Forward light washes out the far peaks first. Keep the nearer
    // wall cool and catch its upwind edges as the next layer drifts by.
    float ridgeFog=smoothstep(13.,28.,p.z);
    float rimFog=smoothstep(1.65,2.8,-p.y);
    rock+=vec3(.26,.194,.172)*.41*(.45+ridgeFog)*(.72+.28*key)*(.51+.38*rimFog);
    // Keep diffuse ridges below the emission shoulder of the lens.
    rock=rock/(1.+1.19*max(0.,rock.r-.33));
    c=mix(c,rock,west);
  }
  if(mode==2)c*=min(1.,.04+hot*1.34);
 }
 if(mode==1||mode==4){
   c=layer==0?vec3(.091,.082,.08):vec3(.32,.305,.295)*(.46+.6*key);
   if(mode==4&&layer>0){
     vec2 index=coord*vec2(layer==1?928.:320.,layer==1?64.:96.);
     vec2 v=abs(fract(index+.5)-.5)/max(fwidth(index),vec2(.00001));
     c*=.13+1.13*(1.-smoothstep(.15,.68,min(v.x,v.y)));
   }
 }
 pixel=vec4(c,1.);
}`
export function createCaldera({gl,bind,program,afterLinks},field){
 const shader=program(vs,fs)
 let layer,noise
 afterLinks(()=>{
   layer=gl.getUniformLocation(shader,'layer')
   noise=gl.getUniformLocation(shader,'field')
 })
 const surfaces=[80,928,320].map((w,i)=>{
   const cols=w+1,rows=i===0?32:i===1?64:96,points=[],faces=[]
   for(let j=0;j<=rows;j++)for(let k=0;k<=w;k++){
     points.push(k/w,j/rows)
     const l=j*cols+k
     if(j<rows&&k<w)faces.push(l,l+1,l+cols,l+1,l+cols,l+cols+1)
   }
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
   gl.enableVertexAttribArray(0)
   gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW)
   gl.bindVertexArray(null)
   return {vao,count:faces.length}
 })
 return s=>{
   bind(shader,s)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.uniform1i(noise,2)
   for(const [i,mesh] of surfaces.entries()){
     gl.uniform1i(layer,i)
     gl.bindVertexArray(mesh.vao)
     gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0)
   }
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE0)
 }
}
