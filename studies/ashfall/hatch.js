import {loadFittings,seating} from './fittings.js?v=27010161'
import {flightPoint,radius as clastRadius} from './flight-world.js?v=64508'
import {createHabitat,habitatSpace,weathering,powder} from './habitat.js?v=2701011417'

// The casing, glazing and every shard share one rigid laboratory mount.
// The stored cross sections use sixteenths of a drafting unit in X/Y
// and millimetres of recess in Z. The pane faces out along lab +Z.
const mount=habitatSpace+`
uniform float since;
vec3 surface(vec2 uv,float depth){
 float q=uv.x-178.;
 float h=1.597-(uv.y-414.-.20*q)*(.00243+.0000034*q);
 return labPoint(vec3(.00385*q-.176,h,.038-depth));
}
`
const inputs=`
in vec3 world, corners;
in vec2 uv;
flat in int part;
flat in float recess;
`
const vertex=mount+seating+`
layout(location=0) in vec4 point;
`+inputs.replaceAll('in ','out ')+`
void main(){
 part=int(point.w);
 uv=point.xy*.0625;
 recess=point.z;
 corners=vec3(0.);
 corners[gl_VertexID%3]=1.;
 // Give the vertical returns a real chamfer. At the two long rails
 // the mitre lands used to lie directly on the side walls.
 vec2 profile=uv;
 if(part==14&&abs(uv.x-118.)<.01&&recess==16.)profile.x-=.65;
 if(part==14&&abs(uv.x-127.)<.01&&recess==17.)profile.x+=.65;
 world=surface(profile,point.z*.001);
 if(part==18||part==19){
   // Cross sections pressed against the glazing and the exposed
   // upper flashing. The back and toe terminate inside solid metal.
   float u=point.x,v=point.y;
   bool sill=part==18;
   float x=sill?mix(133.,233.,u):mix(106.,289.,u);
   float edge=smoothstep(.0,.044,u)*(1.-smoothstep(.947,1.,u));
   float lee=.88*exp(-5.9*u)+.28*exp(-8.4*(1.-u));
   float scallop=.46+.11*sin(23.*u+.72*sin(19.*u))+.07*sin(67.*u-4.*v)
                    +.039*cos(121.*u+3.*v)+.028*sin(179.*u-7.*v);
   float bevel=sill?1.-smoothstep(.11,1.,v):sin(3.14159*v);
   float strip=1.-.21*smoothstep(61.,87.,frame);
   strip-=smoothstep(.0,6.,since)*(sill?.48:.29);
   strip+=.235*smoothstep(33.,142.,since);
   float crest=edge*bevel*strip*(scallop+lee);
   float y=sill?620.-.16*(x-133.):74.+.794*(x-119.);
   float depth=sill?mix(.039,.021,v):mix(.041,.001,v);
   uv=vec2(x,y+(sill?3.6:5.8)-(sill?16.:17.)*crest);
   world=surface(uv,depth);
   recess=0.;
 }

 if(part==2||part==5){
   // Keep the pane seated at the gasket and narrow only the torn lip.
   float inset=smoothstep(0.,7.,min(uv.x-133.,237.-uv.x));
   vec2 cut=uv;
   cut.x-=.070*(uv.x-178.)*inset;
   // The upper puncture breaks abruptly into a broader lower tear.
   float notch=smoothstep(304.,324.,uv.y)*(1.-smoothstep(337.,356.,uv.y));
   float toe=smoothstep(472.,506.,uv.y);
   cut.y+=inset*(2.5*notch-.8*toe);
   // Pull the fractured shoulders apart at the two contact points.
   // A continuous displacement keeps each exposed edge welded to its pane.
   float shoulder=smoothstep(304.,336.,uv.y)*(1.-smoothstep(342.,362.,uv.y));
   float waist=exp(-abs(uv.y-427.)*.061);
   float heel=smoothstep(443.,472.,uv.y)*(1.-smoothstep(496.,517.,uv.y));
   float left=1.-smoothstep(151.,172.,uv.x);
   float rear=smoothstep(69.,85.,recess);
   float bite=1.-smoothstep(168.,184.,uv.x);
   float exit=smoothstep(191.,206.,uv.x);
   cut.x+=inset*(left*(-1.7*shoulder-1.6*heel+.9*waist)+
                 smoothstep(192.,214.,uv.x)*(1.8*waist+.5*heel));
   // The inner sheet shears farther than the front where the rock exits.
   cut.x+=rear*inset*(bite*(-3.3*shoulder-2.1*heel)+exit*3.6*waist);
   float flank=exp(-abs(uv.y-413.)*.14);
   float bulge=exp(-abs(uv.y-433.)*.09);
   float crown=1.-smoothstep(319.,344.,uv.y);
   cut.x+=inset*left*(-2.3*flank+2.1*bulge);
   cut.x+=inset*smoothstep(177.,204.,uv.x)*(.55+1.6*bulge+.72*crown);
   cut.x+=inset*left*1.1*exp(-abs(uv.y-389.)*.064);
   cut.x-=inset*exp(-abs(uv.x-165.)*.16)*smoothstep(302.,317.,uv.y)*
          (1.-smoothstep(335.,346.,uv.y))*1.9;
   cut.y+=inset*(rear*3.6*smoothstep(495.,524.,uv.y)-
                 (1.-rear)*.7*smoothstep(492.,516.,uv.y));
   cut.y-=inset*1.8*crown*exp(-abs(uv.x-165.)*.16);
   // Pull the outer lip in around the chipped shoulder.
   float shoulderChip=exp(-abs(uv.y-365.)*.086);
   cut.x-=inset*exit*(2.2*shoulderChip+1.17*exp(-abs(uv.y-400.)*.033));
   cut.x-=inset*left*1.1*exp(-abs(uv.y-450.)*.062);
   cut.y-=inset*1.7*exp(-abs(uv.y-320.)*.119-abs(uv.x-171.)*.17);
   // Small teeth remain on the leading shoulder and inner lip.
   float notchLoss=exp(-abs(uv.y-340.)*.18);
   float trailing=exp(-abs(uv.y-496.)*.04);
   cut.x-=inset*left*(1.8*notchLoss+1.35*trailing);
   cut.x+=inset*exit*(1.35*exp(-abs(uv.y-376.)*.1)-1.1*exp(-abs(uv.y-402.)*.09));
   cut.x-=inset*smoothstep(180.,194.,uv.x)*(1.-smoothstep(324.,345.,uv.y))*1.55;
   cut.y+=inset*1.2*exp(-abs(uv.y-309.)*.16-abs(uv.x-182.)*.12);
   // Bias the tear toward the incoming side. Keep all three layers
   // registered at the perimeter and open the waist a little farther.
   cut.x+=inset*(-2.65+.013*(uv.x-178.)+1.6*waist+
                 heel*(1.75*left-1.65*exit)-1.45*toe);
   world=surface(cut,point.z*.001);
 }
 if(part>=9&&part<=12){
   float mountY=.97-(uv.y-648.)*.00064;
   world=labPoint(vec3((uv.x-178.)*.00385-.176,mountY,.038-point.z*.001));
 }
 // Move all three lights, their edge faces and the inner retaining
 // ring together. The shallower metal faces belong to the fixed jamb.
 bool moving=part==18||(part>=1&&part<=2)||part==5||part==6||part==15||
             (part==16&&recess>=32.)||(part==14&&recess>=47.);
 if(moving){
   vec3 d=world-anchor-vec3(-1.28,0.,-.94);
   vec2 xz=vec2(.31*d.x+.951*d.z,.951*d.x-.31*d.z)/(.31*.31+.951*.951);
   world=labPoint(paneSeat(vec3(xz.x,-d.y,xz.y)));
 }
 // The upper catch engages first. Its drive and bevel slide over the
 // fixed washer, then the second catch seats beside the bracing hand.
 if((part==14||part==16||part==17)&&recess<=2.&&abs(uv.x-125.)<5.){
   float click=uv.y<350.?39.:44.;
   if(abs(uv.y-(uv.y<350.?295.:414.))<5.){
     float lock=smoothstep(click-2.,click,frame);
     world+=vec3(.31,0.,.951)*(.004*lock);
   }
 }
 gl_Position=project(world);
 // Swap only the intact and pierced panes and their edge faces on contact.
 if(((part==1||part==6)&&since>=0.)||((part==2||part==5)&&since<0.))gl_Position=vec4(2.,2.,2.,1.);
}
`
const fragment=inputs+weathering+powder+`
uniform float since;
uniform sampler2D fractureMap;
uniform vec3 handContact[22];
uniform vec4 clast;

// A recess behind the seal. Trace the eye ray into the pressure lock,
// including the side return, the second light and its recessed surround.
float bevelBox(vec2 p,vec2 span,float r){
 vec2 d=abs(p)-span+r;
 return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
}
vec3 cabin(vec3 local,vec3 eye){
 vec3 u=vec3(.31,0.,.951),z=vec3(.951,0.,-.31);
 vec3 a=local+vec3(1.28,0.,.94);
 vec3 q=vec3(dot(a,u),-a.y,dot(a,z));
 vec3 d=vec3(-dot(eye,u),eye.y,-dot(eye,z));
 vec3 start=q+d*q.z/max(.03,-d.z);
 float back=(q.z+.475)/max(.03,-d.z);
 float side=(.945-q.x)/max(.03,d.x);
 float t=min(back,side);
 vec3 p=q+d*t;
 vec2 uv=vec2(side<back?1.42+p.z:p.x,p.y);
 float seam=abs(fract((uv.x+.08)*3.1)-.5);
 vec3 wall=mix(vec3(.089,.098,.094),vec3(.244,.234,.202),smoothstep(1.33,1.94,p.y));
 wall*=.62+.38*smoothstep(.004,.074,seam);
 wall+=vec3(.11,.09,.061)*exp(-abs(seam-.036)*147.);
 wall*=.71+.29*smoothstep(0.,.1,abs(p.z+.475)+abs(p.x-.945));
 // Machined reveals and black liner around the far inspection port.
 vec2 center=uv-vec2(.238,1.505);
 float port=bevelBox(center,vec2(.133,.208),.02);
 float rebate=bevelBox(center,vec2(.176,.253),.037);
 float flange=bevelBox(center,vec2(.20,.279),.057);
 wall*=.45+.55*smoothstep(.0,.048,flange);
 wall+=vec3(.29,.245,.17)*(.45*exp(-abs(rebate)*300.)+exp(-abs(flange)*240.));
 wall+=vec3(.47,.248,.108)*exp(-abs(port)*82.);
 vec3 ray=q+d*(t+.05);
 float slope=ray.y-1.516+.05*sin(ray.x*14.)+.012*sin(ray.x*39.);
 vec3 sky=mix(vec3(.63,.244,.09),vec3(1.32,.831,.463),smoothstep(1.29,1.67,p.y));
 sky*=.3+.7*smoothstep(-.02,.001,slope);
 sky+=vec3(.51,.13,.01)*exp(-abs(slope)*33.);
 wall=mix(wall,sky,1.-smoothstep(-.005,.002,port));
 float lamp=bevelBox(uv-vec2(.257,1.875),vec2(.157,.012),.01);
 wall*=.46+.54*smoothstep(.016,.027,lamp);
 wall+=vec3(1.,.86,.611)*(1.57*exp(-max(lamp,0.)*192.)+.31*exp(-abs(lamp)*15.));
 // The near face of the reveal occludes the distant walls.
 float lip=bevelBox(start.xy-vec2(-.15,1.59),vec2(.212,.476),.034);
 vec3 ribs=vec3(.087,.081,.069)+vec3(.16,.127,.081)*exp(-abs(lip-.016)*161.);
 return mix(wall,ribs,smoothstep(.001,.013,lip));
}

// Distance to a rounded row of finger pads in stage metres. Both
// ends come from the same bone palette that positions the glove.
float cover(vec3 p,vec3 a,vec3 b,float width){
 vec3 axis=b-a;
 vec3 delta=p-a-axis*clamp(dot(p-a,axis)/max(dot(axis,axis),1.e-6),0.,1.);
 return exp(-dot(delta,delta)/(width*width));
}
// The rough pane reflects the glove as a set of soft capsules. Find
// the closest point on a finger to the reflected ray at this fragment.
// Angular blur increases as the glove moves away from the silvering.
float reflectedPad(vec3 p,vec3 ray,vec3 a,vec3 b,float radius){
 vec3 u=a-p,axis=b-a;
 vec3 transverse=axis-ray*dot(axis,ray);
 float t=clamp(-dot(u,transverse)/max(dot(transverse,transverse),1.e-7),0.,1.);
 vec3 q=u+t*axis;
 float travel=dot(q,ray);
 float blur=.009+.106*max(0.,travel);
 float distanceToAxis=length(q-ray*max(0.,travel));
 float rim=1.-smoothstep(radius-blur,radius+blur,distanceToAxis);
 return rim*smoothstep(-.004,.009,travel)*(1.-smoothstep(.112,.226,travel));
}
out vec4 pixel;

// Fine radial fissures, interrupted by short cross fractures in the
// crushed annulus. Keep subpixel coverage as the glass turns edge-on.
float cracks(vec2 offset,float radius,float width){
 float theta=atan(offset.y,offset.x);
 float sector=theta*8.912677+.22*sin(theta*13.);
 float ray=floor(sector+.5);
 float seed=hash(vec3(mod(ray,56.),8.,5.));
 float chip=grain(vec3(offset*.49,8.))-.5;
 float fork=grain(vec3(offset*.108,3.))-.5;
 float spoke=abs((sector-ray+.56*(seed-.5))*radius*.1122+.46*chip+.64*fork);
 float arc=abs(fract((radius+fork*6.+chip*1.8+4.*seed)*.142)*7.042-3.521);
 float branches=(1.-smoothstep(.04,.24+width,arc))*smoothstep(-.1,.24,fork);
 float rays=(1.-smoothstep(.04,.12+.65*width,spoke))*(.25+.96*seed*seed);
 // A few long breaks reach the upper and lower seals. The principal
 // directions are estimated in the pane's own drafting coordinates.
 // Each triple gives the intercept at a section, slope and strength.
 const vec3 upper[12]=vec3[12](
   vec3(149.,.21,.28),vec3(159.,.20,.26),vec3(164.5,.14,.52),
   vec3(175.,.104,.8),vec3(183.,.036,.68),vec3(191.8,-.081,.81),
   vec3(197.5,-.117,.33),vec3(203.4,-.166,.83),vec3(206.8,-.153,.76),
   vec3(214.6,-.175,.66),vec3(229.4,-.327,.62),vec3(239.,-.404,.55));
 const vec3 lower[12]=vec3[12](
   vec3(142.,-.424,.53),vec3(148.2,-.316,1.),vec3(155.1,-.258,.99),
   vec3(159.7,-.191,.73),vec3(163.8,-.188,.95),vec3(170.5,-.129,1.),
   vec3(177.7,-.006,.31),vec3(182.,.056,.27),vec3(190.,.084,.27),
   vec3(198.,.12,.31),vec3(207.7,.207,.56),vec3(212.,.329,.47));
 float fan=0.;
 float glints=0.;
 float run=uv.y-(offset.y<0.?300.:520.);
 for(int i=0;i<12;i++){
   vec3 branch=offset.y<0.?upper[i]:lower[i];
   // Each fracture returns a fine specular line alongside a diffuse
   // shoulder. Integrate the narrow core across a pixel footprint.
   float d=abs(uv.x-branch.x-run*branch.y+.29*fork+.11*chip);
   float span=.11+.81*width;
   float core=1.-smoothstep(.02,span,d);
   float shoulder=1.-smoothstep(.06,span*1.9,d);
   fan=max(fan,branch.z*(.8*core+.2*shoulder));
   glints=max(glints,core*branch.z*branch.z);
 }
 float zone=smoothstep(11.,36.,abs(offset.y));
 // Short, staggered branches between the longer rays splinter
 // the perimeter without whitening the whole window.
 float fine=branches*(1.-smoothstep(36.,51.,radius));
 fine+=.19*rays*zone*(1.-smoothstep(39.,66.,radius));
 float sheen=1.09+.61*chip+.31*fork;
 fan+=.16*glints;
 return (mix(rays,fan,zone)*sheen+fine)*min(1.,.66/width);
}

vec3 glazing(vec3 reflection,float fresnel,float streak,float grit){
 // A smoke-filled horizon reflected in bronze glass. Work in world
 // directions so it moves with the eye while grime stays on the pane.
 float cloud=grain(reflection*vec3(8.,12.,10.));
 float ash=grain(reflection*vec3(26.,33.,22.)+cloud);
 float clinker=grain(reflection*vec3(76.,71.,63.));
 // The far ridge cuts off the illuminated underside of the plume.
 float drift=reflection.x-.818;
 float h=reflection.y+.046-.36*drift+.015*(cloud-.5)+.005*(ash-.5);
 float sky=1.-smoothstep(-.02,.012,h);
 float haze=exp(-15.*abs(h+.009))*(.63+.41*cloud);
 haze*=1.-.76*smoothstep(.012,.022,h+.008*cloud+.56*drift);
 float ridge=.006+.009*ash+.023*cloud;
 haze*=1.-.53*smoothstep(ridge-.003,ridge+.003,reflection.y);
 float bed=reflection.y-.074-.29*drift+.0022*(clinker-.5);
 bed+=.003*(ash-.5)+.001*sin(149.*reflection.z);
 float vein=exp(-391.*abs(bed))+.74*exp(-405.*abs(bed+.007+.008*(ash-.5)));
 // The thin reflection forks around a dark raft of cooled lava.
 vein+=.61*exp(-490.*abs(bed+.004*sin(reflection.z*23.)+.008*(clinker-.5)));
 vein+=.23*exp(-435.*abs(bed-.043+.02*cloud));
 // A close reflection of the ash cloud obscures the distant flow
 // where the glass has powdered and settled after the impact.
 vein*=mix(1.,.16,smoothstep(.0,15.,since));
 vec3 color=vec3(.218,.115,.074)+vec3(.036,.025,.021)*sky;
 color+=vec3(.65,.28,.12)*haze*(.44+.39*ash);
 // A denser streamer picks up the warm underside of the ash cloud.
 color+=vec3(.164,.065,.036)*exp(-abs(h+.025)*28.)*smoothstep(.46,.76,cloud);
 color+=vec3(1.82,.664,.15)*vein*(.14+.95*clinker)*(.44+.54*energy);
 color+=vec3(.09,.065,.047)*ash*clinker+vec3(.26,.16,.089)*fresnel;
 // Reflection of the inner reveal is visible behind the soot stains.
 float top=uv.y-212.-.57*(uv.x-133.);
 float bottom=620.-.16*(uv.x-133.)-uv.y;
 float returnEdge=uv.x-189.+.014*(uv.y-412.);
 float inner=min(top-23.,bottom-16.);
 // The image in the back silvering doubles the visible gasket.
 float gasket=abs(max(returnEdge,-inner));
 color*=1.-.58*(1.-smoothstep(.6,4.6,gasket));
 color+=vec3(.059,.038,.019)*exp(-abs(gasket-4.)*.48);
 color*=1.-.45*exp(-max(.0,top)*.092);
 float glancing=exp(-abs(uv.x-143.)*.045);
 color+=vec3(.102,.052,.027)*glancing*(.32+streak);
 color*=1.-.24*exp(-abs(returnEdge-6.)*.62);
 color*=1.-.36*smoothstep(2.,38.,returnEdge);
 float edge=min(uv.x-133.,237.-uv.x);
 color*=.64+.36*smoothstep(0.,7.,edge);
 float scratches=grain(vec3(uv*vec2(1.48,.041),.43));
 float dust=smoothstep(.51,.88,.55*scratches+.45*streak);
 color+=vec3(.107,.067,.044)*(.43*grit+.41*streak+.39*dust);
 color+=vec3(.11,.074,.055)*smoothstep(.85,.98,grain(vec3(uv*.74,5.)));
 color+=vec3(.21,.108,.041)*exp(-abs(edge-1.2)*1.7);
 return color;
}

vec3 strikeHeat(vec3 base,vec3 n,vec3 reflection){
 vec3 point=world-anchor;
 vec3 q=point+vec3(1.28,1.597,.94);
 vec3 p=vec3(dot(q,vec3(.31,0.,.951))+.176,q.y,dot(q,vec3(.951,0.,-.31)));
 if(p.z<-.012||abs(p.x)>.73||abs(p.y)>.92)return base;
 vec3 normal=vec3(dot(n,vec3(.31,0.,.951)),n.y,dot(n,vec3(.951,0.,-.31)));
 vec3 ray=vec3(dot(reflection,vec3(.31,0.,.951)),reflection.y,
               dot(reflection,vec3(.951,0.,-.31)));
 // The torn opening exposes a broad incandescent face. The closest
 // bevels catch the direct light while the dust returns a softer fringe.
 vec3 toRock=vec3(0.,.016*since,.18)-p;
 vec3 light=normalize(toRock);
 float bounce=.24+.76*max(0.,dot(normal,light));
 float highlight=pow(max(0.,dot(ray,light)),8.);
 float d2=dot(toRock,toRock);
 float flux=.39*incidentImpact(d2);
 float rim=1.-smoothstep(.42,.73,length(p.xy));
 vec3 tint=vec3(1.,.38,.102);
 base+=tint*flux*rim*(bounce+.56*highlight)*(.64+.36*grain(point*82.));

 return runoffLight(base,point,n,reflection,.62+.46*grain(point*82.));
}

void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 eye=normalize(-cameraPoint(world));
 if(dot(turnCamera(n),eye)<0.)n=-n;
 vec3 v=vec3(dot(eye,turnCamera(vec3(1,0,0))),dot(eye,turnCamera(vec3(0,1,0))),dot(eye,turnCamera(vec3(0,0,1))));
 vec3 r=reflect(-v,n);
 float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
 float sun=max(0.,dot(n,normalize(vec3(.79,-.56,.18))));
 float sky=max(0.,dot(n,normalize(vec3(-.22,-.71,-.54))));
 float shine=pow(max(0.,dot(r,normalize(vec3(.69,-.37,-.56)))),36.);
 float edge=min(min(corners.x,corners.y),corners.z);
 float line=1.-smoothstep(0.,max(fwidth(edge)*.84,.0001),edge);
 float footprint=max(.01,length(fwidth(uv)));
 vec2 offset=(uv-vec2(178.,414.))*vec2(1.,.365);
 float radius=length(offset);
 float glow=exp(-radius*radius/7800.)*exp(-.42*abs(since+.5))*(.32+energy);
 if(since<0.)glow*=.34;
 vec3 flash=glow*vec3(.96,.325,.079);
 int mode=view();
 if(mode==4){
   pixel=vec4(mix(vec3(.03,.044,.055),vec3(.49,.83,.89),line),1.);
   return;
 }
 if(mode==1){
   float ao=part==4?.27:part==3?.74:part==7?.77:part==1||part==2?.86:1.;
   pixel=vec4((vec3(.39,.37,.345)*(.52+.79*sun+.25*sky)+vec3(.045))*ao,1.);
   return;
 }
 vec3 p=vec3(uv,recess);
 float stain=grain(p*vec3(.13,.017,.05));
 float pits=grain(p*.57);
 float grit=(hash(floor(p*2.7))-.5)*(1.-smoothstep(.14,1.3,footprint));
 if(part==18||part==19){
   float edgeLight=.34+.28*sun+.33*sky+.061*grazing;
   vec3 powder=vec3(.54,.54,.555)*edgeLight*(.78+.41*pits+.52*grit);
   powder+=vec3(.24,.114,.044)*sun*(.39+.74*stain);
   pixel=vec4(powder*(mode==2?.055:1.),1.);
   return;
 }
 vec3 rgb;
 float fracture=0.;
 if(panePass&&(part==1||part==2)){
   rgb=glazing(r,grazing,stain,grit);
   if(panePass&&part==1){
     // Trace the eye through the 23 and 47 mm setbacks to the two
     // buried seals. Refraction compresses the apparent separation.
     vec3 along=vec3(.31,0.,.951);
     float slope=dot(v,along)/max(.35,dot(v,vec3(.951,0.,-.31)));
     vec2 shift=vec2(-slope/.00385,v.y/.00243)*.023;
     for(int layer=1;layer<=2;layer++){
       vec2 q=uv+float(layer)*shift;
       float top=q.y-202.-.635*(q.x-136.);
       float bottom=620.-.16*(q.x-133.)-q.y;
       float rim=min(min(q.x-133.,237.-q.x),min(top,bottom));
       float bead=exp(-abs(rim-3.)*.64);
       float strip=1.-smoothstep(1.,6.,rim);
       // The buried interlayer absorbs the reflection along its edge.
       rgb*=1.-.32*strip;
       rgb+=vec3(.28,.14,.07)*exp(-abs(rim-6.)*.83)*(.55+.45*stain);
       rgb+=vec3(.51,.276,.14)*bead*(.56+.44*stain);
     }
     float backing=1.-smoothstep(194.,233.,uv.x);
     // A thin interior film darkens the bottom of the pane. The
     // polished edge reflects the brass strip on the near seal.
     float lower=smoothstep(405.,610.,uv.y);
     rgb*=vec3(.914,.914,.91)*(.96+.04*backing)*(1.-.19*lower);
     float stop=1.-smoothstep(137.,139.,uv.x);
     float gleam=.56+.44*(1.-smoothstep(331.,542.,uv.y));
     rgb=mix(rgb,vec3(.929,.588,.323)*gleam,stop*(.88+.115*stain));
     rgb+=vec3(.068,.031,.02)*exp(-abs(uv.x-216.)*.064);
     // The recessed support interrupts the reflected sky. Fine scuffs
     // catch light on the outer pane between the seal and the support.
     float brace=exp(-abs(uv.x-191.)*.11);
     float veil=grain(vec3(uv*vec2(.76,.084),1.));
     rgb*=1.-.27*brace;
     rgb+=vec3(.083,.045,.027)*smoothstep(.82,.92,veil)*(.4+.6*pits);
     // Smears collect in long, uneven trails under the installation pads.
     float dust=grain(vec3(uv*vec2(.24,.023),2.4));
     float trail=exp(-abs(uv.x-157.+2.*stain)*.089);
     rgb+=vec3(.19,.096,.05)*trail*smoothstep(.4,.85,dust)*(.38+.62*pits);
     rgb+=vec3(.053,.023,.011)*(.38+.62*stain)*(1.-brace);
     rgb*=1.-.18*smoothstep(179.,199.,uv.x)*smoothstep(464.,515.,uv.y);
     float scuff=grain(vec3(uv*vec2(.82,.22),3.));
     rgb+=vec3(.086,.04,.019)*smoothstep(.73,.91,scuff)*(.34+.66*stain);
     rgb+=vec3(.39,.22,.16)*smoothstep(.83,.97,pits)*smoothstep(.72,.9,scuff);
     float wash=1.-smoothstep(139.,162.,uv.x);
     rgb*=1.-.18*wash*smoothstep(341.,510.,uv.y);
     // Oblique paths through the smoked laminate absorb more of
     // the sky. Warm returns from the ridgeline remain visible.
     float path=1.-clamp(dot(v,vec3(.951,0.,-.31)),0.,1.);
     // Refraction bounds the optical path even at grazing incidence.
     float internal=inversesqrt(1.-.433*path*(2.-path));
     rgb*=exp(-vec3(.048,.063,.073)*internal);
     float filmF=.043+.957*pow(path,5.);
     rgb=mix(rgb,rgb*vec3(.89,.96,1.09)+vec3(.04,.051,.073),filmF);
     // Amber light scattered by the outer dust film remains visible
     // in the gasket reflection even where the rear glass is dark.
     rgb+=vec3(0.046,.014,.004)*(.68+.54*stain);
     float gritLight=hash(vec3(floor(uv*vec2(3.3,1.4)),3.));
     rgb+=vec3(.41,.32,.225)*smoothstep(.981,.998,gritLight)*(.48+.52*stain)
         *(1.-smoothstep(.52,1.5,footprint));
     if(since>=-13.&&since<0.){
       // The unlit leading face replaces the reflected sky. A rough
       // surface widens the edge of its return with distance.
       vec3 toRock=clast.xyz-(world-anchor);
       float reach=length(toRock);
       float alongRay=dot(toRock,r);
       float miss=length(toRock-alongRay*r);
       float blur=.014+.1*reach;
       float mirror=1.-smoothstep(clast.w-blur,clast.w+blur,miss);
       float nearFace=1.-smoothstep(.37,.94,reach);
       vec3 normal=vec3(.951,0.,-.31);
       float solidAngle=clast.w*clast.w/(reach*reach);
       float facing=max(0.,dot(normal,toRock)/reach);
       float occlusion=solidAngle*facing;
       // A broad break in the ash layer lights the dusty outer face.
       vec3 light=normalize(vec3(1.57,-1.31,1.59));
       float shadowRay=dot(toRock,light);
       float edgeDistance=length(toRock-shadowRay*light);
       float penumbra=.016+.14*reach;
       float shadow=1.-smoothstep(clast.w-penumbra,clast.w+penumbra,edgeDistance);
       float shade=max(.9*mirror*step(0.,alongRay),.85*occlusion);
       rgb*=1.-nearFace*max(shade,.94*shadow*step(0.,shadowRay));
       // Scatter from the incandescent rind, strongest at its limb.
       float rim=exp(-abs(miss-clast.w)/(.025+.04*reach));
       rgb+=vec3(.32,.081,.017)*nearFace*(.85*occlusion+.31*rim)*(1.-mirror);
     }
   }
   if(panePass&&part==2){
     fracture=cracks(offset,radius,max(.28,footprint*.47));
     // Distance to the broken edge in the glass, measured on the pane.
     float distanceToLip=24.*texture(fractureMap,(uv-vec2(114.,290.))/vec2(128.,256.)).r;
     float bloom=1.-smoothstep(1.,9.,distanceToLip+2.*(stain-.5));
     float frost=bloom*(.06+.64*pits+.52*grit);
     float crush=1.-smoothstep(.5,5.,distanceToLip+1.7*(pits-.5));
     float shimmer=(1.-smoothstep(2.,11.,since))*smoothstep(-.4,1.,since);
     float flakes=smoothstep(.57,.78,grain(vec3(uv*.94,3.2)));
     float deposits=exp(-abs(uv.y-607.+.16*(uv.x-178.))*.11-abs(uv.x-186.)*.044);
     deposits*=.35+.65*smoothstep(8.,31.,since);
     // Dirt lodged at the seals blocks the reflection. The fractured
     // top layer scatters less of the bright sky into the shaded jamb.
     float dark=1.-smoothstep(210.,231.,uv.x);
     float top=uv.y-207.-.59*(uv.x-133.);
     float inner=exp(-abs(uv.x-229.)*.45);
     float retainer=smoothstep(229.,235.,uv.x);
     rgb*=vec3(.785,.81,.86)*(.59+.41*dark)*(.58+.42*smoothstep(1.,24.,top));
     rgb*=1.-.51*inner;
     rgb=mix(rgb,vec3(.334,.231,.175)*(.89+.19*stain),retainer);
     float seal=exp(-abs(uv.x-137.7)*.66);
     rgb+=vec3(.585,.344,.184)*seal;
     // Once the clast has passed, soot settles into the exposed
     // lower corner and reduces reflections of the plume.
     float soot=smoothstep(23.,47.,since)*smoothstep(466.,545.,uv.y);
     rgb*=1.-.24*soot*(1.-smoothstep(139.,174.,uv.x));
     float wall=1.-smoothstep(476.,530.,uv.y);
     rgb+=vec3(.091,.042,.013)*exp(-abs(uv.x-147.)*.046)*(.67+.51*stain)*wall;
     rgb+=vec3(.071,.041,.025)*exp(-abs(uv.x-209.)*.083)*(.44+.56*wall);
     float smudge=exp(-abs(uv.y-407.)*.021);
     rgb*=1.-.34*smudge;
     rgb+=vec3(.086,.061,.051)*exp(-abs(uv.x-204.)*.071-abs(uv.y-539.)*.021);
     // Individual facets scatter a narrow highlight along the tear.
     float splinter=grain(vec3(uv*vec2(1.23,.42),3.));
     float facet=smoothstep(.58,.8,splinter)*smoothstep(.22,.53,pits);
     // Small angular facets in the crushed glass catch the furnace light.
     vec2 cell=uv*vec2(1.05,.76);
     vec2 id=floor(cell);
     vec2 local=fract(cell);
     float split=step(1.,local.x+local.y);
     float tilt=hash(vec3(id,split));
     float sparkle=smoothstep(.42,.95,tilt)*smoothstep(.2,.55,pits);
     // Staggered secondary fractures catch light only on the side
     // facing the opening. Dust softens their return at grazing angles.
     float splinterLight=smoothstep(.39,.84,splinter)*(.42+.58*tilt);
     float chippedRim=exp(-distanceToLip*.39);
     rgb+=vec3(.62,.58,.54)*(fracture*(.71+.38*tilt)+.31*frost+.08*crush);
     // Brief reflection of the exposed core on newly cleaved faces.
     // Each cleaved sliver has a different normal on the torn edge.
     // A bright, broad source at contact falls away as the shards
     // obscure the core. The sky still catches the powdered glass.
     vec2 chipCell=uv*vec2(.61,.39);
     vec2 grainID=floor(chipCell);
     vec2 slope=vec2(hash(vec3(grainID,3.)),hash(vec3(grainID,1.)))-.5;
     vec3 cut=normalize(n+vec3(.31,0.,.951)*slope.x+vec3(0.,slope.y,0.));
     vec3 halfLight=normalize(v+normalize(vec3(.79,-.56,.18)));
     float spec=pow(max(0.,dot(cut,halfLight)),12.);
     float lit=1.-smoothstep(0.,2.7,since);
     float frostLine=1.-smoothstep(4.,23.,distanceToLip+5.*(splinter-.5));
     float splinters=smoothstep(.4,.85,tilt)*(.35+.65*facet);
     float powderReturn=frostLine*(.12+.31*splinters);
     float cleft=fracture*(.46+.74*tilt);
     rgb+=vec3(.44,.38,.35)*powderReturn;
     rgb+=vec3(1.,.91,.8)*(.68*lit)*(cleft*(.81+spec)+powderReturn*(.81+1.4*spec));
     // Heat escapes through the torn lip first. The dusty outer face
     // retains a cooler reflection after the direct flash has gone.
     float fractureReturn=fractureHeat*chippedRim*(.24+.76*spec);
     rgb+=vec3(.94,.27,.054)*fractureReturn*(.48+.52*tilt);
     rgb+=vec3(.35,.28,.22)*chippedRim*splinterLight;
     float glint=pow(max(0.,dot(r,normalize(vec3(.8,-.32,-.5)))),4.);
     float scatter=hash(vec3(floor(uv*vec2(.95,.77)),6.));
     float cleave=smoothstep(.62,.95,scatter);
     float clear=1.-smoothstep(0.,4.,distanceToLip);
     float side=smoothstep(181.,211.,uv.x);
     float scatterZone=smoothstep(342.,387.,uv.y)*(1.-smoothstep(480.,548.,uv.y));
     rgb+=vec3(.47,.39,.34)*sparkle*(.08*bloom+.35*crush);
     rgb+=vec3(.34,.31,.28)*(clear+.31*bloom)*cleave*(.36+.37*glint);
     rgb+=vec3(.37,.31,.26)*scatterZone*(.46+.54*side)*cleave*(.5+.5*glint);
     rgb+=vec3(.052,.034,.027)*scatterZone*side;
     rgb*=1.-.12*(1.-side)*(1.-scatterZone)*bloom;
     // The seal screens the light reaching the farthest splinters.
     rgb*=1.-.16*smoothstep(214.,229.,uv.x);
     // Powder on the outer face picks up the sky between the long
     // splits. Keep the shadow under the retainer and the inner seal.
     float lift=smoothstep(143.,159.,uv.x)*(1.-smoothstep(202.,226.,uv.x));
     lift*=smoothstep(412.,528.,uv.y);
     float powder=.28+.72*grain(vec3(uv*vec2(.45,.12),6.));
     rgb+=vec3(.047,.037,.029)*lift*powder;
     rgb+=vec3(.19,.18,.17)*fracture*smoothstep(465.,530.,uv.y);

     rgb+=vec3(.62,.57,.51)*facet*(.046+.32*bloom+.31*fracture);
     rgb+=vec3(.051,.029,.017)*smoothstep(193.,217.,uv.x)*(1.-.6*bloom);
     rgb*=1.-.32*smoothstep(218.,232.,uv.x);
     rgb+=vec3(.039,.022,.012)*exp(-abs(uv.x-148.)*.075);
     rgb*=1.-.07*bloom*(1.-smoothstep(326.,385.,uv.y));
     rgb+=vec3(.56,.51,.47)*flakes*(.024+.34*bloom+1.38*deposits);
     rgb+=vec3(.24,.21,.18)*shimmer*(crush+fracture+.66*bloom);
     rgb+=vec3(.26,.20,.17)*deposits;
     rgb*=1.-.2*exp(-.16*since);
     // Pulverised glass on the lip and a bed of chips resting on
     // the lower seal. The chipped band follows the actual opening.
     float sill=620.-.16*(uv.x-133.)-uv.y;
     float mound=exp(-abs(uv.x-192.)*.059);
     float bed=1.-smoothstep(9.,12.+mound*6.,sill+4.*(pits-.5));
     float lineGlow=exp(-abs(sill-12.)*.48);
     vec3 ledge=vec3(.715,.475,.328)*(.86+.17*stain)+vec3(.28,.188,.129)*lineGlow;
     // Flakes bank against the sill, with a mix of shaded and
     // gleaming facets beneath the long fractures.
     float fall=grain(vec3(uv*vec2(.71,1.1),3.));
     float chipped=smoothstep(.36,.68,fall)*mound;
     ledge+=vec3(.65,.59,.54)*(chipped-.25*mound+.36*mound*flakes);
     rgb=mix(rgb,ledge,bed*.76*smoothstep(6.,29.,since));
     // Powder scattered from the lower fracture catches the warm sky.
     float chips=exp(-abs(uv.y-532.)*.045);
     float settle=smoothstep(49.,101.,since);
     float crownLight=1.-smoothstep(302.,356.,uv.y);
     float warm=exp(-abs(uv.y-427.)*.026);
     float edgeShade=1.-smoothstep(3.,14.,distanceToLip);
     rgb+=vec3(.088,.058,.028)*crownLight*settle;
     rgb+=vec3(.048,.035,.023)*warm*settle*edgeShade;
     // The bright layer of grit catches the grazing light between cuts.
     float roughness=grain(vec3(uv*vec2(.48,.74),4.));
     rgb+=vec3(.106,.085,.067)*settle*chips*(.4+.6*roughness);
     rgb+=vec3(.072,.043,.022)*settle*smoothstep(196.,211.,uv.x)*warm;
     rgb*=1.-.16*exp(-abs(uv.x-225.)*.17)*smoothstep(511.,565.,uv.y);
     float powderLight=(.35+.65*powder)*(.55+.45*pits);
     rgb+=vec3(.08,.052,.031)*powderLight*chips*settle;
     rgb*=1.-.19*smoothstep(559.,599.,uv.y)*(1.-bed);
     rgb=max(rgb,vec3(.235,.128,.075)*(1.-smoothstep(2.,9.,distanceToLip)));
   }
   // The deeper rims catch less light behind the first fractured pane.
   if(recess>45.){
     rgb=vec3(.36,.237,.171)*(.62+.31*stain);
     rgb+=vec3(.46,.37,.31)*(.49*fracture+.31*stain+.32*pits);
   }
 }else if(!panePass&&part==4){
   // Twin channels in the inner access cover and its recessed fasteners.
   float x=uv.x-209.;
   float groove=min(abs(x+4.),abs(x-1.));
   float shadow=1.-.85*exp(-groove*.48);
   float screw=length(vec2(uv.x-161.,.55*(mod(uv.y-349.,125.)-62.5)));
   float occlusion=1.-.58*exp(-screw*.31);
   float reveal=smoothstep(-4.,15.,x);
   float rail=exp(-abs(x+14.)*.84)*smoothstep(337.,369.,uv.y)*(1.-smoothstep(470.,483.,uv.y));
   rgb=vec3(.129,.094,.067)*(.89+.18*stain+.52*reveal)*shadow*occlusion;
   rgb+=vec3(.036,.024,.018)*exp(-abs(x+7.)*.84);
   rgb*=1.-.69*rail;
   rgb+=vec3(.019,.014,.011)*stain;
   // The backstop is in the shadow of the upper torn lip.
   rgb*=.94+.06*smoothstep(347.,418.,uv.y);
   rgb+=vec3(.009,.002,.001)*smoothstep(-9.,6.,x)*smoothstep(33.,80.,since);
 }else if(panePass&&part==5){
   // Three exposed cross-sections, with dark interlayers and bright
   // crushed facets at the front edge of each lamination.
   float depth=.038-dot(world-anchor+vec3(1.28,0.,.94),vec3(.951,0.,-.31));
   float mm=1000.*depth;
   float front=mm<50.?38.:mm<75.?61.:85.;
   float band=exp(-abs(mm-front-1.)*.63);
   float seam=1.-smoothstep(.4,3.2,abs(mm-front+2.));
   float facet=smoothstep(.35,.78,pits);

   float chip=hash(vec3(floor(uv*vec2(.94,.83)),front));
   rgb=vec3(.91,.78,.66)*(.39+.31*sun+.38*pits+.14*grazing);
   rgb+=vec3(.49,.42,.37)*smoothstep(.5,.94,chip);
   rgb+=vec3(.11,.075,.053)*smoothstep(180.,211.,uv.x);
   rgb*=1.-.19*exp(-.19*since);
   rgb*=.50+.42*band+.17*facet;
   rgb*=.88+.12*smoothstep(318.,384.,uv.y);
   // Grazing facets on the shattered rim return a little more light
   // than the cut interior, particularly where the chips collect.
   rgb*=1.+.09*smoothstep(493.,519.,uv.y);
   if(front>38.)rgb*=.78;
   rgb*=1.-.78*seam;
   rgb+=vec3(.63,.52,.39)*band*(.4+.6*chip);
   float settled=smoothstep(41.,92.,since);
   float glisten=(.44+.56*chip)*(.55+.45*facet);
   rgb+=vec3(.115,.081,.053)*glisten*settled;
   rgb+=vec3(.051,.039,.028)*(.58+.42*facet)*(1.-smoothstep(321.,369.,uv.y))*settled;
 }else if(!panePass&&part>=14){
   float direct=max(0.,dot(n,normalize(vec3(.83,-.54,-.18))));
   float glint=pow(max(0.,dot(r,normalize(vec3(.65,-.35,-.67)))),9.);
   float rough=.84+.24*stain+.19*grit;
   vec3 metal=vec3(.38,.28,.21)*(.36+.64*direct)+vec3(.12,.138,.154)*glint;
   vec3 amber=vec3(1.,.62,.32)*(.74+.42*energy);
   if(part==14){
     // The side returns are occluded by the frame, while the
     // shoulders at the crown and sill catch the furnace light.
     float endLight=max(1.-smoothstep(214.,316.,uv.y),smoothstep(561.,652.,uv.y));
     float farSide=smoothstep(232.,251.,uv.x);
     float rail=smoothstep(8.,57.,uv.y-168.-.61*(uv.x-138.));
     float shadow=mix(.21,.16,farSide);
     float exposure=mix(shadow,1.,endLight*(1.-.75*rail*farSide));
     if(recess>=45.)exposure=.21;
     rgb=(metal+amber*(.22+.72*direct+.52*glint))*exposure;
   }else if(part==15){
     rgb=vec3(.235,.16,.115)+amber*(.25*direct+.23*glint);
     rgb+=vec3(.14,.115,.095)*grazing;
   }else if(part==16){
     rgb=vec3(.31,.202,.143)+vec3(.22,.116,.068)*direct;
     if(recess<20.)rgb*=.55;
   }else{
     // Darkened bolt sockets, burnished around the drive.
     float d=abs(uv.x-(uv.x<180.?125.:255.));
     rgb=vec3(.09,.06,.049)+amber*(.09*direct+.36*glint);
     rgb+=vec3(.16,.115,.09)*smoothstep(1.,4.,d);
   }
   rgb*=rough;
   // The return has a dark rubber liner. The exterior lip picks up
   // a narrow streak of reflected light on its rolled outer edge.
   float facing=dot(v,vec3(.951,0.,-.31));
   float lipLight=1.-smoothstep(.48,.61,facing);
   if(part==15&&uv.x>231.)rgb*=1.-.21*smoothstep(.53,.62,facing);
   if(part==14&&uv.x>243.){
     float strip=exp(-abs(uv.x-251.)*.56);
     rgb+=amber*(.02+.44*lipLight+.18*strip)*(.57+.43*direct);
   }
 }else{
   vec3 base=vec3(.123,.128,.149);
   if(!panePass&&part==0){
     base=vec3(.39,.365,.34);
     if(recess>68.)base=vec3(.135,.156,.198);
   }
   if(part==8||part==11)base=vec3(.52,.51,.49);
   if(part==10)base=vec3(.47,.263,.139);
   if(part==12||part==13)base=vec3(.096,.074,.061);
   float brushing=sin(uv.x*2.1+1.8*stain)*(1.-smoothstep(.38,1.7,footprint));
   float scuff=smoothstep(.72,.94,.56*pits+.44*stain);
   base=mix(base,vec3(.188,.089,.041),scuff*.77);
   base*=.81+.28*stain+.22*grit+.075*brushing;
   vec3 light=vec3(.38,.32,.32)+vec3(.73,.49,.31)*sun+vec3(.21,.25,.34)*sky;
   light+=vec3(.34,.113,.036)*(.41+.78*energy)*max(0.,n.x+.75*n.y);
   rgb=base*light+vec3(.82,.568,.36)*(.56*shine+.18*grazing);
   if(!panePass&&part==0){
     // Machined highlights and a recessed copper retaining strip.
     float x=uv.x;
     float y=uv.y;
     float cap=clamp((370.-y)/230.,0.,1.);
     float tooth=smoothstep(.71,.89,pits)*smoothstep(.41,.76,stain);
     float longSide=smoothstep(23.,49.,y-170.-.61*(x-138.))*(1.-smoothstep(538.,617.,y));
     float groundLight=.6+.62*energy;
     float sheen=clamp(.66+.27*sun+.43*grazing+.61*shine,.0,1.4);
     vec3 gilt=vec3(1.,.645,.333)*sheen*groundLight;
     vec3 chrome=vec3(.9,.75,.62)*sheen;
     if(recess==2.||recess==10.||recess==54.||recess==4.||recess==92.){
       // Blackened tubular guides. Wide blue sky band and amber
       // furnace line on opposite sides of the polished steel.
       float u=recess==2.?(x-62.)/26.:recess==10.?(x-277.)/17.:
               recess==54.?(x-298.)/16.:recess==4.?(x-27.)/34.:x/100.;
       float reflection=.61+.08*r.x;
       float bank=exp(-abs(u-reflection)*11.);
       float roll=exp(-abs(u-.07)*22.);
       rgb=vec3(.018,.044,.089)+vec3(.038,.084,.145)*bank;
       rgb+=chrome*(.2*roll+.37*exp(-abs(u-.96)*59.));
       rgb+=gilt*(.32+.54*cap)*exp(-abs(u-.91)*22.);
       float openLight=1.-.42*smoothstep(260.,640.,y);
       if(recess==2.){
         // Turned shoulder on the near guide. The raised, unpainted
         // edge on either side of the blue enamel catches broad light.
         float rollIn=(1.-smoothstep(70.,72.,x))*smoothstep(60.,70.,x);
         float rollOut=smoothstep(82.,87.,x);
         // The dark enamel turns blue in the skylight, with a warm
         // highlight from the narrow return nearest the frame.
         rgb*=vec3(.39,.58,.73);
         float lipLight=exp(-abs(x-87.)*1.77);
         rgb+=gilt*.56*lipLight;
         rgb+=openLight*(gilt*.16*rollIn+gilt*.23*rollOut);
         rgb+=chrome*.09*exp(-abs(x-69.5)*1.36);
       }
       if(recess==4.){
         float bevel=smoothstep(48.,53.,x)*(1.-smoothstep(55.,61.,x));
         rgb=vec3(.155,.103,.078)+vec3(.14,.131,.135)*bevel;
         rgb+=chrome*(.17*exp(-abs(x-44.)*.76)+.09*exp(-abs(x-56.)*1.14));
         rgb*=.54+.46*openLight;
         rgb*=.96+.04*smoothstep(47.,59.,x);
         rgb+=chrome*.16*exp(-abs(x-59.)*.91);
         float land=exp(-abs(x-45.)*.76);
         float exposed=(1.-smoothstep(173.,329.,y))*(1.-smoothstep(45.,52.,x));
         rgb+=gilt*(.103+.56*land)*exposed;
         // Ground bounce on the rolled shoulder of the return.
         float rim=exp(-abs(x-29.)*.43);
         rgb+=gilt*.5*rim*(.71+.29*openLight);
         rgb*=1.-.20*smoothstep(53.,61.,x);
         float glint=exp(-abs(x-33.)*.82);
         rgb+=gilt*.31*glint*(1.-smoothstep(156.,298.,y));
         rgb+=chrome*.17*exp(-abs(x-41.)*1.16);
         rgb+=chrome*.074*exp(-abs(x-57.)*.67);
         rgb*=1.-.18*exp(-abs(x-46.)*.37);
       }
       if(recess==10.){
         float channel=exp(-abs(x-285.)*.19);
         rgb=vec3(.142,.068,.049)+gilt*(.45*channel+.14*exp(-abs(x-281.)*1.32));
         rgb*=.4+.53*openLight;
         rgb+=gilt*.13*exp(-abs(x-279.)*1.65);
       }
       if(recess==92.){
         rgb=vec3(.154,.109,.091)*(.65+stain*.55);
         rgb+=gilt*.27*exp(-abs(x-95.)*.61);
         rgb+=chrome*.16*exp(-abs(x-98.)*.87);
       }
     }else if(recess==52.){
       // Recessed steel beside the hinge, shaded by the raised rails.
       float ledge=min(abs(x-115.),abs(y-660.+.225*(x-138.)));
       float recessLight=smoothstep(89.,112.,x);
       rgb=vec3(.435,.292,.217)*(.28+.65*recessLight);
       rgb+=chrome*.18*exp(-ledge*.39);
       rgb+=gilt*.33*exp(-abs(ledge-3.)*1.32);
     }else if(recess==8.){
       float top=y-169.-.6126*(x-138.);
       float bottom=655.-.256*(x-138.)-y;
       float nearEdge=min(x-118.,258.-x);
       // The outer flat is shaded by the projecting guide. Only the
       // narrow machined bevel facing the window sees the hot sky.
       float lip=min(nearEdge,min(top,bottom));
       float edgeSun=smoothstep(2.,10.,lip);
       float rebate=1.-smoothstep(2.,13.,top);
       float sill=smoothstep(5.,17.,bottom);
       rgb=vec3(.462,.278,.191)*(.85+.15*stain)*sheen;
       rgb*=.56+.44*(1.-smoothstep(240.,254.,x));
       rgb*=.45+.55*sill;
       rgb+=gilt*(.25*edgeSun+.18*exp(-abs(lip-2.)*.94));
       rgb+=chrome*(.072*cap+.17*exp(-abs(lip-13.)*.75));
       rgb+=gilt*(.26+.16*cap)*rebate*smoothstep(137.,149.,x);
       float endShade=smoothstep(194.,228.,x)*(1.-smoothstep(7.,28.,top));
       rgb*=1.-.47*endShade;
       rgb*=.64+.36*smoothstep(5.,17.,bottom);
       rgb+=gilt*.25*exp(-abs(bottom-4.)*.54)*smoothstep(138.,161.,x);
       rgb*=1.-.39*smoothstep(592.,622.,y)*(1.-smoothstep(120.,131.,x));
       rgb*=1.-.29*exp(-abs(lip)*1.24);
       rgb+=gilt*.119*exp(-abs(bottom-9.)*.116);
       float inner=exp(-abs(x-126.)*.92);
       float crown=exp(-abs(top-11.)*.56);
       rgb+=gilt*(.25*inner*(.32+.68*cap)+.14*crown);
       // A thin polished rail around the outer land.
       rgb+=gilt*.32*exp(-abs(lip-3.)*1.25);
       rgb*=1.-.31*exp(-abs(lip-5.)*.9);
       rgb+=gilt*.26*exp(-abs(x-126.)*.93);
       float land=smoothstep(121.,126.,x)*(1.-smoothstep(128.,132.,x));
       rgb+=gilt*.21*land;
       rgb*=1.-.14*smoothstep(230.,255.,x)*smoothstep(22.,47.,top);
       if(x>249.){
         float socket=length(vec2(x-255.,mod(y-309.,127.)-63.));
         rgb*=.33+.67*smoothstep(.6,2.5,socket);
       }
     }else if(recess==24.){
       float top=y-184.-.626*(x-138.);
       float bottom=636.-.178*(x-136.)-y;
       float rim=min(252.-x,min(top,bottom));
       float sill=1.-smoothstep(11.,24.,bottom);
       float crown=1.-smoothstep(9.,20.,top);
       float sides=1.-smoothstep(131.,141.,x);
       float hot=max(sides,crown);
       float corner=smoothstep(244.,249.,x);
       float shoulder=min(min(x-127.,252.-x),min(top,bottom));
       float roll=exp(-abs(shoulder-1.)*1.2);
       rgb=mix(vec3(.465,.281,.183),vec3(.823,.464,.259),hot);
       rgb+=sill*vec3(.344,.186,.108)+gilt*(.38*corner+.23*hot);
       rgb+=chrome*(.14*exp(-abs(rim-2.)*.82)+.23*exp(-abs(bottom-12.)*1.12));
       rgb*=.87+.11*stain+.045*shine;
       rgb*=1.-.42*exp(-abs(top-17.)*.31);
       rgb+=gilt*(.24*sides+.22*crown*exp(-abs(top-6.)*.152));
       rgb+=chrome*.077*smoothstep(321.,574.,y)*smoothstep(237.,248.,x);
       rgb+=gilt*.27*exp(-abs(top-9.)*.16)*exp(-abs(x-198.)*.022);
       rgb*=1.-.34*crown*smoothstep(221.,251.,x);
       rgb*=.82+.23*roll;
       // The projecting guide shades the underside of the crown. Only
       // the rolled edge retains a direct view of the luminous sky.
       float overhang=1.-smoothstep(6.,19.,top);
       float underside=smoothstep(137.,149.,x)*(1.-smoothstep(230.,248.,x));
       float powder=smoothstep(5.,27.,since);
       float shadow=overhang*underside*(1.-powder);
       rgb*=mix(vec3(1.),vec3(.29,.31,.36),shadow);
       rgb+=chrome*.12*roll*shadow;
       rgb*=1.-.15*smoothstep(230.,248.,x)*smoothstep(17.,49.,top)*smoothstep(24.,56.,bottom);
       rgb*=1.-.3*(1.-smoothstep(136.,141.,x));
       rgb+=gilt*(.34*roll+.19*exp(-abs(shoulder-4.)*.67));
       // Recessed pressure seal bears against the far return.
       float inside=smoothstep(225.,241.,x)*smoothstep(21.,37.,top)*smoothstep(22.,43.,bottom);
       rgb*=1.-.14*inside;
       rgb+=gilt*.24*exp(-abs(x-244.)*.84)*inside;
       // The bevel under the glass picks up a broad band of light
       // from the spray. The bare brass beneath is darker when clean.
       rgb*=1.-.33*sill*(1.-powder);
       rgb*=1.-.13*sides*(1.-powder);
       // Chips bank against the lower inside edge of the frame.
       float drift=exp(-abs(bottom-13.)*.21-abs(x-190.)*.041)*smoothstep(8.,33.,since);
       rgb+=vec3(.77,.69,.62)*drift*(.32+smoothstep(.32,.76,pits));
     }else if(recess==-4.){
       float dy=min(min(abs(y-206.),abs(y-295.)),min(abs(y-414.),abs(y-607.)));
       float d=length(vec2(x-125.,dy));
       rgb=vec3(.108,.079,.067)+chrome*.29*exp(-abs(d-5.5)*1.7);
       rgb+=chrome*.23*exp(-abs(x-124.)*.99)*smoothstep(2.1,4.2,dy);
       rgb+=gilt*.47*exp(-abs(d-3.8)*2.6)*smoothstep(125.,129.,x);
       rgb+=gilt*(.072+.19*smoothstep(126.,130.,x));
     }else if(recess==0.||recess==6.||recess==13.){
       float run=recess==0.?y-54.-.79*(x-89.):y-748.+.60*(x-113.);
       rgb=vec3(.123,.105,.098)+chrome*(.22*exp(-abs(run-4.)*.27)+.18*exp(-abs(run-2.)*.74));
       if(recess==0.){
         float cleat=1.-smoothstep(120.,136.,x);
         rgb+=gilt*.82*cleat;
         rgb+=vec3(.182,.094,.072)*exp(-abs(run-8.)*.13);
         rgb+=chrome*.23*exp(-abs(x-114.)*.39);
         rgb+=chrome*.37*exp(-abs(run-21.)*.38);
       }
       rgb+=gilt*.33*exp(-abs(run-13.)*.67);
       if(recess==13.||recess==6.){
         rgb+=chrome*.26*exp(-abs(run-4.)*.47);
         rgb+=vec3(.129,.073,.042)*(.81+.19*stain);
         rgb+=gilt*.25*exp(-abs(x-251.)*.42);
       }
     }else if(recess<0.||recess==26.||recess==19.){
       float u=recess==26.?x-312.:x-87.;
       rgb=vec3(.13,.115,.105)+chrome*(.24+.3*stain)*exp(-abs(u+12.)*.07);
       rgb+=gilt*.46*exp(-abs(u+4.)*.31);
       rgb+=gilt*.77*exp(-abs(u)*.63);
       rgb*=.47+.53*smoothstep(1.2,2.6,length(vec2(u+4.,mod(y,17.)-8.)));
     }else if(recess==73.||recess==75.){
       float run=recess==73.?y-68.-.805*(x-87.):y-679.+.236*(x-82.);
       rgb=gilt*(.28+.58*exp(-abs(run-27.)*.052)+.45*exp(-abs(run-22.)*.49));
       rgb*=.9-.44*smoothstep(152.,174.,x)*(1.-smoothstep(104.,189.,y));
     }
     rgb*=.947+.105*stain+.14*grit-.27*tooth;
     if(recess==8.||recess==24.){
       float side=smoothstep(116.,126.,x)*(1.-smoothstep(130.,137.,x));
       float support=1.-smoothstep(121.,128.,x);
       rgb*=1.-.19*longSide*support;
       rgb+=gilt*.17*side*longSide;
       rgb*=1.-.14*longSide*(1.-smoothstep(127.,151.,x));
       float edgeLight=exp(-abs(x-130.)*.78);
       rgb+=gilt*.16*edgeLight*longSide;
     }
   }
   if(part==3||part==12)rgb*=vec3(.48,.56,.64);
   if(part==12||part==13){
     rgb+=vec3(.195,.096,.049)*(.68+.32*stain)*smoothstep(130.,180.,uv.x);
   }
   // The reveal and the back of the far slide are unpainted steel.
   // On the lower surface settled powder softens the contact shadow.
   if(!panePass&&part==3){
     float x=uv.x,y=uv.y;
     float depth=.038-dot(world-anchor+vec3(1.28,0.,.94),vec3(.951,0.,-.31));
     float head=y-202.-.636*(x-136.);
     float sill=620.-.16*(x-133.)-y;
     // Straight faces and the short corner facets around the glass.
     if(x>132.&&x<238.&&head>-8.&&sill>-2.&&depth<.048){
       float lit=smoothstep(-2.,17.,head);
       float foot=1.-smoothstep(.5,2.,abs(sill));
       rgb+=vec3(.429,.293,.219)*(.91+.12*stain)*(.31+.69*lit+.38*foot);
       rgb+=vec3(.49,.226,.09)*(1.-smoothstep(133.,137.,x));
       rgb*=1.-.44*exp(-abs(x-237.)*.85)*smoothstep(.029,.037,depth);
     }
     // Bronze reveals pick up a soft return from the inside of
     // the rim. Preserve the dark seam at the glass itself.
     float crown=y-184.-.626*(x-138.);
     float ledge=636.-.178*(x-136.)-y;
     if(x>126.&&x<253.){
       float under=exp(-abs(crown)*.126);
       float base=exp(-abs(ledge)*.116);
       float bevel=exp(-abs(ledge+19.)*.221);
       rgb+=vec3(.72,.412,.232)*(.945+.09*stain)*(under+.78*base+.55*bevel);
       if(abs(x-252.)<1.1)rgb+=vec3(.115,.067,.039);
       if(y>640.)rgb+=vec3(.198,.124,.093)*smoothstep(640.,657.,y);
     }
     if(abs(x-277.)<.1)rgb+=vec3(.53,.298,.151)*smoothstep(.02,.044,depth);
     if(abs(x-237.)<.1)rgb*=.55;
     // Bounce from the upper flashing illuminates the underside of
     // the rail. The side facing the canopy stays occluded.
     if(y<243.&&x>100.){
       float rail=y-90.-.762*(x-103.);
       float returnLight=exp(-abs(rail)*.11)*smoothstep(123.,148.,x);
       rgb+=vec3(.39,.232,.183)*returnLight*(.8+.33*stain);
       rgb+=vec3(.298,.143,.077)*exp(-abs(rail-37.)*.19);
     }
     if(x>249.&&x<287.){
       float streak=exp(-abs(x-258.)*.095);
       rgb+=vec3(.251,.127,.066)*streak*(.7+.52*stain);
     }
     if(x>100.&&x<131.){
       rgb+=vec3(.439,.269,.184)*(1.-smoothstep(.021,.071,depth));
       rgb+=vec3(.32,.20,.13)*exp(-abs(depth-.009)*511.);
     }
   }
 }
 // The rolled metal at the head and sill sits proud of the
 // shoulder. Crevices hold soot between the polished edges.
 if(!panePass&&part==0){
   if(recess==0.)rgb*=.58;
   if(recess==4.||recess==92.)rgb*=.85;
   if(recess==24.){
     float crown=uv.y-184.-.626*(uv.x-138.);
     float sill=636.-.178*(uv.x-136.)-uv.y;
     float inner=smoothstep(11.,17.,crown)*(1.-smoothstep(25.,30.,crown));
     float land=1.-smoothstep(4.,17.,min(crown,sill));
     rgb*=1.+.096*land-.46*inner;
     rgb+=vec3(.23,.128,.066)*exp(-abs(crown-6.)*.56);
     float side=smoothstep(239.,248.,uv.x);
     rgb*=1.-.09*side;
     rgb+=vec3(.053,.034,.023)*exp(-abs(uv.x-252.)*.96);
     rgb*=1.-.28*exp(-abs(crown-3.)*.27);
   }
   if(recess==8.){
     float cap=uv.y-169.-.6126*(uv.x-138.);
     float foot=655.-.256*(uv.x-138.)-uv.y;
     float band=1.-smoothstep(2.,10.,cap);
     float side=exp(-abs(uv.x-126.)*.68);
     rgb+=vec3(.16,.09,.044)*(band+.31*side);
     rgb*=1.-.19*exp(-abs(foot-8.)*.31);
   }
 }
 if(!panePass&&part==3){
   if(recess==56.||recess==0.||recess==42.)rgb*=.61;
   if(recess==2.||recess==4.)rgb+=vec3(.067,.043,.031)*(.44+.63*pits);
 }
 if(panePass&&part==1){
   vec2 room=vec2((uv.x-184.)*.00385,(uv.y-411.)*.00243);
   float tube=abs(room.y+.264-.21*room.x+.046*v.y);
   float shade=1.-smoothstep(.097,.137,abs(room.x+.039*v.x));
   float closed=smoothstep(12.,26.,frame);
   rgb=mix(rgb,rgb*vec3(.66,.81,.86)+vec3(.021,.053,.055),closed);
   rgb+=vec3(.91,.736,.49)*shade*closed*(.76*exp(-tube*201.)+.06*exp(-tube*27.));
   float film=1.-smoothstep(.05,.22,abs(r.y));
   rgb=mix(rgb,vec3(.341,.187,.113)*(.83+.27*stain),.21*film);
   // The reflection rolls off on the face turned away from the open sky.
   float skyReturn=1.-smoothstep(.07,.19,abs(r.y));
   rgb*=.94+.09*skyReturn;
   // The top rail shades the high-angle return from the plume.
   // The longer reflected path clears the lower edge of the rail.
   float hood=smoothstep(-.04,.14,v.y)*(1.-smoothstep(270.,452.,uv.y));
   float low=smoothstep(452.,536.,uv.y);
   rgb*=1.-.24*hood;
   rgb+=vec3(.064,.042,.027)*low*smoothstep(.02,.17,v.y);
   // Cool scattered daylight is strongest on the left return.
   float daylight=smoothstep(.31,.43,v.x)*(1.-smoothstep(-.07,.065,v.y));
   rgb+=vec3(.034,.035,.037)*daylight;
 }
 if(part==4)rgb*=.84;
 // Look along the burnished rails. Their front faces fall into shadow
 // while the return on each socket picks up the low light.
 if(!panePass&&part==0){
   if(recess==2.){
     // A slim burnished ridge separates the two blue rails.
     float groove=exp(-abs(uv.x-84.2)*1.21);
     rgb=rgb*vec3(.88,.9,.8)+vec3(1.16,.61,.28)*groove*.3136;
   }
   if(recess==8.){
     float ledge=smoothstep(120.,126.,uv.x)*(1.-smoothstep(128.,139.,uv.x));
     float exposed=smoothstep(6.,24.,since);
     float strip=smoothstep(122.8,125.,uv.x)*(1.-smoothstep(126.,128.,uv.x));
     rgb*=vec3(.87,.84,.92)*(1.-.18*ledge);
     rgb+=vec3(1.,.64,.33)*strip*exposed*.2856;
   }
   if(recess==10.)rgb*=vec3(1.12,1.08,1.09);
   if(recess==24.)rgb*=.92*(.78+.24*smoothstep(.41,.69,rgb.r));
   if(recess==26.)rgb*=.71;
   if(recess==52.)rgb*=vec3(1.21,1.11,1.02);
 }
 // Raking light on the milled collar stops at the clamp.
 if((part==14||part==0)&&(recess==8.||recess==17.||recess==24.||recess==16.)){
   float land=smoothstep(246.,251.,uv.x)*(1.-smoothstep(253.,257.,uv.x));
   float angle=dot(v,vec3(.951,0.,-.31));
   float crown=uv.y-184.-.626*(uv.x-138.);
   float tilt=1.-smoothstep(.578,.643,angle);
   float upper=1.-smoothstep(221.,483.,uv.y);
   float bevel=exp(-abs(crown-3.)*.23);
   float light=land*tilt*(.41+.63*upper)*.53+.17*bevel;
   rgb+=vec3(.989,.578,.282)*light*(.88+.15*stain+.119*grit);
 }
 if(part==12||part==13||part==17)rgb*=vec3(1.4,1.33,1.22);
 if(part==14)rgb*=.87;
 if(part==15||part==16){
   float skyLine=smoothstep(.32,.62,dot(v,vec3(.951,0.,-.31)));
   rgb*=mix(vec3(.85,.8,.79),vec3(1.23,1.2,1.16),skyLine);
 }
 if(part==5)rgb*=1.-.25*smoothstep(3.,20.,since);
 if(part==10&&since>=0.){
   // The inner mounting flange falls into the shadow of the torn lip.
   float inner=smoothstep(221.,228.,uv.x)*(1.-smoothstep(236.,243.,uv.x));
   rgb*=1.-.46*inner;
 }
 if(part!=1&&part!=2&&part!=5)rgb*=vec3(.73,.77,.84);
 if(mode==0&&part!=4&&part!=5&&part!=6&&recess<=85.){
   // The raised bead traps powder along the lower corner of the
   // pane. The edge thickens where the jamb arrests lateral flow.
   vec3 local=vec3(uv.x*.00385,-uv.y*.00243,-recess*.001);
   float lee=1.-smoothstep(133.,212.,uv.x);
   float sill=620.-.16*(uv.x-133.)-uv.y;
   float crest=grain(local*vec3(17.,2.,.1));
   float trapped=exp(-max(0.,sill)*(.109-.05*lee)/(.55+.79*crest));
   float pocket=exp(-abs(uv.x-135.)*.15);
   float bottom=smoothstep(507.,592.,uv.y);
   float bank=1.-smoothstep(.0,1.,(sill-4.)/(10.+20.*lee+18.*crest));
   float lip=bottom*max(trapped,bank)*(.79+.39*lee);
   // Loose powder driven into the gasket leaves a scalloped margin.
   float rim=abs(uv.x-135.);
   float upper=uv.y-202.-.635*(uv.x-136.);
   float edgeDust=.64*exp(-rim/(3.+5.*crest))*(.68+.52*stain);
   edgeDust+=.56*exp(-abs(upper)/(3.+7.*stain));
   float shelter=.12*pocket+.29*pocket*bottom;
   float wedge=1.-smoothstep(0.,8.,uv.x-133.);
   shelter+=.24*wedge*bottom;
   float ledge=smoothstep(.21,.83,-n.y);
   float load=0.;
   if(panePass&&(part==1||part==2)){
     float seat=1.-smoothstep(39.,46.,recess);
     load=seat*max(lip,max(shelter,edgeDust));
     // Impact clears the exposed sheet. A thin toe survives behind
     // the bead where the pressure wave cannot reach it.
     load*=1.-smoothstep(0.,9.,since)*(.94-.53*trapped);
   }else{
     float seam=exp(-abs(sill+6.)*.24)*smoothstep(112.,136.,uv.x)
                *(1.-smoothstep(232.,250.,uv.x));
     load=max(ledge*(.82+.20*lee),.73*seam);
     load+=.66*exp(-abs(uv.y-636.+.178*(uv.x-136.))/(3.+6.*crest))
           *smoothstep(101.,132.,uv.x)*(1.-smoothstep(236.,258.,uv.x));
     load+=.35*edgeDust;
     load+=.17*pocket*bottom;
     // Small crescents form behind the pressure screws on the
     // near rail. Their centres are spaced 119 drafting units apart.
     if(uv.x<138.&&uv.y>167.&&uv.y<665.){
       vec2 offset=vec2(uv.x-125.,mod(uv.y-295.+59.5,119.)-59.5);
       float side=exp(-abs(offset.x+4.)*.25);
       float cap=exp(-abs(offset.y+4.)*.33);
       load+=.64*side*cap+.28*exp(-abs(length(offset)-5.6)*.68)
                      *(1.-smoothstep(-2.,4.,offset.y));
     }
   }
   float deposit=drift(local,load,footprint*.003,1.-.84*trapped);
   float low=1.-smoothstep(0.,8.,abs(sill));
   float shade=1.-.23*low;
   float ridge=exp(-abs(load-.5)*3.);
   vec3 dust=vec3(.565,.565,.578)*(.48+.39*sky+.28*sun);
   dust+=vec3(.12,.068,.032)*sun;
   dust*=shade+.25*ridge;
   rgb=mix(rgb,dust*(.78+.36*stain+.22*grit),deposit*.91);
 }
 // Return a narrow line of warm light on the milled edges.
 if(part==0||part==3){
   float edge=smoothstep(.26,.57,rgb.r)*(1.-smoothstep(.72,1.,rgb.r));
   rgb+=vec3(.115,.067,.027)*edge*(.42+.58*sun);
 }
 // Thin bright return from the inner edge of the laminate. The rough
 // outer bead sees a wider band of sky than the recessed glass.
 if(panePass&&(part==1||part==2)&&recess<45.){
   float facing=dot(v,vec3(.951,0.,-.31));
   float roll=smoothstep(.623,.687,facing);
   float lift=smoothstep(225.,311.,uv.y)*(1.-smoothstep(339.,579.,uv.y));
   float stripDistance=uv.x-139.7;
   float land=1.-smoothstep(2.25,3.71,abs(stripDistance));
   float lip=exp(-abs(stripDistance+2.34)*2.68);
   float sky=(.68+.32*roll)*(1.-smoothstep(199.,553.,uv.y))+.17*lift;
   vec3 glint=vec3(1.,.634,.294)*(.49+.72*energy)*(.97+.076*stain+.067*grit);
   float stripe=land*.57+.23*lip;
   if(panePass&&part==1){
     rgb+=glint*sky*stripe*.41;
   }else{
     // The broken face scatters light back into the clamp. The inner
     // rubber liner on the opposite side absorbs most of that return.
     float edge=1.-smoothstep(2.,4.65,abs(uv.x-135.4));
     float liner=1.-smoothstep(1.4,4.3,abs(uv.x-227.7));
     float exit=exp(-abs(uv.x-235.5)*.72);
     float lengthwise=smoothstep(212.,256.,uv.y)*(1.-smoothstep(559.,602.,uv.y));
     float settled=smoothstep(4.,31.,since);
     rgb*=1.-.59*liner*lengthwise*settled;
     rgb+=glint*settled*lengthwise*(.39*edge+.19*exit)*.56;
   }
 }
 if(since>=0.&&part!=4&&part!=5)rgb=strikeHeat(rgb,n,r);
 // The ejecta briefly shade the outer glazing. The sky remains
 // visible in the fresh cuts even as the bronze face darkens.
 if(panePass&&part==2){
   float cover=smoothstep(0.,3.,since)*(1.-smoothstep(9.,22.,since));
   rgb*=1.-.39*cover*(1.-.54*min(1.,fracture));
   float crown=1.-smoothstep(310.,393.,uv.y);
   rgb*=1.-.16*crown*(1.-.68*min(1.,fracture));
 }
 if(panePass&&part==1){
   // Ash catches on the underside of the inner pressure bar. The warm
   // horizon is reflected between that shadow and the raised gasket.
   float shelf=1.-smoothstep(391.,522.,uv.y);
   float glancing=smoothstep(.26,.61,dot(v,vec3(.951,0.,-.31)));
   float horizon=smoothstep(.37,.82,abs(r.x));
   float falloff=smoothstep(140.,194.,uv.x)*(1.-smoothstep(220.,239.,uv.x));
   rgb*=.887+.116*shelf;
   rgb+=vec3(.083,.046,.021)*shelf*falloff*(.63+.4*horizon+.32*stain);
   float edgeReturn=exp(-abs(uv.x-136.2)*.54);
   rgb+=vec3(.061,.026,.01)*shelf*edgeReturn*(.84+.35*glancing);
 }
 if(panePass&&part==2){
   // Transmitted light is lost at the frosted shoulder. Keep the
   // high-frequency white fractures over the darker surviving sheet.
   float stainEdge=smoothstep(210.,236.,uv.x);
   float soot=1.-smoothstep(4.,42.,since);
   rgb*=1.-(.04+.11*stainEdge+.101*soot)*(1.-smoothstep(.24,.87,fracture));
 }
 if((part==1||part==4)&&since<0.){
   vec3 interior=cabin(world-anchor,v);
   float through=1.-smoothstep(116.,175.,frame);
   if(part==4)rgb=mix(rgb,interior,through);
   if(panePass&&part==1){
     float seated=smoothstep(16.,36.,frame);
     vec3 enamel=vec3(.126,.157,.153)+.31*rgb;
     vec3 clear=interior*vec3(.68,.72,.69)+.34*rgb+vec3(.044,.077,.073);
     rgb=mix(rgb,mix(enamel,clear,seated),through*(.93-.35*grazing));
   }
 }
 // Apply after the pane and rail highlights. Both hands remain on
 // the moving assembly past the latch. Their distance to the surface
 // drives separation, including during reverse scrubbing.
 if(frame<70.){
   vec3 point=world-anchor;
   float pressure=0.,mirror=0.;
   for(int base=0;base<22;base+=11){
     vec3 palm=handContact[base+10];
     vec3 delta=point-palm;
     if(dot(delta,delta)>.46*.46)continue;
     for(int j=0;j<10;j+=2){
       vec3 pad=handContact[base+j],joint=handContact[base+j+1];
       pressure=max(pressure,cover(point,pad,joint,.032));
       if(panePass&&part==1)mirror=max(mirror,reflectedPad(point,r,pad,joint,.017));
     }
     vec3 knuckles=.5*(handContact[base+3]+handContact[base+5]);
     pressure=max(pressure,.88*cover(point,palm,knuckles,.062));
     if(panePass&&part==1)mirror=max(mirror,reflectedPad(point,r,knuckles,palm,.048));
   }
   rgb*=1.-max(.96*pressure,.81*mirror)*(1.-smoothstep(64.,70.,frame));
 }
 if(mode==2)rgb*=part==2||part==5?.84:.085;
 rgb+=flash*(part==4?.008:mode==2?1.:.09+.16*fracture);
 pixel=vec4(rgb,1.);
}
`

