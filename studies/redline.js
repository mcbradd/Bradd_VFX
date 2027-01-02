import {nightMap,nightGLSL} from './redline-light.js?v=3'
import {filmGLSL} from './principles/redline.mjs?v=191950291448990'
import {createTireSweep,mudLayer,runoffGLSL} from './redline-mud.js?v=216438700405764'
import {rainSurface} from './redline-rain.js?v=4'
import {createSpace,createProgramBatch} from './space.js?v=15'
import {redlinePlayback, redlineRig, motionGLSL, installMotion} from './redline-motion.js?v=17'
import {carLayer, prepareCar, roofContacts} from './redline-car.js?v=27010101'
import {fxLayers} from './redline-fx.js?v=98376577055732'
import {createExposure} from './redline-post.js?v=1239'

// World coordinates are metres. The garage and the motorway are deliberately
// oblique to each other. All cameras, including the one below the road, use
// these same surfaces. The station of a fixture is its world x-coordinate.
const fixtures=`
// Fit all visible fixture centres together. The shallow longitudinal grade
// matters at the top of the frame when the camera lifts for the drift.
const vec3 apronNormal=vec3(-.4834386,0.,1.);
const float apronOffset=-14.56444;
const float railHeight=3.84;
float toFacade(vec3 eye,vec3 dir){
 float den=dot(dir,apronNormal);
 return den<-.00001?(apronOffset-dot(eye,apronNormal))/den:-1.;
}
float bayLight(float station){
 if(directed!=0)return .98;
 float circuit=floor((station+17.8)/12.);
 float fault=hash(circuit*13.+floor(1.9*time));
 return (.95+.05*hash(circuit*41.+floor(20.*time)))*(fault<.096?.31:1.);
}
// Distance to the centre line of the nearest finite light tube. The columns
// break the rail at the service bay and the expansion joint.
vec2 tube(vec3 p){
 float s=p.x;
 float center=s< -21.8?-24.09:s< -7.55?-20.11+2.774*clamp(floor((s+20.11)/2.774+.5),0.,4.):
   -5.854+2.16*max(0.,floor((s+5.854)/2.16+.5));
 if(center< -16.&&center> -22.)center-=.19;
 float halfWidth=s< -21.8?.752:s< -7.55?.93:.79;
 return vec2(max(0.,abs(s-center)-halfWidth),abs(p.y-railHeight+.00497*s));
}
vec3 panels(vec3 pos,vec3 ray){
 // Keep these radiances linear. Paint, glass and metal each apply their own
 // surface response. A reflected emitter remains on the original rail.
 vec3 c=vec3(0.);
 float t=toFacade(pos,ray);
 vec3 hit=pos+t*ray;
 if(t>0.&&hit.x> -32.85&&hit.x<26.&&hit.y>0.&&hit.y<9.){
   float d=length(tube(hit));
   c*=.32;
   c+=vec3(1.,.004,.015)*bayLight(hit.x)*(.23*exp(-d*1.65)+1.76*exp(-sq(d*6.6)))*(.35+energy);
 }
 float ceiling=exp(-sq((ray.y-.56)*147.))+.27*exp(-sq((ray.y-.64)*176.));
 c+=vec3(.22,.24,.27)*ceiling*(.23+.77*smoothstep(-.6,.42,ray.x));
 c+=vec3(.61,.014,.03)*exp(-sq((ray.y-.105)*26.));
 if(directed==0){
   vec3 keyDir=normalize(vec3(.35+pointer.x*1.7,.53-.66*pointer.y,.88));
   c+=vec3(.79,.9,1.)*pow(sat(dot(ray,keyDir)),79.);
 }
 return c;
}
`

