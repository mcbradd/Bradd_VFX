import {optics} from './orrery-optics.js?v=1'
import {lighting,lightSpace} from './orrery-glass.js?v=27010181'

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
vec2 wallDistance(vec3 start,vec3 ray){
  return (radius-start.xz*sign(ray.xz))/max(abs(ray.xz),vec2(.000001));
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
  float sun=exp(-dot(p-vec2(.22,1.28),p-vec2(.22,1.28))*2.);
  float gleam=.032+.93*sq(caustic)+.74*sq(bubbles)+.4*sq(waviness.y);
  return power*gleam*(.045+.67*sat((p.y+.95)*.58)+6.8*sun)*tint;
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
  float x=p.x+.015*sin(p.x*17.+tier)+tier;
  float seed=hash(floor(x*13.)+tier*73.);
  float u=fract(x*13.)-.5;
  float top=.25+.18*seed;
  vec3 book=mix(vec3(.089,.017,.007),vec3(.013,.037,.032),step(.6,seed));
  book*=.3+.8*seed;
  float foil=max(stripe(y-.084,.009,blur),stripe(top-y-.049,.013,blur));
  book+=gold*.21*foil;
  book*=edge(y-top,blur)*(.36+sat(1.-4.*u*u))*(.64+.49*seed);
  float divider=abs(mod(p.x+.5,1.)-.5);
  float joint=min(divider,min(y,.49-y));
  vec3 walnut=vec3(.091,.031,.01)*timber(p,12.);
  walnut+=gold*.16*stripe(joint-.018,.004,blur);
  return mix(book,walnut,edge(joint-.028,blur))*.24;
}
vec3 masonry(vec3 pos,float blur,float key){
  float x=abs(pos.x),y=pos.y;
  vec2 win=vec2(x-3.06,y);
  float d=arch(win,1.12);
  float lit=key*mix(.95,.086,smoothstep(-.35,.35,pos.x));
  float wear=n(vec3(pos.xy*19.,1.));
  float mineral=.47+.36*wear+.43*n(vec3(pos.xy*3.,3.));
  vec3 stone=vec3(.009,.012,.016)*mineral;
  if(d>.32&&y>-.95){
    if(x>.51||y>2.4)stone=shelves(pos.xy,blur);
    else{
      // Inlaid double doors, seen in the negative space between the gimbals.
      vec2 q=vec2(x-.25,y-.55);
      float panel=box(q,vec2(.213,1.41));
      stone=vec3(.014,.005,.003)*timber(pos.yx,19.);
      stone+=gold*.036*(stripe(panel,.011,blur)+stripe(panel+.045,.004,blur));
      stone+=gold*.022*stripe(length(q*vec2(1.,.33))-.16,.012,blur);
    }
  }
  if(y<-.9){
    float cove=box(vec2(mod(x+.32,.64)-.32,y+1.16),vec2(.255,.19));
    stone=vec3(.035,.012,.005)*timber(pos.xy,11.);
    stone*=.44+.74*edge(abs(cove)-.018,blur);
    stone+=gold*.03*stripe(y+.94,.009,blur);
  }
  float bevel=stripe(d-.19,.047,blur)+stripe(d-.084,.014,blur);
  vec3 frame=stone*(.34+.46*sat(d*8.))+.027*sky*bevel*mineral;
  frame+=gold*.12*mineral*(stripe(d-.244,.012,blur)+stripe(d-.051,.009,blur));
  frame+=sky*.088*stripe(d-.008,.012,blur);
  float lod=clamp(log2(360.*blur),.15,4.6);
  vec3 pane=glassLight(win,lit,lod);
  float spill=exp(-abs(d)*4.)*smoothstep(-.9,1.,y);
  return mix(frame,pane,edge(d,blur))+lit*sky*(.012*spill+.011*bevel);
}
vec3 galleryFloor(vec3 p,vec3 ray,float blur){
  float r=length(p.xz);
  float a=atan(p.x,p.z);
  float plank=floor(p.x/.266);
  vec2 board=vec2(p.z+hash(plank)*3.5,mod(p.x,.266));
  float seam=min(.133-abs(board.y-.133),abs(mod(board.x,3.5)-1.75));
  float grain=timber(board,plank);
  float weather=cloud(vec3(p.xz*4.,11.));
  vec3 oak=mix(vec3(.135,.077,.044),vec3(.205,.189,.163),sat(weather*1.9-.64));
  oak*=max(.07,grain)*(.49+.5*hash(plank))*(.18+.82*smoothstep(.001,.011,seam));
  float iron=length(vec2(abs(mod(board.x,3.5)-1.75)-.036,abs(board.y-.133)-.084));
  oak*=1.-.83*edge(iron-.012,blur);
  // Radial walnut veneer, ebony dividers and a shell compass rose.
  float sector=abs(fract(a*8./TAU+.5)-.5);
  float rayTip=abs(fract(a*16./TAU+.5)-.5);
  float star=edge(rayTip-.58*(1.55-r),blur*2.);
  float pearl=timber(vec2(r,sector*r),31.);
  vec3 walnut=vec3(.135,.043,.013)*max(.05,pearl);
  walnut=mix(walnut,vec3(.38,.24,.104)*(.42+weather),star);
  float brass=max(stripe(r-1.59,.016,blur),stripe(r-1.71,.009,blur));
  brass=max(brass,stripe(r-1.64,.033,blur)*stripe(fract(a*160./TAU+.5)-.5,.105,12.*blur));
  walnut+=brass*gold*.76;
  float polish=edge(r-1.75,blur);
  vec3 base=mix(oak,walnut,polish);
  vec3 l=sunlight(p,4.2)*transmission(p,.001);
  vec3 sun=vec3(1.,.36,.084)*flare()/(.67+r*r);
  float ao=smoothstep(.578,.91,r);
  float candle=exp(-sq((abs(p.x)-3.34)/.8)-sq((p.z+3.85)/.54));
  float shadow=smoothstep(.04,.67,abs(p.z+3.99)+2.*max(abs(abs(p.x)-3.34)-.83,0.));
  float rub=clamp(.69*weather+.35*grain+.2*polish,.15,1.);
  vec3 lit=base*(.135*sky+1.42*l+.46*sun*ao)*rub*mix(1.,shadow,candle);
  lit+=gold*.056*candle*rub*shadow;
  // Reflect only the matching bank of windows, broadened by the open grain.
  vec3 bounce=reflect(ray,normalize(vec3(.024*(weather-.5),1.,.019*(grain-.5))));
  vec2 wall=wallDistance(p,bounce);
  vec3 q=p+min(wall.x,wall.y)*bounce;
  if(wall.x<wall.y)q.xz=q.zx;
  vec2 w=vec2(abs(q.x)-3.06,q.y);
  float d=arch(w,1.12);
  float fresnel=pow(1.-sat(-ray.y),4.);
  float coat=mix(.038,.27,polish)*(.28+.92*grain);
  vec3 pane=glassLight(w,(q.z<0.&&q.x<0.)?.8:.19,5.1-.8*polish);
  lit+=pane*edge(d,.19)*coat*(.29+fresnel);
  lit+=sun*coat*(.03+pow(sat(dot(bounce,normalize(-p))),38.));
  lit+=coat*brass*sky*.31*sat(bounce.y+.4);
  float socket=length(vec2(min(abs(abs(p.x)-1.72),abs(abs(p.x)-4.51)),abs(p.z)-4.94));
  lit*=.16+.84*smoothstep(.19,.49,socket);
  return lit*(.07+.93*ao);
}
vec3 column(vec3 p,vec3 N,float blur){
  float a=atan(N.x,N.z);
  float flute=cos(22.*a);
  float grain=n(p*43.);
  float veins=cloud(p*6.+grain*.17);
  float cap=min(abs(p.y+.92),abs(p.y-2.38));
  float gilt=max(stripe(cap-.15,.012,blur),stripe(cap-.063,.046,blur));
  gilt=max(gilt,stripe(cap-.218,.008,blur));
  float rim=pow(sat(1.-abs(N.x)),4.);
  vec3 basalt=vec3(.012,.018,.022)*(.47+veins+grain*.21)*(.71+.31*flute);
  basalt+=sky*.011*stripe(veins-.58,.008,.018);
  vec3 metal=gold*(.035+.17*rim+.074*sq(cos(a*9.)));
  return (mix(basalt,metal,gilt)*(.39+.62*grain)+sky*.039*pow(abs(N.x),7.))*(.23+.77*smoothstep(floorY,floorY+.41,p.y));
}
// Two walnut presses flank the stair. The angle of incidence controls the
// highlight on the French polish. Candle positions also drive the floor pools.
vec3 furnishings(vec3 ro,vec3 ray,vec3 result,inout float limit,float blur){
  if(ray.z>=-.001)return result;
  float plane=(-4.31-ro.z)/ray.z;
  vec3 samplePos=ro+ray*plane;
  if(plane<0.||abs(abs(samplePos.x)-3.34)>1.45||samplePos.y>.36)return result;
  float signX=sign(samplePos.x);
  ro.x*=signX;
  ray.x*=signX;
  vec3 center=vec3(3.34,-1.056,-4.31);
  vec3 halfSize=vec3(.83,.364,.317);
  vec3 a=(center-halfSize-ro)/ray,b=(center+halfSize-ro)/ray;
  vec3 lower=min(a,b),upper=max(a,b);
  float t=max(max(lower.x,lower.y),lower.z);
  if(t>0.&&t<min(limit,min(upper.x,min(upper.y,upper.z)))){
    limit=t;
    vec3 p=ro+t*ray-center;
    bool side=t==lower.x,top=t==lower.y;
    vec2 uv=side?p.zy:top?p.xz:p.xy;
    vec2 panel=vec2(side?uv.x:mod(uv.x,.415)-.2075,uv.y);
    float frame=box(panel,vec2(side?.241:.154,.229));
    float knob=length(panel-vec2(0.,.068));
    float bevel=min(abs(abs(p.y)-.316),abs(abs(p.y)-.287));
    float pore=timber(uv,6.);
    vec3 wood=vec3(.068,.017,.004)*pore;
    vec3 trim=gold*(.023+.087*sq(cos(uv.x*9.))+.042*pore);
    vec3 face=wood*(.47+.5*edge(abs(frame)-.037,blur));
    face+=trim*(stripe(frame,.007,blur)+stripe(bevel,.006,blur));
    face*=.25+.65*sat(.58+p.y);
    face+=trim*edge(knob-.029,blur);
    face+=vec3(.078,.031,.006)*pow(sat(1.-abs(uv.x+.43)),9.);
    result=top?wood*1.44+gold*pow(sat(.97-abs(p.x+.34)),9.):face;
    if(before())result=vec3(top?.19:.052);
  }
  if(!before()){
    for(int i=0;i<7;i++){
      float seed=hash(float(i)+63.*signX);
      float x=2.71+float(i)*.126+step(3.5,float(i))*.45+.042*seed;
      float h=.082+.24*seed;
      vec3 base=vec3(x,-.692,-4.41+.19*hash(float(i)*41.+signX));
      vec2 v=ro.xz-base.xz;
      float d=dot(ray.xz,ray.xz),e=dot(v,ray.xz);
      float k=e*e-d*(dot(v,v)-.00142);
      if(k>0.){
        float nearT=(-e-sqrt(k))/d;
        float y=ro.y+nearT*ray.y-base.y;
        if(nearT>0.&&nearT<limit&&y>=0.&&y<=h){
          limit=nearT;
          float edgeLight=sqrt(k)*26.;
          result=gold*(.054+.36*pow(y/h,3.))*(.22+.64*edgeLight);
          if(y<.084)result=gold*(.014+.36*pow(edgeLight,7.));
        }
      }
      float flicker=sin(phase()*27.+seed*51.)*.5+.5;
      vec3 delta=base+vec3(.008*flicker,h+.054,0.)-ro;
      float z=dot(delta,ray);
      if(z<0.||z>limit+.11)continue;
      vec3 p=delta-z*ray;
      float glow=exp(-length(p)*10.);
      p.y*=.55;
      float core=exp(-dot(p,p)*1870.);
      result+=vec3(1.,.36,.065)*(.21*glow+4.*core)*(.68+.32*flicker);
    }
  }
  return result;
}


