import {decodeWind} from './wind-codec.js?v=1'
import {flightPoint,flightRadius,panePoint} from './flight-world.js?v=64508'

// One 3D atlas per scale. A snapshot occupies a single brick. Constrain
// trilinear filtering to cell centres in that brick, then interpolate time.
const velocity=`
const vec3 pane=vec3(${panePoint.join(',')});
float shardHeat(vec3 p,vec3 bomb){
 float split=smoothstep(181.,185.,frame);
 float cool=exp(-.052*max(0.,frame-185.));
 float core=exp(-3.5*length(p-bomb))*mix(1.,.32*cool,split);
 vec3 runoff=pane+vec3(0.,min(.55,.035*max(0.,frame-181.)),0.);
 float film=exp(-3.5*length(p-runoff)-.033*max(0.,frame-181.));
 return core+split*.79*film;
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
// Resolve contacts smaller than the 22.5 cm flow cells. The carrier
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
void main(){
 gl_Position=vec4(3.,3.,3.,1.);
 gl_PointSize=1.;
 state=mixBits(uint(gl_VertexID)+11939u);
 float roll=rnd();
 float big=rnd();
 bool nearSet=roll<.38;
 bool spout=roll>.79;
 float life=nearSet?mix(22.,48.,rnd()):mix(42.,73.,rnd());
 float offset=rnd()*life;
 float cycle=floor((frame+offset)/life);
 float birth=cycle*life-offset;
 if(!spout)state=mixBits(state^uint(int(cycle)+37));
 vec3 seed=noise3();
 vec3 p,impulse=vec3(0.);
 float opacity=1.,thermal=0.;
 bool puff=false;
 if(spout){
   // Emission follows the pose, the incoming meteor and the hard
   // fragment. Flecks leave the lee side of the shock.
   float event=rnd();
   vec3 radial=normalize(noise3()-.5+vec3(.0001));
   float extent=rnd();
   puff=rnd()<.21;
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
     else impulse.y=-abs(impulse.y)*.75-.16;
     nearSet=true;
     thermal=windowHit?.2:.32;
   }else if(event<.88){
     int stride=int(floor(seed.x*4.));
     int f=stride==0?44:stride==1?61:stride==2?76:92;
     birth=float(f)+seed.y*5.;
     p=emission(f,1+(stride%2))+radial*.115;
     p.y=clamp(p.y,-.129,-.054);
     impulse=vec3(radial.x,-.53*abs(radial.y)-.14,radial.z)*(.57+extent);
     life=20.+seed.z*24.;
     nearSet=true;
     opacity=.7;
   }else{
     // Fine powder carried on the moving gauntlets and backpack.
     // A mixture of steady fallout and short, correlated packets
     // dislodged when the gloves come free and the arms recoil.
     birth=seed.x*359.;
     if(seed.z<.64)birth=(seed.x<.42?14.:seed.x<.76?181.:295.)+extent*16.;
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
   // Windblown banks, including a low, denser layer rolling over
   // the ground that lifts when the performer breaks through.
   p=localMin.xyz+seed*localSize*localMin.w;
   if(big>.77 && rnd()<.36)p.y=-.36*seed.y-.07;
   if(rnd()<.24)p.z-=2.2;
 }else{
   p=mix(vec3(-9.,-7.9,-8.),vec3(10.4,-.06,15.5),seed);
 }
 float age=frame-birth;
 if(age<0.||age>=life||insideLab(p))return;
 // Exact exponential drag with piecewise constant carrier speed. Accumulate
 // displacement analytically inside each fixed interval. Coarser particles
 // retain more inertia, settle faster, and turn more slowly in the curls.
 float mass=big*big;
 float drag=mix(11.,3.5,mass);
 float settling=puff?.026:mix(.043,.245,mass);
 float stride=nearSet?3.:5.;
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
   if(i==0)v+=w*(spout?.26:.91);
   float dt=h/24.,loss=1.-exp(-drag*dt);
   p+=w*dt+(v-w)*(loss/drag);
   // Deposited particles stop moving for the rest of this lifetime.
   if(p.y>=0.||insideLab(p))return;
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
 float floorFade=smoothstep(.0,.09,-p.y);
 if(floorFade<=0.)return;
 if(insideLab(p))return;
 vec3 world=anchored(p);
 vec4 clip=project(world);
 float z=clip.w;
 if(z<.19||max(abs(clip.x),abs(clip.y))>1.15*z)return;
 gl_Position=clip;
 float phase=age/life;
 float appear=smoothstep(0.,spout?.075:.17,phase)*(1.-smoothstep(.68,1.,phase));
 float depthFade=smoothstep(.22,.85,z)*(1.-smoothstep(10.,22.,z));
 // Tumbling irregular ash, with a rare softly defocused nearby fragment.
 float size=mix(.00094,.0061,pow(big,5.))*(nearSet?1.:2.04);
 if(!spout&&big>.988)size*=1.56;
 if(spout)size*=1.33;
 float aspect=resolution.x/resolution.y;
 float lens=(1152./704.)*resolution.y*min(1.,.55*aspect)*mix(1.,1.48,1.-smoothstep(.54,1.16,aspect));
 float radius=size*lens/z;
 float angle=6.283185*seed.y+age*(.032+seed.z*.17)+spinAngle*.24;
 float edge=abs(sin(angle));
 vec3 cv=turnCamera(v);
 vec2 screenMotion=cv.xy-cv.z*cameraPoint(world).xy/z;
 float exposure=length(screenMotion)*lens*(.0063+.004*big)/z;
 float blur=.44+resolution.y/704.*1.83*max(0.,1.4/z-.64);
 float major=radius+.5*exposure+blur;
 float minor=radius*(.24+.69*edge)+blur;
 if(puff){
   major=(.028+.054*seed.x+.124*phase)*lens/z;
   minor=major*(.38+.52*big);
 }
 float a=atan(screenMotion.y,screenMotion.x+.00001)-angle;
 float heading=angle+(mod(a+1.570796,3.141593)-1.570796)*smoothstep(.3,1.75,exposure);
 float diameter=clamp(2.*major,1.,puff?108.:30.);
 gl_PointSize=diameter;
 shape=vec4(cos(heading),sin(heading),major/max(.01,minor),puff?1.:0.);
 facet=vec3(seed.y,edge,seed.z);
 float cover=clamp(radius*radius/(major*minor),.0,1.);
 float sun=pow(max(0.,dot(normalize(turnCamera(vec3(.46,-.26,.85))),normalize(cameraPoint(world)))),4.);
 float rim=smoothstep(.54,.997,edge)*(.27+.73*rnd());
 float heat=thermal*exp(-age*.09)+(.1+.91*energy)*smoothstep(110.,120.,frame)*shardHeat(p,bomb);
 float light=clamp(.12+.42*sun+.53*rim+.68*heat,0.,1.);
 bool dark=rnd()<.49;
 vec3 ash=dark?vec3(.042,.028,.024):mix(vec3(.294,.249,.227),vec3(.96,.76,.57),light);
 ash+=vec3(.89,.31,.064)*heat*(.39+.61*rim);
 float alpha=opacity*floorFade*appear*depthFade*budget;
 alpha*=puff?.215*(.5+omega):min(.96,(.41+rim*.47+.24*omega)*sqrt(cover)*1.65);
 if(puff){
   // Fine powder catches the incandescent wake in transmission.
   float inner=smoothstep(.34,.96,heat);
   ash=mix(vec3(.082,.046,.033),vec3(.77,.37,.14),.21+.34*sun+.45*heat);
   ash=mix(ash,vec3(1.12,0.5,.067),inner);
   alpha*=1.-0.69*inner;
 }
 // Accumulated soot veils pale flakes away from direct furnace
 // light. Leave lofted powder and hot debris lit from within.
 if(!dark && !puff){
   float soot=smoothstep(60.,136.,frame)*(1.-smoothstep(222.,287.,frame));
   float shadow=soot*(1.-smoothstep(.075,.58,heat));
   ash*=1.-shadow*vec3(.31,.33,.34);
 }
 if(pass==2)ash=ash*1.18+vec3(.14,.122,.099);
 pigment=vec4(ash,alpha);
}`
const grainPixel=`
in vec4 pigment;
in vec4 shape;
in vec3 facet;
out vec4 pixel;
void main(){
 if(view()==1)discard;
 vec2 q=gl_PointCoord*2.-1.;
 q=mat2(shape.x,-shape.y,shape.y,shape.x)*q;
 q.y*=shape.z;
 float r=dot(q,q);
 if(r>1.)discard;
 float a;
 if(shape.w>.5){
   a=(1.-r)*(1.-r);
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
// R is extinction, G the warm fraction, B a depth guide, A hot backscatter.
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
out vec4 pixel;
vec3 inverseTurn(vec3 v){
 return vec3(dot(v,turnCamera(vec3(1,0,0))),dot(v,turnCamera(vec3(0,1,0))),dot(v,turnCamera(vec3(0,0,1))));
}
float noiseAt(vec3 p){return textureLod(field,p/64.,0.).r;}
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
 float stop=min(z*length(slope),20.);
 float t=frame/24.;
 float phase=pow(max(0.,dot(dir,normalize(vec3(.52,-.20,.83)))),5.);
 float pulse=exp(-abs(frame-127.)*.056)+exp(-abs(frame-346.)*.065);
 // A crosswind pushes the overcast east. Directional fill drops
 // under the cloud bank while grazing light from the vent survives.
 float lee=1.-smoothstep(.064,.42,dir.x+.05*dir.z);
 float lid=smoothstep(.015,.21,-dir.y)*lee*(1.-.78*smoothstep(183.,263.,frame));
 float strength=(.53+.73*energy);
 float tr=1.,light=0.,heat=0.;
 // Midpoint samples avoid stippling across the fast, hot wake.
 float jitter=.5;
 float dt=stop/float(STEPS);
 for(int i=0;i<STEPS;i++){
   vec3 p=eye+dir*((float(i)+jitter)*dt);
   float local=localWeight(p);
   vec4 u=local>=1.?localFlow(p,frame):valleyFlow(p,frame);
   if(local>0. && local<1.)u=mix(u,localFlow(p,frame),local);
   float spin=smoothstep(.03,.54,u.w);
   // Displace the fine layer with the local velocity and advect two
   // shearing sheets of airborne fines past each other.
   vec3 q=p-vec3(-.43+.26*(wind-.5),.041,-.18)*t;
   vec3 v=q*vec3(1.29,2.59,1.21)-u.xyz*.49;
   float n=noiseAt(v);
   float m=noiseAt(v*2.9+vec3(.4*t,1.91*n,.17*t)-u.xyz*.67);
   float dust=smoothstep(.36,.77,.69*n+.31*m);
   float ground=exp(-abs(p.y+.23+.105*max(0.,p.z)) * 2.2);
   float lifted=smoothstep(.12,1.09,-u.y)*(.18+.82*dust);
   float gust=spin*(.19+1.43*dust)+lifted;
   // Sheets of fines shear over the shelf and roll up around
   // obstructions. The boundaries are fixed in lab metres.
   float bank=sin(1.85*q.z+.93*q.x+1.47*n);
   float sheet=exp(-abs(p.y+.37+.19*bank+.24*u.y+.09*spin)*4.7);
   float strata=smoothstep(.36,.64,n*.48+m*.52)*sheet;
   float air=.006+.013*dust+.032*ground*dust+.023*gust+.164*strata;
   float crater=exp(-.44*length(p-vec3(5.845,-3.12,10.6)));
   float lost=tr*(1.-exp(-air*dt*strength));
   float bounce=(.088+.51*phase+.15*dust)*(1.-.78*lid);
   bounce+=.075*ground+.24*lifted;
   light+=lost*min(1.,bounce);
   heat+=lost*crater*(.74+3.9*pulse);
   tr-=lost;
 }
 // Integrate the compact ember separately. Coarse quadrature would
 // otherwise strobe as the shell crosses two successive sample planes.
 if(frame>=111.){
   float split=smoothstep(181.,185.,frame);
   vec3 runoff=pane+vec3(0.,min(.55,.035*max(0.,frame-181.)),0.);
   vec3 delta=mix(bomb,runoff,split)-eye;
   float hit=dot(delta,dir);
   float separation=length(delta-dir*hit);
   float range=smoothstep(-.44,.38,hit)*smoothstep(-.55,.51,stop-hit);
   heat+=.264*exp(-3.7*separation)*range*exp(-.033*max(0.,frame-188.))*strength;
 }
 pixel=vec4(1.-tr,light,z/(z+4.),heat);
}`