const location=`
const vec2 freeway=vec2(.8631,.505);
vec2 lane(vec2 p){return vec2(dot(p,vec2(freeway.y,-freeway.x)),dot(p,freeway));}
float slit(float x,float halfWidth,float aa){return 1.-smoothstep(halfWidth,halfWidth+aa,abs(x));}
float band(float x,float stepSize){return abs(fract(x/stepSize+.5)-.5)*stepSize;}
// Long water tracks follow the wall in world space. Only the moving
// beads slide. Keep the concrete relief and dirt pinned to their panel.
vec3 runoffNormal(vec3 p,vec3 N,float facing){
 vec3 track=p*vec3(28.,1.8,24.);
 float stream=n(track);
 float bead=n(track*vec3(2.8,7.,2.8)-vec3(0.,-time*3.,0.));
 vec3 slope=vec3(stream-.5,bead-.5,bead-stream);
 return normalize(N+sat(amount)*facing*(.035+.14*smoothstep(.51,.83,stream))*(slope-N*dot(slope,N)));
}
vec3 city(vec3 eye,vec3 ray){
 vec3 sunless=vec3(.006,.006,.009);
 float elevation=ray.y/max(.003,length(ray.xz));
 float mist=cloud(ray*vec3(10.,5.,10.)+vec3(time*.008,21.,5.));
 vec3 c=mix(skyRadiance(ray,.44),sunless,.83+.13*mist);
 c+=vec3(.069,.071,.083)*sq(mist)*exp(-sq((elevation-.081)*12.));
 // Buildings on three cylindrical streets. Each street has its own radius
 // and footprint width so a dolly reveals previously hidden windows.
 for(int j=0;j<3;j++){
   float level=float(j);
   float dist=278.-level*89.;
   vec2 at=eye.xz+ray.xz*dist;
   float width=26.+level*11.;
   float block=atan(at.x,at.y)*width+13.*level;
   float id=floor(block)+level*71.;
   float top=.048+.143*pow(hash(id+411.),1.7)-.031*level;
   vec2 cell=vec2((fract(block)-.5)*12.,(eye.y+ray.y*dist)/dist*382.);
   float floorID=floor(cell.y);
   if(cell.y>.0&&cell.y<top*382.&&abs(cell.x)<4.9){
     float windows=hash(dot(floor(cell),vec2(41.,71.))+id*193.);
     float glow=smoothstep(.93,.999,windows)*smoothstep(12.,33.,cell.y);
     float line=1.-smoothstep(.13,.45,abs(fract(cell.y)-.46));
     float pane=1.-smoothstep(.12,.47,abs(fract(cell.x)-.5));
     vec3 facade=normalize(vec3(-at.x,0.,-at.y));
     c=skySurface(vec3(.15,.14,.14),vec3(.04),mix(.73,.32,pane*line),facade,-ray)
       *(1.18-level*.34+.28*hash(id+33.));
     c+=vec3(.32,.34,.39)*glow*line*pane*mix(.3,1.,hash(floorID+id));
     c+=vec3(.074,.005,.006)*exp(-sq((cell.y-top*382.+.92)*3.3)-sq((abs(cell.x)-3.3)*3.7));
     c+=vec3(.017,.017,.021)*sq(mist)*smoothstep(.03,.19,elevation);
   }
 }
// Red lattice beacon above the nearest roof. Use the signed distance to
 // its vertical centre line instead of attaching the beacon to the image.
 vec2 axis=normalize(vec2(.76823,.64018));
 float d=(420.+dot(axis,eye.xz))/max(.001,-dot(axis,ray.xz));
 vec3 a=eye+ray*d;
 vec2 v=vec2(dot(a.xz,vec2(axis.y,-axis.x)),a.y);
 float crown=75.2-v.y;
 float r=max(0.,.062+.012*crown+.00375*sq(max(0.,crown-5.)));
 // The lattice and base never overlap. Share one wet surface evaluation
 // while keeping the separate light contributions in their original order.
 bool lattice=crown>0.&&crown<28.;
 float distance=abs(v.x)-r;
 if((lattice&&distance<0.)||(crown>=28.&&abs(v.x)<6.2)){
   c=skySurface(lattice?vec3(.43,.048,.041):vec3(.12,.1,.11),
     vec3(lattice?.07:.04),lattice?.49:.64,vec3(axis.x,0.,axis.y),-ray);
   if(!lattice)c+=vec3(.021,.003,.004)*exp(-(crown-28.)*.94);
 }
 if(lattice){
   float steps=exp(-sq((fract(crown*.231-.2)-.5)*7.));
   float rib=exp(-sq(distance*5.8));
   float brace=step(.69,sin(crown*3.8+abs(v.x)*4.));
   if(distance<0.)c+=vec3(.13,.005,.004)*brace;
   c+=vec3(.26,.028,.022)*exp(-sq(distance*12.))*step(.34,sin(crown*10.));
   c+=vec3(.21,.013,.011)*slit(v.x,r,.32)*slit(band(crown,2.16),.08,.14);
   c+=vec3(.183,.002,.005)*rib+vec3(.47,.077,.061)*steps*slit(v.x,r,.3);
   c+=vec3(.034,.001,.002)*exp(-abs(v.x)*.58)*smoothstep(3.,8.,crown);
 }
 c+=vec3(.03,.002,.004)*exp(-abs(v.x)*.38-sq((crown-22.)*.13));
 c+=vec3(.097,.098,.115)*exp(-sq((elevation-.084)*23.))*sq(cloud(ray*vec3(54.,41.,47.)+time*.067));
 return c;
}
vec3 streetView(vec3 eye,vec3 dir,vec3 back){
 vec2 o=lane(eye.xz),r=lane(dir.xz);
 if(r.y>=-.45)return back;
 float height=dir.y/-r.y;
 vec3 c=back;
 vec3 endN=vec3(freeway.x,0.,freeway.y);
 vec2 diagonal=normalize(freeway+vec2(freeway.y,-freeway.x));
 vec3 crossN=vec3(diagonal.x,0.,diagonal.y);
 // Overhead signs and a receding row of practical lights.
 float t;
 vec2 p;
 t=(-177.-o.y)/r.y;
 p=vec2(o.x+t*r.x,eye.y+t*dir.y);
 if(abs(p.x)<5.&&abs(p.y-4.3)<.53)
   c=skySurface(vec3(.14,.59,.34),vec3(.04),.37,endN,-dir)+vec3(.11,.18,.15)*slit(band(p.x,.97),.07,.14)*slit(p.y-4.28,.27,.03);
 // Crossing expressway, piers, parapet windows and lights on its soffit.
 float crossPlane=r.x+r.y;
 if(crossPlane<-.04){
   t=(-49.-o.x-o.y)/crossPlane;
   p=vec2(o.x+t*r.x,eye.y+t*dir.y);
   if(t>0.&&p.x<17.){
     float top=5.71-.012*p.x;
     float gap=top-p.y;
     if(gap>0.&&gap<1.75){
       c=skySurface(vec3(.12,.115,.11),vec3(.04),.8,crossN,-dir)*(.62+.49*hash(floor(p.x*5.)));
       c+=vec3(.014,.014,.016)*exp(-sq((gap-.05)*28.));
       c+=vec3(.0025,.0024,.0027)*slit(band(p.x,1.48),.015,.033);
       c*=.64+.58*cloud(vec3(p.x*.86,gap*7.,.2));
       if(gap<.57)c+=vec3(.0027)*slit(band(gap,.19),.024,.01);
       float seam=slit(band(p.x,1.55),.035,.017);
       c*=1.-.47*seam;
       c+=vec3(.003)*slit(gap-1.37,.012,.019);
       c*=1.-.46*slit(gap-1.59,.08,.027);
     }
     // The track follows the diagonal deck. Along and depth are scaled
     // by sqrt(2) in opposite directions. Intersect the side and both
     // ends independently so the nearest wall hides the other faces.
     if(gap<0.){
       float du=.5*(r.x-r.y),dd=-crossPlane;
       float sideT=t+.58/dd;
       float along=p.x+du*(sideT-t);
       float period=15.*5.23;
       float u=mod(along-shotTime*5.23+57.,period);
       float hit=sideT;
       float across=0.;
       bool endWall=u>50.2;
       if(endWall&&abs(du)>.0001){
         hit+=(du>0.?period-u:50.2-u)/du;
         across=(hit-sideT)*dd/4.24;
       }
       float station=along+du*(hit-sideT);
       float h=eye.y+dir.y*hit-(5.71-.012*station);
       float edge=abs(across-.5);
       float roof=2.23-3.8*sq(max(0.,edge-.32));
       if((!endWall||(across>0.&&across<1.))&&h>0.&&h<roof){
         float belt=slit(h-.57,.042,.026);
         float trim=slit(h-roof+.12,.032,.04);
         vec3 trainN=endWall?vec3(diagonal.y,0.,-diagonal.x)*sign(du):crossN;
         vec3 enamel=skySurface(vec3(.33,.37,.41),vec3(.055),.33,trainN,-dir);
         if(!endWall){
           float bay=band(u-1.15,2.31);
           float window=slit(bay,.71,.065)*slit(h-1.21,.36,.055);
           float join=band(u,12.55);
           c=enamel*(1.-.69*window)+vec3(.027)*trim+vec3(.17,.038,.016)*belt;
           c+=vec3(.51,.45,.34)*window*(.43+.56*hash(91.+floor(u/2.31)));
           c*=1.-.84*slit(join,.063,.03);
         }else{
           // Brushed end panel, recessed exit door, gasket, glazing,
           // kick plate, paired marker lamps and a narrow roof return.
           float door=slit(edge,.156,.012)*slit(h-.96,.91,.045);
           float seal=slit(edge,.193,.015)*slit(h-.97,.97,.04);
           float pane=slit(edge,.112,.012)*slit(h-1.31,.32,.04);
           float cab=slit(edge-.332,.092,.017)*slit(h-1.31,.29,.05);
           c=(enamel+vec3(.055,.059,.061))*(.68+.32*across)+.068*trim;
           c+=vec3(.18,.034,.012)*belt;
           c*=1.-.94*seal;
           c+=door*vec3(.034,.043,.056)+pane*vec3(.48,.39,.26);
           c+=door*.12*slit(h-.22,.07,.024);
           c*=1.-.91*cab;
           c+=.022*cab*smoothstep(.99,1.6,h);
           vec2 lamp=vec2((edge-.357)*3.,h-.68);
           c+=(du>0.?vec3(1.,.009,.002):vec3(.74,.79,.86))*
              (3.8*exp(-dot(lamp,lamp)*49.)+.34*exp(-dot(lamp,lamp)*7.));
         }
       }
     }
     // The underside extends along the crossing rather than ending
     // on the parapet face. Intersect the lower deck and its joists.
     if(gap>1.74&&dir.y>.001){
       float soffit=(3.97-eye.y-.012*o.x)/(dir.y+.012*r.x);
       vec2 under=o+soffit*r;
       float depth=-49.-under.x-under.y;
       if(soffit>t&&depth<6.5&&depth>0.){
         float beam=slit(band(under.x-3.5,2.22),.09,.03);
         c=skySurface(vec3(.062,.049,.046),vec3(.04),.79,crossN,-dir)*(1.-.58*beam);
         c+=vec3(.004)*slit(band(depth,1.31),.032,.02);
         c+=vec3(.013,.013,.015)*exp(-sq(band(under.x+.94,4.9)*1.21)-sq(depth*.66));
       }
     }
     if(gap>1.74&&band(p.x-3.5,11.1)<.39+.31*exp(-sq((gap-1.74)*2.3)))c=skySurface(vec3(.052,.041,.04),vec3(.04),.8,crossN,-dir);
     vec2 bulb=vec2(band(p.x+.94,4.9),gap-1.72);
     c+=vec3(.73,.74,.79)*(exp(-sq(bulb.x*2.8)-sq(bulb.y*42.))+.054*exp(-dot(bulb,bulb)*2.1));
     c+=vec3(.019,.019,.021)*exp(-sq(bulb.x*1.36)-sq((bulb.y-.37)*2.47))*smoothstep(.015,.18,bulb.y);
   }
 }
 // Low concrete wall behind the elevated road prevents the distant
 // buildings from reaching the asphalt.
 if(height<.058){
   float h=height*114.;
   c=mix(vec3(.003,.003,.004),c,smoothstep(.71,3.4,h));
 }
 // The slip road rises behind the shoulder of the motorway and meets
 // the crossing deck near the far end of the garage.
 t=(-63.-o.y)/r.y;
 p=vec2(o.x+t*r.x,eye.y+t*dir.y);
 float rise=1.17+.235*p.x;
 if(p.x> -3.7&&p.x<21.&&p.y<rise){
   float panel=band(p.x,1.29);
   float cap=rise-p.y;
   c=skySurface(vec3(.083,.071,.066),vec3(.04),.75,endN,-dir)*(.76+.47*hash(floor(p.x*.775)));
   c+=vec3(.0058)*slit(cap-.51,.04,.021)+.005*slit(panel,.018,.028);
   c*=1.-.54*slit(cap-.39,.18,.035);
   vec2 bulb=vec2(max(0.,band(p.x-12.,8.74)-.13),cap-1.88);
   c+=vec3(.68,.69,.82)*(.94*exp(-dot(bulb,bulb)*186.)+.049*exp(-dot(bulb,bulb)*3.));
 }
 // Two suspended panels hang above the traffic on a steel truss.
 t=(-83.-o.y)/r.y;
 p=vec2(o.x+t*r.x,eye.y+t*dir.y);
 float truss=slit(p.y-5.58,.055,.025)+slit(p.y-4.15,.054,.024);
 float posts=slit(abs(p.x)-6.5,.067,.035);
 float panel=slit(abs(p.x)-3.09,2.32,.049)*slit(p.y-4.86,.68,.039);
 float rail=slit(band(p.x,.74),.026,.03);
 float wire=slit(band(p.y,.58),.016,.018);
 float cap=slit(p.y-5.92,.023,.032)*slit(p.x,6.54,.04);
 if(abs(p.x)<6.6&&p.y>4.1&&p.y<6.1){
   vec3 frameMetal=skySurface(vec3(.038),vec3(.074),.58,endN,-dir);
   c=mix(c,.35*frameMetal+vec3(.0025)*wire+vec3(.002)*rail,panel);
   c=mix(c,frameMetal,sat(truss+cap+rail*slit(p.y-5.77,.18,.034)));
 }
 if(p.y<5.9&&p.y>0.&&posts>0.)c=mix(c,skySurface(vec3(.033),vec3(.05),.62,endN,-dir),posts);
 float haze=exp(-sq(height*21.));
 c+=vec3(.012,.011,.013)*haze*(.31+cloud(dir*18.+time*.034))*(1.-.68*panel);
 // Light bounces under the median barrier and into the airborne water
 // along the approaching carriageway.
 c+=vec3(.011,.011,.013)*exp(-sq(height*12.))*smoothstep(.56,.92,-r.y);
 c+=vec3(.009,.009,.012)*sq(cloud(dir*vec3(33.,25.,36.)+.071*time))*smoothstep(0.,.08,height)*(1.-.85*panel);
 return c;
}
// The single through lane is bounded by the outside rail at -12.25
// and the solid stripe at -9.34. Wrap well behind the passing camera.
const float laneOffset=10.795;
float trafficStation(int i){
 return -150.+210.*fract(shotTime/15.+(i==0?.60:i==1?.26:.935));
}
float trafficVisibility(float z){
 return smoothstep(-150.,-102.,z)*(1.-smoothstep(42.,60.,z));
}
vec3 roadside(vec3 ro,vec3 ray,float end,vec3 background){
 vec2 o=lane(ro.xz),v=lane(ray.xz);
 if(v.x>=-.0001)return background;
 float t=(-12.25-o.x)/v.x,z=o.y+t*v.y,y=ro.y+t*ray.y;
 if(t>0.&&t<end&&y<.91&&y>=0.){
   if(y<.16||abs(y-.43)<.068||abs(y-.81)<.09||band(z,1.32)<.069){
   float sweep=0.;
     for(int j=0;j<3;j++){
       float station=trafficStation(j);
       sweep+=trafficVisibility(station)*exp(-sq((z-station)*.051));
     }
     float rail=slit(y-.87,.022,.019)+.56*slit(y-.48,.019,.014);
     vec3 railN=normalize(vec3(freeway.y,.12*rail,-freeway.x));
     vec3 metal=skySurface(vec3(0.),vec3(.31,.32,.34),.48,railN,-ray)+vec3(.089+.91*sweep)*exp(-sq(band(y-.88,.38)*22.));
     metal+=vec3(.58,.57,.54)*rail*(.08+.92*sweep);
     metal*=1.-.58*slit(band(z,1.32),.045,.021);
     return mix(metal+(.119*sweep+.004*smoothstep(8.,63.,t)),background,smoothstep(46.,122.,t));
   }
 }
 t=(-14.6-o.x)/v.x;
 z=o.y+t*v.y;
 y=ro.y+t*ray.y;
 if(t>0.&&t<end&&z< -9.&&y>0.){
   float post=band(z,13.);
   if(post<.068&&y<4.85){
     vec3 steel=skySurface(vec3(.04),vec3(.13),.55,vec3(freeway.y,0.,-freeway.x),-ray);
     return mix(steel,background,smoothstep(36.,92.,t));
   }
   vec2 q=vec2(post,y-4.8);
   background+=vec3(.062,.057,.048)*slit(post,.29,.08)*slit(y-4.86,.028,.016);
   background+=vec3(.54,.49,.39)*(exp(-sq(q.x*5.)-sq(q.y*22.))+.035*exp(-dot(q,q)*2.));
 }
 return background;
}
// Use the same pair of headlamps for the car and its reflection, with an
// elongated response on the rough road. These distant sources subtend less
// than one pixel in the mirrored texture at most camera distances.
vec3 traffic(vec3 eye,vec3 dir,bool wet,float ripple,inout float cover){
 vec2 o=lane(eye.xz),r=lane(dir.xz);
 if(r.x>=0.||o.x< -9.34||(wet&&r.y>=-.05))return vec3(0.);
 vec3 c=vec3(0.);
 for(int i=0;i<3;i++){
   float z=trafficStation(i),visibility=trafficVisibility(z);
   if(visibility<=0.)continue;
   // The near flank runs from the front bumper to the tail lamps.
   // Keep it in view as the car passes across a grazing sightline.
   float side=(-laneOffset+.96-o.x)/r.x;
   float depth=z-(o.y+side*r.y),h=eye.y+side*dir.y;
   if(!wet&&depth>=0.&&depth<4.45&&h>=0.&&h<1.53){
     float cabin=smoothstep(.89,1.9,depth)*(1.-smoothstep(3.37,4.28,depth));
     float roof=.79+.65*cabin;
     float tire=length(vec2(abs(depth-2.21)-1.38,h-.318));
     float wheel=slit(tire,.304,.028);
     float panel=smoothstep(.15,.21,h)*slit(h,roof,.042);
     float glass=smoothstep(.85,.94,h)*(1.-slit(depth-2.52,.044,.026));
     vec3 flank=vec3(.026,.033,.042)*(1.-.87*glass);
     flank+=.061*slit(h-.77,.015,.035)+.036*slit(h-roof,.022,.023);
     flank+=vec3(.42,.076,.008)*slit(depth-.19,.11,.04)*slit(h-.62,.038,.03);
     flank+=vec3(.75,.012,.004)*slit(depth-4.32,.10,.03)*slit(h-.68,.049,.03);
     flank=mix(flank*min(1.,panel),vec3(.003+.054*slit(tire,.185,.02)),wheel);
     cover=max(cover,visibility*max(wheel,min(1.,panel)));
     c+=visibility*flank;
   }
   if(abs(r.y)<.001)continue;
   bool rear=r.y>0.;
   float t=(z-(rear?4.45:0.)-o.y)/r.y;
   if(t<=0.)continue;
   vec2 q=vec2(o.x+t*r.x+laneOffset,eye.y+t*dir.y);
   if(abs(q.x)>4.)continue;
   vec3 prior=c;
   float width=abs(q.x);
   float lampY=rear?.68:.62;
   // The windshield is set back from the front bumper. Close the
   // projected space between the windshield and the near A-pillar.
   if(!wet&&q.y>.76){
     float glassT=t+(rear?.99:1.82)/abs(r.y);
     float gx=abs(o.x+glassT*r.x+laneOffset),gy=eye.y+glassT*dir.y;
     float windshield=slit(gx,.91,.04)*slit(gy-1.1,.316,.03);
     cover=max(cover,visibility*windshield);
     c+=vec3(.009,.012,.017)*windshield;
   }
   if(!wet){
      // The bumper, wheel arches and raked glass sit ahead of the
      // background. Attenuate distant light before adding lamp scatter.
      float shoulder=1.-smoothstep(.72,1.08,width);
      float roof=.85+.06*shoulder;
      float bumper=.13-.16*smoothstep(.63,.79,width);
      float panel=slit(width,.96,.14)*smoothstep(bumper-.04,bumper+.03,q.y)*
                  (1.-smoothstep(roof-.04,roof+.06,q.y));
      float grille=slit(q.y-.41,.16,.04)*slit(width,.49,.035);
      float glass=smoothstep(.78,.92,q.y);
      float gloss=slit(q.y-.91,.022,.044)+slit(q.y-roof+.03,.013,.032);
      float arch=slit(width-.96,.05,.023);
      float post=slit(width-.65,.028,.036)*glass;
      float wheel=slit(width-.84,.145,.06)*slit(q.y-.14,.14,.05);
      float shadow=exp(-sq(width*.79)-sq(q.y*8.));
      cover=max(cover,visibility*max(panel,max(wheel,.7*shadow)));
      vec3 hood=normalize(vec3(freeway.x,.14+.65*glass,freeway.y));
      vec3 body=skySurface(vec3(.10,.12,.14),vec3(.04),.37,hood,-dir)*(.7+.48*glass-.46*grille);
      body+=vec3(.046,.057,.068)*gloss*(.48+.52*shoulder);
      body+=vec3(.024,.028,.034)*slit(q.y-.74,.016,.032)*slit(width,.69,.06);
      body+=vec3(.037,.045,.051)*(arch+post);
      body+=vec3(.018,.019,.024)*slit(q.y-.2,.026,.022);
      c+=body*panel;
   }
   float above=q.y;
   q.x=width-.817;
   q.y-=lampY;
   if(wet){
     q.y=(above+lampY)*.094;
     q.x+=.35*ripple-.009;
     float horizon=smoothstep(.75,1.19,-above+.02);
     float dry=smoothstep(.41,1.44,eye.y);
     horizon*=mix(.16,1.,dry);
     // On the wet shoulder the lamp also lights the raised edge of the
     // divider. A wider sheen trails the core as the drop angle increases.
     float shoulder=exp(-sq((o.x+t*r.x+laneOffset+1.56)*1.59)-sq((above+1.61)*1.49));
     c+=vec3(.39,.38,.35)*shoulder*dry*(i==0?1.:.15);
     c+=vec3(.12,.117,.114)*exp(-sq(width*1.38)-sq((above+1.51)*1.6))*dry;
     c+=vec3(.03,.029,.026)*exp(-sq((width-.21)*1.28)-sq((above+3.22)*.79))*dry;
     float hi=exp(-sq(q.x*5.31)-sq(q.y*1.74));
     float halo=exp(-sq(q.x*3.52)-sq(q.y*1.73));
     c+=vec3(1.,.988,.969)*(2.87*hi+1.47*halo)*horizon*(i==0?1.:.22);
   }else{
     float hi=exp(-sq(q.x*5.1)-sq(q.y*7.2));
     float halo=exp(-sq(q.x*2.41)-sq(q.y*3.67));
     float haze=exp(-sq(q.x*.94)-sq(q.y*1.21));
     vec3 lamp=rear?vec3(.42,.004,.001):vec3(.94,.97,1.);
     c+=lamp*(5.1*hi+.82*halo+.138*haze)*smoothstep(.03,.64,abs(r.y));
     c+=vec3(.116,.112,.109)*exp(-sq((width-1.69)*1.37)-sq((above-.12)*4.4));
     c+=vec3(.106,.118,.137)*exp(-sq(q.x*.72)-sq(q.y*10.4));
   }
   c=mix(prior,c,visibility);
 }
 return c;
}
// Normalized 5-degree samples of the BEGA 50975.6K3 preliminary
// type C IES distribution. Fixtures sit 0.32 m out from the bay wall.
float serviceLight(float across,float down){
 if(down<=0.)return 0.;
 const float cd[19]=float[19](330.8,335.2,336.8,337.2,331.4,238.1,90.7,38.9,34.8,33.5,31.6,25.2,15.4,9.9,6.4,3.9,2.1,.9,.1);
 float angle=min(17.999,atan(across,down)*11.459156);
 int i=int(angle);
 float r2=across*across+down*down;
 return mix(cd[i],cd[i+1],fract(angle))/(337.2*max(.22,r2));
}
vec3 garageColor(vec3 p,vec3 dir){
 float grime=cloud(p*vec3(6.,.7,3.));
 float wear=n(p*vec3(31.,2.,16.));
 vec3 wallN=runoffNormal(p,normalize(apronNormal),1.);
 vec3 wall=skySurface(vec3(.06,.05,.06),vec3(.04),.71,wallN,-dir);
 if(p.y>5.03-.006*p.x){
   float shade=.005+.031*sq(grime)+.007*wear;
   shade+=.016*sq(cloud(p*vec3(.91,.24,.2)));
   shade*=.73+.27*smoothstep(.01,.068,band(p.x,1.58));
   if(p.y>7.01)shade*=.22;
   shade*=.5+.58*sq(sin(p.x*.715));
   shade*=.44+.61*n(vec3(p.x*17.,p.y*10.,4.));
   shade*=.74+.26*smoothstep(.007,.042,band(p.y,.815));
   shade+=.061*exp(-sq(band(p.x+6.2,8.91)*1.35))*(.39+grime)*(.32+.74*wear);
   return vec3(.93,.94,1.)*shade*1.26+wall*(.41+grime);
 }
 float col=band(p.x+7.57,14.4);
 vec2 rel=tube(p);
 float d=length(rel);
 float gain=bayLight(p.x)*(.35+energy);
 vec3 red=vec3(1.,.00018,.00057);
 vec3 c=wall*(.6+grime);
 if(col<.536||p.x< -31.99){
   c+=vec3(.013,.011,.014)*sq(grime);
   c+=vec3(.043,.002,.004)*step(.046,mod(p.x+7.57,14.4));
   c*=.63+.55*grime;
   c*=.55+.48*smoothstep(.01,.051,band(p.y,.779));
 }else{
   c+=vec3(.002,.001,.002)*slit(band(p.x,.22),.006,.015);
   c+=vec3(.063,.002,.004)*exp(-sq((p.y-4.46)*22.))*slit(rel.x,.031,.011);
   vec2 tubePos=vec2(max(0.,band(p.x+3.68,7.2)-.10),p.y-2.89);
   c+=vec3(.51,.45,.43)*exp(-dot(tubePos,tubePos)*3400.);
 }
 // The recessed channel stays dark under the lamp. Its lower lip
 // exposes the white filament 8 mm below the axis of the diffuser.
 float dirt=.71+.41*wear+.21*grime;
 c*=smoothstep(.108,.38,d);
 // The glass at the front of each channel sits slightly proud of
 // the dark outer recess. Account for parallax at glancing angles.
 float wing=1.-smoothstep(-23.,-21.,p.x);
 float bend=clamp((p.x+10.)*.07,-1.,1.);
 vec3 emitter=p+dir*(-.038*(bend+wing))/min(-.01,dot(dir,apronNormal));
 // At the long end of the channel a visor obscures the leading edge
 // of the tube below the lip. The upper wall occludes it from above.
 float lower=smoothstep(.048,.083,dir.y);
 float upper=smoothstep(.077,.104,dir.y);
 float yawEnd=1.-smoothstep(-17.,-14.,p.x);
 emitter.x+=.035*bend-.0029+(.077+.095*lower+.034*upper)*wing+.126*upper;
 emitter.x+=yawEnd*(.028-.222*lower+.153*upper);
 emitter.y+=.00141-.00118*bend+(.00046-.00069*upper)*yawEnd-.0027*wing;
 float edge=tube(emitter).x;
 float radius=length(vec2(max(0.,edge-.0144-.00555*yawEnd-.0281*wing-.0441*lower),emitter.y-railHeight+.00497*emitter.x+.0079));
 float glowRadius=length(vec2(edge,emitter.y-railHeight+.00497*emitter.x));
 float shoulder=exp(-sq(glowRadius*2.976));
 float centerGlow=exp(-sq(glowRadius*8.245));
 c+=gain*red*dirt*(.024*exp(-d*.7)+.165*shoulder+.988*centerGlow);
 c+=gain*vec3(3.16,.882,.873)*(1.-smoothstep(.00723,.0404,radius));
 float down=2.89-p.y;
 float station=band(p.x+3.68,7.2)*1.111;
 float cone=serviceLight(length(vec2(station,.32)),down);
 c+=vec3(.096,.088,.078)*cone*.32/max(.32,length(vec3(station,.32,down)))*(.64+.52*grime);
 // Capillary staining, drip lines and the wet toe of the concrete.
 float stain=n(vec3(p.x*29.,p.y*1.7,7.));
 float tide=1.-smoothstep(.13,.38,p.y-.17*stain-.1*wear);
 c*=1.-tide*(.18+.28*amount+.37*stain);
 c+=vec3(.014,.009,.007)*tide*wear*grime;
 c+=vec3(.025,.004,.006)*gain*exp(-sq((p.y-.77)*.79))*sq(grime);
 return c;
}
`

