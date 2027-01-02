import {flightPoint,impactPoint,gravity} from './flight-world.js?v=64508'
import {position,strike} from './spall.js?v=64566'
import {anchors,names,skinBuffer,boneRows,weightCount,tableBytes} from './operator-buffer.js?v=64567'

// Bind positions also anchor the grain. Apply the cofactor of the skin blend
// for flexible textile normals. Rigid pieces have exactly one joint.
// Body-relative light frustum in world metres. It follows locomotion and
// remains independent of the viewer, including on a paused frame.
const shadowSpace=`
uniform mat3 toLight;
uniform vec3 bodyCenter;
vec3 lightPoint(vec3 p){return (toLight*(p-bodyCenter))/1.22;}
`
const skinVertex=`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 tangent;
layout(location=3) in vec2 texcoord;
layout(location=4) in vec4 bones;
layout(location=5) in vec4 weight;
layout(std140) uniform Take { mat4 joints[${names.length}]; };
mat4 boneMatrix(){
 return joints[int(bones.x)]*weight.x+joints[int(bones.y)]*weight.y+
           joints[int(bones.z)]*weight.z+joints[int(bones.w)]*weight.w;
}`
const compactSkin=skinVertex.replace(
 'layout(location=4) in vec4 bones;\nlayout(location=5) in vec4 weight;',
 `layout(location=4) in uvec2 skinIds;
layout(std140) uniform SkinTables {
 highp uvec4 boneTable[${boneRows}];
 vec4 weightTable[${weightCount}];
};
vec4 bones,weight;`).replace('mat4 boneMatrix(){',`mat4 boneMatrix(){
 highp uint lane=boneTable[skinIds.x>>2u][skinIds.x&3u];
 bones=vec4((uvec4(lane)>>uvec4(0,8,16,24))&255u);
 weight=weightTable[skinIds.y];`)
