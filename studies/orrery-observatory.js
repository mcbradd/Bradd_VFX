import {optics} from './orrery-optics.js?v=13000632475179'
import {lighting} from './orrery-glass.js?v=176414137911705'

// All distances are in instrument radii. Intersect the shell, steps and
// colonnade first. Only the visible surface needs a material evaluation.
const hall=optics+lighting+`
const float floorY=-1.42;
const float radius=5.25;
const vec3 gold=vec3(1.,.52,.15);
const vec3 sky=vec3(.46,.76,1.);
float box(vec2 p,vec2 size){
  vec2 d=abs(p)-size;
  return max(d.x,d.y);
}
float edge(float d,float blur){return 1.-smoothstep(-blur,blur,d);}
float stripe(float x,float width,float aa){return edge(abs(x)-width,aa);}
vec2 wallDistance(vec3 start,vec3 ray,float extent){
  return (extent-start.xz*sign(ray.xz))/max(abs(ray.xz),vec2(.000001));
}
float arch(vec2 p,float size){
  vec2 q=vec2(abs(p.x)+.73*size,max(0.,p.y-1.58));
  return max(length(q)-1.73*size,-p.y-1.);
}
vec3 glassLight(vec2 p,float power,float lod){
  vec2 uv=paneUV(p);
  vec2 waviness=vec2(n(vec3(p*14.,37.)),n(vec3(p*16.,11.)))-.5;
  vec3 tint=textureLod(glass,uv+waviness*vec2(.005,.0025),lod).rgb;
  float bubbles=n(vec3(p*49.,3.));
  float caustic=n(vec3(p*8.,2.));
  vec2 rose=p-vec2(0.,2.05);
  float glow=exp(-dot(rose,rose)*1.7);
  float gleam=.21+.72*sq(caustic)+.58*sq(bubbles)+.31*sq(waviness.y);
  float skyLight=.035+.63*smoothstep(-1.,1.65,p.y);
  return power*gleam*(skyLight+(.77+2.20*power)*glow)*tint;
}
// Long pores and warped latewood rings run in the grain direction.
// The same density field drives the varnish and the underlying timber.
float timber(vec2 p,float seed){
  float bend=n(vec3(p*vec2(.81,3.),seed))-.5;
  float k=p.y+.075*bend+.012*n(vec3(p*vec2(2.,25.),seed));
  float growth=sin(224.*k+3.*sin(85.*k));
  float pores=n(vec3(p.x*6.,k*204.,seed));
  return (.37+.62*pores+.29*growth+.22*bend)*(.73+.51*n(vec3(p.x*1.8,k*58.,seed)));
}
vec3 shelves(vec2 p,float blur){
  // Each leather binding has a curved spine, raised bands and gilt tooling.
  float tier=floor((p.y+1.)/.49);
  float y=mod(p.y+1.,.49);
  float x=p.x+.015*sin(p.x*17.+tier)+tier+.023*y*sin(3.*tier);
  float seed=hash(floor(x*13.)+tier*73.);
  float u=fract(x*13.)-.5;
  float top=.22+.19*seed;
  vec3 book=mix(vec3(.089,.017,.007),vec3(.013,.037,.032),step(.6,seed));
  book*=.3+.8*seed;
  float foil=max(stripe(y-.084,.009,blur),stripe(top-y-.049,.013,blur));
  book+=gold*.21*foil*smoothstep(.15,.7,seed);
  book*=edge(y-top,blur)*(.1+sat(1.-4.*u*u))*(.64+.49*seed);
  float divider=abs(mod(p.x+.5,1.)-.5);
  float joint=min(divider,min(y,.49-y));
  vec3 walnut=vec3(.091,.031,.01)*timber(p,12.);
  walnut+=gold*.16*stripe(joint-.018,.004,blur);
  float shade=smoothstep(.005,.106,min(joint,.49-y));
  book*=.15+.85*shade;
  walnut*=.26+.74*edge(y-.027,blur);
  return mix(book,walnut,edge(joint-.028,blur))*.33;
}
// Cast through a splayed stone reveal to the actual pane on the outer wall.
// Both the wall opening and the glass edge must clear the sight line.
vec3 masonry(vec3 pos,vec3 ray,float blur,float key,bool rear){
  float x=abs(pos.x),y=pos.y;
  vec2 win=vec2(x-3.06,y);
  float d=arch(win,1.16);
  float lit=key*mix(.95,.121,smoothstep(-.35,.35,pos.x));
  float wear=n(vec3(pos.xy*19.,1.));
  float mineral=.47+.36*wear+.43*n(vec3(pos.xy*3.,3.));
  vec3 stone=vec3(.009,.012,.016)*mineral;
  if(d>.27&&y>-.95){
    if(!rear||x>.64||y>2.4)stone=shelves(pos.xy,blur);
    else{
      // Inlaid double doors, seen in the negative space between the gimbals.
      vec2 q=vec2(x-.32,y-.69);
      float panel=box(q,vec2(.253,1.56));
      stone=vec3(.014,.005,.003)*timber(pos.yx,19.);
      stone+=gold*.036*(stripe(panel,.011,blur)+stripe(panel+.045,.004,blur));
      stone+=gold*.022*stripe(length(q*vec2(1.,.33))-.16,.012,blur);
      stone*=smoothstep(.002,.028,x);
      stone+=gold*.07*edge(length(vec2(x-.09,y+.07))-.032,blur);
    }
  }
  if(y<-.9){
    float cove=box(vec2(mod(x+.32,.64)-.32,y+1.16),vec2(.255,.19));
    stone=vec3(.035,.012,.005)*timber(pos.xy,11.);
    stone*=.44+.74*edge(abs(cove)-.018,blur);
    stone+=gold*.03*stripe(y+.94,.009,blur);
  }
  float columnGap=min(abs(x-1.72),abs(x-4.51));
  stone*=mix(.14,1.,smoothstep(.22,.66,columnGap))*(1.-.8*smoothstep(2.8,5.05,y));
  stone*=.68+.35*n(vec3(pos.xy*1.24,7.));
  float bevel=stripe(d-.17,.042,blur)+stripe(d-.066,.014,blur);
  vec3 frame=stone*(.39+.58*sat(d*8.))+.024*sky*bevel*mineral;
  frame+=gold*.081*mineral*(stripe(d-.232,.012,blur)+stripe(d-.044,.009,blur));
  frame+=sky*.058*stripe(d-.008,.012,blur);
  vec2 back=pos.xy+ray.xy*(.175/abs(ray.z));
  vec2 panePos=vec2(abs(back.x)-3.06,back.y);
  float outer=arch(panePos,1.12);
  float depth=sat(-d/max(.001,outer-d));
  float seam=abs(fract((y+1.)*3.)-.5);
  vec3 jamb=sky*(.016+.064*lit)*mineral*(.29+.86*depth);
  jamb*=.45+.55*smoothstep(.01,.036,seam);
  frame=mix(frame,jamb,edge(d,blur));
  float lod=clamp(log2(360.*blur),.15,4.6);
  vec3 pane=glassLight(panePos,lit,lod);
  float spill=exp(-abs(d)*4.)*smoothstep(-.9,1.,y);
  return mix(frame,pane,edge(max(d,outer),blur))+lit*sky*(.018*spill+.011*bevel);
}
// The stone reveal crops the same daylight in the air and on the receivers.
float apertureMask(vec2 uv){
  vec2 inner=uv+vec2(1.,-1.)*slope()*.175/vec2(2.24,4.48);
  vec2 outside=max(abs(uv-.5),abs(inner-.5)-.018);
  return 1.-smoothstep(.444,.498,max(outside.x,outside.y));
}
vec3 galleryFloor(vec3 p,vec3 ray,float blur){
  float r=length(p.xz);
  float a=atan(p.x,p.z);
  // Quarter-turn parquet. Limit the grain contrast as the board footprint
  // shrinks, especially on the grazing path just above the floor.
  vec2 local=turn(TAU/8.)*p.xz;
  vec2 block=floor(local/.96);
  local=mod(local,.96);
  if(mod(block.x+block.y,2.)>.5)local=local.yx;
  float plank=block.x*5.+block.y*79.+floor(local.y/.192);
  float seed=hash(plank+1300.);
  vec2 board=vec2(local.x,mod(local.y,.192));
  float seam=min(.48-abs(board.x-.48),.096-abs(board.y-.096));
  float weather=cloud(vec3(p.xz*4.,11.));
  float aa=blur/max(.24,-ray.y);
  float detail=1.-smoothstep(.002,.021,aa);
  float grain=.59+.19*weather+.37*detail*(timber(board+seed,plank)-.68);
  vec3 oak=mix(vec3(.135,.077,.044),vec3(.205,.189,.163),sat(weather*1.9-.64));
  oak*=grain*(.61+.27*seed)*(1.-.51*edge(seam-.004,aa));
  // Radial walnut veneer, ebony dividers and a shell compass rose.
  float sector=abs(fract(a*8./TAU+.5)-.5);
  float rayTip=abs(fract(a*16./TAU+.5)-.5);
  float star=edge(rayTip-.58*(1.55-r),blur*2.);
  float pearl=mix(.68,timber(vec2(r,sector*r),31.),.57*detail);
  vec3 walnut=vec3(.135,.043,.013)*max(.05,pearl);
  walnut=mix(walnut,vec3(.38,.24,.104)*(.42+weather),star);
  float brass=max(stripe(r-1.59,.016,blur),stripe(r-1.71,.009,blur));
  brass=max(brass,stripe(r-1.64,.033,blur)*stripe(fract(a*160./TAU+.5)-.5,.105,12.*blur));
  walnut+=brass*gold*.76;
  float polish=edge(r-1.75,blur);
  vec3 base=mix(oak,walnut,polish);
  vec3 l=sunlight(p,4.2)*transmission(p,.001)*apertureMask(sunlightUV(p));
  vec3 sun=vec3(1.,.36,.084)*flare()/(.67+r*r);
  float ao=smoothstep(.578,.91,r);
  vec2 cabinet=vec2(abs(p.x)-3.34,p.z+4.31);
  float candle=exp(-sq(cabinet.x/1.12)-sq((cabinet.y-.35)/.95));
  float shadow=smoothstep(.0,.37,box(cabinet,vec2(.83,.317)));
  float rub=clamp(.69*weather+.35*grain+.2*polish,.15,1.);
  vec3 lit=base*(.182*sky+1.58*l+.46*sun*ao)*rub;
  lit+=gold*.049*candle*rub;
  // Glancing reflections of the two groups of tapers. The cabinet lip
  // blocks the reflected path if the bounce lies too close to its foot.
  vec2 reflected=cabinet+.98*vec2(ray.x*sign(p.x),ray.z)/max(.025,-ray.y);
  float wick=abs(reflected.x)-.49;
  float sheen=exp(-sq(reflected.y/1.37)-sq(wick/.24));
  lit+=gold*.091*sheen*grain*grain*smoothstep(1.15,1.94,cabinet.y);
  // Reflect only the matching bank of windows, broadened by the open grain.
  vec3 bounce=reflect(ray,normalize(vec3(.024*(weather-.5),1.,.019*(grain-.5))));
  vec2 wall=wallDistance(p,bounce,radius);
  vec3 q=p+min(wall.x,wall.y)*bounce;
  if(wall.x<wall.y)q.xz=q.zx;
  vec2 w=vec2(abs(q.x)-3.06,q.y);
  float d=arch(w,1.12);
  float fresnel=pow(1.-sat(-ray.y),4.);
  float coat=mix(.038,.27,polish)*(.28+.92*grain);
  bool rear=wall.x>wall.y&&q.z<0.;
  vec3 pane=glassLight(w,rear&&q.x<0.?.94:.22,5.1-.8*polish);
  float clear=rear?smoothstep(-.02,.38,q.y):1.;
  lit+=pane*edge(d,.19)*coat*(.42+fresnel)*clear;
  lit+=sun*coat*(.03+pow(sat(dot(bounce,normalize(-p))),38.));
  lit+=coat*brass*sky*.31*sat(bounce.y+.4);
  vec2 wallPos=vec2(min(abs(p.x),abs(p.z)),max(abs(p.x),abs(p.z)));
  float socket=length(vec2(min(abs(wallPos.x-1.72),abs(wallPos.x-4.51)),wallPos.y-4.82));
  float stair=box(vec2(p.x,p.z+4.43),vec2(2.03,.82));
  lit*=.1+.9*min(shadow,smoothstep(.02,.21,stair));
  lit*=.16+.84*smoothstep(.21,.61,socket);
  lit*=1.-.92*smoothstep(4.35,5.12,wallPos.y);
  return lit*(.07+.93*ao);
}
vec3 column(vec3 p,vec3 N,vec3 ray,float blur){
  float a=atan(N.x,N.z);
  float flute=cos(22.*a);
  float grain=n(p*43.);
  float veins=cloud(p*6.+grain*.17);
  float cap=min(abs(p.y+.92),abs(p.y-3.22));
  float gilt=max(stripe(cap-.15,.012,blur),stripe(cap-.063,.046,blur));
  gilt=max(gilt,stripe(cap-.218,.008,blur));
  float rim=pow(sat(1.+dot(N,ray)),4.);
  vec3 light=normalize(vec3(-3.06,2.05,-5.25)-p);
  vec3 facing=normalize(N+.28*sin(22.*a)*vec3(N.z,0.,-N.x));
  float side=sat(dot(facing,light));
  float reflection=pow(sat(dot(reflect(ray,facing),light)),13.);
  float bounce=sat(dot(N,normalize(-p)));
  vec3 basalt=vec3(.012,.018,.022)*(.47+veins+grain*.21)*(.71+.31*flute);
  basalt+=sky*.011*stripe(veins-.58,.008,.018);
  basalt*=.23+1.77*side+.45*bounce;
  basalt+=gold*.008*bounce*flare();
  vec3 metal=gold*(.016+.086*rim+.063*side+.21*reflection);
  vec3 stone=mix(basalt,metal,gilt)*(.39+.62*grain)+sky*(.061*reflection+.014*rim);
  return stone*(.13+.87*smoothstep(floorY,floorY+.41,p.y));
}
// Two walnut presses flank the stair. The tapers light the French polish,
// with a shorter reflection directly beneath each flame.
vec3 furnishings(vec3 ro,vec3 ray,vec3 result,inout float limit,float blur){
  if(ray.z>=-.001)return result;
  float plane=(-4.31-ro.z)/ray.z;
  vec3 samplePos=ro+ray*plane;
  vec2 allowance=abs(ray.xy/ray.z)*.317;
  if(plane<0.||abs(abs(samplePos.x)-3.34)>1.25+allowance.x||samplePos.y>.19+allowance.y)return result;
  float signX=sign(samplePos.x);
  ro.x*=signX;
  ray.x*=signX;
  vec3 center=vec3(3.34,-1.056,-4.31);
  vec3 halfSize=vec3(.83,.364,.317);
  vec3 a=(center-halfSize-ro)/ray,b=(center+halfSize-ro)/ray;
  vec3 lower=min(a,b),upper=max(a,b);
  float t=max(max(lower.x,lower.y),lower.z);
  bool cabinetTop=false;
  vec3 surfacePoint=ro+t*ray;
  if(t>0.&&t<min(limit,min(upper.x,min(upper.y,upper.z)))){
    limit=t;
    vec3 p=surfacePoint-center;
    bool side=t==lower.x,top=t==lower.y;
    cabinetTop=top;
    vec2 uv=side?p.zy:top?p.xz:p.xy;
    vec2 panel=vec2(side?uv.x:mod(uv.x,.415)-.2075,uv.y);
    float frame=box(panel,vec2(side?.241:.154,.229));
    float knob=length(panel-vec2(0.,.068));
    float bevel=min(abs(abs(p.y)-.316),abs(abs(p.y)-.287));
    float pore=timber(uv,6.);
    vec3 wood=vec3(.057,.016,.004)*pore;
    vec3 trim=gold*(.019+.064*sq(cos(uv.x*9.))+.034*pore);
    vec3 face=wood*(.47+.5*edge(abs(frame)-.037,blur));
    face+=trim*(stripe(frame,.007,blur)+stripe(bevel,.006,blur));
    face*=.25+.65*sat(.58+p.y);
    face+=trim*edge(knob-.029,blur);
    face+=vec3(.044,.019,.004)*exp(-sq((abs(p.x)-.47)/.28))*sat(.64+p.y);
    face*=.17+.83*smoothstep(-.364,-.18,p.y);
    result=top?wood*1.28+trim*stripe(box(uv,vec2(.78,.275)),.011,blur):face;
    if(before())result=vec3(top?.19:.052);
  }
  if(!before()&&samplePos.y>-.92-allowance.y){
    for(int i=0;i<7;i++){
      float seed=hash(float(i)+63.*signX);
      float x=2.71+float(i)*.126+step(3.5,float(i))*.45+.042*seed;
      float h=.119+.204*seed;
      vec3 base=vec3(x,-.692,-4.41+.19*hash(float(i)*41.+signX));
      float flicker=.56+.29*sin(phase()*27.+seed*51.)+.15*sin(phase()*41.+seed*29.);
      vec3 flame=base+vec3(.018*(flicker-.5),h+.043+.017*flicker,0.);
      if(cabinetTop){
        vec3 offset=flame-surfacePoint;
        vec3 image=offset+vec3(ray.x,-ray.y,ray.z)*offset.y/min(-.01,ray.y);
        float damper=smoothstep(.034,.095,length(offset.xz));
        float reflected=exp(-dot(image.xz,image.xz)*104.);
        float lamp=.008*offset.y/pow(.023+dot(offset,offset),1.5);
        result=(result+gold*(.28*reflected+lamp)*(.53+.47*flicker))*damper;
      }
      vec2 v=ro.xz-base.xz;
      float d=dot(ray.xz,ray.xz),e=dot(v,ray.xz);
      float k=e*e-d*(dot(v,v)-.00108);
      if(k>0.){
        float nearT=(-e-sqrt(k))/d;
        float topT=(h+base.y-ro.y)/ray.y;
        if(ray.y<0.&&topT>nearT&&topT<(-e+sqrt(k))/d)nearT=topT;
        float y=ro.y+nearT*ray.y-base.y;
        if(nearT>0.&&nearT<limit&&y>=0.&&y<=h+.0001){
          limit=nearT;
          cabinetTop=false;
          float edgeLight=sat(sqrt(k/d)*30.);
          result=vec3(.137,.082,.036)*(.29+.71*edgeLight);
          result+=gold*(.32+.31*flicker)*exp(23.*(y-h));
          if(y<.062)result=gold*(.019+.29*pow(edgeLight,7.)+.12*stripe(y-.052,.005,blur));
        }
      }
      vec3 delta=flame-ro;
      float z=dot(delta,ray);
      if(z<0.||z>limit+.056)continue;
      vec3 p=delta-z*ray;
      float glow=exp(-length(p)*11.);
      float height=sat(.5-8.*p.y);
      p.x+=.024*(flicker-.5)*height*height;
      p.xz*=.77+.8*height;
      p.y*=.51-.12*flicker;
      float core=exp(-dot(p,p)*2310.);
      result+=(vec3(1.,.31,.045)*.19*glow+vec3(1.,.48,.121)*5.8*core)*(.65+.35*flicker);
    }
  }
  return result;
}


// Clip each eye ray to the projected window before integrating single
// scattering. Mip-filtered leadwork, the moving mechanism's visibility
// and varying dust density determine the structure inside the shaft.
vec3 aisle(vec3 ro,vec3 ray,float limit){
  vec2 uv=sunlightUV(ro);
  vec2 d=sunlightUV(ro+ray)-uv;
  vec2 inv=1./(mix(vec2(-1.),vec2(1.),step(vec2(0.),d))*max(abs(d),vec2(1e-6)));
  vec2 lo=(.002-uv)*inv,hi=(.998-uv)*inv;
  vec2 start=min(lo,hi),finish=max(lo,hi);
  float a=max(0.,max(start.x,start.y)),b=min(limit,min(finish.x,finish.y));
  if(b<=a)return vec3(0.);
  vec3 sum=vec3(0.);
  float stepSize=(b-a)/24.;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 drift=vec3(sin(phase()),cos(phase()),sin(phase()*2.))*.31;
  float lod=clamp(log2(length(d*vec2(512.,1024.))*stepSize),2.45,5.);
  float cosine=dot(ray,normalize(vec3(-slope(),-1.)));
  float scatter=.19+.11*pow(max(.34,1.1764-.84*cosine),-1.5);
  for(int i=0;i<24;i++){
    float t=a+(float(i)+jitter)*stepSize;
    vec2 q=uv+d*t;
    vec3 p=ro+ray*t;
    float depth=p.z+radius;
    vec3 tint=textureLod(glass,q,max(lod,1.55+.42*depth)).rgb;
    vec2 k=(q-vec2(.5,.293))*vec2(3.25,6.5);
    float direct=.055+.95*exp(-dot(k,k));
    float shadow=transmission(p,.002)*apertureMask(q);
    float dust=.51+.98*n(p*vec3(1.67,2.44,1.29)+drift);
    float extinction=exp(-.071*depth-.034*t);
    sum+=tint*(direct*shadow*dust*extinction);
  }
  return sum*stepSize*scatter*vec3(.88,1.03,1.16);
}
void main(){
  vec3 ro=eye(),ray=viewRay(gl_FragCoord.xy);
  vec2 plane=wallDistance(ro,ray,radius-.175);
  float t=min(plane.x,plane.y);
  float floorDist=(floorY-ro.y)/ray.y;
  float ceiling=(5.4-ro.y)/ray.y;
  int surface=0;
  if(ceiling>0.&&ceiling<t){t=ceiling;surface=1;}
  if(floorDist>0.&&floorDist<t){t=floorDist;surface=2;}
  // Closed risers with cheek boards. Oblique and low views see the end
  // grain and vertical faces even when the camera looks slightly upward.
  vec3 inv=1./(mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))*max(abs(ray),vec3(1e-6)));
  vec3 corner=(vec3(-2.03,floorY,-radius)-ro)*inv;
  for(int i=0;i<5;i++){
    vec3 end=(vec3(2.03,floorY+.09*float(i+1),-3.61-.24*float(i))-ro)*inv;
    vec3 lo=min(corner,end),hi=max(corner,end);
    float hit=max(lo.x,max(lo.y,lo.z));
    if(hit>0.&&hit<t&&hit<min(hi.x,min(hi.y,hi.z))){
      t=hit;surface=hit==lo.y?3:4;
    }
  }
  vec3 normal=vec3(0.,1.,0.);
  for(int i=0;i<4;i++){
    // Pairs of fluted pillars stand clear of the wall on all four sides.
    vec2 dir=vec2(i<2?1.72:4.51,4.82);
    if(i%2==1)dir=dir.yx;
    vec2 v=ro.xz-sign(ray.xz)*dir;
    float a=dot(ray.xz,ray.xz),b=dot(v,ray.xz),c=dot(v,v)-.0595;
    float disc=b*b-a*c;
    if(disc>0.){
      float hit=(-b-sqrt(disc))/a;
      if(hit>0.&&hit<t){
        vec2 N=normalize(v+hit*ray.xz);
        normal=vec3(N.x,0.,N.y);
        t=hit;surface=5;
      }
    }
  }
  vec3 p=ro+ray*t;
  float blur=max(.002,.63*t/focalPixels()*clamp(resolution.y/1080.,.62,1.));
  vec3 color=vec3(.002,.003,.006);
  if(pass==4)color=vec3(.002,.006,.009);
  else if(before()){
    color=vec3(.085,.09,.093)*(surface==2||surface==3?1.65:surface==5?.42+.7*abs(normal.x):.6);
  }else if(pass!=2){
    if(surface==0){
      vec3 q=p,view=ray;
      if(plane.x<plane.y){q.xz=q.zx;view.xz=view.zx;}
      bool rear=plane.x>plane.y&&q.z<0.;
      color=masonry(q,view,blur,rear?1.44:.13,rear);
    }else if(surface==2)color=galleryFloor(p,ray,blur);
    else if(surface==3||surface==4){
      float nosing=abs(mod(p.z+3.61+.12,.24)-.12);
      vec2 board=surface==3?p.xz:abs(p.x)>2.029?p.zy:p.xy;
      color=vec3(.027,.017,.012)*(.27+timber(board,28.));
      color+=gold*.077*stripe(nosing-.016,.007,blur);
      if(surface==4)color*=.23+.24*smoothstep(.0,.08,mod(p.y-floorY,.09));
      else color+=sunlight(p,3.8)*apertureMask(sunlightUV(p))*vec3(.098,.082,.069);
    }else if(surface==5)color=column(p,normal,ray,blur);
  }
  if(pass!=2&&pass!=4)color=furnishings(ro,ray,color,t,blur);
  if(!before()&&pass!=4){
    float r=length(cross(ro,ray));
    color*=exp(-.034*t);
    color+=sky*.00029*t+aisle(ro,ray,t);
    color+=vec3(.21,.057,.009)*flare()*exp(-r*5.6);
  }
  // Circle of confusion grows with inverse distance from the current plane
  // of focus. Keep the floor under the turned foot and its shadow sharp.
  float focus=length(ro);
  float coc=focalPixels()*(.012+.009*pushIn())*abs(1./focus-1./t);
  outColor=vec4(film(color),clamp(coc/16.,0.,1.));
}
`