const road=rainSurface+runoffGLSL+filmGLSL+`
// Invert the display curve used by the shared RGBA8 mirror before modulating
// by the water layer. Solve the positive branch of the quadratic in film().
vec3 unfilm(vec3 rgb){
 vec3 q=pow(rgb,vec3(1./.476));
 vec3 a=2.51-2.43*q,b=.03-.59*q;
 return (sqrt(b*b+.56*a*q)-b)/max(vec3(.0001),2.*a);
}
// Broaden the thin reflected emitters along the grazing axis. This lobe
// supplements a sub-pixel emitter even when a half-size mirror misses it.
vec3 wetLamps(vec3 eyePos,vec3 dir,float grain,vec2 facets){
 vec3 r=vec3(0.);
 vec3 view=normalize(worldToCar(eyePos));
 vec2 along=normalize(dir.xz+vec2(.000001)),across=vec2(along.y,-along.x);
 // Integrate short sections of each guide in the mirrored view.
 // Surface slope broadens the image along the direction of drainage.
 for(int i=0;i<4;i++){
   float side=i%2==0?-1.:1.;
   bool front=i<2;
   float facing=smoothstep(-.04,.38,front?view.z+.24*view.x*side:-view.z);
   if(facing==0.)continue;
   float light=0.;
   for(int j=0;j<6;j++){
     float u=(float(j)+.5)/6.;
     vec3 q=carToWorld(front?headGuide(side,u):tailGuide(side,u));
     q.y=-q.y;
     vec3 delta=q-eyePos;
     float depth=dot(delta.xz,along);
     if(depth<=0.)continue;
     float lateral=dot(delta.xz,across)+facets.x*.024;
     float height=delta.y-depth*dir.y/max(.001,length(dir.xz))+facets.y*.16;
     float width=.054+.004*depth;
     light+=exp(-sq(lateral/width)-sq(height/(.17+.036*depth)))*.06/width;
   }
   r+=light*grain*facing*(front?vec3(.68,.84,1.)*(.14+.61*lamp):vec3(1.,.008,.027)*(.19+.62*brake));
 }
 return r;
}
vec3 wetNeon(vec3 pos,vec3 dir,float fleck,float variation){
 float t=toFacade(pos,dir);
 if(t<0.)return vec3(0.);
 vec3 p=pos+t*dir;
 if(p.x< -32.8||p.x>25.)return vec3(0.);
 // Broken pools extend toward the eye along the axis of the specular
 // lobe. Keep the gaps between adjacent fixtures visible in the water.
 p.y=-p.y+variation*.16;
 p.x+=fleck*.18;
 // A small cross-slope in the water sends the reflection toward the
 // inside of the apron, most visibly in the far row of lamps.
 p.x+=.44*(1.-smoothstep(-6.76,-3.85,p.x));
 float floorLight=smoothstep(.72,1.84,pos.y);
 float narrow=1.-smoothstep(.46,.65,pos.y);
 float middle=1.-max(narrow,floorLight);
 p.x+=-.073*narrow-.476*middle+.038*floorLight;
 p.y+=.108*narrow-.038*middle-.666*floorLight;
 vec2 tubeDistance=tube(p);
 // The wet asphalt is brushed along the lane. A high eye sees the wider
 // longitudinal lobe, while a low eye catches the nearer narrow strips.
 float centerHeight=3.56+.394*floorLight-.228*narrow;
 float width=(.86+.28*floorLight)*exp(.315-.042*narrow+.312*floorLight);
 float lum=exp(-sq((p.y-centerHeight)/width));
 float depth=1.-smoothstep(3.468,5.088,p.y+fleck*.854-.24*floorLight);
 float edge=exp(-sq((.047+tubeDistance.x)*(10.72-.28*narrow+2.35*middle)));
 // Two breaks in the lower housing become visible at shallow angles
 // when the water catches the light below the primary tube.
 float crack=slit(p.x+3.387,.365,.16)+slit(p.x+4.81,.23,.32);
 float shift=1.-smoothstep(-5.26,-4.41,p.x);
 edge*=1.-narrow*clamp(crack+shift,0.,1.)*.99;
 edge+=narrow*(.255*slit(p.x+2.74,.084,.138)+1.946*slit(p.x+2.14,.188,.204));
 edge*=1.-.63*narrow*slit(p.x+1.66,.105,.11);
 float front=smoothstep(-23.,-4.,p.x);
 float gain=bayLight(p.x)*(.35+energy);
 float near=.251+.039*front+.836*smoothstep(-7.8,-6.93,p.x);
 gain*=exp(.33-.342*narrow-1.031*floorLight);
 near*=mix(1.,1.49,narrow);
 float far=1.17+.61*front;
 float spill=.151*exp(-tubeDistance.y*.93-.291+.375*narrow+1.325*floorLight);
 vec3 tint=mix(vec3(1.,.064,.105),vec3(1.,.019,.024),narrow);
 tint.gb*=.91*narrow+1.072*middle+.372*floorLight;
 return tint*(edge*lum+spill)*gain*mix(near,far,floorLight)*depth;
}
vec3 wetBridge(vec3 pos,vec3 dir,float grain){
 // Distant service lights have little parallax. The lamp under the flyover
 // is visible in the water even when the bridge passes above the view.
 vec2 view=normalize(-dir.xz+vec2(.0001));
 float azimuth=atan(view.x,view.y);
 float d=azimuth-.783;
 float streak=exp(-sq(d*92.))+.098*exp(-sq(d*34.));
 float height=dir.y/max(.0001,length(dir.xz));
 float first=exp(-sq((height+.147)*11.));
 float second=exp(-sq((height+.304)*11.));
 float back=exp(-sq((height+.063)*24.));
 float signal=exp(-sq((azimuth-.821)*147.))+.31*exp(-sq((azimuth-.869)*191.));
 float marker=exp(-sq((azimuth-.782)*115.))+exp(-sq((azimuth-.819)*248.));
 float high=smoothstep(.6,1.28,pos.y);
 vec3 c=vec3(.91,.922,1.)*streak*mix(.017*first,.19*(first+.37*second),high);
 c+=vec3(.22,.006,.019)*(signal*back+.33*marker*first);
 return c*grain*(1.-.88*smoothstep(.82,1.21,pos.y));
}
float paintLines(vec2 local){
 float s=local.x,z=local.y;
 float aa=clamp(fwidth(s),.01,.125);
 float mainLine=slit(s-5.55,.048,aa)+slit(s+9.34,.033,aa);
 float dashed=slit(s-8.14,.051,aa)*slit(band(z,5.2),1.2,.018);
 float divider=max(s+9.34,0.);
 float laneMark=slit(s-.06,.047,.018)*slit(band(z,4.8),1.42,.015);
 float taper=z+6.8+divider*1.8;
 float hatch=slit(band(z+s*.56,1.61),.036,clamp(fwidth(z+s*.56),.02,.262));
 if(z< -6.8&&s> -9.34&&s<.06&&taper<0.&&z> -23.7)mainLine+=hatch;
 mainLine+=slit(taper,.106,.02)*step(-9.34,s)*step(s,.06);
 if(z< -23.57)mainLine+=laneMark;
 return sat(slit(s+9.34,.052,aa)+sat(mainLine+dashed)*(1.-smoothstep(-5.7,-3.8,z))*smoothstep(-50.,-24.,z));
}
vec3 roadColor(sampler2D wet,vec3 p,vec3 eyePos,vec3 dir,vec2 uv){
 float range=length(p-eyePos);
 float rim=1.-sat(-dir.y);
 // The apron starts damp. Live runoff fills the hollows and widens
 // the specular footprint between exposed patches of aggregate.
 float damp=clamp(cloud(p*vec3(2.65,1.,2.15))+.24*(amount-.65),0.,1.);
 // Very fine relief breaks the reflection into irregular horizontal facets.
 // Both the illumination and the perturbed mirror use this same field.
 vec3 detail=p*vec3(89.,1.,121.);
 float grit=n(detail)-.5;
 float grain=n(p*vec3(147.,2.,153.))-.5;
 float ripple=n(p*vec3(14.,1.,33.))-.5;
 vec2 roadUV=lane(p.xz);
 float spreadBand=n(vec3(roadUV*vec2(6.5,74.),13.))-.5;
 float wetSpot=n(vec3(roadUV*vec2(3.2,19.),5.))-.5;
 float roughness=(.4*grit+.37*grain+.32*ripple+.87*spreadBand);
 float rough=smoothstep(.53,1.15,eyePos.y);
 float micro=clamp(.74+(2.78-rough*1.49)*roughness+(2.34-rough*1.11)*wetSpot,.003,2.6);
 float gritLight=clamp(1.+1.72*grain+1.44*grit+.47*ripple,.029,2.45);
 gritLight=mix(1.08,gritLight,.26+.67*rough);
 micro*=gritLight;
 vec2 bump=vec2(.0045*(grit+ripple*.43),.0186*roughness+.024*(damp-.5));
 // The pressure trace stays fixed on the apron. The raised edge loses
 // its extra gloss as runoff fills the contact patch behind the tires.
 vec2 returnFilm=vec2(1.,0.);
 vec2 contactField=range<23.?tireField(p.xz):vec2(0.);
 if(directed==1&&amount>0.&&range<19.){
   returnFilm=tireSurface(contactField,shotTime,amount,grain);
   returnFilm=mix(returnFilm,vec2(1.,0.),smoothstep(10.,19.,range));
   bump+=returnFilm.y*vec2(.006*grit,.024*(grain+.55*ripple));
   micro*=returnFilm.x;
 }
 float a=max(.01,-dir.y);
 float gloss=smoothstep(0.,.6,rim);
 float spread=.006+min(.032,.28*a);
 vec3 wave=vec3(0.);
 float beam=0.;
 if(amount>0.){
   wave=rainWave(p,range)*smoothstep(.21,.59,damp);
   beam=inBeam(p)*lamp;
   vec2 side=normalize(vec2(dir.z,-dir.x)+vec2(.00001));
   bump+=vec2(.035*dot(wave.xy,side),.12*dot(wave.xy,dir.xz));
   micro*=max(.14,1.+3.2*dot(wave.xy,dir.xz));
 }
 vec2 ref=uv+bump*(.55+gloss*.61);
 vec2 delta=vec2(.00073,spread*(.71+.58*grit));
 // The half-resolution planar pass carries opacity in alpha. Intersect
 // each specular sample against the actual reflected car and its wake.
 vec4 centerTap=texture(wet,ref);
 vec4 positiveTap=texture(wet,ref+delta);
 vec4 negativeTap=texture(wet,ref-delta);
 vec3 reflected=unfilm(centerTap.rgb)*.46;
 reflected+=.27*(unfilm(positiveTap.rgb)+unfilm(negativeTap.rgb));
 float shadowRay=.46*centerTap.a+.27*(positiveTap.a+negativeTap.a);
 // At grazing incidence the apron also sees the red strip light reflected
 // by the curved flank, especially along the open leading face. Recede
 // into the shadow of the sill as more of the length faces the viewer.
 vec2 view=normalize(worldToAxle(eyePos).xz+vec2(1e-5));
 float flank=smoothstep(.39,.54,abs(view.x));
 float forward=smoothstep(.06,.82,view.y);
 float broadside=smoothstep(.77,.96,abs(view.x));
 float leading=forward*(1.-flank)*(1.-smoothstep(.48,.73,eyePos.y));
 float extent=texture(wet,ref+vec2(0.,2.55*delta.y)).a;
 float blocked=mix(shadowRay,max(shadowRay,extent),broadside);
 float transmission=mix(1.-blocked,1.,leading);
 float axial=1.-smoothstep(.18,.42,abs(view.x));
 // The fine, wet film has a broad secondary bounce from the paint.
 transmission+=blocked*(1.-leading)*(.013+.025*roughness);
 vec3 local=worldToAxle(p);
 // The long undertray blocks most of the sky. Soften its shadow around
 // the ends, then resolve the four narrower contact patches separately.
 vec2 end=abs(local.xz-vec2(0.,.13))-vec2(.81,2.08);
 float tray=length(max(end,vec2(0.)) * vec2(1.,.75))+min(max(end.x,end.y),0.)-.283;
 float contact=smoothstep(-.02,.38,tray);
 float shadow=smoothstep(-.14,1.3,max(0.,tray));
 vec2 offset=local.xz-(2.*step(vec2(0.),local.xz)-1.)*vec2(local.z>0.?wheelStation.x:rearHalfTrack,wheelStation.y);
 if(local.z>0.)offset=turn(local.x>0.?wheelSteer.x:wheelSteer.y)*offset;
 float tire=length(offset*vec2(1.,.61));
 float mask=mix(.008,1.,contact)*(.11+.89*shadow)*smoothstep(.085,.326,tire);
 float coat=envBRDF(vec3(.02037),.39-.23*amount,sat(-dir.y)).r*(.24+.76*damp);
 // The planar pass supplies local occluders. Only open rays see the HDR sky.
 vec3 roadN=normalize(vec3(bump.x,1.,bump.y));
 vec3 c=vec3(.024,.021,.022)*skyIrradiance(roadN)*(.23+damp+.46*grit);
 c+=coat*(1.-sat(shadowRay))*skyRadiance(reflect(dir,roadN),clamp(.48-.29*damp+.12*grain,.17,.64));
 float surface=cloud(p*vec3(1.99,1.,3.54));
 float pool=clamp(.44+2.21*(damp-.37)+1.96*(surface-.51)+.62*wetSpot,.025,1.);
 {
   vec3 scatter=vec3(.64,.8,1.)*(.14*beam+.29*wave.z*(.52+2.8*beam));
   c+=scatter*pool*(.24+.76*micro);
 }
 c+=reflected*coat*micro*mix(.21,.72,pool);
 float fleck=clamp(micro+.59*grain-.018,0.,2.8);
 float raised=1.-smoothstep(.53,1.07,eyePos.y);
 // Rainwater breaks up each lamp reflection into bright glints and
 // darker patches of exposed aggregate. Sample both scales in metres.
 float pebble=n(vec3(p.xz*vec2(59.,41.),28.))-.5;
 float rivulet=n(vec3(roadUV*vec2(21.,33.),3.))-.5;
 vec2 facets=vec2(1.16*pebble+.81*grit+.52*wetSpot,1.05*rivulet+.76*grain-.41*pebble);
 // Capillary waves following the cross slope disturb the image
 // of a low source even after the car has come to a stop.
 float shortWave=n(vec3(roadUV*vec2(8.,45.5),1.524*time+2.322))-.5;
 // Brushed aggregate runs diagonally across the apron. Its narrow
 // channels add small, fixed highlights underneath the moving water.
 vec2 brush=vec2(dot(p.xz,vec2(.707,-.707)),dot(p.xz,vec2(.707,.707)));
 float channel=n(vec3(brush*vec2(245.,19.),21.))-.5;
 vec2 lampFacets=facets+(vec2(1.94,.673)*shortWave-vec2(.058,.29)*spreadBand+vec2(-.825,1.303)*channel)*raised*(1.-flank);
 // Broad rail lights average the channels and respond to the second wave.
 float capillary=n(vec3(roadUV*vec2(8.,45.5),1.63*time-.67))-.5;
 facets+=(vec2(.401,.339)*capillary-vec2(.058,.29)*spreadBand)*raised*(1.-flank);
 c+=wetLamps(eyePos,dir,mix(micro,fleck,.68*raised),lampFacets)*(.37+.72*pool);
 // A row of tubes illuminates many facets at once, so it has a
 // steadier return than a single vehicle lamp. Keep live rain breakup.
 float liquid=(.64+.32*grain+.67*wetSpot)*(.42+.9*amount);
 // Water between aggregate grains forms distinct streaks along the
 // direction of the lane. Keep the breakup fixed to the wet surface.
 float bands=clamp(.82+2.51*spreadBand+3.29*grain+1.43*grit+.83*ripple,0.,2.16);
 liquid*=mix(1.,bands,.472+.318*leading+.20*rough)*1.21;
 // Grazing streaks split around individual drops and the shallow
 // depressions between the worn tracks. A head-on view sees fewer
 // outboard facets lit beyond the bumper.
 float grains=clamp(1.13+1.46*facets.x+.92*facets.y,.02,2.3);
 liquid*=mix(1.,grains,leading)*(1.-.69*axial*leading);
 liquid*=1.-.60*flank*forward*(1.-smoothstep(.56,.71,eyePos.y));
 liquid*=max(.14,1.+3.2*dot(wave.xy,dir.xz));
 float filmGrain=sat(.47+1.23*rivulet+.79*grit+.51*pebble);
 liquid*=exp((.728*leading+.226*rough)*(filmGrain-.5));
 // Ripple crests collect the transmitted red light in slivers that
 // follow the brush direction even where the polished aggregate is dark.
 float streaked=smoothstep(.22,.48,view.x)*raised*forward*leading;
 float rippling=clamp(.81+4.15*spreadBand+.42*pebble+1.48*wetSpot,.001,2.53);
 liquid*=mix(1.,rippling,streaked*.09);
 liquid*=mix(1.,.43+2.67*filmGrain,rough*forward*.24);
 // At shallow angles the film reflects more of the overhead tubes.
 // Leave the broad, broken return from bare aggregate underneath.
 float waterF=.02037+.97963*pow(1.-sat(abs(dir.y)),5.);
 liquid*=mix(1.,.66+.68*waterF,sat(.28+pool));
 c+=wetNeon(eyePos,dir,roughness,wetSpot)*liquid*transmission*returnFilm.x;
 // Rough facets collect the broad reflection of the painted sill.
 // Intersect a ray with its plane, then fade at the wheel openings.
 vec3 viewRay=transpose(axleBasis())*dir;
 vec3 eye=worldToAxle(eyePos);
 float sideHit=(abs(eye.x)-1.1)/max(.001,abs(viewRay.x));
 float sillZ=eye.z+sideHit*viewRay.z;
 float sillY=-eye.y-sideHit*dir.y;
 float sill=exp(-sq(sillZ/1.22)-sq((sillY-.48)/.43));
 c+=vec3(.024,.0012,.0018)*sill*blocked*broadside*mix(.72,1.11,sat(micro));
 // Two rounded returns on the lower edge of the intake. Their
 // reflected red light is visible only between the tire openings.
 float leadLobe=exp(-sq((sillZ-1.09)/.194)-sq((sillY-.114)/.18));
 float trailingLobe=exp(-sq((sillZ+.68)/.219)-sq((sillY-.196)/.199));
 float redLip=streaked*(.301*leadLobe+.051*trailingLobe);
 c+=vec3(1.,.009,.023)*redLip*micro*rippling;
 // The lower edge of the nose appears as narrow glints alongside
 // the longer white running lights.
 float frontHit=(eye.z-2.64)/max(.001,-viewRay.z);
 float frontX=eye.x+frontHit*viewRay.x;
 float frontY=-eye.y-frontHit*dir.y;
 float noseLip=exp(-sq((frontY-.236)/.125)-sq(frontX/.352));
 float flutes=slit(band(frontX,.147),.013,.041);
 float rippled=smoothstep(-.17,.17,spreadBand*.57+wetSpot*.51+grit*.15);
 float leadingEdge=exp(-sq((abs(frontX)-.27)/.066)-sq((frontY-.277)/.112));
 float lipScatter=noseLip*(.038+.134*flutes)+.062*leadingEdge;
 c+=vec3(1.,.007,.012)*lipScatter*raised*forward*rippled*micro;
 // The damp film below the low-lying wake scatters a softer return
 // around the reflected tail streak. Mirror opacity excludes the body.
 vec3 scatterRGB=centerTap.rgb*.46+.27*(positiveTap.rgb+negativeTap.rgb);
 float red=max(0.,scatterRGB.r-max(scatterRGB.g,scatterRGB.b));
 float wake=smoothstep(.016,.129,shadowRay)*(1.-smoothstep(.37,.87,shadowRay));
 float lowLight=1.-smoothstep(.57,1.,eyePos.y);
 c+=vec3(.43,.004,.009)*sq(red)*wake*lowLight*(.78+.33*pool+.3*rivulet);
 // Shallow rain ripples return the brightest parts of the reflected
 // trail over a wider range of angles than the smooth water between
 // them. The opaque car in the mirror remains a light blocker.
 float lateral=smoothstep(.033,.069,a)*(1.-smoothstep(.132,.208,a));
 float skim=lowLight*forward*axial*lateral;
 if(skim>.001){
   vec2 haloStep=vec2(.006*roughness,.049+.021*rivulet);
   vec4 close=texture(wet,ref-haloStep);
   vec4 mid=texture(wet,ref-haloStep*2.);
   vec4 far=texture(wet,ref-haloStep*3.);
   vec3 mixLight=.43*close.rgb+.34*mid.rgb+.23*far.rgb;
   float glow=max(0.,mixLight.r-max(mixLight.g,mixLight.b));
   float coverage=1.-smoothstep(.72,.98,.43*close.a+.34*mid.a+.23*far.a);
   float softness=clamp(.9+1.55*spreadBand+.86*ripple+.95*grain,.03,2.);
   c+=vec3(.69,.008,.014)*skim*coverage*softness*glow*glow;
 }
 // Brake light scattered down either side of the wet body reaches
 // the floor at a low angle. The rear tire and tray bound its footprint.
 float sideWash=exp(-sq((abs(local.x)-1.94)/1.14)-sq((local.z+.16)/3.1));
 float brakeWash=sideWash*axial*lowLight*brake;
 float sparkle=clamp(.77+1.87*spreadBand+1.36*grain+1.77*ripple,.013,2.9);
 c+=vec3(.425,.043,.069)*brakeWash*mix(sparkle,1.,.13)*(1.-smoothstep(.016,.24,c.r))*returnFilm.x;
 c+=wetBridge(eyePos,dir,micro);
 // The elevated service light is above the view. The reflected ray
 // intersects its station at a different height on each road facet.
 vec2 station=vec2(4.8,-25.);
 vec2 toLight=station-roadUV;
 vec2 incoming=normalize(lane(dir.xz));
 float along=dot(toLight,incoming);
 float across=dot(toLight,vec2(-incoming.y,incoming.x));
 float heightError=along*(-dir.y/max(.001,length(dir.xz)))-7.5;
 float scatter=exp(-sq(across*1.74)-sq(heightError*.52));
 float specular=exp(-sq(across*2.98)-sq(heightError*.99));
 float visible=1.-shadowRay;
 float response=clamp(.77+1.41*spreadBand+1.64*grain+1.21*ripple+1.7*pebble,.003,2.8);
 c+=vec3(.97,.98,1.)*(.122*scatter+.234*specular)*response*
    smoothstep(10.,22.,along)*(.28+.72*visible);
 float cover=0.;
 // The wet lane breaks into isolated glints at steeper incidence.
 float falloff=1.-smoothstep(.105,.177,-dir.y);
 float laneWet=smoothstep(1.,6.,range)*smoothstep(9.27,9.43,-roadUV.x);
 c+=traffic(eyePos,dir,true,roughness,cover)*mix(.16,.68,micro)*falloff*laneWet;
 // Traffic scours the lane markings down to the underlying aggregate.
 float paintLoss=smoothstep(.16,.43,.68*grit+.41*grain+.57*wetSpot);
 float stripe=paintLines(roadUV)*(.94+.72*grit)*(1.-.88*paintLoss)*smoothstep(.019,.042,-dir.y);
 if(stripe>0.)c+=stripe*(vec3(.029,.026,.021)+skySurface(vec3(.56,.51,.43),vec3(.04),.54,roadN,-dir));
 // Old oil patches pool in hollows. Thin edges split the reflected
 // light into muted interference colors, broken by wet aggregate.
 float nearRoad=(1.-smoothstep(6.,21.,range))*smoothstep(.036,.22,-dir.y);
 if(nearRoad>0.){
   vec2 warp=roadUV+vec2(ripple,wetSpot)*.053;
   float stain=n(vec3(warp*vec2(1.51,1.04),28.));
   float islands=n(vec3(warp*vec2(4.4,3.2),32.));
   float thickness=.64*stain+.36*islands+.08*grit;
   float slick=smoothstep(.666,.74,thickness)*nearRoad;
   vec3 hues=.5+.5*cos(vec3(0.,2.1,4.2)+thickness*47.+dir.y*5.);
   c*=1.-slick*(.37-.32*hues);
   c+=slick*(.001+.006*hues)*(.55+damp);
   // Jagged, discontinuous cracks with a wet edge catching the light.
   float fissure=abs(n(vec3(warp*.81,9.))-.5+.019*grain);
   float breaks=smoothstep(.45,.77,islands+.09*grit)*nearRoad;
   c*=1.-.63*breaks*(1.-smoothstep(.002,.014,fissure));
   c+=vec3(.009,.007,.006)*breaks*exp(-sq((fissure-.015)*143.));
 }
 // Low fog and its reflection are strongest against the lights in the
 // distance. Projected rails retain their thickness where they meet it.
 float barrier=slit(roadUV.x+12.21,.14,.053)*smoothstep(3.9,6.,-roadUV.y);
 c+=barrier*vec3(.068,.063,.068);
 float wallGap=(dot(p,apronNormal)-apronOffset)*.9003;
 if(wallGap>0.&&wallGap<4.&&p.x> -31.99&&p.x<26.){
   float radius=length(vec2(1.111*band(p.x+3.68,7.2),wallGap-.32));
   c+=vec3(.23,.21,.19)*serviceLight(radius,2.89)*(.53+.47*damp);
   c*=mix(.19,1.,smoothstep(.123,.34,wallGap));
 }
 c*=mix(.012,1.,mask);
 // Low-lying vapor softens the horizon, leaving the near asphalt dark.
 float haze=smoothstep(19.,105.,range);
 c+=vec3(.006,.006,.007)*haze;
 // Diffuse light in vapor just above the pavement. Let the rubber tracks
 // break its reflection in the water during the overhead view.
 float air=smoothstep(2.16,7.,range)*smoothstep(.73,2.06,eyePos.y);
 // The broad lobe is reflected from damp pavement. Attenuate it under
 // the chassis too, or it paints a milky edge right across the tires.
 float bodyLight=smoothstep(-.096,.824,tray);
 float wheelLight=smoothstep(.122,.518,tire);
 float ambient=mix(.004,1.,bodyLight*wheelLight);
 c+=vec3(.028,.019,.021)*air*(.78+.41*damp)*ambient;
 // Older, water-filled circular ruts in the drift apron. These are a
 // permanent road detail beneath the fresh four moving contact ribbons.
 float grooves=driftGrooves(p.xz,.013*grit+.026*wetSpot);
 // Grazing reflections straddle the shallow grooves. Higher viewing
 // angles resolve the gaps in the water along the old tire paths.
 grooves*=.018+.94*smoothstep(.78,1.26,eyePos.y)*smoothstep(.061,.168,-dir.y);
 // The innermost groove catches the direct beam and cuts a thinner
 // dark line through its reflection at intermediate angles.
 float crease=slit(length(p.xz-vec2(-2.522,.735))-3.687,.0402,.035);
 float cut=smoothstep(.085,.136,a)*smoothstep(.53,.813,eyePos.y)*(1.-smoothstep(.85,1.19,eyePos.y));
 grooves=max(grooves,crease*cut*1.03);
 float shadowCut=smoothstep(.068,.32,c.r);
 float rutStrength=1.-.716*smoothstep(.02,.32,c.r-c.g)*smoothstep(1.55,2.15,eyePos.y);
 c*=1.-grooves*rutStrength*clamp((.32+.21*ripple+.87*shadowCut)*(.67+.63*damp),.085,.89);
 // Scattered light in the low layer is in front of both the older ruts
 // and the contact shadows. Only the road receives the reflected lobe.
 // The wetter the aggregate, the more the surrounding red and
 // white sources fill the cracks when viewed above the grazing band.
 float overhead=smoothstep(.091,.197,a)*smoothstep(1.62,2.22,eyePos.y);
 c+=vec3(.008,.0061,.0073)*overhead*(.90+.2*surface)*ambient;
 c+=vec3(.010,.0064,.0078)*air*(.079+.921*sqrt(ambient));
 // Runoff from the unsealed shoulder fans across the drift circle.
 // Wheel pressure removes the surface film all the way to the reflective
 // asphalt. The same swept area cuts the raised seams and their shadows.
 if(range<23.&&wallGap>.2){
   vec2 bed=p.xz;
   vec4 flow=runoff(bed);
   float bank=flow.x,wash=flow.y,drag=flow.z,track=flow.w;
   float sediment=siltGrain(bed);
   vec3 soilPoint=vec3(dot(bed,vec2(15.,9.)),dot(bed,vec2(-9.,15.)),51.)+vec3(1.35*(sediment-.5),1.6*(bank-.5),dot(bed,vec2(9.,-12.)));
   float chunks=mix(n(soilPoint),n(soilPoint.yzx*2.37+4.),.32);
   float deposit=.68*wash+.37*drag+.24*bank+.34*sediment+.31*chunks+.12*grit;
   float clay=smoothstep(.76,1.09,deposit);
   float clods=smoothstep(.62,.83,chunks+.28*grain)*smoothstep(.56,.90,deposit);
   float cut=max(grooves,.78*drag*slit(track,.125,.05));
   float wipe=contactField.r;
   float soil=.73*max(clay,clods)*(1.-.47*cut)*(1.-smoothstep(13.,23.,range));
   // A narrow damp edge follows the pressure falloff at each shoulder.
   float rim=4.*wipe*(1.-wipe);
   soil*=1.-wipe;
   // Keep thin silt in the gaps. The instanced clay above it casts
   // contact shadows and breaks the silhouette at grazing angles.
   float mineral=n(soilPoint.zxy*4.67)-.5;
   float light=ambient*(.081+.19*mineral+.34*grain+.19*grit+.24*chunks+.11*clods);
   vec3 silt=siltColor(sediment)*(1.+.34*rim);
   if(soil>.001){
     vec3 bankN=normalize(roadN+vec3(.18*grain,0.,.24*grit));
     vec3 mud=skySurface(silt,vec3(.026),.55,bankN,-dir);
     vec3 layer=silt*max(.018*ambient,light)*(.94-.32*amount)+mud*ambient;
     c=mix(c,c*(.055+.21*amount-.05*clods)+layer,soil);
   }
 }
 // Sparse gravel beside the drainage joint. Intersect the upper cap
 // of each stone and shade its footprint in road coordinates.
 if(range<14.&&wallGap>.18&&wallGap<2.2){
   vec2 cell=floor(p.xz*4.);
   float id=dot(cell,vec2(1.,311.))+50000.;
   vec2 centerPos=(cell+.23+.54*vec2(hash(id+13.),hash(id+39.)))*.25;
   float size=.006+.015*hash(id+7.);
   vec2 offset=p.xz-centerPos;
   float coverage=1.-smoothstep(7.,14.,range);
   if(hash(id)<.26&&-dir.y>.18){
     vec3 v=vec3(offset.x,-.28*size,offset.y);
     float b=dot(v,dir),disc=b*b-dot(v,v)+size*size;
     c*=1.-.51*coverage*exp(-dot(offset,offset)/sq(size*1.32));
     if(disc>0.&&b+sqrt(disc)>0.){
       vec3 normal=(v-dir*(b+sqrt(disc)))/size;
       vec3 stone=skySurface(vec3(.19,.16,.14),vec3(.04),.58,normal,-dir);
       c=mix(c,stone,coverage);
     }
   }
 }
 return c;
}
`