const castVertex=skinVertex+shadowSpace+`
void main(){
 vec3 p=(boneMatrix()*vec4(position*vec3(1.,-1.,-1.),1.)).xyz;
 gl_Position=vec4(lightPoint(p),1.);
}`
const vertex=skinVertex+`
layout(location=6) in float hidden;
out vec3 weightsColor;
vec3 tint(float i){
 return .51+.44*cos(i*2.3999632+vec3(0.,2.094395,4.18879));
}
out vec3 world,rest,N,T,bary;
out vec2 uv;
out float handed;
void main(){
 vec3 axis=vec3(1.,-1.,-1.);
 rest=position*axis;
 mat4 skin=boneMatrix();
 world=anchored((skin*vec4(rest,1.)).xyz);
 mat3 m=mat3(skin);
 mat3 invT=mat3(cross(m[1],m[2]),cross(m[2],m[0]),cross(m[0],m[1]));
 N=normalize(invT*(normal*axis));
 T=normalize(m*(tangent.xyz*axis));
 handed=tangent.w;
 uv=texcoord;
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 if(pass==5)bary*=1.-hidden;
 if(pass==6)weightsColor=tint(bones.x)*weight.x+tint(bones.y)*weight.y+
                      tint(bones.z)*weight.z+tint(bones.w)*weight.w;
 gl_Position=project(world);
}`
const fragment=shadowSpace+`
uniform highp sampler2DShadow depthField;
in vec3 world,rest,N,T,bary,weightsColor;
in vec2 uv;
in float handed;
uniform float studio,lightAngle;
uniform vec3 clastCenter,helmetCenter,vestCenter,leftArm,rightArm;
// Approximate the solid angle obscured by adjacent moving volumes.
// Evaluate against a wrapped cosine for the broad, diffuse overhead sky.
float cover(vec3 p,vec3 n,float radius){
 float d2=max(dot(p,p),radius*radius);
 return clamp(.32+.68*dot(p,n)*inversesqrt(d2),0.,1.)*radius*radius/d2;
}
uniform sampler2D paint,bump,surface,detail;
out vec4 pixel;
float boxLight(vec2 q,vec2 size,float blur){
 vec2 d=abs(q)-size;
 return 1.-smoothstep(0.,blur,max(d.x,d.y));
}
vec3 environment(vec3 r,float spread){
 float above=1.-smoothstep(-.3,.08,r.y);
 float slope=.06*sin(11.*r.x+2.*r.z)+.019*sin(29.*r.x-4.*r.z);
 float hot=exp(-abs(r.y-.13-slope)*mix(52.,9.,spread));
 vec3 sky=mix(vec3(.041,.033,.031),vec3(.16,.18,.21),above);
 sky+=vec3(.87,.39,.13)*hot*(.65+.35*sin(15.*r.x));
 vec3 room=mix(vec3(.055,.056,.068),vec3(.155,.183,.23),above);
 vec3 env=mix(sky,room,studio);
 float strip=boxLight(r.xy-vec2(-.59,-.31),vec2(.057,.38),.012+spread);
 float ceiling=boxLight(r.xy-vec2(.15,-.74),vec2(.45,.042),.025+spread);
 float wall=boxLight(r.xy-vec2(.68,-.13),vec2(.145,.49),.022+spread);
 float pane=boxLight(r.xy-vec2(-.59,-.31),vec2(.28,.39),.022+spread);
 float bars=boxLight(r.xy-vec2(-.7,-.31),vec2(.013,.39),.006+spread*.4);
 env+=mix(vec3(.67,.36,.18),vec3(.82,.91,1.),studio)*
     ((.22*pane+.31*bars+.39*strip)*smoothstep(.0,.28,-r.z)+.54*ceiling);
 env+=mix(vec3(.98,.49,.21),vec3(1.,.87,.64),studio)*wall*smoothstep(-.08,.18,r.z);
 return env;
}


// Trowbridge-Reitz distribution, Smith visibility and Schlick Fresnel.
// Lights and indirect energy are evaluated in linear space.
vec3 fresnel(vec3 base,float cosine){
 return base+(1.-base)*pow(1.-clamp(cosine,0.,1.),5.);
}
vec3 brdf(vec3 n,vec3 v,vec3 l,vec3 base,vec3 f0,float rough){
 vec3 h=normalize(v+l);
 float nv=max(.025,dot(n,v)),nl=max(0.,dot(n,l)),nh=max(0.,dot(n,h));
 float a=rough*rough,aa=a*a;
 float d=nh*nh*(aa-1.)+1.;
 float D=aa/(3.14159*d*d+.00001);
 float V=.5/(nl*sqrt(nv*nv*(1.-aa)+aa)+nv*sqrt(nl*nl*(1.-aa)+aa)+.0001);
 vec3 F=fresnel(f0,dot(h,v));
 return ((1.-F)*base*.31831+D*V*F)*nl;
}
void main(){
 if(pass==6){pixel=vec4(weightsColor,1.);return;}
 if(pass==5){
   vec3 w=fwidth(bary);
   vec3 d=bary/max(w,vec3(.000001))+1.-step(vec3(.000001),w);
   float line=smoothstep(.24,.98,min(d.x,min(d.y,d.z)));
   pixel=vec4(mix(vec3(.025,.042,.055),vec3(.82,.75,.61),line),1.);return;
 }
 vec3 v=normalize(-cameraPoint(world));
 vec3 eye=vec3(dot(v,turnCamera(vec3(1,0,0))),dot(v,turnCamera(vec3(0,1,0))),dot(v,turnCamera(vec3(0,0,1))));
 vec3 n=normalize(N);
 vec3 t=normalize(T-dot(T,n)*n);
 vec3 b=cross(n,t)*sign(handed);
 vec3 delta=texture(bump,uv,-.28).xyz*2.-1.;
 vec3 finish=texture(surface,uv).rgb;
 vec3 color=texture(paint,uv,-.45).rgb;
 vec3 wear=texture(detail,fract(2.07*vec2(rest.x+.518*rest.z,rest.y+.62*rest.z))).rgb;
 float visor=(1.-smoothstep(.18,.31,finish.g))*(1.-smoothstep(.15,.29,color.r));
 float textile=(1.-smoothstep(.16,.44,color.r))*(1.-visor);
 float chip=smoothstep(.52,.82,wear.g)*(1.-visor);
 // Hard enamel retains a broad satin reflection at the centres and
 // tighter highlights on worn metal edging. Cloth stays diffuse.
 float coating=(1.-textile)*smoothstep(.25,.57,color.r);
 float rough=clamp(finish.g-.085*coating-.04*finish.b+.07*chip+.07*(wear.r-.5),.25,.95);
 rough=mix(rough,.153,visor);
 float metal=clamp(finish.b+.16*chip,0.,.96);
 float ao=.12+.88*finish.r;
 float dirt=.86+.15*wear.r-.14*smoothstep(-.44,-.035,rest.y);
 color=mix(color,vec3(.19,.155,.112),chip*.81);
 color=clamp((color-.32)*1.24+.30,0.,1.);
 color*=dirt*(.98+.09*(wear.b-.5)*textile);
 color=mix(color,vec3(.02,.026,.042),visor);
 float coat=0.;
 if(studio<.5){
   // Tighten the specular lobe on hard surfaces and filter glints from
   // partially resolved bevels as the operator moves away from the hatch.
   float spread=dot(dFdx(n),dFdx(n))+dot(dFdy(n),dFdy(n));
   // Eliminate the metallic response of intact paint and the pressure
   // liner. A cut through paint exposes the underlying frame.
   float exposed=max(chip*coating,finish.b*(1.-coating)*(1.-textile));
   metal=mix(.94*exposed,metal,visor);
   rough=mix(rough,max(.68,rough),textile*(1.-metal));
   float hard=max(coating,metal);
   rough=mix(rough,max(.26,rough*.73),hard);
   rough=min(.96,sqrt(rough*rough+min(.18,.16*spread)));
   delta.xy*=1.+.43*textile+.29*coating;
   color*=1.+(.21+.42*textile)*(wear.b-.5)-.19*chip;
   color*=1.+.16*(wear.r-.5);
   color.g+=.016*smoothstep(.13,.3,color.r-color.g);
   color.r+=.132*smoothstep(.13,.3,color.r-color.g)*(1.-visor);
   // Silicate dust catches on upper ledges. Keep the grain fixed to
   // the bind surface, including as the shoulders and wrists turn.
   float lee=clamp(.5-.45*n.x-.21*n.z,0.,1.);
   float up=smoothstep(.17,.87,-n.y);
   float groove=1.-smoothstep(.37,.91,ao);
   float depth=.48*up+.36*groove+.26*lee+.11*textile;
   // The plate rim and the seat of the piping trap a narrow line
   // of powder as the suit turns through the wind.
   float seam=smoothstep(.20,.55,ao)*(1.-smoothstep(.64,.88,ao));
   depth+=.12*seam+.09*up*(1.-textile);
   // The fine edge sheds on the rapid pullback. Deposits in the
   // folds survive the gust and refill from the subsequent fall.
   float gust=exp(-.09*abs(frame-77.))+.7*exp(-.13*abs(frame-181.));
   float settled=.10*smoothstep(99.,300.,frame);
   vec2 surfaceUV=vec2(rest.x+.518*rest.z,rest.y+.62*rest.z);
   vec3 grains=texture(detail,fract(1.43*surfaceUV)).rgb;
   float grain=.65*(grains.r-.5)+.63*(wear.b-.5)+.34*(wear.r-.5);
   float flake=smoothstep(.63,.84,grains.b);
   grain+=.31*flake;
   depth+=grain+settled-.17*gust*(1.-groove);
   coat=smoothstep(.48,.71,depth)*(1.-visor)*max(up,max(.55*groove,.52*lee));
   rough=mix(rough,.87,coat);
   metal*=1.-coat;
   color=mix(color,vec3(.588,.566,.54)*(.69+.53*wear.r),coat);
 }
 delta.xy*=mix(.72,.016,visor);
 delta.xy+=(wear.rb-.5)*(.024+.067*textile)*(1.-visor);
 n=normalize(mat3(t,b,n)*delta);
 if(dot(n,eye)<0.)n=-n;
 float facing=clamp(dot(n,eye),0.,1.);
 vec3 base=pow(color,vec3(2.2));
 vec3 f0=mix(vec3(.043),base,metal);
 vec3 diffuse=base*(1.-metal);
 float a=cos(lightAngle),s=sin(lightAngle);
 vec3 key=mix(vec3(.96,-.45,.56),vec3(-.76,-.84,-.81),studio);
 key.xz=mat2(a,s,-s,a)*key.xz;
 vec3 fill=mix(vec3(-.68,-.41,-.64),vec3(.84,-.35,-.43),studio);
 vec3 rim=mix(vec3(.4,-.28,.88),vec3(.42,-.13,.84),studio);
 vec3 reflectRay=reflect(-eye,n);
 reflectRay.xz=mat2(a,-s,s,a)*reflectRay.xz;
 vec3 reflectance=environment(reflectRay,rough*rough*.34);
 vec3 lightCoord=lightPoint(world-anchor+.0017*n)*.5+.5;
 lightCoord.z-=.00069;
 vec2 stepUV=.72/vec2(textureSize(depthField,0));
 float shade=0.;
 for(int i=0;i<4;i++){
   vec2 d=vec2(float(i%2)*2.-1.,float(i/2)*2.-1.);
   shade+=.25*texture(depthField,lightCoord+vec3(stepUV*d,0.));
 }
 float bounce=pow(max(.0,n.y),2.);
 float flash=(1.-studio)*(.47*exp(-.131*abs(frame-181.))+.25*exp(-.125*abs(frame-115.)));
 float contact=1.-.77*smoothstep(-.089,.0,rest.y);
 float welt=pow(1.-facing,3.)*smoothstep(-.28,.76,dot(n,normalize(key)));
 vec3 lit;
 // Preserve the inspector light blends, including their evaluation
 // order, so the studio reference views retain their original rounding.
 if(studio>.5){
   vec3 h=(.09+.91*shade)*brdf(n,eye,normalize(key),diffuse,f0,rough)*mix(vec3(6.18,3.38,1.68),vec3(3.2,3.12,3.04),studio);
   h+=brdf(n,eye,normalize(fill),diffuse,f0,rough)*mix(vec3(.63,.437,.378),vec3(1.18,1.22,1.31),studio);
   h+=brdf(n,eye,normalize(rim),diffuse,f0,rough)*mix(vec3(6.9,3.38,1.32),vec3(2.76,1.65,.9),studio);
   vec3 sky=mix(vec3(.087,.054,.047),vec3(.24,.253,.29),studio)*(.84-.16*n.y);
   sky+=mix(vec3(.37,.071,.009),vec3(.13,.12,.107),studio)*bounce;
   lit=h*(.29+.71*ao)+diffuse*sky*ao*(.78+.22*shade);
   lit+=reflectance*fresnel(f0,facing)*ao*(.15+.72*(1.-rough)+.16*metal);
   lit+=vec3(1.,.315,.067)*flash*max(0.,-n.x)*(.06+diffuse);
   lit*=1.+(energy-.65)*.35;
   lit*=contact*(1.-.24*studio*textile*(1.-metal));
   // Filtered fill from the warm instrument wall and the broad studio cards.
   // The extra grazing response helps separate the folded edges from the seals.
   lit+=(1.-studio)*vec3(.89,.381,.144)*welt*(.34+.66*shade)*ao;
   lit+=studio*vec3(.38,.427,.52)*welt*.23*ao*(1.-.82*textile);
   lit+=diffuse*ao*(1.-studio)*vec3(.079,.043,.029);
   lit*=mix(vec3(.695,.581,.506)+vec3(.26,.26,.26)*smoothstep(.06,.49,max(color.g,color.b)),vec3(1.),studio);
 }else{
   vec3 p=world-anchor;
   vec3 head=helmetCenter-p,vest=vestCenter-p;
   float shell=smoothstep(1.61,1.68,-rest.y);
   float hood=cover(head,n,.185)*(1.-shell);
   float body=cover(vest,n,.186);
   float sleeves=cover(leftArm-p,n,.104)+cover(rightArm-p,n,.104);
   float visibility=ao*ao*(1.-.94*hood)*(1.-.96*body)*max(.14,1.-.93*sleeves);
   // Soft overhead skylight reaches upward-facing folds and the top of
   // the helmet. The head cuts off that light as the operator bows.
   float up=.5-.5*n.y;
   float overhead=cover(head,vec3(0.,-1.,0.),.198)*(1.-shell);
   vec3 sky=vec3(.035,.017,.011)+vec3(.38,.43,.52)*up*up*up;
   sky*=1.-.85*overhead;
   sky+=vec3(.064,.015,.003)*bounce;
   vec3 h=brdf(n,eye,normalize(fill),diffuse,f0,rough)*vec3(.47,.47,.53);
   float high=smoothstep(1.26,1.62,-p.y);
   float armor=coating*smoothstep(1.18,1.39,-rest.y);
   lit=(diffuse*sky+h)*visibility;
   // Cool skylight striking enamel from above, warm reflection off the
   // lab wall to the left and a diffuse furnace on the opposite side.
   float wallLight=pow(max(0.,-n.x),2.);
   float fire=pow(max(0.,n.x),2.);
   lit+=visibility*(diffuse+.012)*(vec3(.074,.02,.006)*wallLight+
                             vec3(.17,.037,.008)*fire*(.41+.59*shade));
   // Broad grazing return from the hot horizon. Dull seams absorb
   // most of it, while enamel and exposed steel catch the setting sun.
   float cloth=textile*(1.-metal)*(1.-coat);
   // Fold-facing fiber sheen follows sky visibility. Dust occludes the yarn.
   lit+=vec3(.047,.052,.064)*cloth*visibility*up*pow(1.-facing,2.);
   vec3 direct=brdf(n,eye,normalize(key),diffuse,f0,rough)*vec3(2.79,1.14,.39);
   direct+=brdf(n,eye,normalize(rim),diffuse,f0,rough)*vec3(.86,.34,.09);
   lit+=direct*(.055+.945*shade)*(.095+.905*visibility)*(1.-.68*cloth);
   lit+=reflectance*fresnel(f0,facing)*visibility*(.042+.21*(1.-rough)+.21*metal);
   // The bright horizon reflects off beveled plate edges. Keep the
   // grazing response on exposed steel even where enamel has chipped.
   float edgeLight=pow(1.-facing,4.)*smoothstep(-.08,.58,dot(n,normalize(key)));
   lit+=vec3(1.04,.51,.16)*edgeLight*(.12+.88*shade)*ao*(1.-.85*cloth);
   lit+=vec3(.55,.157,.039)*welt*(.23+.77*shade)*visibility*(1.-.84*cloth);
   // Low amber light grazes the dome and shoulder.
   float sun=pow(max(0.,dot(n,normalize(key))),2.);
   float clearcoat=pow(max(0.,dot(n,normalize(normalize(key)+eye))),38.)*(1.-coat)*(1.-metal);
   lit+=vec3(.48,.28,.125)*clearcoat*visibility*(.14+.86*shade)*armor*(1.-.81*shell);
   lit+=sun*vec3(.63,.282,.094)*visibility*(.28+.72*shade)*high*(.07+.93*coating);
   lit+=vec3(1.,.315,.067)*flash*max(0.,-n.x)*(.029+diffuse)*visibility;
   // Directional warmth sweeps from the helmet to the boots, and
   // through the moving specular lobe as the rock passes overhead.
   if(frame>=111.&&frame<185.){
     vec3 delta=clastCenter-p;
     float pulse=1.-smoothstep(181.,185.,frame);
     float irradiance=pulse/(.12+dot(delta,delta));
     vec3 l=normalize(delta);
     float sheen=pow(max(.0,dot(n,normalize(l+eye))),35.);
     lit+=vec3(1.,.174,.029)*visibility*irradiance*
       (.308*diffuse*max(.0,dot(n,l))+.43*sheen*(1.-rough));
   }
   if(frame>=185.&&frame<206.){
     vec3 delta=clastCenter-p;
     float bounce=1.-smoothstep(194.,206.,frame);
     float flash=exp(-1.1*abs(frame-193.));
     float falloff=(.012*bounce+.043*flash)/(.014+dot(delta,delta));
     float wrap=max(0.,.25+.75*dot(n,normalize(delta)));
     lit+=vec3(1.,.29+.12*flash,.048)*falloff*wrap*(.28+diffuse);
   }
   // Broad fabric sheen is strongest across raised folds, while
   // downward-facing folds stay dark under the rigid guards.
   float nap=smoothstep(.55,.82,finish.g)*cloth;
   float fibre=pow(max(0.,dot(n,normalize(vec3(-.21,-.91,-.47)))),4.);
   lit+=vec3(.037,.043,.052)*nap*fibre*visibility*(.32+1.36*wear.b);
   lit*=mix(vec3(1.),vec3(.45,.54,.58),cloth);
   // Tint from the lab side. Close to the glass the fingertips lose
   // sky visibility and the warm pressure wall fills in the gauntlet.
   float distanceToWall=dot(p.xz+vec2(1.28,.94),vec2(.951,-.31));
   float lab=1.-smoothstep(.03,.81,distanceToWall);
   lit*=1.-.46*lab;
   lit+=vec3(.265,.162,.125)*visibility*(diffuse+.01)*lab*(.45+.55*up);
   float gap=smoothstep(.036,.161,distanceToWall);
   lit*=mix(vec3(.26,.34,.37),vec3(1.),gap);
   lit*=1.-.58*overhead;
   // The overhead strip above the window reaches the raised sleeve
   // but falls away as the operator steps back from the wall.
   float grazing=pow(1.-facing,3.);
   float edge=clamp(-n.y+.54*n.x+.31*n.z,0.,1.);
   float apron=(1.-smoothstep(.34,.86,distanceToWall))*(1.-shell);
   float lintel=apron*ao*(.27+.73*edge)*(.21+.79*gap);
   lit+=vec3(.092,.042,.021)*(diffuse+.009+.029*cloth)*lintel;
   lit+=vec3(.189,.067,.026)*grazing*lintel*(.49+wear.b);
   lit+=vec3(.054,.037,.026)*nap*fibre*apron*ao*(.29+wear.b);
   // Diffuse sky and furnace are separate from the small sun. The
   // lit bevels carry a narrow warm reflection through a turn, while
   // the shaded sides of the pleats absorb the furnace bounce.
   vec3 sealed=lit;
   vec3 skyDir=normalize(vec3(-.4,-1.,-.72));
   float tilt=max(0.,dot(n,skyDir));
   float facingSun=smoothstep(-.32,.6,dot(n,normalize(key)));
   float trim=pow(1.-facing,2.65)*(.13+.87*shade)*facingSun;
   float openSky=ao*(1.-.93*overhead)*smoothstep(.036,.34,distanceToWall);
   lit*=mix(vec3(1.),vec3(.63,.68,.72),cloth*gap);
   lit+=openSky*visibility*tilt*tilt*(diffuse+.003)*vec3(.049,.05,.068);
   lit+=trim*vec3(1.08,.47,.16)*ao*(1.-.62*cloth);
   lit+=vec3(.051,.032,.024)*openSky*grazing*(.45+.55*tilt);
   // Occlusion by the lab and by the plate above each downward fold.
   float enclosure=(1.-smoothstep(.035,.44,distanceToWall))+.32*(1.-up);
   lit*=1.-.29*enclosure*(1.-shade);
   // Inside the deep window reveal only the lintel lights the fingers.
   lit=mix(sealed,lit,smoothstep(.115,.285,distanceToWall));
   // The glove sees very little sky between the pad and the wall.
   // Keep the small specular return on the metal finger guards.
   float reveal=1.-smoothstep(.05,.205,distanceToWall);
   lit*=1.-reveal*(.36+.30*cloth);
   lit*=contact*(1.+(energy-.65)*.35);
   lit*=mix(vec3(.84,.79,.773),vec3(1.24,1.21,1.18),high);
   // The pressure wall blocks the low sun. The dusty suit absorbs
   // more indirect light in the folds than on the exposed plates.
   float polish=(1.-cloth)*(1.-visor);
   float returnLight=smoothstep(.1,.68,dot(n,normalize(key)));
   float rimLight=pow(1.-facing,4.)*(.12+.88*returnLight);
   lit*=mix(vec3(.48,.43,.39),vec3(1.07,.95,.92),smoothstep(.022,.17,lit.r));
   lit*=mix(.47,1.06,ao)*(.8+.2*shade);
   lit+=vec3(.33,.164,.069)*rimLight*ao*(.25+.75*shade)*(1.-.74*reveal);
   lit+=vec3(.089,.057,.043)*polish*ao*pow(max(0.,dot(reflectRay,normalize(skyDir))),24.)*(1.-.89*overhead);
   lit+=vec3(.19,.084,.039)*polish*ao*pow(max(0.,dot(reflectRay,normalize(key))),48.)*shade;
   // Warm light from the bevel along the seal reaches the backs
   // of the fingers. The fabric catches a broader, cooler sky return.
   float glove=smoothstep(.31,.47,abs(rest.x))*(1.-smoothstep(1.03,1.32,-rest.y));
   float close=glove*(1.-smoothstep(.27,.98,distanceToWall));
   float uplight=clamp(.48-.52*n.y-.17*n.x,.0,1.);
   float trimLight=pow(max(0.,dot(reflectRay,normalize(vec3(-.32,-.68,-.64)))),13.);
   lit+=close*ao*0.64*(vec3(.135,.079,.047)*polish*trimLight+
       (.34+.74*uplight)*(vec3(.010,.008,.0066)+vec3(.055,.043,.035)*base));
   // The ash cloud scatters the setting sun back into the shaded side
   // of the suit. Diffuse return reaches the folds between the plates.
   float haze=.34+.66*up;
   float scatter=ao*(1.-.56*hood)*(1.-.68*body)*max(.35,1.-.62*sleeves);
   vec3 ambient=vec3(.061,.045,.032)*haze+vec3(.059,.019,.006)*bounce;
   lit+=ambient*(diffuse+.003*cloth)*scatter*contact*(1.-.82*reveal)*(1.-visor);
   if(frame>=181.){
     for(int i=0;i<2;i++){
       vec4 load=lavaLoads[i];
       vec3 delta=load.xyz-p;
       float irradiance=load.w/(.24+dot(delta,delta));
       lit+=brdf(n,eye,normalize(delta),diffuse,f0,rough)*vec3(.29,.061,.011)*irradiance*scatter;
     }
   }
   // Grazing light from the incandescent valley catches the raised
   // shoulders and throws a rim across the dome. Respond separately
   // to the vent pulses, including the one after the final bow.
   vec3 ridge=normalize(vec3(.55,-.16,.91));
   vec3 cone=vec3(5.845,-2.77,10.6)-p;
   float pressure=coneRadiance;
   vec3 coneDirection=normalize(cone);
   // A broad source illuminates the side of the suit exposed to the vent.
   // A narrower return sits on the hard shell and dies in the dusty seams.
   float coneFace=max(0.,dot(n,coneDirection));
   float coneGlint=pow(max(0.,dot(reflectRay,coneDirection)),6.);
   float shellReturn=coneGlint*(.14+.86*(1.-rough));
   // Illuminated dust spreads a soft return around the hard edge.
   float halo=pow(1.-facing,1.65)*smoothstep(-.46,.66,dot(N,coneDirection));
   lit+=vec3(1.,.36,.105)*pressure*(.55+.45*visibility)*ao*
        (1.28*coneFace*(diffuse+.056)+.81*shellReturn+.23*halo);
   float horizon=pow(max(0.,dot(n,ridge)),1.36);
   float trimKey=pow(1.-facing,2.3)*(.31+.69*shade)*ao;
   float lightMask=trimKey*(1.-.68*cloth)*(.29+.71*high);
   lit+=vec3(.97,.47,.16)*lightMask*(4.4*horizon+.71*sun);
   // The bright lip rolls across the hard shell as the cone erupts.
   float lipReturn=pow(max(0.,dot(reflectRay,normalize(cone))),12.);
   lit+=vec3(.76,.31,.077)*pressure*lipReturn*visibility*(.18+.82*high)*(1.-rough);
   lit+=vec3(1.,.32,.047)*pressure*
     (brdf(n,eye,normalize(cone),diffuse,f0,rough)*scatter*1.31+.89*lightMask*horizon);
   if(fractureHeat>0.){
     // The moving core lights the operator from the side of the pane.
     // The finite source area caps the return on the nearest fingers.
     vec3 toward=clastCenter-p;
     float d2=dot(toward,toward);
     vec3 ray=toward*inversesqrt(max(.0001,d2));
     float flux=incidentImpact(d2);
     float facingLight=max(0.,dot(n,ray));
     float edgeLight=pow(max(0.,dot(reflectRay,ray)),8.);
     float returnLight=(.42+.58*visibility)*ao;
     lit+=vec3(1.,.315,.072)*flux*returnLight*
          (2.05*(diffuse+.052)*facingLight+.71*edgeLight*(1.-rough));
   }
   // Broad sky through the dust gives the pale laminate some separation
   // from the graphite fabric and the dark seals between the plates.
   lit+=vec3(.185,.148,.12)*diffuse*scatter*(.49+.51*up)*polish*contact;
   // The exposed outer bevel catches a narrow line of sunset.
   float sunset=pow(1.-facing,5.)*smoothstep(.24,.83,dot(n,normalize(key)));
   lit+=vec3(.57,.31,.11)*sunset*ao*shade*(1.-.72*cloth);
   // A cool sky reflection on upward-facing creases and plate bevels.
   float skyGlint=pow(max(0.,-reflectRay.y),5.);
   lit+=vec3(.23,.26,.29)*fresnel(f0,facing)*skyGlint*(1.-.78*reveal)*ao*ao*(1.-.82*cloth);
 }
 vec3 c=pow(max(vec3(0.),lit*(1.+lit*.18)/(1.+lit*.72)),vec3(.454545));
 if(studio<.5){
   // The canopy blocks the amber return over the operator. A dry
   // textile scatters less light than a ceramic plate at grazing angles.
   vec3 local=world-anchor;
   float wall=dot(local.xz+vec2(1.28,.94),vec2(.951,-.31));
   float hood=1.-smoothstep(.08,.58,wall);
   float flex=textile*(1.-.75*metal);
   float plate=smoothstep(.29,.57,color.r)*smoothstep(.16,.42,color.g);
   float skyFill=smoothstep(.08,.81,-n.y);
   c*=mix(vec3(.78,.74,.7),vec3(.94,.92,.92),plate);
   c+=plate*vec3(.032,.035,.041)*(.46+.54*skyFill)*ao;
   // A broad sky return lifts the satin paint while the small sun
   // catches only the outer edge of the helmet and shoulder.
   c+=vec3(.052,.044,.038)*ao*plate*(1.-skyFill)*(.3+.7*facing);
   c*=1.-.15*flex-.24*hood*(1.-plate);
   c*=mix(.82,1.,smoothstep(.035,.144,c.r));
   // The lower suit sees less sky as the operator steps into the ash.
   float exposed=smoothstep(1.04,1.59,-rest.y);
   c*=mix(.79,.96,exposed);
   // Through the hanging ash, the sky return loses blue first.
   float dust=smoothstep(37.,91.,frame);
   c*=mix(vec3(1.),vec3(.949,.893,.837),dust*(1.-.35*skyFill));
   c*=mix(.79,1.,smoothstep(.18,.74,ao));
   c*=mix(.89,1.,smoothstep(.045,.177,c.r));
   // Dark oxide gathers in recessed seams. Grazing skylight
   // picks up the raised weave and the mottled coating.
   float recess=1.-smoothstep(.21,.84,ao);
   c*=1.-.18*recess;
   c+=vec3(.027,.026,.024)*flex*ao*(.41+.59*skyFill)*wear.b;
   c*=1.+.24*(wear.b-.5);
   // Sun glints at the outer edges of the armor and at the exposed
   // cuffs. Restrict the return to unshadowed grazing surfaces.
   float glint=pow(1.-facing,3.)*smoothstep(.33,.87,dot(n,normalize(rim)));
   c+=vec3(.53,.31,.14)*glint*ao*shade*(1.-.64*flex);
   c*=mix(vec3(.83,.84,.89),vec3(1.),smoothstep(.31,.68,c.r));
   // Low sun over the far bevel. Suppress the reflection in the
   // gaps between plates and carry it with the raised forearm.
   float bracer=smoothstep(.25,.37,abs(rest.x));
   float falloff=bracer*(1.-smoothstep(.34,.91,wall));
   float gleam=clamp(.36-.58*n.y+.33*n.z,.0,1.);
   float raised=smoothstep(1.39,1.60,-local.y);
   c+=vec3(.59,.343,.138)*raised*falloff*ao*pow(gleam,4.);
   c+=vec3(.055,.043,.035)*falloff*ao*plate*gleam;
   // Directional return from the top of the reveal. Occluded areas
   // retain the seam shadows. The outer faces of the finger guards
   // are darker steel than the satin enamel across the forearm.
   float softBox=.38+.62*max(0.,dot(n,normalize(vec3(-.42,-.72,-.58))));
   float open=ao*(1.-visor);
   float nearWall=bracer*(1.-smoothstep(.16,.53,wall));
   float enamel=plate*smoothstep(.3,.52,color.g);
   float ridge=pow(1.-facing,2.2)*(.22+.78*softBox);
   float steel=nearWall*(1.-enamel)*(.45+.55*max(metal,coating));
   c*=1.-.49*steel;
   c+=vec3(.181,.104,.061)*steel*ridge*open;
   c+=vec3(.012,.011,.01)*open*softBox*flex;
   // The high ceramic panels pick up cool light from the opening,
   // strongest at the cuffs. The inset marks retain the warmer light.
   float cuff=bracer*(1.-smoothstep(.21,.88,wall));
   float satin=smoothstep(.27,.57,color.g)*open*(1.-.73*coat);
   c+=vec3(.039,.041,.042)*cuff*satin*(.53+.47*softBox);
   c+=vec3(.003,.004,.005)*satin*skyFill;
   // Narrow glints along the raised ribs of the padded sleeve.
   float grooves=smoothstep(.37,.72,ao)*(1.-.54*coat);
   c+=vec3(.041,.041,.039)*grooves*flex*softBox*(.6+.4*wear.r)*(1.-nearWall);
   // Powder scatters skylight in the dark recesses between plates.
   vec3 silicate=vec3(.59,.555,.51)*(.46+.42*skyFill+.32*shade);
   silicate+=vec3(.13,.08,.05)*max(0.,dot(n,normalize(key)));
   silicate*=.56+.44*smoothstep(.055,.29,c.r);
   c=mix(c,silicate*(.77+.4*wear.r),coat*.43);
   // The large source wraps around the silhouette. Use the mesh
   // normal for its width and the mapped normal for surface breakup.
   vec3 shellN=normalize(N);
   float grazes=1.-clamp(dot(shellN,eye),0.,1.);
   float lip=smoothstep(-.02,.79,dot(shellN,normalize(vec3(.55,-.27,.91))));
   float strip=grazes*grazes*lip*(.39+.61*shade)*ao;
   c*=1.-.21*flex*(1.-skyFill);
   c+=vec3(.93,.62,.30)*strip*(1.-.61*flex)*(.58+.42*gleam);
   c+=vec3(.039,.041,.052)*enamel*ao*(.39+.61*skyFill);

   // The warm grazing return follows the shell, leaving seals in shadow.
   c+=vec3(.56,.35,.16)*glint*ao*shade*(1.-.78*flex);
   c/=1.+.13*max(vec3(0.),c-.53);
 }
 if(visor>.001){
   // The smoked shield picks up the bright sky and the real pressure
   // wall. Intersect the reflected ray with the lab plane in stage metres.
   vec3 glass=c*.27+reflectance*vec3(.19,.21,.23)+vec3(.006,.009,.012);
   if(studio<.5){
     vec3 offset=world-anchor+vec3(1.28,1.43,.94);
     vec2 wall=vec2(.951,-.31);
     float approach=dot(reflectRay.xz,wall);
     float distanceAlong=dot(offset.xz,wall)/max(.001,-approach);
     vec3 hit=offset+distanceAlong*reflectRay;
     vec2 pane=vec2(dot(hit.xz,vec2(.31,.951)),hit.y);
     float block=boxLight(pane+vec2(1.116,-.09),vec2(1.77,1.24),.024)
                *(1.-smoothstep(-.08,-.01,approach));
     float seam=abs(abs(pane.x)-.24);
     float rail=exp(-60.*seam)+.54*exp(-68.*abs(abs(pane.y)-.568));
     float arc=pow(1.-facing,3.);
     float sky=1.-smoothstep(-.22,-.04,reflectRay.y);
     vec3 horizon=mix(vec3(.013,.009,.012),vec3(.116,.134,.155),sky);
     horizon+=pow(max(0.,dot(reflectRay,normalize(key))),24.)*vec3(.72,.39,.164);
     vec3 window=vec3(.013,.009,.008)+vec3(.095,.061,.047)*rail;
     window+=vec3(.073,.083,.09)*sky*(1.-smoothstep(-.27,.12,pane.y));
     glass=mix(horizon,window,block)+.062*c;
     // Slim reflection of the machined catch in the convex shield.
     float land=exp(-181.*abs(abs(pane.x)-.293))*block;
     glass+=vec3(.23,.146,.092)*land;
     glass*=.61;
     glass+=arc*mix(vec3(.43,.258,.175),vec3(1.,.69,.41),smoothstep(-.2,.75,n.x));
     glass+=vec3(.39,.37,.33)*arc*sky;
     glass+=vec3(.16,.12,.09)*exp(-51.*abs(reflectRay.y+.13))*(1.-block)*(.3+.7*arc);
     glass+=vec3(.09,.046,.023)*pow(1.-facing,5.);
     // Gold dichroic return. The strip and its falloff travel across
     // the visor with the two gasket corners as the head comes up.
     float amber=1.-.72*smoothstep(128.,176.,frame);
     vec2 uv=pane+vec2(.15,.141);
     float hatch=boxLight(uv,vec2(.247,.52),.02)*block;
     float tube=exp(-abs(uv.y+.293-.14*uv.x)*44.)*hatch;
     float sunline=exp(-abs(reflectRay.y+.14)*5.6);
     glass+=amber*(vec3(.36,.124,.017)*(.26+.78*sky+.65*sunline)+
         vec3(.59,.256,.056)*hatch*(.6+.4*sky)+vec3(1.,.82,.35)*tube+
         vec3(.87,.27,.021)*pow(sunline,3.)*(1.-block));
     // The visor reflects the extended veiled source through the ash.
     // The tight clast reflection below carries the hot core itself.
     vec3 reflectedSource=normalize(clastCenter-(world-anchor));
     float arcReturn=pow(max(0.,dot(reflectRay,reflectedSource)),9.);
     glass+=vec3(.72,.26,.061)*impactLight.x*arcReturn*(.46+.54*arc);
     glass+=vec3(.33,.15,.048)*coneRadiance*
            pow(max(0.,dot(reflectRay,normalize(vec3(5.845,-2.77,10.6)-(world-anchor)))),7.);
     // The curved smoked glass only returns the clast when the reflected
     // ray actually crosses its angular extent. The core occludes the
     // hotter rim. Discard the reflection when the shell comes apart.
     if(frame>=111. && frame<183.){
       vec3 delta=clastCenter-(world-anchor);
       float d=dot(delta,reflectRay);
       float miss=length(delta-d*reflectRay);
       float width=.025+.012*abs(d);
       float heat=1.-smoothstep(.21-width,.21+width,miss);
       float core=1.-smoothstep(.118-width,.118+width,miss);
       float shown=smoothstep(0.,.15,d)*(1.-smoothstep(180.,183.,frame));
       glass+=vec3(1.,.41,.07)*(heat-.68*core)*shown*(.48+.48*arc);
       glass+=vec3(.22,.038,.01)*shown*exp(-3.3*miss)/(.9+.4*d*d);
     }
   }
   c=mix(c,glass,visor);
 }
 if(studio<.5){
   c+=vec3(.147,.115,.087)*(1.-visor)*(.32+.68*coating)*(.28+.72*ao)*(1.-.52*smoothstep(108.,158.,frame));
   float glove=smoothstep(.274,.36,abs(rest.x))*(1.-smoothstep(1.0,1.123,-rest.y));
   float edge=pow(1.-facing,2.)*(.61+.39*dot(n,normalize(vec3(.26,-.86,-.22))));
   c+=vec3(.59,.356,.135)*glove*(.057+.74*edge)*ao*smoothstep(94.,122.,frame);
 }
 int mode=view();
 if(mode==1)c=vec3(.82,.81,.79)*(.35+.48*max(0.,dot(n,normalize(key)))+.18*max(0.,dot(n,normalize(fill))))*contact*(.41+.59*ao);
 if(mode==2)c=vec3(.98,.29,.06)*(.045*bounce+.03*pow(1.-facing,3.)+flash);
 if(mode==4){
   float d=min(bary.x,min(bary.y,bary.z));
   float line=1.-smoothstep(0.,max(fwidth(d)*.64,.0001),d);
   c=mix(vec3(.041,.036,.037),vec3(.74,.591,.402)*(.62+.38*facing),line);
 }
 pixel=vec4(c,1.);
}`
const takeSHA='b655fb852a13a56ecb4a29083babad956db1058f5b7178b28c65bac6b5690c97',takePackedSHA='fbbe4f42e4702668fb1cf45010497ad0ed854c3bedabcbd36f913cdc945c81e8'
const takeBytes=1755904,takePayload=1110718,takeWire=561793
const takeRows=361,takeColumns=767
const takeURL='./take.atk?v='+takePackedSHA,takeMasterURL='./take.bin?v='+takeSHA

