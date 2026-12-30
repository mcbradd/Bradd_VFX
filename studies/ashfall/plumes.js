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
   float spread=.32+height*.268+.18*rush;
   q.x+=(.25+(.5-wind)*.41)*height;
   q.z-=.13*height;
   float r=length(q.xz)/spread;
   if(r>2.6)continue;
   vec3 uv=q*vec3(1.23,.93,1.23)+vec3(.08*t,.59*t,.046*t);
   vec3 warp=vec3(n(uv*.82),n(uv.zxy*.81),n(uv.yzx*.91))-.5;
   float f=turb(uv*1.8+warp*1.64);
   float shape=clamp(1.02-r*.77+(f-.54)*2.92,0.,1.);
   float bloom=smoothstep(.0,1.2,height)*(1.-smoothstep(2.2,4.8,height));
   float loft=smoothstep(122.,181.,frame)*(1.-smoothstep(308.,350.,frame))*step(5.,origin.x);
   vec3 capPoint=vec3(q.x,.95*(height-1.22),q.z)+warp*.92;
   float bulb=1.-smoothstep(.04,1.54,length(capPoint)-2.67*(f-.46));
   float pillow=1.-smoothstep(.15,1.36,length(capPoint-vec3(-.79,.31,.24))-2.24*(f-.48));
   float jet=1.-smoothstep(.12,.73,r-.37*f);
   shape=mix(shape,max(.43*jet*(1.-smoothstep(.56,1.95,height)),max(bulb,pillow)*smoothstep(.09,.70,height)),loft);
   shape*=1.-smoothstep(1.46,2.57,r);
   float density=shape*base*cap*(1.24+rush+.51*loft)*1.78;
   float a=1.-exp(-stepT*density);
   float rim=smoothstep(-.74,1.06,(q.x+.31*q.z)/spread+2.*(.53-f));
   float transmission=.13+.87*smoothstep(.00,.90,r-.22*f);
   vec3 c=mix(vec3(.05,.035,.034),vec3(.87,.428,.225),rim*transmission);
   c*=.60+.95*f+.21*bloom;
   c+=vec3(1.,.32,.07)*exp(-max(0.,height)*1.55)*(.27+rush)*(.34+f);
   float ignition=step(5.,origin.x)*max(0.,activity-.30)*(1.-smoothstep(.16,1.65,height));
   c+=vec3(1.36,.73,.18)*ignition*(.63+f);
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
   for(const [x,y,z,a] of [[-8.2,-1.8,15.,.36],[1.65,-1.16,13.42,.26],[3.83,-1.22,14.1,.31],[5.57,-3.02,10.6,(.062+.31*ramp(110,124,s.frame))+burst]]){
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