const backdrop=part=>motionGLSL+fixtures+location+road+`
uniform sampler2D reflection;
${part?'uniform vec2 tileOrigin;':''}
${part==='street'?'uniform highp sampler2D tarmac;':''}
out vec4 pixel;
void main(){
 if(pass==5||pass==6){pixel=vec4(0.,0.,0.,1.);return;}
 vec2 uv=${part==='road'?'(gl_FragCoord.xy+tileOrigin)':'gl_FragCoord.xy'}/resolution;
 vec3 dir=basis()*normalize(vec3((uv-center())*frame(),-lens()));
 if(mirrored==1)dir.y=-dir.y;
 vec3 ro=camera();
 float ground=dir.y<-.00001&&mirrored==0?-ro.y/dir.y:1e6;
 float wall=toFacade(ro,dir);
 vec3 p=ro+dir*wall;
 bool faced=wall>0.&&wall<ground&&p.x> -32.85&&p.x<26.&&p.y<12.6;
 if(${part==='road'?'pass==1':'before()'}||pass==4){
   pixel=vec4(film(vec3(ground<1e5&&!faced?.015:.027)),1.);return;
 }
 ${part==='road'?`
 if(faced||ground>=1e5)discard;
 pixel=vec4(roadColor(reflection,ro+dir*ground,ro,dir,uv),1.);
}`:`
 vec3 color;
 if(faced){
   ${part==='street'?'discard;':'color=garageColor(p,dir);'}
 }else{
   ${part==='garage'?'discard;':`bool onRoad=ground<1e5;
   if(onRoad)color=${part==='street'?'texelFetch(tarmac,ivec2(gl_FragCoord.xy-tileOrigin),0).rgb':'roadColor(reflection,ro+dir*ground,ro,dir,uv)'};
   if(!onRoad||ground>31.){
     vec3 street=streetView(ro,dir,city(ro,dir));
     color=onRoad?mix(color,street,smoothstep(64.,215.,ground)):street;
   }`}
 }${part==='garage'?'faced=true;':part==='street'?'faced=false;':''}
 // Extruded wheel stop with a 12 mm roundover joining the horizontal
 // ledge and vertical face. Solve both planes and the circular bevel.
 float toward=-dot(dir,apronNormal)*.9003;
 float gap=(dot(ro,apronNormal)-apronOffset)*.9003;
 if(toward>.001&&gap>.14&&mirrored==0){
   float face=(gap-.14)/toward;
   float top=dir.y<-.0001?(ro.y-.115)/(-dir.y):1e6;
   float t=face;
   vec3 normal=normalize(apronNormal);
   if(ro.y+face*dir.y>.103){
     t=top;
     normal=vec3(0.,1.,0.);
     if(gap-top*toward>.128){
       vec2 o=vec2(gap-.128,ro.y-.103),v=vec2(-toward,dir.y);
       float h=dot(o,v),a=dot(v,v);
       float det=a*.012*.012-sq(o.x*v.y-o.y*v.x);
       t=det>0.?(-h-sqrt(det))/a:1e6;
       vec2 bevel=(o+t*v)/.012;
       normal=normalize(apronNormal)*bevel.x+vec3(0.,bevel.y,0.);
     }
   }
   vec3 hit=ro+t*dir;
   if(t>0.&&t<ground&&hit.x> -31.99&&hit.x<26.&&gap-t*toward>=0.){
     float seam=smoothstep(.002,.013,band(hit.x,1.58));
     float grit=n(hit*vec3(71.,62.,59.));
     normal=runoffNormal(hit,normal,1.);
     color=skySurface(vec3(.19,.17,.16),vec3(.04),.67,normal,-dir)*(.38+.62*seam)*(.5+grit);
     color+=envBRDF(vec3(.04),.67,sat(dot(normal,-dir)))*panels(hit,reflect(dir,normal));
     // Rain leaches fine mineral trails down the wall over a dark
     // splash band at its base. Both stay fixed to the concrete.
     float run=n(hit*vec3(29.,.85,24.))*.6+n(hit*vec3(7.,.6,9.))*.4;
     float tide=1.-smoothstep(.12,.59,hit.y+.24*(run-.5));
     color*=1.-.31*tide-.19*smoothstep(.57,.82,run);
     color*=smoothstep(-.018,.055,hit.y);
   }
 }
 color=roadside(ro,dir,faced?wall:ground,color);
 // High service light over the far shoulder. Use the same station
 // for the direct source and the broken specular return on the apron.
 if(!faced&&dir.y>.001){
   float t=(7.5-ro.y)/dir.y;
   vec2 lamp=lane(ro.xz+dir.xz*t)-vec2(4.8,-25.);
   if(t>0.){
     color+=vec3(.92,.94,1.)*(1.9*exp(-dot(lamp,lamp)*62.)+.078*exp(-dot(lamp,lamp)*4.));
   }
 }
 if(!faced){
   float cover=0.;
   // The road pass already projects the lamps onto the wet lane.
   vec3 cars=mirrored==0?traffic(ro,dir,false,0.,cover):vec3(0.);
   color=color*(1.-cover)+cars;
   // Continuous low concrete separator on the apron side of the stripe.
   // Intersect after traffic to occlude tires and reflected headlights.
   vec2 o=lane(ro.xz),r=lane(dir.xz);
   if(r.x<-.001&&o.x> -9.03){
     float face=(-9.03-o.x)/r.x;
     float cap=ro.y<=.4?0.:(dir.y<0.?(.40-ro.y)/dir.y:1e6);
     float hit=max(face,cap);
     float y=ro.y+dir.y*hit,z=o.y+r.y*hit;
     if(hit<ground&&o.x+r.x*hit> -9.29&&y>=0.&&y<=.401){
       float returnLight=0.;
       for(int j=0;j<3;j++){
         float ahead=z-trafficStation(j);
         returnLight+=exp(-sq((ahead-4.)*.21))*smoothstep(-2.,1.,ahead);
       }
       float joint=1.-.62*slit(band(z,3.6),.019,.019);
       float aggregate=.74+.46*n(vec3(z*11.,y*17.,4.));
       float bevel=smoothstep(.35,.4,y);
       vec3 railN=hit==cap?vec3(0.,1.,0.):vec3(freeway.y,0.,-freeway.x);
       railN=runoffNormal(ro+dir*hit,railN,1.-smoothstep(10.,32.,hit));
       vec3 cement=skySurface(vec3(.27,.26,.25),vec3(.04),.68,railN,-dir);
       vec3 concrete=(cement+vec3(.011,.012,.015))*aggregate*joint*(.46+.62*y+bevel);
       concrete+=vec3(.081,.086,.092)*bevel*returnLight;
       concrete+=vec3(.59,.27,.04)*slit(y-.29,.039,.02)*slit(band(z,7.2),.087,.035)*(.24+returnLight);
       color=mix(concrete,color,smoothstep(60.,125.,hit));
     }
   }
 }
 float mist=cloud(dir*vec3(17.,16.,23.)+vec3(.034*time,0.,0.));
 // Diffusion through the thin, suspended mist at long distances obscures
 // the angular boundary between the road and the bottom of the skyline.
 float distant=exp(-sq((dir.y+.003)*56.))*(faced?.067:1.);
 color=mix(color,vec3(.014,.012,.016)*(.57+mist),.59*distant);
 float falloff=exp(-sq((dir.y+.003)*16.))*(faced?.4:smoothstep(4.,28.,ground));
 color+=vec3(.057,.056,.061)*falloff*sq(mist);
 // Integrate exponential height density along the background ray.
 float reach=mirrored==1?0.:min(48.,faced?wall:ground);
 float dy=dir.y*reach/1.34;
 float column=exp(-max(0.,ro.y)/1.34)*reach*(abs(dy)<.001?1.:(1.-exp(-dy))/dy);
 float fog=1.-exp(-.014*column*(.47+.84*mist));
 color=mix(color,vec3(.042,.046,.059)+vec3(.029,.003,.004)*float(faced),fog);
 if(pass==2)color*=.106;
 pixel=vec4(film(color),mirrored==1?0.:1.);
}`}
`