// A fixed seed makes the debris fully scrubbable. Each glass chip is a
// spinning tetrahedron emitted from the torn circumference, in metres.
const chipVertex=mount+`
out float brightness, alpha, grit;
out vec3 bary;
float hash(float n){return fract(sin(n*12.781)*4347.568);}
void main(){
 float id=float(gl_InstanceID)+1.;
 float a=6.283185*hash(id);
 float r=hash(id+19.),e=hash(id+38.),spin=hash(id+400.);
 bool dust=id>146.;
 grit=dust?1.:0.;
 float t=(since+.65)/24.-.115*pow(hash(id+46.),2.);
 // The near cone peels off the front of the glass as the solid fragments ricochet.
 bool veil=mod(id,4.)==0.;
 float life=.80+.68*spin;
 vec2 dir=vec2(cos(a),sin(a));
 vec2 impact=vec2(178.,414.)+vec2(34.,96.)*dir*(.55+.49*r);
 vec3 start=surface(impact,.033);
 if(veil){
   // At the sampled exposure some shards have already overtaken the rock.
   start=surface(vec2(178.,436.)+dir*vec2(56.,81.)*(.45+.75*r),.029);
   start+=vec3(.951,0.,-.31)*(.021+.044*e);
 }
 float size=dust?.002+.0038*r:.007+.02*r*r;
 bool sliver=!dust&&id<62.;
 if(sliver){
   start=surface(vec2(174.,407.)+vec2(28.,64.)*dir,.024);
   size=.009+.016*r;
 }
 float kick=(dust?1.:.73)*(.58+.66*e)*(.78+.32*energy);
 vec3 velocity=vec3(.31+.57*hash(id+99.)+.19*dir.x,.79*dir.y-.08,(r-.74)*.99)*kick;
 // Pulverized glass dragged down the pane travels more slowly in X.
 if(id>1800.)velocity*=vec3(.57,.67,1.);
 if(veil)velocity=vec3(.49+dir.x*.63,dir.y*.67,-.36-.58*r)*kick;
 if(sliver)velocity=vec3(.13+.19*dir.x+.10*e,.42*dir.y-.24,-.12-.18*r);
 float drag=dust?.56:.16;
 float flight=(1.-exp(-drag*t))/drag;
 vec3 center=start+flight*velocity+vec3(.09*(wind-.5),1.35,0.)*t*t;
 if(sliver)center.y-=.98*t*t;
 if(id>1800.)center.y+=.18*t;
 // A narrow curtain of fast, downward fragments shears away from the sill.
 bool fall=dust&&id>2120.&&!veil;
 // The larger splinters behind the first wave turn more slowly.
 bool flake=fall&&mod(id,47.)==0.;
 if(fall){
   float age=max(t,0.);
   velocity=vec3(.13+.53*e+.16*dir.x,.19+.46*r,-.16-.26*spin);
   center=surface(vec2(180.+dir.x*38.,481.+dir.y*43.),.008)
     +flight*velocity+vec3(.18*(wind-.5),.41,0.)*age*age;
   size*=1.14;
   if(flake){
     velocity=vec3(.035+.16*e,.34+.25*r,-.14-.22*spin);
     center=surface(vec2(177.+dir.x*39.,448.+dir.y*59.),.015)
       +flight*velocity+vec3(.07*(wind-.5),.46,0.)*age*age;
     size=.007+.010*r;
   }
   life+=.55;
 }
 if(veil&&!sliver)life*=.59;
 int v=int[12](0,1,2,2,1,3,3,0,2,3,1,0)[gl_VertexID];
 vec3 local=vec3[4](vec3(-1.,-.28,.0),vec3(.3,.87,-.1),vec3(.6,-.52,.08),vec3(.26,.03,.38))[v];
 float w=a+t*(spin-.5)*17.;
 local.xy=mat2(cos(w),sin(w),-sin(w),cos(w))*local.xy;
 w=1.1*a+t*(e-.5)*13.;
 local.yz=mat2(cos(w),sin(w),-sin(w),cos(w))*local.yz;
 if(dust&&!flake){
   vec3 motion=normalize(velocity+vec3(.0,t*2.7,.0));
   local+=motion*dot(local,motion)*3.4;
 }
 brightness=.46+.51*pow(abs(cos(w+float(gl_VertexID/3))),3.);
 alpha=(dust?.20:.47)*(.55+.45*e)*(1.-smoothstep(.61*life,life,t));
 alpha*=dust?.40:.52;
 if(flake){
   float glint=pow(abs(cos(w+float(gl_VertexID/3))),6.);
   brightness=.56+.59*glint;
   alpha=(.08+.38*glint)*smoothstep(.46,.61,t)*(1.-smoothstep(.74,1.12,t));
   grit=0.;
 }
 if(sliver){
   float glint=pow(abs(cos(w+float(gl_VertexID/3))),7.);
   brightness=.49+.60*glint;
   alpha*=.52+.75*glint;
 }
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 gl_Position=t<0.||t>life||center.y>anchor.y?vec4(2.,2.,2.,1.):project(center+local*size);
}
`
const chipFragment=`
in float brightness, alpha, grit;
in vec3 bary;
out vec4 pixel;
void main(){
 int mode=view();
 // Glass dust scatters a broad return, while individual chips
 // catch the brighter horizon as their facets turn through it.
 vec3 c=mix(vec3(1.,.86,.75),vec3(.98,.81,.68),grit)*brightness;
 c+=vec3(.32,.29,.25)*smoothstep(.78,.97,brightness)*(1.-.66*grit);
 if(mode==1)c=vec3(brightness);
 if(mode==4)c=mix(vec3(.49,.83,.89),vec3(.03,.044,.055),smoothstep(0.,.15,min(min(bary.x,bary.y),bary.z)));
 float cover=smoothstep(0.,.19,min(min(bary.x,bary.y),bary.z));
 float scatter=mix(.42+.58*cover,.16+.84*cover,grit);
 pixel=vec4(c,alpha*scatter*mix(1.06,1.42,grit));
}
`
// Bake a narrow band of unsigned distances from the actual cut faces.
// The only horizontal edges of these triangles lie on the pane surfaces.
function fractureDistances(buffer){
 const points=new Int16Array(buffer)
 const pixels=new Uint8Array(128*256).fill(255)
 for(let i=0;i<points.length;i+=12){
   if(points[i+3]!==5)continue
   for(let j=0;j<3;j++){
     const a=i+4*j,b=i+4*((j+1)%3)
     if(points[a+2]!==38||points[b+2]!==38)continue
     const x=points[a]/16-114,y=points[a+1]/16-290
     const dx=(points[b]-points[a])/16,dy=(points[b+1]-points[a+1])/16
     const length=dx*dx+dy*dy
     if(!length||x<=19||x>=123)continue
     const left=Math.max(0,Math.floor(Math.min(x,x+dx)-24))
     const right=Math.min(128,Math.ceil(Math.max(x,x+dx)+24))
     const top=Math.max(0,Math.floor(Math.min(y,y+dy)-24))
     const bottom=Math.min(256,Math.ceil(Math.max(y,y+dy)+24))
     for(let row=top;row<bottom;row++){
       for(let col=left;col<right;col++){
         const u=col+.5-x,v=row+.5-y
         const t=Math.max(0,Math.min(1,(u*dx+v*dy)/length))
         const distance=Math.sqrt((u-t*dx)**2+(v-t*dy)**2)
         const index=row*128+col
         pixels[index]=Math.min(pixels[index],Math.round(distance*255/24))
       }
     }
   }
 }
 return pixels
}