async function getWind(file){
 const version=file==='ash'?5:4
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

export async function prepareAir(api,field){
 const {gl,program,bind,afterLinks}=api
 const coarse=matchMedia('(pointer:coarse)').matches
 const fleck=program(grains,grainPixel)
 const fog=program(fullscreen,suspension.replaceAll('STEPS',coarse?'11':'19'))
 const jobs=await Promise.all([loadVolume('ash',181),loadVolume('weather',91)])
 if(!gl.isTexture(field))throw Error('Context changed while preparing ash')
 const local=upload(gl,jobs[0],6,6),valley=upload(gl,jobs[1],5,4)
 const surface=gl.createFramebuffer(),layer=gl.createFramebuffer()
 const color=texture2D(gl,gl.LINEAR),depth=texture2D(gl,gl.NEAREST),mist=texture2D(gl,gl.LINEAR)
 gl.bindTexture(gl.TEXTURE_2D,null)
 const uniforms=p=>Object.fromEntries(['bomb','sources','budget','localAir','valleyAir','localMin','valleyMin','localSize','valleySize','sceneDepth','fogSize','field'].map(k=>[k,gl.getUniformLocation(p,k)]))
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
     check()
     gl.bindTexture(gl.TEXTURE_2D,null)
   }
   s.surface=surface
 }
 function draw(s){
   if(!s.surface)return
   const clast=flightPoint([0,0,0],s.frame)
   function setup(shader,u){
     bind(shader,s)
     gl.uniform3fv(u.bomb,clast)
     gl.uniform1i(u.localAir,5)
     gl.uniform1i(u.valleyAir,6)
     gl.uniform4fv(u.localMin,local.corner)
     gl.uniform4fv(u.valleyMin,valley.corner)
     gl.uniform3fv(u.localSize,local.shape)
     gl.uniform3fv(u.valleySize,valley.shape)
   }
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,local.map)
   gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_3D,valley.map)
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sources)
   gl.enable(gl.DEPTH_TEST)
   gl.depthMask(false)
   gl.enable(gl.BLEND)
   gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   setup(fleck,particles)
   gl.uniform1i(particles.sources,0)
   gl.uniform1f(particles.budget,(coarse?1.28:1.)*(.47+.83*s.energy))
   gl.drawArrays(gl.POINTS,0,coarse?29400:55400)
   gl.disable(gl.BLEND)
   gl.blendFunc(gl.ONE,gl.ZERO)
   gl.depthMask(true)
   gl.disable(gl.DEPTH_TEST)
   gl.bindFramebuffer(gl.FRAMEBUFFER,layer)
   gl.viewport(0,0,sw,sh)
   gl.bindTexture(gl.TEXTURE_2D,depth)
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_3D,field)
   setup(fog,volume)
   gl.uniform1i(volume.sceneDepth,0)
   gl.uniform1i(volume.field,2)
   gl.uniform2f(volume.fogSize,sw,sh)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.viewport(0,0,w,h)
   gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_3D,null)
   gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_3D,null)
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null)
 }
 return {begin,draw,color,depth,mist}
}