// Split the two disjoint facade hit cases into parallel program links.
// Each keeps the original lighting through final resolve. Both render
// into the mirror and canvas directly. Only the road needs a float tile.
function splitBackdrop(gl){
 // One reusable 4 MiB tile, independent of canvas size. Even tile origins
 // preserve the original fragment quads used by derivative instructions.
 const side=512,texture=gl.createTexture(),target=gl.createFramebuffer()
 function dispose(){
   gl.deleteFramebuffer(target)
   gl.deleteTexture(texture)
 }
 if(!texture||!target){dispose();return null}
 gl.activeTexture(gl.TEXTURE7)
 gl.bindTexture(gl.TEXTURE_2D,texture)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,side,side)
 gl.bindFramebuffer(gl.FRAMEBUFFER,target)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
 const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.activeTexture(gl.TEXTURE0)
 if(!ok){dispose();return null}
 let roadProgram,streetProgram,roadUniforms
 const layers=[{
   fragment:backdrop('road'),bind:p=>{roadProgram=p},
   draw(gl,small,pass,u){roadUniforms=u}
 },{
   fragment:backdrop('garage'),reflect:true,
   draw(gl,small,pass){
     if(pass!==1&&pass<4)gl.drawArrays(gl.TRIANGLES,0,3)
   }
 },{
   fragment:backdrop('street'),reflect:true,bind:p=>{streetProgram=p},
   draw(gl,small,pass,u,motion,mirrored){
     gl.activeTexture(gl.TEXTURE7)
     gl.bindTexture(gl.TEXTURE_2D,texture)
     gl.activeTexture(gl.TEXTURE1)
     gl.uniform1i(u.tarmac,7)
     if(mirrored||pass===1||pass>=4){
       gl.drawArrays(gl.TRIANGLES,0,3)
       return
     }
     const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
     for(let y=0;y<height;y+=side)for(let x=0;x<width;x+=side){
       const w=Math.min(side,width-x),h=Math.min(side,height-y)
       gl.bindFramebuffer(gl.FRAMEBUFFER,target)
       gl.viewport(0,0,w,h)
       gl.useProgram(roadProgram)
       gl.uniform2f(roadUniforms.tileOrigin,x,y)
       gl.drawArrays(gl.TRIANGLES,0,3)
       gl.bindFramebuffer(gl.FRAMEBUFFER,null)
       gl.viewport(x,y,w,h)
       gl.useProgram(streetProgram)
       gl.uniform2f(u.tileOrigin,x,y)
       gl.drawArrays(gl.TRIANGLES,0,3)
     }
     gl.viewport(0,0,width,height)
   }
 }]
 return {layers,dispose}
}