// The pane, its intact and broken edges, and the ejected laminate
// form one continuous section between two solid sections. Keep each
// triangle in file order, including the packed corner indices.
function hatchRuns(buffer){
 const vertices=new Int16Array(buffer),runs=[]
 for(let i=0;i<vertices.length;i+=12){
   const part=vertices[i+3]
   if(vertices[i+7]!==part||vertices[i+11]!==part)throw Error('Mixed materials on one hatch triangle')
   const material=part===1||part===2||part===5||part===6?1:0
   if(runs.at(-1)?.material!==material)runs.push({material,start:i/4,count:0})
   runs.at(-1).count+=3
 }
 return runs
}

export async function createHatch(api,meshes){
 const {gl,program,bind}=api
 // Both programs use the original vertex shader. Constant conditions
 // remove the unused machining or glazing work at compile time.
 const casings=[false,true].map(pane=>program(vertex,'const bool panePass='+pane+';\n'+fragment))
 const debris=program(chipVertex,chipFragment)
 const habitatReady=createHabitat(api,meshes)
 const fittingsReady=loadFittings(api)
 const hatchReady=fetch(new URL('./hatch.bin?v=3',import.meta.url)).then(r=>{
     if(!r.ok)throw Error('Ashfall hatch mesh failed to load')
     return r.arrayBuffer()
   }).then(async buffer=>({buffer,mesh:await meshes.request('hatch',buffer)}))
 const [geometry,habitat,fittings]=await Promise.all([hatchReady,habitatReady,fittingsReady])
 const fractureMap=gl.createTexture()
 const previousMap=gl.getParameter(gl.TEXTURE_BINDING_2D)
 gl.bindTexture(gl.TEXTURE_2D,fractureMap)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,128,256,0,gl.RED,gl.UNSIGNED_BYTE,fractureDistances(geometry.buffer))
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 gl.bindTexture(gl.TEXTURE_2D,previousMap)
 const vao=gl.createVertexArray()
 const array=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
 const previous=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 const drawMesh=meshes.upload(geometry.mesh,()=>geometry.buffer,2)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,4,gl.SHORT,false,0,0)
 // A pair of narrow grids casts a real silhouette over the metal.
 const drifts=gl.createVertexArray(),points=[]
 for(const id of [18,19])for(let i=0;i<94;i++)for(let j=0;j<7;j++){
   for(const k of [0,1,2,2,1,3])points.push((i+(k&1))/94,(j+(k>>1))/7,0,id)
 }
 gl.bindVertexArray(drifts)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0)
 gl.bindVertexArray(array)
 gl.bindBuffer(gl.ARRAY_BUFFER,previous)
 const runs=hatchRuns(geometry.buffer)
 for(const p of casings)api.firstUse(p,vao)
 let uniforms,debrisAge
 api.afterLinks(()=>{
   uniforms=casings.map(p=>({
     approach:gl.getUniformLocation(p,'clast'),
     pads:gl.getUniformLocation(p,'handContact[0]'),
     age:gl.getUniformLocation(p,'since')
   }))
   debrisAge=gl.getUniformLocation(debris,'since')
 })
 // Each anchor is the midpoint of the corresponding skinned link.
 const contactKeys=['L','R'].flatMap(side=>[
   ...['index','middle','ring','little','thumb'].flatMap(digit=>[side+digit+3,side+digit+2]),
   side+'hand'])
 const contacts=new Float32Array(3*contactKeys.length)
 function draw(s,deferSpray=false,operator){
   const age=s.tapAge<4.3?24*s.tapAge-70:s.frame-181
   const old=gl.getParameter(gl.CURRENT_PROGRAM), oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
   habitat(s)
   if(s.frame<70&&operator){
     for(let i=0;i<contactKeys.length;i++)
       contacts.set(operator.point(s.frame,contactKeys[i]),3*i)
   }
   fittings(s,contacts)
   const flight=age+181
   const previousMap=gl.getParameter(gl.TEXTURE_BINDING_2D)
   gl.bindTexture(gl.TEXTURE_2D,fractureMap)
   gl.bindVertexArray(vao)
   for(const {material,start,count} of runs){
     const u=uniforms[material]
     bind(casings[material],s)
     gl.uniform1f(u.age,age)
     if(flight>=168&&flight<181)gl.uniform4f(u.approach,...flightPoint([0,0,0],flight),clastRadius)
     if(s.frame<70&&operator)gl.uniform3fv(u.pads,contacts)
     drawMesh(start,count)
   }
   // The two drift grids use the solid shader. Its uniforms are still current.
   if(runs.at(-1).material!==0)gl.useProgram(casings[0])
   gl.bindVertexArray(drifts)
   gl.drawArrays(gl.TRIANGLES,0,points.length/4)
   gl.bindTexture(gl.TEXTURE_2D,previousMap)
   gl.bindVertexArray(oldVAO)
   gl.useProgram(old)
   if(!deferSpray)spray()
   function spray(){
     if(age<0||age>=39)return
     const before=gl.getParameter(gl.CURRENT_PROGRAM),vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
     const opaque=!gl.isEnabled(gl.BLEND),write=gl.getParameter(gl.DEPTH_WRITEMASK)
     const prev=[gl.BLEND_SRC_RGB,gl.BLEND_DST_RGB,gl.BLEND_SRC_ALPHA,gl.BLEND_DST_ALPHA].map(k=>gl.getParameter(k))
     bind(debris,s)
     gl.uniform1f(debrisAge,age)
     gl.bindVertexArray(null)
     gl.depthMask(false)
     gl.enable(gl.BLEND)
     gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
     gl.drawArraysInstanced(gl.TRIANGLES,0,12,3700)
     gl.blendFuncSeparate(...prev)
     if(opaque)gl.disable(gl.BLEND)
     gl.depthMask(write)
     gl.bindVertexArray(vao)
     gl.useProgram(before)
   }
   draw.spray=spray
 }
 draw.spray=()=>{}
 return draw
}