// Integrate only inside the projected width of the lancet. A second, narrower
// opening in the clouds picks out the rose. Mips filter its leadwork in depth.
vec3 aisle(vec3 ro,vec3 ray,float limit){
  vec2 uv=sunlightUV(ro);
  vec2 d=sunlightUV(ro+ray)-uv;
  vec2 h=(vec2(.01,.99)-uv.x)/(abs(d.x)<1e-6?1e-6:d.x);
  float a=max(0.,min(h.x,h.y)),b=min(limit,max(h.x,h.y));
  if(b<=a)return vec3(0.);
  vec3 sum=vec3(0.);
  float stepSize=(b-a)/24.;
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec2 spot=vec2(.43+.07*sin(phase()),.31+.04*cos(phase()));
  float lod=clamp(log2(length(d*vec2(512.,1024.))*stepSize),2.3,4.65);
  for(int i=0;i<24;i++){
    float t=a+(float(i)+jitter)*stepSize;
    vec2 q=uv+d*t;
    vec3 p=ro+ray*t;
    vec3 tint=textureLod(glass,q,lod).rgb;
    vec2 k=(q-spot)*vec2(3.4,8.6);
    float sun=exp(-dot(k,k))+.16*exp(-sq((q.y-.62)*16.));
    float bars=.17+.83*sq(sin(13.*q.x+19.*q.y));
    bars*=.76+.48*sq(sin(37.*q.x-27.*q.y+phase()));
    float shadow=transmission(p,.002);
    sum+=tint*(.055+sun*bars)*shadow;
  }
  float forward=pow(sat(dot(ray,normalize(vec3(-slope(),-1.)))),7.);
  return sum*stepSize*(.36+.81*forward)*vec3(.88,1.04,1.22);
}
void main(){
  vec3 ro=eye(),ray=viewRay(gl_FragCoord.xy);
  vec2 plane=wallDistance(ro,ray);
  float t=min(plane.x,plane.y);
  float floorDist=(floorY-ro.y)/ray.y;
  float ceiling=(5.4-ro.y)/ray.y;
  int surface=0;
  if(ceiling>0.&&ceiling<t){t=ceiling;surface=1;}
  if(floorDist>0.&&floorDist<t){t=floorDist;surface=2;}
  for(int i=0;i<5;i++){
    float front=(-3.61-.24*float(i)-ro.z)/ray.z;
    float top=(floorY+.09*float(i+1)-ro.y)/ray.y;
    float hit=max(top,front);
    if(ray.z<0.&&ray.y<0.&&hit>0.&&hit<t&&abs(ro.x+hit*ray.x)<2.03){
      t=hit;surface=top>front?3:4;
    }
  }
  vec3 normal=vec3(0.,1.,0.);
  for(int i=0;i<4;i++){
    // Pairs of fluted pillars stand clear of the wall on all four sides.
    vec2 dir=vec2(i<2?1.72:4.51,4.94);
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
      vec3 q=p;
      if(plane.x<plane.y)q.xz=q.zx;
      color=masonry(q,blur,plane.x>plane.y&&q.z<0.?1.44:.13);
    }else if(surface==2)color=galleryFloor(p,ray,blur);
    else if(surface==3||surface==4){
      float nosing=abs(mod(p.z+3.61+.12,.24)-.12);
      color=vec3(.023,.016,.012)*(.27+timber(p.xy,28.));
      color+=gold*.077*stripe(nosing-.016,.007,blur);
      color*=surface==4?.29:1.;
      color+=sunlight(p,3.)*vec3(.32,.24,.15);
    }else if(surface==5)color=column(p,normal,blur);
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

const particles=optics+lightSpace+`
out vec2 uv;
out float intensity;
out float tint;
const float drag=${drag};
const float lifetime=${sparkLife}.;
const float gravity=${gravity};
float random(int index,int k){return index<144?float((index*k+37)%149)/149.:hash(float(index*k));}
void main(){
  int i=gl_InstanceID;
  int k=gl_VertexID;
  uv=vec2(k==1||k>3,k==2||k==3||k==5)*2.-1.;
  float clock=phase();
  float pulse=burst();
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
  float flare=1.+pulse*1.3;
  intensity=visibility*(.35+.65*energy)*flare*(.52+.48*random(i,17));
  tint=1.;
  if(i>=${sparkCount}){
    // Dust drifts on closed paths in the window light.
    float offset=hash(float(i)*11.);
    pos=vec3(5.*random(i,53)-2.5,3.*random(i,89)-1.12,5.*random(i,79)-3.7);
    pos+=.13*vec3(sin(clock+a),cos(clock+a),sin(clock-a))+.19*offset;
    velocity=vec3(0.);
    vec2 q=(sunlightUV(pos)-vec2(.45,.36))*vec2(2.5,5.);
    intensity=(.06+1.06*exp(-dot(q,q)))*(.38+.62*sq(sin(clock+a)));
    tint=0.;
    size*=1.29;
    intensity*=smoothstep(.12,.8,dot(eye()-pos,cameraAxis()));
  }
  vec2 projected=vec2(dot(velocity,right),dot(velocity,up));
  vec2 dir=normalize(projected+vec2(.00001));
  float extent=size*2.9+length(projected)*(.013+.031*pulse);
  vec2 offset=dir*(uv.x*extent)-vec2(dir.y,-dir.x)*(uv.y*size*2.9);
  gl_Position=project(pos+right*offset.x+up*offset.y);
}
`

const sparks= `
in vec2 uv;
in float intensity;
in float tint;
out vec4 outColor;
void main(){
  if(before())discard;
  float core=exp(-sq(uv.y*3.)-sq(uv.x*(3.-1.5*tint)));
  float halo=exp(-dot(uv,uv)*2.9);
  vec3 color=mix(vec3(.59,.83,.99),vec3(1.,.52,.16),tint);
  outColor=vec4(intensity*(color*(core+.26*halo)+vec3(.35,.63,.68)*core*core),0.);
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
  float strand=mod(id,7.)-3.;
  uv=vec2((float(segment)+float(k==1||k>3))/64.,float(k==2||k==3||k==5)*2.-1.);
  float t=uv.x,clock=phase(),seed=hash(group*91.);
  float angle=group*2.39996+.17*sin(clock+group)+clock;
  float tilt=.72*(hash(group*37.)-.5);
  vec3 radial=vec3(cos(angle)*cos(tilt),sin(angle)*cos(tilt),sin(tilt));
  vec3 side=vec3(-sin(angle),cos(angle),0.);
  vec3 normal=cross(radial,side);
  float activity=.55+.45*sin(clock*3.+5.*seed);
  float pulse=burst();
  float bend=sin(t*TAU*.5);
  float amplitude=(.045+.071*seed)*(.56+.44*activity)*(1.+.75*pulse);
  float noisy=n(vec3(14.*t,seed*45.+strand*.16,2.*sin(clock)+6.));
  float rise=amplitude*bend*(1.+.3*sin(13.*t+3.*clock)+.37*(noisy-.5));
  float drift=(t-.5)*(.08+.085*seed)+.017*sin(10.*t+clock*2.+seed*8.);
  drift+=.017*strand*bend+.023*bend*sin(t*15.+strand*.56+clock);
  float width=.022+.013*bend;
  ribbon=radial*(.274+rise)+side*(drift+uv.y*width)+normal*(.044*sin(t*TAU+seed*6.)+.012*strand);
  strength=(.34+.6*energy)*(.68+.32*activity)*(1.+.7*pulse)*(1.-.14*abs(strand));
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
  float phaseAngle=phase();
  vec3 wind=vec3(cos(phaseAngle),sin(phaseAngle),0.);
  float noise=cloud(ribbon*104.+wind*3.);
  float filament=uv.y+.63*(noise-.5)+.1*sin(uv.x*43.+phaseAngle*4.);
  float core=exp(-sq(filament*9.));
  float skirt=exp(-sq(filament*2.4));
  float fade=sin(uv.x*TAU*.5);
  float detail=smoothstep(.26,.71,noise);
  vec3 heat=vec3(1.,.33,.025)*(.28*skirt+.56*core)+vec3(.36,.54,.35)*core*detail;
  outColor=vec4(heat*strength*fade*detail,0.);
}
`

const glow=optics+`
out vec4 outColor;
void main(){
  if(before())discard;
  vec3 ray=viewRay(gl_FragCoord.xy);
  float radius=length(cross(eye(),ray));
  if(radius>.9)discard;
  float depth=dot(-eye(),ray);
  vec4 clip=project(eye()+ray*(depth-.28));
  gl_FragDepth=.5+.5*clip.z/clip.w;
  float falloff=abs(radius-.285);
  float haze=exp(-falloff*14.)+.49*exp(-falloff*4.);
  float power=(.39+.5*energy+burst()*.59)*(1.-smoothstep(.46,.81,radius));
  outColor=vec4(vec3(.305,.104,.032)*haze*power,0.);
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