// Contact ribbons are anchored at fixed instants rather than at offsets
// from a moving clock. No per-pixel walk through the pose history is needed.
const rubberVertex=motionGLSL+`
out vec3 markView;
out vec2 mark;
out float fade;
vec2 contactPoint(float t,vec2 axle){
 vec4 pose=history(t);
 return pose.xy+turn(-pose.z)*axle;
}
void main(){
 int wheel=gl_InstanceID;
 float side=wheel%2==0?1.:-1.;
 vec2 axle=wheelHub(wheel).xz;
 int row=gl_VertexID/2;
 float edge=gl_VertexID%2==0?-1.:1.;
 float t=max(0.,shotTime-(floor(shotTime*24.)+1.-float(row))/24.);
 vec4 pose=history(t);
 vec2 p=contactPoint(t,axle);
 vec2 n=contactPoint(max(t-.011,0.),axle)-contactPoint(t+.011,axle);
 float speed=length(n);
 vec2 right=vec2(n.y,-n.x)/max(.00001,speed);
 p+=edge*right*(wheel<2?.149:.165);
 mark=vec2(edge,pose.x+pose.y);
 fade=pose.w*smoothstep(.001,.013,speed)*(1.-smoothstep(1.4,6.1,t))*(wheel<2?.128:.27);
 fade*=1.-smoothstep(12.3,14.84,shotTime);
 markView=camera()-vec3(p.x,.001,p.y);
 gl_Position=project(vec3(p.x,.001,p.y));
}
`
const rubberFragment=`
in vec3 markView;
in vec2 mark;
in float fade;
out vec4 pixel;
void main(){
 if(before())discard;
 float track=(1.-smoothstep(.72,1.,abs(mark.x)))*(.82+.12*cos(mark.x*27.));
 vec3 residue=skySurface(vec3(.014,.013,.016),vec3(.04),.78,vec3(0.,1.,0.),normalize(markView));
 pixel=vec4(film(residue),track*fade*mix(.47,1.,n(vec3(mark*vec2(9.,8.),1.))));
}
`
const rubber={vertex:rubberVertex,fragment:rubberFragment,draw(gl,small,pass,u,motion){
 if(!motion.directed||pass===1||pass===4||pass>=5)return
 gl.disable(gl.DEPTH_TEST)
 gl.enable(gl.BLEND)
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
 gl.depthMask(false)
 // Row 149 is the first guaranteed transparent row. Even at the start
 // of a tick its time is 148/24, past the 6.1 s fade. Keep that closing row.
 const rows=Math.min(150,Math.floor(24*motion.shotTime)+2)
 gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*rows,4)
 gl.disable(gl.BLEND)
 gl.depthMask(true)
}}

