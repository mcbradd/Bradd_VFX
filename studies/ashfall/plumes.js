import {ventPoint} from './flight-world.js?v=64283'
// Raymarch the gases above the fixed caldera vents. Each box is an
// integration domain in world metres. The opaque summit hides the roots.
const vs=`
uniform vec3 origin;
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
 location=origin+vec3(0.,-3.72,0.)+q*vec3(5.2,4.,4.);
 gl_Position=project(anchored(location));
}`
const fs=`
uniform sampler3D field;
uniform vec3 origin;
uniform float activity;
in vec3 location;
out vec4 pixel;
float n(vec3 x){return texture(field,x/64.).r;}
float turb(vec3 q){
 return .49*n(q)+.28*n(q*2.1)+.14*n(q*4.47)+.07*n(q*9.3)+.02*n(q*18.8);
}
void main(){
 vec3 v=normalize(cameraPoint(anchored(location)));
 vec3 ray=vec3(dot(v,turnCamera(vec3(1,0,0))),dot(v,turnCamera(vec3(0,1,0))),dot(v,turnCamera(vec3(0,0,1))));
 vec3 p=location-origin;
 vec3 toEdge=(sign(ray)*vec3(5.2,4.,4.)-p-vec3(0.,3.72,0.))/ray;
 float farT=min(toEdge.x,min(toEdge.y,toEdge.z));
 // Only integrate from the entry face. The camera stays outside each box.
 if(farT<.01)discard;
 float t=frame/24.;
 // A small stationary stratum offset breaks up slice edges without
 // introducing a moving screen door at the lower touch sample count.
 vec3 hash=fract(gl_FragCoord.xyx*vec3(.1031,.1030,.0973));
 hash+=dot(hash,hash.yzx+33.33);
 float start=.3+.4*fract((hash.x+hash.y)*hash.z);
 float stepT=farT/float(STEPS);
 vec3 sum=vec3(0.);
 float tr=1.;
 float rush=activity*(.69+.47*energy);
 for(int i=0;i<STEPS;i++){
   vec3 q=p+ray*((float(i)+start)*stepT);
   float height=-q.y;
   if(height<-.09||height>7.46)continue;
   float base=smoothstep(-.09,.55,height);
   float cap=1.-smoothstep(4.65,7.45,height);
   bool summit=origin.x>5.;
   float spread=.58+height*.231+.17*rush;
   q.x+=(.238+(.5-wind)*.41)*height;
   q.z-=.08*height;
   float r=length(q.xz)/spread;
   if(!summit && r>2.6)continue;
   if(summit && (height>=3.3||r>3.9))continue;
   // Warp moves the summit in XZ by at most .36 * sqrt(.5).
   // Beyond this padded radius the taper gives exactly zero density.
   if(summit && length(vec2(q.x-.162*height,q.z))>2.58)continue;
   vec3 uv=q*vec3(1.23,.93,1.23)+vec3(.08*t,.59*t,.046*t);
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
     w+=warp*.36;
     float h=.22+rise*.12+fall*.12;
     float l=length((w-vec3(.12,h,.12))*vec3(1.07,1.35,1.06));
     float ruff=length((w-vec3(-.34,h-.27,-.14))*vec3(1.26,1.11,1.22));
     float skirt=length((w-vec3(.58,h-.17,.16))*vec3(.89,1.36,.93));
     float bowl=max(max(.67-l,.66-ruff),.52+.17*loft-skirt);
     float drift=-.152+loft*.07+dispersal*.09;
     // A stem column mushrooms under the inversion layer. The upper
     // lobe rises through the first burst and detaches in the crosswind.
     float capY=.766+loft*.165+dispersal*.664+fall*.126;
     vec3 crown=w-vec3(-.22-drift,capY,.06);
     float pillar=.535+.21*dispersal-length(crown*vec3(.85,1.16,1.15));
     float ear=.48+.17*dispersal-length((crown-vec3(1.09-.15*dispersal,.122*dispersal-.11,-.11))*vec3(.89,1.04,1.02));
     float curl=.23+.123*loft-.247*dispersal;
     float wisp=curl-length((crown-vec3(.53,.89,.35))*vec3(.69,1.28,1.02));
     float billow=max(max(pillar,ear),wisp)-1.6*(1.-smoothstep(142.,188.,frame));
     float chute=.335-length(w.xz)*.86;
     float mass=max(bowl, max(billow,chute-1.6*smoothstep(1.2,2.25,height)));
     float turbulent=mass+.81*(f-.5)+.66*(turb(uv*4.37+.64*warp)-.5);
     shape=smoothstep(-.065,.28,turbulent)*(.66+.64*f);
     shape*=mix(.75,1.,rise)*onset;
     shape*=1.-smoothstep(2.65,3.3,height);
     shape*=smoothstep(-.09,.09,height);
     shape*=1.-smoothstep(1.55,2.3,length(w.xz));
     if(shape<=0.)continue;
     float density=shape*stepT*4.44;
     float roll=n(w*3.2+warp+vec3(0.,-.6*t,1.));
     float a=1.-exp(-density);
     float edge=smoothstep(-.13,1.46,w.x+.62*warp.x-.31*w.z);
     vec3 ash=mix(vec3(.108,.049,.034),vec3(.49,.234,.102),edge*.37+.146*f);
     ash+=vec3(.235,.109,.052)*(.28+.72*edge)*smoothstep(.24,.64,roll+.27*warp.x);
     ash+=vec3(.68,.31,.13)*exp(-2.73*shape)*(.32+.68*edge)*(.39+f);
     float fire=exp(-max(0.,height-.24)*2.15)*(.19+.56*rush);
     ash+=vec3(.596,.204,.038)*fire*(.49+f);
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
   float midLobe=1.+.24*climb-length((puff-vec3(.66+.55*climb,2.34,-.2))*vec3(.84,1.11,1.04));
   float lean=.14+.59*climb+.34*smoothstep(152.,272.,frame);
   float bud=.73+.46*climb+.343*smoothstep(170.,283.,frame)
             -length((puff-vec3(lean,3.36,.21))*vec3(.87,1.25,.98));
   float shoulder=.74*climb-length((puff-vec3(1.335,2.76,-.34))*vec3(1.4,.98,1.32));
   float rolls=max(max(baseLobe,midLobe),max(bud,shoulder));
   vec2 local=off/radius;
   float d=length(local);
   float capNoise=turb(uv*3.9+warp*1.96);
   float windLift=smoothstep(119.,225.,frame);
   float mushroom=.57*climb+.69*windLift-length((puff-vec3(1.75,3.86,.06))*vec3(.85,1.19,1.14));
   float core=max(max(1.-d,rolls),mushroom)+.91*(f-.5)+.84*(capNoise-.5);
   float fine=n(uv*7.63+warp*3.2);
   core+=.31*(fine-.5);
   float opacity=smoothstep(-.06,.45,core);
   if(opacity==0.)continue;
   float density=opacity*base*cap*(1.06+rush)*1.73;
   float a=1.-exp(-stepT*density);
   // Light penetrates the thinner, sunward edges, with each pocket
   // of ash attenuating the next. A separate warm bounce rises from
   // the lava below the column.
   float shadow=n(uv*1.8+warp*1.64+vec3(.52,-.19,-.17));
   float rim=smoothstep(-.50,1.41,local.x+.54*local.y+.68*(.52-shadow));
   rim*=.55+.45*(1.-smoothstep(2.33,4.82,height));
   float scatter=exp(-(2.78+.5*climb)*max(core,0.))*rim;

   float low=exp(-max(0.,height-.39)*.83);
   vec3 c=vec3(.048,.023,.018)+vec3(.125,.068,.046)*f;
   c+=vec3(1.02,.49,.226)*scatter*(.08+.86*f+.84*fine);
   c+=vec3(.69,.322,.154)*low*(.34+rush)*(.2+f+.73*fine);
   float spill=smoothstep(3.65,6.4,height)*(.13+.87*capNoise);
   c+=vec3(.233,.106,.051)*spill;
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
   u=Object.fromEntries(['field','origin','activity'].map(k=>[k,gl.getUniformLocation(shader,k)]))
 })
 return s=>{
   if(s.pass===1||s.pass===4)return
   bind(shader,s)
   gl.bindVertexArray(null)
   gl.depthMask(false)
   gl.enable(gl.BLEND)
   gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.uniform1i(u.field,2)
   const ramp=(a,b,f)=>Math.min(1,Math.max(0,(f-a)/(b-a)))
   const burst=Math.exp(-Math.abs(s.frame-126)*.041)+Math.exp(-Math.abs(s.frame-348)*.072)
   for(const [x,y,z,a] of [[-8.2,-1.8,15.,.36],[4.77,-1.04,14.3,.26],[2.11,-1.09,12.8,.26],[...ventPoint,(.062+.31*ramp(110,124,s.frame))+burst]]){
     // Summit density is zero until ash reaches the rim.
     if(x===ventPoint[0] && s.frame<=123)continue
     gl.uniform3f(u.origin,x,y,z)
     gl.uniform1f(u.activity,a)
     gl.drawArrays(gl.TRIANGLES,0,36)
   }
   gl.activeTexture(gl.TEXTURE0)
   gl.blendFunc(gl.ONE,gl.ZERO)
   gl.disable(gl.BLEND)
   gl.depthMask(true)
 }
}
