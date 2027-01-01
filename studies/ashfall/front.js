// Two bores coming off the lava field. In the normal/tangent frame of
// each crest, a positive station is upstream, inside the tail of the flow.
// Reconstruct in metres at the film exposure, including on a reverse seek.
export const basis=`
vec2 normalWind(){return normalize(vec2(.69+.93*(wind-.5),.78-.59*(wind-.5)));}
vec2 across(vec2 v){return vec2(-v.y,v.x);}
float sq(float x){return x*x;}
`

export const weather=`
uniform highp sampler2D sources;
uniform sampler3D erosion;
uniform vec3 pane;
float cells(vec3 p){return textureLod(erosion,p,0.).r;}
float timeStation(vec2 p,vec2 n,float t){
 float a=dot(p,n);
 float along=dot(p,across(n));
 // The heel trails the centre, with a different curvature after the blast.
 float speed=(2.04+.59*(wind-.5));
 return a+speed*(t-2.52)-.054*along*along+.29*sin(1.61*along+.37*t);
}
// Displace the sampling coordinates upstream of the front. A pocket
// behind a solid fills from its sides, well after its lip has passed.
float wake(inout vec3 p,vec2 n,vec3 obstruction,float radius,float extent){
 vec3 offset=p-obstruction;
 float lee=-dot(offset.xz,n);
 vec2 side=across(n);
 float flank=dot(side,offset.xz);
 float cone=radius+.11*max(0.,lee);
 float reach=smoothstep(-radius*2.,radius,lee)*(1.-smoothstep(.13,extent,lee));
 float pocket=reach*exp(-sq(flank/cone)-sq(offset.y/(radius*1.64)));
 p.xz+=side*(.64*flank+radius*.26*sin(lee*9.+frame*.17))*pocket;
 p.y-=.28*pocket*offset.y;
 return pocket;
}
`

