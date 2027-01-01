// Near-camera ejecta. Evaluate a short shutter for each shard along its
// own trajectory. Angular chips tumble between edge-on and broadside.
// The same shutter and collision test serve the surge, impact and user gust.
export const spray=`
out vec3 glow;
out vec4 streak;
out vec2 shard;
void main(){
 gl_Position=vec4(3.,3.,3.,1.);
 gl_PointSize=1.;
 state=mixBits(uint(gl_VertexID)+51937u);
 vec3 a=noise3(),b=noise3(),c=noise3();
 vec2 n=normalWind();
 vec3 p,v;
 float t=frame/24.;
 float heat=0.;
 float force=1.;
 float s=a.x;
 if(s<.265){
   float age=(frame-181.)/24.-a.z*.183;
   if(age<0.||age>1.33)return;
   vec3 normal=vec3(.951,0.,-.31);
   vec3 e=normalize(b-.5);
   e+=normal*(abs(dot(normal,e))-dot(normal,e));
   float speed=1.28+3.2*c.z;
   p=pane+e*(.14+age*speed/(1.+age*.81));
   p.y+=age*age*.78;
   v=e*speed/sq(1.+age*.81)+vec3(0.,1.56*age,0.);
   force=1.-smoothstep(.44,1.33,age);
   heat=exp(-age*1.74)*step(.53,c.x);
 }else{
   // Spray rides the breaking crest. Groups of neighbouring fragments
   // peel off together, describing curved filaments in the moving air.
   bool late=s>.6325;
   float speed=2.04+.59*(wind-.5);
   float age=t-(late?12.36:2.52);
   if(abs(age)>4.)return;
   state=mixBits(uint(gl_VertexID)/16u+117u);
   vec3 pack=noise3();
   float along=(pack.x-.5)*8.+.18*(b.y-.5);
   float wave=age*2.4+pack.x*14.+pack.y*3.2+b.y*.57;
   float h=(late?1.82:1.39)*pack.y+.55*sin(wave)+.32*(b.z-.5);
   float station=.054*along*along-.29*sin(1.61*along+.37*t);
   station-=speed*age+.36*cos(wave);
   station+=pack.z*2.17-.52+.52*(b.x-.5);
   vec2 pos=station*n+along*across(n);
   p=vec3(pos.x,-abs(h)-.026,pos.y);
   vec2 delta=n*(-speed+.86*sin(wave));
   v=vec3(delta.x,-sign(h)*1.32*cos(wave),delta.y);
   float near=localWeight(p);
   if(near>.0){
     vec4 u=localFlow(p,frame);
     p+=near*.13*u.xyz;
     v+=near*.76*u.xyz;
   }
   float ageLight=smoothstep(.74,.95,pack.z)*smoothstep(.42,.79,a.z);
   heat=ageLight*(.44+.72*c.x);
   force=1.-smoothstep(2.94,4.,abs(age));
 }
 if(age.x>=0.){
   vec3 q=p;
   float gap=0.,crest=0.;
   stir(gust(priorCell,priorEye,priorRay,age.y,travel.y),p,q,gap,crest);
   stir(gust(currentCell,currentEye,currentRay,age.x,travel.x),p,q,gap,crest);
   p+=p-q;
   v+=2.*(p-q);
   force*=1.-.87*gap;
 }
 if(p.y>-.01||insideLab(p)||force<.01)return;
 int f=int(frame);
 vec3 head=emission(f,9);
 slide(p,v,head,head,.22);
 slide(p,v,emission(f,8),emission(f,7),.26);
 vec4 center=project(anchored(p));
 if(center.w<.21||max(abs(center.x),abs(center.y))>1.06*center.w)return;
 vec4 next=project(anchored(p+v/69.));
 vec2 axis=(next.xy/next.w-center.xy/center.w)*resolution*vec2(.5,-.5)*rasterScale;
 float span=length(axis);
 float size=resolution.y*rasterScale/704.;
 float width=(.58+1.49*sq(c.x))*size*2.17/center.w;
 float diameter=clamp(span+2.3*width,1.8,maxDiameter);
 float spin=t*(5.+c.z*8.)+b.y*24.;
 float face=abs(cos(spin));
 float light=(.26+.66*face)*(.57+.64*c.y);
 float shade=mix(.046,light,smoothstep(.48,.63,b.x));
 glow=vec3(.94,.89,.81)*shade+vec3(1.59,.46,.055)*heat;
 if(pass==2)glow*=1.27;
 gl_Position=center;
 gl_PointSize=diameter;
 streak=vec4(axis/max(.01,span),max(1.,diameter/max(1.,width*(.77+.87*face))),heat);
 shard=vec2(b.x-.5,force);
}`

export const streakPixel=`
uniform highp sampler2D sceneDepth;
uniform float rasterScale;
in vec3 glow;
in vec4 streak;
in vec2 shard;
out vec4 pixel;
void main(){
 if(gl_FragCoord.z>=texelFetch(sceneDepth,ivec2(gl_FragCoord.xy/rasterScale),0).r)discard;
 vec2 q=gl_PointCoord*2.-1.;
 vec2 uv=vec2(dot(q,streak.xy),dot(q,vec2(-streak.y,streak.x))*streak.z);
 float taper=abs(uv.y+uv.x*shard.x)+.44*abs(uv.x);
 float footprint=(1.-smoothstep(.42,1.,taper))*(1.-smoothstep(.29,.99,abs(uv.x)));
 float a=footprint*shard.y*(.64+.27*streak.w);
 if(a<.022)discard;
 pixel=vec4(glow*a,a);
}`