function restoreTake(data){
 const frames=361,stride=takeBytes/(frames*4),rows=takeRows,cols=takeColumns,block=64
 const header=new DataView(data.buffer,data.byteOffset,data.byteLength)
 if(data.length!==takePayload||header.getUint32(0,true)!==0x314b5441||
    [frames,stride,rows,cols,block,4].some((v,i)=>header.getUint16(4+2*i,true)!==v))
  throw Error('Invalid Ashfall matrix header')
 const frameIds=new Uint16Array(data.buffer,data.byteOffset+16,frames)
 const columns=new Uint16Array(data.buffer,data.byteOffset+16+frames*2,stride)
 const first=new Int16Array(rows).fill(-1)
 for(let i=0;i<frames;i++){
  const id=frameIds[i]
  if(id>=rows)throw Error('Invalid Ashfall frame')
  if(first[id]===-1)first[id]=i
 }
 if(first.includes(-1)||columns.some(id=>id>=cols))throw Error('Invalid Ashfall dictionary')
 const output=new Uint32Array(frames*stride)
 const a=new Uint32Array(cols),b=new Uint32Array(cols)
 const c=new Uint32Array(cols),d=new Uint32Array(cols)
 let offset=16+2*(frames+stride)
 for(let start=0;start<rows;start+=block){
  const width=Math.min(block,rows-start),plane=width*cols
  for(let t=0;t<width;t++){
   for(let j=0,k=offset+t;j<cols;j++,k+=width){
    const z=data[k]|data[k+plane]<<8|data[k+2*plane]<<16|data[k+3*plane]<<24
    a[j]+=(z>>>1)^-(z&1)
    b[j]+=a[j]
    c[j]+=b[j]
    d[j]+=c[j]
   }
   const index=first[start+t]*stride
   for(let j=0;j<stride;j++)output[index+j]=d[columns[j]]
  }
  offset+=plane*4
 }
 if(offset!==data.length)throw Error('Unexpected Ashfall matrix length')
 for(let i=0;i<frames;i++){
  const other=first[frameIds[i]]
  if(other!==i)output.copyWithin(i*stride,other*stride,(other+1)*stride)
 }
 return output.buffer
}

