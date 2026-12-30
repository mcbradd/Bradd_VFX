import {ventPoint} from './flight-world.js?v=6381'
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
 float start=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float stepT=farT/float(STEPS);
 vec3 sum=vec3(0.);
 float tr=1.;
 float rush=activity*(.69+.47*energy);
 for(int i=0;i<STEPS;i++){
   vec3 q=p+ray*((float(i)+start)*stepT);
   float height=-q.y;
   if(height<-.09)continue;
   float base=smoothstep(-.09,.55,height);
   float cap=1.-smoothstep(4.65,7.45,height);
   bool summit=origin.x>5.;
   float spread=.32+height*.268+.18*rush;
   q.x+=(.25+(.5-wind)*.41)*height;
   q.z-=.13*height;
   float r=length(q.xz)/spread;
   if(!summit && r>2.6)continue;
   if(summit && (height>5.9||r>3.9))continue;
   vec3 uv=q*vec3(1.23,.93,1.23)+vec3(.08*t,.59*t,.046*t);
   vec3 warp=vec3(n(uv*.82),n(uv.zxy*.81),n(uv.yzx*.91))-.5;
   float f=turb(uv*1.8+warp*1.64);
   float shape=clamp(1.02-r*.77+(f-.54)*2.92,0.,1.);
   float bloom=smoothstep(.0,1.2,height)*(1.-smoothstep(2.2,4.8,height));
   if(summit){
     // A high, detached ash cloud drifts with the crosswind as the
     // shorter, denser release wells up inside the crater.
     float rise=smoothstep(111.,184.,frame);
     float loft=smoothstep(152.,230.,frame);
     float dispersal=smoothstep(181.,305.,frame);
     float old=1.-smoothstep(123.,163.,frame);
     float fall=smoothstep(331.,354.,frame);
     vec3 w=vec3(q.x-.215*height,height,q.z);
     w+=warp*.49;
     float h=.68+rise*.28+fall*.16;
     float l=length((w-vec3(.28,h,.12))*vec3(.86,1.2,1.14));
     float ruff=length((w-vec3(-.39,h-.46,-.34))*vec3(.92,1.17,1.08));
     float bowl=max(1.16-l,.86-ruff);
     float drift=loft*.09+dispersal*.05;
     float capY=1.95+loft*.46+dispersal*.18;
     vec3 crown=w-vec3(-.54-drift,capY,.06);
     float pillar=1.14-length(crown*vec3(.81,1.26,1.11));
     float ear=.98-length((crown-vec3(1.21,.14,.36))*vec3(.83,1.,.91));
     float billow=max(pillar,ear)-1.6*(1.-smoothstep(139.,183.,frame));
     float chute=.02-length(w.xz)*.76;
     float mass=max(bowl, max(billow,chute-1.6*smoothstep(1.9,3.3,height)));
     float turbulent=mass+1.58*(f-.5)+.94*(turb(uv*4.37+.64*warp)-.5);
     shape=smoothstep(-.035,.41,turbulent)*(.67+.58*f);
     shape*=mix(.75,1.,rise);
     shape*=1.-old;
     shape*=1.-smoothstep(4.3,5.8,height);
     shape*=smoothstep(-.05,.32,height);
     shape*=1.-smoothstep(2.24,3.4,length(w.xz));
     float density=shape*stepT*2.79;
     float a=1.-exp(-density);
     float edge=smoothstep(-.2,1.2,w.x+.52*warp.x-.26*w.z);
     vec3 ash=mix(vec3(.053,.022,.017),vec3(.47,.205,.093),edge*.34+.43*f);
     float fire=exp(-max(0.,height-.24)*2.15)*(.29+.61*rush);
     ash+=vec3(.86,.234,.028)*fire*(.52+f);
     if(view()==2)ash*=.06+fire;
     sum+=tr*a*ash;
     tr*=1.-a;
     if(tr<.026)break;
     continue;
   }
   shape*=1.-smoothstep(1.46,2.57,r);
   float density=shape*base*cap*(1.24+rush)*1.78;
   float a=1.-exp(-stepT*density);
   float rim=smoothstep(-.74,1.06,(q.x+.31*q.z)/spread+2.*(.53-f));
   float transmission=.13+.87*smoothstep(.00,.90,r-.22*f);
   vec3 c=mix(vec3(.05,.035,.034),vec3(.87,.428,.225),rim*transmission);
   c*=.60+.95*f+.21*bloom;
   c+=vec3(1.,.32,.07)*exp(-max(0.,height)*1.55)*(.27+rush)*(.34+f);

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
   for(const [x,y,z,a] of [[-8.2,-1.8,15.,.36],[1.65,-1.16,13.42,.26],[3.83,-1.22,14.1,.31],[...ventPoint,(.062+.31*ramp(110,124,s.frame))+burst]]){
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