export const room = [{
  fragment:'out vec4 outColor;\n'+hall,
  draw(gl){
    gl.disable(gl.DEPTH_TEST)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}]
const sparkCount=144
const sparkLife=3
const drag=1.35
const gravity=-.12

// Emit five times per loop. Birth orientation is evaluated at emission, so
// existing sparks coast even while their source continues to rotate.
function sparkSeed(index){
  const random=k=>(index*k+37)%149/149
  const azimuth=Math.PI*2*random(53)
  const height=random(71)*1.87-.94
  const horizontal=Math.sqrt(1-height*height)
  return {
    phase:random(89),
    direction:[horizontal*Math.cos(azimuth),height,horizontal*Math.sin(azimuth)],
    speed:.36+.56*random(41),
    radius:.0011+.0025*random(79)**4
  }
}

const seeds=Array.from({length:sparkCount},(_,index)=>sparkSeed(index))
export function sparkState(index,seconds){
  const seed=seeds[index]
  const age=((seconds+seed.phase*sparkLife)%sparkLife+sparkLife)%sparkLife
  const angle=(seconds-age)*Math.PI*2/15
  const [x,y,z]=seed.direction
  const axis=[x*Math.cos(angle)-z*Math.sin(angle),y,x*Math.sin(angle)+z*Math.cos(angle)]
  const origin=axis.map(component=>component*.285)
  const launch=axis.map(component=>component*seed.speed)
  // dv/dt = g - drag*v, integrated with constant gravity.
  const decay=Math.exp(-drag*age)
  const displacement=(1-decay)/drag
  const terminal=[0,gravity/drag,0]
  const velocity=launch.map((v,k)=>v*decay+terminal[k]*(1-decay))
  const position=origin.map((p,k)=>p+launch[k]*displacement+terminal[k]*(age-displacement))
  return {age,origin,launch,position,velocity}
}

const particles=optics+lighting+`
out vec2 uv;
out float intensity;
out float tint;
out vec3 scattered;
uniform float sparkPulse;
const float drag=${drag};
const float lifetime=${sparkLife}.;
const float gravity=${gravity};
float random(int index,int k){return index<144?float((index*k+37)%149)/149.:hash(float(index*k));}
void main(){
  int i=gl_InstanceID;
  int k=gl_VertexID;
  uv=vec2(k==1||k>3,k==2||k==3||k==5)*2.-1.;
  float clock=phase();
  // The flash arrives first. Newly released sparks flare a beat later.
  float pulse=sparkPulse;
  scattered=vec3(1.,.52,.16);
  float a=TAU*random(i,53);
  float h=random(i,71)*1.87-.94;
  float radial=sqrt(1.-h*h);
  float age=mod(sceneTime()+random(i,89)*lifetime,lifetime);
  vec3 axis=vec3(radial*cos(a),h,radial*sin(a));
  axis.xz=turn(clock-TAU*age/15.)*axis.xz;
  vec3 launch=axis*(.36+.56*random(i,41));
  vec3 terminal=vec3(0.,gravity/drag,0.);
  float decay=exp(-drag*age);
  float displacement=(1.-decay)/drag;
  vec3 velocity=launch*decay+terminal*(1.-decay);
  vec3 pos=.285*axis+launch*displacement+terminal*(age-displacement);
  vec3 right=cameraBasis()[0],up=cameraBasis()[1];
  float size=.0011+.0025*sq(sq(random(i,79)));
  float visibility=smoothstep(.01,.12,age)*(1.-smoothstep(1.5,lifetime,age));
  float flare=1.+pulse*.95;
  intensity=visibility*(.29+.61*energy)*flare*(.45+.55*random(i,17));
  tint=1.;
  if(i>=${sparkCount}){
    // Dust drifts on closed paths in the window light.
    float offset=hash(float(i)*11.);
    pos=vec3(5.*random(i,53)-2.5,3.*random(i,89)-1.12,5.*random(i,79)-3.7);
    pos+=.13*vec3(sin(clock+a),cos(clock+a),sin(clock-a))+.19*offset;
    velocity=vec3(0.);
    // A mote crosses the same colored projection and shadow as the floor.
    // The soft fill remains visible in the dark between adjacent panes.
    vec3 pane=sunlight(pos,3.4)*transmission(pos,.002);
    vec3 ray=normalize(vec3(-slope(),-1.));
    float forward=sat(dot(ray,normalize(eye()-pos)));
    scattered=vec3(.59,.83,.99)*.046+pane*(.78+.69*forward);
    intensity=(.06+.75+.28*offset)*exp(-.034*length(eye()-pos));
    tint=0.;
    size*=1.29;
    intensity*=smoothstep(.12,.8,dot(eye()-pos,cameraAxis()));
  }
  vec2 projected=vec2(dot(velocity,right),dot(velocity,up));
  vec2 dir=normalize(projected+vec2(.00001));
  size*=mix(1.,.75,tint);
  float extent=size*2.9+length(projected)*(.012+.018*pulse);
  vec2 offset=dir*(uv.x*extent)-vec2(dir.y,-dir.x)*(uv.y*size*2.9);
  gl_Position=project(pos+right*offset.x+up*offset.y);
}
`

const sparks= `
in vec2 uv;
in float intensity;
in float tint;
in vec3 scattered;
out vec4 outColor;
void main(){
  if(before())discard;
  float core=exp(-sq(uv.y*3.)-sq(uv.x*(3.-.94*tint)));
  float halo=exp(-dot(uv,uv)*2.9);
  vec3 color=scattered;
  float feather=1.-smoothstep(.61,1.,dot(uv,uv));
  outColor=vec4(intensity*feather*(color*(core+.19*halo)+vec3(.35,.52,.48)*core*core*mix(color,vec3(1.),tint)),0.);
}
`

const ribbons=optics+`
out vec2 uv;
out float strength;
out vec3 ribbon;
void main(){
  int k=gl_VertexID%6;
  int segment=gl_VertexID/6;
  float id=float(gl_InstanceID);
  float group=floor(id/7.);
  float strand=hash(id*31.+8.)-.5;
  uv=vec2((float(segment)+float(k==1||k>3))/64.,float(k==2||k==3||k==5)*2.-1.);
  float t=uv.x,clock=phase(),seed=hash(group*91.);
  // Each active region has two fixed footpoints on a rotating sphere.
  // Strands share a field arch, then fan out and twist as it lifts.
  float azimuth=group*2.39996;
  float latitude=asin((group-6.5)/7.);
  vec3 radial=vec3(cos(azimuth)*cos(latitude),sin(latitude),sin(azimuth)*cos(latitude));
  radial.xz=turn(clock)*radial.xz;
  vec3 along=normalize(cross(vec3(0.,1.,0.),radial));
  float twist=TAU*hash(group*37.);
  vec3 side=along*cos(twist)+cross(radial,along)*sin(twist);
  vec3 normal=cross(radial,side);
  float pulse=burst();
  float activity=.5+.5*sin(clock*2.+TAU*seed);
  float bend=sin(t*TAU*.5);
  float span=(.033+.048*seed)*(1.+.34*strand);
  // The largest eruptions live in the mid-latitude belts.
  float belt=1.-.35*smoothstep(.73,.94,abs(radial.y));
  float lift=(.035+.068*seed)*(.58+.42*activity)*(1.+.57*pulse)*belt;
  float phaseShift=twist+2.*clock+strand*.6;
  float twistAngle=phaseShift+6.*t+strand*3.;
  float curl=n(vec3(8.*t,seed*42.+strand*.14,2.*sin(clock)+6.))-.5;
  float rise=lift*bend*(1.+strand*.51+.09*sin(t*11.+phaseShift)+.13*curl);
  float lateral=-span*cos(t*TAU*.5)+bend*(.3*lift*sin(phaseShift)+.022*strand*cos(twistAngle));
  float depth=.012*strand+bend*(.022*strand*sin(twistAngle)+.016*sin(t*5.+phaseShift));
  float base=sqrt(.282*.282-span*span);
  vec3 center=radial*(base+rise)+side*lateral+normal*depth;
  // Expand across the projected tangent, keeping loop crests as legible
  // as the legs when the viewer moves around the mechanism.
  vec3 tangent=radial*lift*cos(t*TAU*.5)+side*span*bend;
  vec3 across=normalize(cross(tangent,eye()-center)+vec3(1.e-7));
  float width=(.008+.007*hash(id*74.))*(1.+.34*bend);
  ribbon=center+across*uv.y*width;
  strength=(.26+.58*energy)*(.54+.46*activity)*(1.+.7*pulse)*(.45+.55*hash(55.*id));
  gl_Position=project(ribbon);
}
`
const flames=optics+`
in vec2 uv;
in float strength;
in vec3 ribbon;
out vec4 outColor;
void main(){
  if(before())discard;
  float t=phase();
  vec3 anchor=ribbon;
  anchor.xz=turn(-t)*anchor.xz;
  float noise=cloud(anchor*95.+vec3(cos(t),sin(t),0.)*2.);
  float filament=uv.y+.46*(noise-.5)+.052*sin(uv.x*41.-t*4.);
  float core=exp(-sq(filament*10.));
  float skirt=exp(-sq(filament*2.8));
  float fade=smoothstep(0.,.1,min(uv.x,1.-uv.x));
  float detail=smoothstep(.24,.74,noise);
  vec3 heat=vec3(1.,.142,.013)*(.30*skirt+.91*core)+vec3(.58,.52,.17)*core*detail;
  outColor=vec4(heat*strength*fade*(.13+detail),0.);
}
`

const glow=optics+`
uniform vec2 pressureWave;
out vec4 outColor;
void main(){
  if(before())discard;
  vec3 ray=viewRay(gl_FragCoord.xy);
  float depth=dot(-eye(),ray);
  vec3 closest=eye()+ray*depth;
  float radius=length(closest);
  if(radius>.83||radius<.28)discard;
  vec4 clip=project(closest-ray*.036);
  gl_FragDepth=.5+.5*clip.z/clip.w;
  float d=max(0.,radius-.285);
  float power=(.45+.71*energy+burst()*.64)*(1.-smoothstep(.45,.83,radius));
  // Scattered light follows the outward pressure front of the same flash
  // that drives the sparks. Fade out before reaching the outer corona.
  float wave=exp(-sq((d-pressureWave.x)/.046))*pressureWave.y;
  power+=1.6*wave*(1.-smoothstep(.34,.51,d));
  // Sample the field along the limb in rotating object space. Fine rays
  // die away first, leaving a much softer outer scattering envelope.
  vec3 hot=vec3(.16,.046,.009)*exp(-d*15.)+vec3(.019,.007,.002)*exp(-d*4.);
  if(d<.19){
    vec3 axis=closest/radius;
    axis.xz=turn(-phase())*axis.xz;
    float wind=cloud(axis*5.+d*3.);
    float plume=n(axis*82.+wind*9.+d*13.);
    float rays=sq(smoothstep(.33,.7,wind))*(.18+sq(plume));
    hot+=vec3(.92,.196,.018)*exp(-d*43.)*(.09+1.95*rays);
    hot+=vec3(1.26,.54,.131)*exp(-d*151.)*(.24+.93*plume);
  }
  outColor=vec4(hot*power,0.);
}
`

function additive(gl){
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  gl.depthMask(false)
}

export const corona=[
  {
    fragment:glow,
    draw(gl,small,pass){
      if(pass===1||pass===4)return
      additive(gl)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  },
  {
    vertex:ribbons,
    fragment:flames,
    draw(gl,small,pass){
      if(pass!==1&&pass!==4)gl.drawArraysInstanced(gl.TRIANGLES,0,64*6,14*7)
    }
  },
  {
    vertex:particles,
    fragment:sparks,
    draw(gl,small,pass){
      if(pass!==1&&pass!==4)gl.drawArraysInstanced(gl.TRIANGLES,0,6,sparkCount+1100)
    }
  }
]