export const march=`
 float t=frame/24.;
 vec2 n=normalWind(),side=across(n);
 vec3 head=texelFetch(sources,ivec2(int(frame),9),0).xyz;
 vec3 body=texelFetch(sources,ivec2(int(frame),7),0).xyz;
 float speed=2.04+.59*(wind-.5);
 float stroke=frame-(frame<180.?65.:294.);
 float arc=exp(-.38*abs(stroke))+.79*exp(-.41*abs(stroke-6.));
 vec3 arcPoint=mix(frame<180.?vec3(2.66,-2.28,2.54):vec3(1.98,-2.36,2.32),
                    frame<180.?vec3(1.24,-1.73,2.08):vec3(-.68,-2.17,1.62),smoothstep(1.,6.,stroke));
 float pulse=exp(-abs(frame-127.)*.056)+exp(-abs(frame-346.)*.065);
 float tr=1.,light=0.,heat=0.,ion=0.;
 float strength=.16+1.31*energy;
 // Fixed strata up to the set. A surface crossing the sample ray clips
 // only its last stratum. It cannot stretch all the previous samples.
 float begin=0.,last=0.,opacity=0.,thin=0.,thinZ=0.;
 bool joined=false,locked=false;
 float end=0.;
 float frontTime=(frame-181.)/24.;
 Gust current=gust(currentCell,currentEye,currentRay,age.x,travel.x);
 Gust previous=gust(priorCell,priorEye,priorRay,age.y,travel.y);
 for(int i=0;i<STEPS;i++){
   float a=float(i+1)/float(STEPS);
   float start=end;
   if(start>=stop||tr<.015)break;
   end=min(stop,7.3*a+18.7*pow(a,5.));
   float dt=end-start;
   float path=start+dt*.5;
   vec3 p=eye+dir*path;

   vec3 q=p;
   float compression=0.,cavity=0.;
   stir(previous,p,q,cavity,compression);
   stir(current,p,q,cavity,compression);
   float sheltered=0.;
   float local=localWeight(p);

   if(local>.01){
     vec4 carrier=localFlow(p,frame);
     q-=carrier.xyz*local*.135;
     float shield=wake(q,n,body+vec3(0.,.29,0.),.34,1.64);
     shield+=wake(q,n,head,.215,1.14);
     shield+=wake(q,n,vec3(boots.x,-.24,boots.y),.18,.83);
     shield+=wake(q,n,vec3(boots.z,-.24,boots.w),.18,.98);
     sheltered=min(1.,shield)*local;
   }
   vec2 lab=p.xz+vec2(1.28,.94);
   float gap=dot(lab,vec2(.951,-.31)),edge=dot(lab,vec2(.31,.951));
   float sill=(1.-smoothstep(.0,.71,abs(gap)))*smoothstep(-3.4,-2.9,edge)
             *(1.-smoothstep(.41,1.08,edge))*smoothstep(-2.91,-2.29,p.y);
   // Trace backwards along the jamb, up its face and round the return.
   q.xz+=vec2(.31,.951)*sill*(.46+.16*sin(6.*gap+edge*4.+t*3.));
   q.y+=.38*sill;
   float wall=(1.-smoothstep(-.06,.03,gap))*sill;
   float acrossSet=dot(q.xz,side);
   float station=timeStation(q.xz,n,t)-.96*sheltered;
   // The second head follows ~17 m behind. Its crown breaks higher
   // and the turbulent tail buries the river.
   float lag=speed*9.84;
   float second=smoothstep(.32,.65,station/lag);
   float front=station-lag*second;
   float height=mix(1.16,1.60,second)*(.82+.29*energy);
   float base=.5+.5*sin(2.29*acrossSet+.78*front+.35*t);
   height*=.85+.22*base+.132*cos(3.9*acrossSet-.38*t)+.19*sill;
   // Map the two fronts individually. Do not let their intermediate
   // coordinates contribute in the quiet trough between them.
   float life=1.-smoothstep(.22,.34,station/lag)*(1.-smoothstep(.66,.86,station/lag));
   float core=clamp(front,-2.,4.);
   float y=-q.y;
   vec2 turn=vec2(core-.55,y-.62*height);
   float angle=1.98*exp(-dot(turn,turn)*.83);
   float ct=cos(angle),st=sin(angle);
   vec2 roll=mat2(ct,st,-st,ct)*turn-turn;
   vec3 pos=vec3(front+.54*roll.x,y+.52*roll.y,acrossSet+.19*t);
   pos+=vec3(1.22*second,.093*t,.58*second);
   float lobe=cells(pos*vec3(.19,.224,.155));
   float grit=cells(pos.zxy*vec3(.43,.53,.51)+vec3(.16*t,.09,lobe*.39));
   float fleck=cells(pos.yzx*vec3(.91,1.33,1.12)+vec3(.72*grit,.33*lobe,t*.09));
   float curl=lobe-.48+.66*(grit-.49)+.41*(fleck-.49);
   float cap=height+1.37*curl+.32*roll.y;
   float nose=front+curl*1.58-.21*roll.x-.42*sq(y/height-.51);
   float lip=smoothstep(-.35,.25,nose);
   float upper=1.-smoothstep(cap-.21,cap+.24,y);
   float trail=1.-smoothstep(.41,2.95+.33*second,front);
   float billow=life*lip*upper*trail;
   float foot=exp(-max(0.,y)*2.48);
   float shed=life*smoothstep(-.59,.47,front+curl)*exp(-max(0.,front)*.6);
   float dirt=smoothstep(.268,.69,.38*lobe+.34*grit+.28*fleck);
   float mass=(billow*(.12+1.98*dirt)+shed*(.023+1.15*foot)*(.16+1.6*dirt));
   mass*=1.-.86*sheltered;
   // Ash lifted from the glazing as the shock expands across the apron.
   float shove=0.;
   if(frontTime>=0.&&frontTime<1.8){
     vec3 delta=p-pane;
     float r=length(delta);
     float radius=3.14*frontTime/(1.+.68*frontTime);
     float lead=r-radius+.17*curl;
     float wallJet=exp(-abs(gap)*1.14);
     shove=exp(-sq(lead/(.13+frontTime*.25)))*(1.-smoothstep(.41,1.8,frontTime));
     shove*=.11+wallJet*1.1;
     mass=mass*smoothstep(-.19,.0,lead)+shove*(.28+2.6*dirt);
   }
   // The returning tongue trails the second head along the ground.
   // Its long upper fringe tears open before the apron clears.
   float heel=smoothstep(.81,3.45,front)*(1.-smoothstep(7.,13.6,front))*second;
   float bank=1.-smoothstep(.33,1.26,y-1.57*curl-.37*sin(.92*acrossSet+.36*front));
   mass+=heel*bank*(.114+.94*dirt)*(1.-.8*sheltered);
   float basin=smoothstep(1.52,6.2,length(p.xz));
   vec3 upperCoord=(p+vec3(n.x*t*.57,-.074*t,n.y*t*.57))*vec3(.045,.07,.051);
   float high=cells(upperCoord+vec3(.13,.35,.12));
   float deck=smoothstep(.31,.84,high+.073*(grit-.5));
   // Low curtains of resuspended ash between the two surges.
   float apron=smoothstep(.65,2.3,length(p.xz))*(1.-smoothstep(4.1,9.,length(p.xz)));
   float shroud=1.-smoothstep(.15,1.47,y+.35-.94*curl);
   mass+=apron*shroud*smoothstep(.37,.73,dirt)*(.25+.49*high);
   float dusty=.019+.128*foot+basin*(.039+.28*deck+.18*foot);
   float rho=(dusty+mass*(1.-wall))*strength;
   // Keep the first optically meaningful connected interval. A
   // single tenuous sample before it should not grab the pick.
   if(!locked&&path>.32&&end<12.){
     float optical=rho*dt;
     if(optical>thin){thin=optical;thinZ=path;}
     if(rho>.14){
       if(!joined){begin=start;joined=true;}
       last=end;
       opacity+=optical;
       locked=opacity>2.3||last-begin>2.1;
     }else if(joined){
       locked=opacity>.14;
       if(!locked){joined=false;opacity=0.;}
     }
   }
   rho=rho*(1.-.995*cavity)+compression*(.21+1.71*dirt)*(1.-wall);
   float lost=tr*(1.-exp(-dt*rho));
   // Pale grazing sky on exposed ridges, dark charcoal in hollows,
   // reflected fire beneath. A second density probe faces the vent.
   float sun=cells(pos*vec3(.19,.224,.155)+vec3(.054,.082,.01));
   float edgeLight=clamp(.24+2.34*(lobe-sun)+1.19*(grit-.51)+.88*(fleck-.47),0.,1.);
   float openSky=clamp(.16+.83*upper-.4*deck,0.,1.);
   float lid=1.-smoothstep(.24,1.25,mass);
   float scatter=(.043+.145*edgeLight)*(1.-.73*deck)+.178*basin*(1.-deck)*openSky;
   float lightLip=(1.13*edgeLight+.047)*(.37+.65*(1.-upper))+.12*lid;
   float hot=exp(-.53*length(p-vec3(5.84,-2.93,10.6)));
   float fire=foot*(.17+.41*basin)+hot*(.92+2.74*pulse);
   float localAsh=mass/max(.001,dusty+mass);
   float ashShade=lightLip*(.72-.31*sheltered);
   float warm=mix(scatter,ashShade*.205,localAsh)+fire*(.15+.85*lid);
   warm+=shove*exp(-frontTime*3.2)*1.2;
   warm+=compression*(.038+.081*dirt);
   warm+=heel*bank*hot*(.88+2.*pulse);
   float silver=mix(.048+.046*deck,ashShade*1.23,localAsh);
   vec3 spark=p-arcPoint;
   silver+=arc*exp(-.45*dot(spark,spark))*(.36+2.4*edgeLight);
   silver+=compression*(.075+.264*edgeLight);
   light+=lost*warm;
   ion+=lost*silver;
   tr-=lost;
 }
 interval=opacity>.077?vec4(begin/12.,last/12.,min(1.,opacity),1.):
   vec4(thinZ/12.,thinZ/12.,min(.16,thin),1.);
`
