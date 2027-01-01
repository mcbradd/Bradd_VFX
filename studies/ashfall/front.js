// Two bores coming off the lava field. In the normal/tangent frame of
// each crest, a positive station is upstream, inside the tail of the flow.
// Reconstruct in metres at the film exposure, including on a reverse seek.
export const basis=`
vec2 normalWind(){return normalize(vec2(.69+.93*(wind-.5),.78-.59*(wind-.5)));}
vec2 across(vec2 v){return vec2(-v.y,v.x);}
float sq(float x){return x*x;}
`

export const weather=`
uniform highp sampler2D paths;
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
// Distances along +n from the sample to the two faces of the
// rotated laboratory. Positive entry means the upwind ray hits it.
vec2 slab(vec2 p,vec2 n){
 vec2 d=vec2(dot(rail,n),dot(face,n));
 vec2 inv=1./mix(d,vec2(.00001),lessThan(abs(d),vec2(.00001)));
 vec2 a=(-shell-p)*inv,b=(shell-p)*inv;
 return vec2(max(min(a.x,b.x),min(a.y,b.y)),min(max(a.x,b.x),max(a.y,b.y)));
}
struct Contact{float bank;float lee;float slip;float delay;float lift;};
Contact divert(vec3 p,vec2 n,vec3 ground,vec4 rock){
 float y=ground.x-p.y;
 float low=1.-smoothstep(.04,.73,y);
 float ridge=max(0.,ground.y)*low,tail=max(0.,-ground.y)*low;
 Contact h=Contact(ridge,tail,.18*ground.z*low,.39*tail,.23*ridge);
 if(p.y> -3.1){
   vec2 uv=labFrame(p.xz),d=abs(uv)-shell;
   vec2 toward=vec2(dot(n,rail),dot(n,face));
   vec2 ray=slab(uv,n);
   float roof=smoothstep(-2.96,-2.49,p.y);
   float span=dot(abs(across(toward)),shell);
   float side=dot(uv,-across(toward));
   float reach=span-abs(side);
   float faceDist=max(d.x,d.y);
   float facing=dot(sign(uv)*toward,normalize(max(d,vec2(.001))));
   float wallPush=max(0.,facing)*(1.-smoothstep(.01,.79,faceDist))*roof;
   float blind=smoothstep(-.07,.09,reach)*step(0.,ray.x)*roof;
   float shadow=blind*(1.-smoothstep(.14,2.72,ray.x));
   // The sheltered region is fed from the nearer outside corner.
   // The extra travel distance grows towards its centreline.
   float route=sign(side)*smoothstep(.0,.41,abs(side));
   h.delay+=shadow*(1.45+1.78*max(0.,reach));
   h.lee=max(h.lee,shadow);
   h.lift+=.85*wallPush;
   h.bank+=1.38*wallPush;
   h.slip+=route*(.58*wallPush-.41*shadow);
 }
 if(p.y> -2.23&&dot(p.xz,p.xz)<10.){
   vec4 r=intervalAt(p,n);
   float flank=1.-smoothstep(-.06,.28,r.z);
   float pressure=flank*smoothstep(-.64,-.02,r.x)*(1.-smoothstep(-.03,.19,r.x));
   float back=max(0.,r.y);
   float eddy=sin(10.*back-frame*.26+p.y*5.);
   float wake=smoothstep(-.015,.22,r.y)*(1.-smoothstep(.05,1.55,back))
             *(1.-smoothstep(-.10,.085+.11*back,r.z+.044*eddy*back));
   float stream=flank*(1.-smoothstep(.0,.53,max(-r.x,r.y)));
   h.bank+=1.15*pressure+.41*stream*smoothstep(-.01,.07,r.z);
   h.delay+=1.57*wake+.22*pressure;
   h.slip+=.207*r.w*stream-.16*wake*eddy;
   h.lift+=.18*pressure;
   h.lee=max(h.lee,wake);
 }
 if(rock.w>0.){
   vec3 q=p-rock.xyz;
   float u=dot(q.xz,n),v=dot(q.xz,across(n));
   float weight=exp(-10.*(q.y*q.y+v*v)-3.*u*u);
   h.slip+=v*weight;
   h.lift+=.13*weight;
   h.lee=max(h.lee,weight*step(u,0.));
   h.bank+=weight*step(0.,u);
 }
 return h;
}
`