async function verifyTake(data,expected){
 if(globalThis.crypto?.subtle){
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
  const actual=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
  if(actual!==expected)throw Error('Ashfall animation digest mismatch')
 }
 return data
}

async function readTake(stream,size,progress=()=>{}){
 const reader=stream.getReader(),data=new Uint8Array(size)
 let offset=0
 try{
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   if(value.length)progress()
   if(offset+value.length>size)throw Error('Oversized Ashfall animation')
   data.set(value,offset)
   offset+=value.length
  }
  if(offset!==size)throw Error('Truncated Ashfall animation')
  return data
 }catch(error){
  reader.cancel().catch(()=>{})
  throw error
 }
}

async function downloadTake(url,size,signal){
  const controller=new AbortController()
  const stop=()=>controller.abort()
  let timeout
  const progress=()=>{
   clearTimeout(timeout)
   timeout=setTimeout(stop,12000)
  }
  progress()
  signal.addEventListener('abort',stop,{once:true})
  try{
   if(signal.aborted)stop()
   const r=await fetch(url,{signal:controller.signal})
   if(!r.ok||!r.body)throw Error('Missing Ashfall animation')
   return await readTake(r.body,size,progress)
  }finally{
   clearTimeout(timeout)
   signal.removeEventListener('abort',stop)
   controller.abort()
  }
}