export async function createRedline(gl,field,{deferUpgrade=false}={}){
 const probe=nightMap(gl)
 const car=carLayer(gl,motionGLSL,fixtures,probe)
 const [occluder,...effects]=fxLayers(gl,motionGLSL,fixtures,()=>roofContacts(512),car)
 let motion
 const parallel=gl.getExtension('KHR_parallel_shader_compile')
 const batch=createProgramBatch(gl)
 const sweep=createTireSweep(gl,batch)
 const withMotion=layer=>({
   ...layer,fragment:nightGLSL+layer.fragment,
   draw(gl,small,pass,u,mirrored){
     if(u.nightProbe){
       gl.activeTexture(gl.TEXTURE5)
       gl.bindTexture(gl.TEXTURE_2D,probe)
       gl.uniform1i(u.nightProbe,5)
       gl.activeTexture(gl.TEXTURE1)
     }
     if(u.tireSweep)sweep.bind(u)
     installMotion(gl,u,motion)
     if(layer.draw)layer.draw(gl,small,pass,u,motion,mirrored)
     else gl.drawArrays(gl.TRIANGLES,0,3)
   }
 })
 const body=[occluder,car]
 const full={fragment:backdrop(),reflect:true}
 const startup=gl.getExtension('EXT_color_buffer_float')&&splitBackdrop(gl)
 const base=[...(startup?startup.layers:[full]),rubber,mudLayer(gl,motionGLSL,fixtures)]
 const layers=[...base,...body,...effects].map(withMotion)
 const render=createSpace(gl,field,layers,batch)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const playback=t=>redlinePlayback(t,!reduced.matches)
 const expose=createExposure(gl,batch,playback,redlineRig)
 // Submit every required link before waiting for car geometry.
 // With KHR_parallel_shader_compile the driver can work during preparation.
 const linked=batch.finish({waitForDriver:true})
 // Serial drivers keep the two smaller programs. A second large link
 // would hold up the preview and input with no change in the image.
 // A failed optional link leaves the corresponding startup layers intact.
 function combine(){
   const environment=parallel&&startup&&render.replace(0,3,withMotion(full),linked).then(swapped=>{
     if(swapped)startup.dispose()
   }).catch(error=>{
     if(!gl.isContextLost())console.warn('Keeping separate road, garage and street',error)
   })
   return environment
 }
 let pending=parallel&&deferUpgrade
 const upgrades=pending?null:combine()
 try{
   await Promise.all([linked,prepareCar()])
 }catch(error){
   await upgrades
   if(startup)startup.dispose()
   throw error
 }
 // Restoration keeps the context object but invalidates its old textures.
 if(!gl.isTexture(field))throw new Error('Redline context changed during startup')
 // Give input and the poster a chance to paint between GPU uploads.
 for(const layer of [sweep,...layers])if(layer.prepare){
   if(globalThis.scheduler?.yield)await scheduler.yield()
   layer.prepare()
 }
 return (time,x,y,pass,energy,controls={})=>{
   if(pending&&controls.upgrade){
     pending=false
     combine()
   }
   const {shot=-1,tap}=controls
   const directed=shot>=0
   // Use one contact field across all shutter samples and both Split passes.
   sweep.update(shot)
   function sample(at,view,sampleX=0,sampleY=0){
     motion=playback(directed?at:0)
     motion.directed=directed
     motion.sampleX=sampleX
     motion.sampleY=sampleY
     const clock=directed?motion.shotTime:time
     if(tap&&clock>=tap.time)motion.lamp=Math.max(motion.lamp,3*Math.exp(-5*(clock-tap.time)))
     render(clock,x,y,view,energy,controls)
   }
   if(pass!==0&&pass!==3)return sample(shot,pass)
   expose(shot,(at,sx,sy)=>{
     sample(at,0,sx,sy)
     return motion
   },controls)
   // Resolve the entire lit exposure before clipping the clay layer. The
   // right side therefore has exactly the same neighbours as pass zero.
   if(pass===3){
     gl.enable(gl.SCISSOR_TEST)
     gl.scissor(0,0,Math.round((controls.split??.5)*gl.drawingBufferWidth),gl.drawingBufferHeight)
     try{sample(shot,1)}finally{gl.disable(gl.SCISSOR_TEST)}
   }
 }
}
