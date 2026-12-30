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
   if(summit && (height>5.9||r>3.9))continue;
   // Warp moves the summit in XZ by at most .36 * sqrt(.5).
   // Beyond these padded limits the taper gives exactly zero density.
   if(summit && (height>3.31||length(vec2(q.x-.162*height,q.z))>2.58))continue;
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
     float old=1.-smoothstep(123.,163.,frame);
     float fall=smoothstep(331.,354.,frame);
     // A low taper supplies two rolling lobes. The stem expands
     // while cooling, then receives a separate short pulse.
     vec3 w=vec3(q.x-.162*height,height,q.z);
     w+=warp*.36;
     float h=.22+rise*.12+fall*.12;
     float l=length((w-vec3(.12,h,.12))*vec3(1.07,1.35,1.06));
     float ruff=length((w-vec3(-.34,h-.27,-.14))*vec3(1.26,1.11,1.22));
     float bowl=max(.79-l,.62-ruff);
     float drift=loft*.17+dispersal*.09;
     float capY=.79+loft*.165+dispersal*.133;
     vec3 crown=w-vec3(-.22-drift,capY,.06);
     float pillar=.547-length(crown*vec3(.9,1.17,1.21));
     float ear=.51-length((crown-vec3(1.08,-.058,-.11))*vec3(.88,1.12,1.1));
     float wisp=.252-length((crown-vec3(.61,.83,.35))*vec3(.69,1.28,1.02));
     float billow=max(max(pillar,ear),wisp)-1.6*(1.-smoothstep(142.,188.,frame));
     float chute=.36-length(w.xz)*.87;
     float mass=max(bowl, max(billow,chute-1.6*smoothstep(1.2,2.25,height)));
     float turbulent=mass+.82*(f-.5)+.72*(turb(uv*4.37+.64*warp)-.5);
     shape=smoothstep(-.065,.28,turbulent)*(.66+.64*f);
     shape*=mix(.75,1.,rise)*(1.-old);
     shape*=1.-smoothstep(2.65,3.3,height);
     shape*=smoothstep(-.09,.09,height);
     shape*=1.-smoothstep(1.55,2.3,length(w.xz));
     float density=shape*stepT*3.77;
     float a=1.-exp(-density);
     float edge=smoothstep(-.13,1.46,w.x+.62*warp.x-.31*w.z);
     vec3 ash=mix(vec3(.094,.052,.032),vec3(.63,.297,.132),edge*.42+.21*f);
     ash+=vec3(.72,.35,.14)*exp(-2.41*shape)*(.35+.68*edge)*(.42+f);
     float fire=exp(-max(0.,height-.24)*2.15)*(.19+.56*rush);
     ash+=vec3(.86,.234,.028)*fire*(.52+f);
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
   float baseLobe=.87-length((puff-vec3(.62,.84,-.25))*vec3(1.21,1.12,1.45));
   float midLobe=1.-length((puff-vec3(.66,2.34,-.24))*vec3(.84,1.11,1.04));
   float bud=.73-length((puff-vec3(.14,3.26,.21))*vec3(.87,1.25,.98));
   float rolls=max(max(baseLobe,midLobe),bud);
   vec2 local=off/radius;
   float d=length(local);
   float capNoise=turb(uv*3.9+warp*1.96);
   float core=max(1.-d,rolls)+.91*(f-.5)+.84*(capNoise-.5);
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
   float rim=smoothstep(-.45,1.22,local.x+.54*local.y+.68*(.52-shadow));
   rim*=.55+.45*(1.-smoothstep(2.33,4.82,height));
   float scatter=exp(-2.78*max(core,0.))*rim;
   float low=exp(-max(0.,height-.39)*.83);
   vec3 c=vec3(.042,.024,.018)+vec3(.129,.066,.041)*f;
   c+=vec3(.87,.414,.188)*scatter*(.32+.76*f+.53*fine);
   c+=vec3(.74,.326,.137)*low*(.35+rush)*(.19+f+.63*fine);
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
     // The summit density stays zero until the release begins at frame 123.
     if(x===ventPoint[0]&&s.frame<=122)continue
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