async function loadTake(base,signal,check){
 check()
 if(globalThis.crypto?.subtle&&globalThis.DecompressionStream){
  try{
   const packed=await downloadTake(new URL(takeURL,base),takeWire,signal)
   await verifyTake(packed,takePackedSHA)
   check()
   const input=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
   const payload=await readTake(input,takePayload)
   const result=await verifyTake(restoreTake(payload),takeSHA)
   check()
   return result
  }catch{
   check()
  }
 }
 const bytes=await downloadTake(new URL(takeMasterURL,base),takeBytes,signal)
 const result=await verifyTake(bytes.buffer,takeSHA)
 check()
 return result
}

export async function createPerformer(api,tracking,studio=false){
 const {gl}=api
 const controller=new AbortController()
 let invalid=false
 const lost=()=>{invalid=true;controller.abort()}
 const current=()=>!invalid
 const check=()=>{
   if(controller.signal.aborted||gl.isContextLost())throw Error('Context changed during Ashfall load')
 }
 gl.canvas?.addEventListener('webglcontextlost',lost)
 try{
   check()
   return await preparePerformer(api,tracking,studio,controller.signal,check,current)
 }finally{
   gl.canvas?.removeEventListener('webglcontextlost',lost)
   controller.abort()
 }
}

async function preparePerformer(api,tracking,studio,signal,check,current){
 const {gl,bind,program,texture}=api
 const eligible=globalThis.crypto?.subtle&&globalThis.DecompressionStream&&
   gl.vertexAttribIPointer&&gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE)>=tableBytes&&
   gl.getParameter(gl.MAX_VERTEX_UNIFORM_BLOCKS)>=2&&gl.getParameter(gl.MAX_UNIFORM_BUFFER_BINDINGS)>=2
 const make=(source,fs)=>program(eligible?source.replace(skinVertex,compactSkin):source,fs)
 let shader=make(vertex,fragment),caster=make(castVertex,'void main(){}'),table
 const select=eligible?tables=>{
   check()
   if(tables){
     try{
       for(const p of [shader,caster]){
         if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Skin link failed')
         const block=gl.getUniformBlockIndex(p,'SkinTables')
         if(block===gl.INVALID_INDEX||gl.getActiveUniformBlockParameter(p,block,gl.UNIFORM_BLOCK_DATA_SIZE)!==tableBytes)
           throw Error('Skin table mismatch')
         gl.uniformBlockBinding(p,block,1)
       }
       table=gl.createBuffer()
       if(!table)throw Error('Skin table allocation failed')
       gl.bindBuffer(gl.UNIFORM_BUFFER,table)
       gl.bufferData(gl.UNIFORM_BUFFER,tables,gl.STATIC_DRAW)
       if(gl.getBufferParameter(gl.UNIFORM_BUFFER,gl.BUFFER_SIZE)!==tableBytes)
         throw Error('Skin table upload failed')
       gl.bindBuffer(gl.UNIFORM_BUFFER,null)
       return {program:shader,compact:true}
     }catch(error){
       check()
       gl.bindBuffer(gl.UNIFORM_BUFFER,null)
       if(table)gl.deleteBuffer(table)
       table=null
     }
   }
   api.discard(shader)
   api.discard(caster)
   shader=program(vertex,fragment)
   caster=program(castVertex,'void main(){}')
   return {program:shader,compact:false}
 }:null
 const geometry=studio?fetch(new URL('./operator.loops?v=64501',import.meta.url),{signal})
    .then(r=>{if(!r.ok)throw Error('Missing edit edges');return r.arrayBuffer()})
    .then(m=>{check();return skinBuffer(gl,shader,names,current,new Uint8Array(m),select)}):skinBuffer(gl,shader,names,current,null,select)
 const [poses,detail,draw,data]=await Promise.all([tracking,texture('surface-detail.webp?v=1',check,signal),geometry,
    loadTake(import.meta.url,signal,check)])
 check()
 const fields=['detail','studio','lightAngle','helmetCenter','vestCenter','leftArm','rightArm','clastCenter']
 const u=Object.fromEntries(fields.map(k=>[k,gl.getUniformLocation(shader,k)]))
 const stride=16*names.length
 const take=new Float32Array(data)
 if(take.length!==stride*poses.length)throw Error('Mismatched Ashfall performance')
 const block=gl.getUniformBlockIndex(shader,'Take')
 gl.uniformBlockBinding(shader,block,0)
 gl.uniformBlockBinding(caster,gl.getUniformBlockIndex(caster,'Take'),0)
 const uniforms=p=>['bodyCenter','toLight','depthField'].map(name=>gl.getUniformLocation(p,name))
 const lit=uniforms(shader),shadow=uniforms(caster)
 const size=studio||!matchMedia('(pointer: coarse)').matches?1536:768
 const depth=gl.createTexture(),fb=gl.createFramebuffer()
 gl.bindTexture(gl.TEXTURE_2D,depth)
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size)
 for(const [p,v] of [[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])
    gl.texParameteri(gl.TEXTURE_2D,p,v)
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
 gl.drawBuffers([gl.NONE])
 gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow surface unavailable')
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.bindTexture(gl.TEXTURE_2D,null)
 const buffer=gl.createBuffer()
 gl.bindBuffer(gl.UNIFORM_BUFFER,buffer)
 gl.bufferData(gl.UNIFORM_BUFFER,stride*4,gl.DYNAMIC_DRAW)
 gl.bindBuffer(gl.UNIFORM_BUFFER,null)
 let last=-1,shadowFrame=-1,previousAngle,previousHelmet,lightMatrix,center
 function render(s){
    const f=s.frame
    if(table)gl.bindBufferBase(gl.UNIFORM_BUFFER,1,table)
    gl.bindBufferBase(gl.UNIFORM_BUFFER,0,buffer)
    if(f!==last){
      gl.bufferSubData(gl.UNIFORM_BUFFER,0,take,f*stride,stride)
      last=f
    }
    const angle=s.lightAngle||0
    if(shadowFrame!==f||angle!==previousAngle||previousHelmet!==s.helmetOnly){
      const c=Math.cos(angle),sn=Math.sin(angle)
      const [a,b,d]=studio?[-.76,-.84,-.81]:[.96,-.45,.56]
      const len=-Math.hypot(a,b,d),x=(a*c-d*sn)/len,y=b/len,z=(a*sn+d*c)/len
      const inv=1/Math.hypot(x,z),r=z*inv,v=-x*inv
      lightMatrix=[r,y*v,x,0,z*r-x*v,y,v,-y*r,z]
      center=render.point(f,'hips',0,-1.02,0)
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
      gl.viewport(0,0,size,size)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.useProgram(caster)
      gl.uniform3fv(shadow[0],center)
      gl.uniformMatrix3fv(shadow[1],false,lightMatrix)
      draw(false,true,s.helmetOnly)
      gl.bindFramebuffer(gl.FRAMEBUFFER,s.surface||null)
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
      shadowFrame=f
      previousHelmet=s.helmetOnly
      previousAngle=angle
    }
    bind(shader,s)
    gl.uniform3fv(lit[0],center)
    gl.uniformMatrix3fv(lit[1],false,lightMatrix)
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D,depth)
    gl.uniform1i(lit[2],4)
    gl.uniform1f(u.studio,studio?1:0)
    // The four occluders follow the same skin matrices as the mesh.
    if(!studio){
      gl.uniform3fv(u.clastCenter,f>=185&&f<206 ?
       position(impactPoint,gravity,strike.id,f) : flightPoint([0,0,0],f))
      gl.uniform3fv(u.helmetCenter,render.point(f,'head',0,-1.775,0))
      gl.uniform3fv(u.vestCenter,render.point(f,'chest',0,-1.385,0))
      gl.uniform3fv(u.leftArm,render.point(f,'Lupper',.239,-1.38,0))
      gl.uniform3fv(u.rightArm,render.point(f,'Rupper',-.239,-1.38,0))
    }
    gl.uniform1f(u.lightAngle,s.lightAngle||0)
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D,detail)
    gl.uniform1i(u.detail,3)
    draw(s.pass===4||s.pass===5,false,s.helmetOnly)
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D,null)
    gl.activeTexture(gl.TEXTURE0)
    if(table)gl.bindBufferBase(gl.UNIFORM_BUFFER,1,null)
    gl.bindBufferBase(gl.UNIFORM_BUFFER,0,null)
 }
 // The inspector follows the same joints rendered by the player.
 render.point=(frame,name,x,y,z)=>{
   const target=anchors?.[name]
   if(target?.length===4)[,x,y,z]=target
   const k=frame*stride+16*(target?.[0]??names.indexOf(name))
   return [0,1,2].map(i=>take[k+i]*x+take[k+i+4]*y+take[k+i+8]*z+take[k+i+12])
 }
 return render
}
