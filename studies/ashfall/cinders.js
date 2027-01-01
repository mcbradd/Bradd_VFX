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
 // Release at the same instant and replay short steps. The analytic
 // wave supplies a velocity, never a replacement position past a wall.
 bool impact=s<.265,late=s>.6325;
 float speed=2.04+.59*(wind-.5);
 float clock=t-(late?12.36:2.52);
 float duration;
 float phase=0.,height=0.;
 bool saltate=false;
 if(impact){
   duration=(frame-181.)/24.-a.z*.183;
   if(duration<0.||duration>1.33)return;
   vec3 normal=vec3(face.x,0.,face.y);
   vec3 e=normalize(b-.5);
   e+=normal*(abs(dot(normal,e))-dot(normal,e));
   p=pane+e*.14;
   v=e*(1.28+3.2*c.z);
   force=1.-smoothstep(.44,1.33,duration);
   heat=exp(-duration*1.74)*step(.53,c.x);
 }else{
   if(abs(clock)>4.)return;
   state=mixBits(uint(gl_VertexID)/16u+117u);
   vec3 pack=noise3();
   float along=(pack.x-.5)*8.+.18*(b.y-.5);
   phase=pack.x*14.+pack.y*3.2+b.y*.57;
   duration=max(0.,clock+1.64);
   float release=clock-duration;
   float station=.054*along*along-.29*sin(1.61*along+.37*(t-duration));
   station-=speed*release+.36*cos(2.4*release+phase);
   station+=pack.z*2.17-.52+.52*(b.x-.5);
   vec2 pos=station*n+along*across(n);
   saltate=pack.y<.32;
   height=(late?1.82:1.39)*pack.y+.32*(b.z-.5);
   float h=saltate?.017+.12*c.z:max(.1,abs(height+.55*sin(2.4*release+phase)));
   p=vec3(pos.x,floorY(pos)-h,pos.y);
   v=vec3(-n.x*speed,0.,-n.y*speed);
   heat=smoothstep(.74,.95,pack.z)*smoothstep(.42,.79,a.z)*(.44+.72*c.x);
   force=1.-smoothstep(2.94,4.,abs(clock));
 }
 if(insideLab(p))return;
 for(int j=0;j<136;j++){
   float sec=float(j)/24.;
   if(sec>=duration)break;
   float dt=min(1./24.,duration-sec);
   int k=int(clamp(round(frame+(sec-duration+dt)*24.),0.,360.));
   if(impact){
     v*=1.-dt*1.53/(1.+.81*sec);
     v.y+=2.53*dt;
   }else{
     float wave=phase+(clock-duration+sec)*2.4;
     vec3 bed=surfaceFlow(p.xz);
     vec2 d=n*(-speed+.86*sin(wave));
     d+=across(n)*(.32*sin(wave*2.)+bed.z*(saltate?1.63:.47));
     float lift=3.7*(p.y-bed.x+max(.08,height+.55*sin(wave)));
     float weight=localWeight(p);
     vec3 air=vec3(d.x,-lift,d.y);
     if(weight>.0)air+=weight*.73*localFlow(p,float(k)).xyz;
     v=mix(v,air,vec3(.39,saltate?0.:.24,.39));
     if(saltate)v.y+=dt*3.6;
   }
   p+=v*dt;
   if(insideLab(p)){
     vec2 q=labFrame(p.xz),d=abs(q)-shell;
     vec2 outward=d.x>d.y?sign(q.x)*rail:sign(q.y)*face;
     p.xz+=outward*(.006-max(d.x,d.y));
     float inward=min(0.,dot(v.xz,outward));
     v.xz-=inward*outward;
     v.y+=inward*.41;
   }
   if(length(p.xz-emission(k,8).xz)<1.12){
     vec3 head=emission(k,9);
     slide(p,v,head,head,.214);
     slide(p,v,emission(k,8),emission(k,7),.212);
     slide(p,v,emission(k,6),emission(k,6)+vec3(0.,.17,0.),.159);
     for(int side=0;side<2;side++){
       vec3 boot=emission(k,1+side),knee=emission(k,14+side),elbow=emission(k,10+side);
       slide(p,v,boot,emission(k,18+side),.112);
       slide(p,v,boot,knee,.115);
       slide(p,v,knee,emission(k,16+side),.133);
       slide(p,v,elbow,emission(k,4+side),.11);
       slide(p,v,elbow,emission(k,12+side),.12);
     }
   }
   float floorLevel=floorY(p.xz)-.004;
   if(p.y>floorLevel){
     p.y=floorLevel;
     v.xz*=.76;
     v.y=-max(abs(v.y)*.38,.09+.55*b.x);
     if(impact&&length(v)<.41)break;
   }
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
 if(force<.01||p.y>=floorY(p.xz)||insideLab(p)||insideSuit(p,n))return;
 if(frame>=111.&&frame<=232.&&distance(p,bomb)<texelFetch(sources,ivec2(int(frame),0),0).w)return;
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