export const march=`
 float t=frame/24.;
 vec2 n=normalWind(),side=across(n);
 vec4 rock=texelFetch(sources,ivec2(int(frame),0),0);
 if(frame<111.||frame>232.)rock.w=0.;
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
   vec3 ground=surfaceFlow(p.xz);
   float clearance=ground.x-p.y;
   if(clearance<0.||insideLab(p)||insideSuit(p,n)||
      (rock.w>0.&&length(p-rock.xyz)<rock.w))continue;
   Contact h=divert(p,n,ground,rock);
   float basal=(1.-smoothstep(.08,.84,clearance))*(1.-smoothstep(3.78,4.5,length(p.xz)));
   if(basal>.0){
     vec4 stream=textureLod(paths,p.xz/9.+.5,0.);
     q.xz+=basal*(stream.xy-.5)*4.;
     h.bank=mix(h.bank,.46*h.bank+1.12*stream.b,basal);
     h.delay*=1.-.67*basal;
     h.slip*=1.-.81*basal;
     h.lee=mix(h.lee,max(.42*h.lee,stream.a),basal);
   }
   float sheltered=h.lee;
   float local=localWeight(p);
   if(local>.01)q-=localFlow(p,frame).xyz*local*.111;
   // Trace the colour and density coordinates back towards the
   // incoming streamline. The obstruction stays in physical space.
   q.xz-=side*h.slip;
   float gap=dot(p.xz+vec2(1.28,.94),face);
   float acrossSet=dot(q.xz,side);
   float station=timeStation(q.xz,n,t)-h.delay;
   // The second head follows ~17 m behind. Its crown breaks higher
   // and the turbulent tail buries the river.
   float lag=speed*9.84;
   float second=smoothstep(.32,.65,station/lag);
   float front=station-lag*second;
   float height=mix(1.16,1.60,second)*(.82+.29*energy);
   float base=.5+.5*sin(2.29*acrossSet+.78*front+.35*t);
   height*=.85+.22*base+.132*cos(3.9*acrossSet-.38*t)+.14*h.bank;
   // Map the two fronts individually. Do not let their intermediate
   // coordinates contribute in the quiet trough between them.
   float life=1.-smoothstep(.22,.34,station/lag)*(1.-smoothstep(.66,.86,station/lag));
   float core=clamp(front,-2.,4.);
   float y=max(0.,mix(clearance,ground.x-q.y,smoothstep(.015,.52,clearance)));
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
   float cap=height+1.37*curl+.32*roll.y+h.lift;
   float nose=front+curl*1.58-.21*roll.x-.42*sq(y/height-.51);
   float lip=smoothstep(-.35,.25,nose);
   float upper=1.-smoothstep(cap-.21,cap+.24,y);
   float trail=1.-smoothstep(.41,2.95+.33*second,front);
   float billow=life*lip*upper*trail;
   float foot=exp(-max(0.,y)*2.48);
   float shed=life*smoothstep(-.59,.47,front+curl)*exp(-max(0.,front)*.6);
   float dirt=smoothstep(.268,.69,.38*lobe+.34*grit+.28*fleck);
   float mass=(billow*(.12+1.98*dirt)+shed*(.023+1.15*foot)*(.16+1.6*dirt));
   // A short, fast basal head runs ahead of the lofted fines.
   // In the stagnation zone the toe thickens and rolls back up.
   float skid=front+.53+.43*curl-.16*h.bank;
   float bedNoise=cells(vec3(acrossSet*1.82+.32*grit,skid*.82-.34*t,y*2.3+.51*grit));
   float seams=smoothstep(.24,.73,bedNoise+.58*curl);
   float depth=.088+.172*seams+.053*grit+h.lift*(.31+.61*seams);
   float running=life*smoothstep(-.27,.13,skid)*(1.-smoothstep(.44,3.7,skid));
   float toe=running*(1.-smoothstep(.36*depth,depth+.08,y));
   float foam=toe*(.27+seams*seams+.48*h.bank);
   mass+=foam*4.87+h.bank*billow*(.48+1.3*dirt);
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
   mass*=1.-.285*second*smoothstep(.49,1.44,y)*smoothstep(.85,2.6,front);
   float basin=smoothstep(1.52,6.2,length(p.xz));
   vec3 upperCoord=(p+vec3(n.x*t*.57,-.074*t,n.y*t*.57))*vec3(.045,.07,.051);
   float high=cells(upperCoord+vec3(.13,.35,.12));
   float deck=smoothstep(.31,.84,high+.073*(grit-.5));
   // Low curtains of resuspended ash between the two surges.
   float apron=smoothstep(.65,2.3,length(p.xz))*(1.-smoothstep(4.1,9.,length(p.xz)));
   float shroud=1.-smoothstep(.15,1.47,y+.35-.94*curl);
   mass+=apron*shroud*smoothstep(.37,.73,dirt)*(.25+.49*high);
   float dusty=.019+.128*foot+basin*(.039+.28*deck+.18*foot);
   mass*=1.-.981*sheltered;
   float rho=(dusty*(1.-.83*sheltered)+mass)*strength;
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
   rho=rho*(1.-.995*cavity)+compression*(.21+1.71*dirt)*(1.-.92*sheltered);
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
   float rim=running*(1.-smoothstep(.26*depth,depth+.17,y))*(1.-.94*sheltered);
   warm+=rim*(.022+.12*seams+.046*h.bank);
   float silver=mix(.048+.046*deck,ashShade*1.23,localAsh);
   silver+=rim*(.06+.39*seams+.087*h.bank);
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
