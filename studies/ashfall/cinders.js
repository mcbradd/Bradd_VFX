// Near-camera ejecta. Evaluate a short shutter for each shard along its
// own trajectory. Angular chips tumble between edge-on and broadside.
// The same shutter and collision test serve the surge, impact and user gust.
export const spray=`
// Sample the tangent on both sides of a tumbling grain. At contact
// its normal speed is lost and the powder turns up or down the jamb.
vec3 ride(Jet j,float age,float flank,float up,vec3 spread,float inertia){
 vec3 p=j.hit;
 float u=max(0.,-age*j.speed)*(.85+.32*inertia);
 vec2 shift=bypass(j,u,flank);
 vec3 jet=rebound(max(age,0.),up,(up>0.?.32:.23)*(.71+.62*inertia));
 p.xz+=u*j.axis+shift.x*across(j.axis)+jet.x*face+jet.z*rail;
 p.y+=shift.y+jet.y;
 // A heavier fragment travels farther out before falling away.
 float fly=max(age,0.);
 p.xz+=fly*(inertia*inertia*.63*face+.56*spread.x*rail);
 p.y+=fly*fly*(.42+.57*inertia);
 // Vorticity stretches knots into filaments off the shoulder.
 float twist=6.1*age+spread.z*3.3+2.7*inertia;
 vec2 curl=vec2(sin(twist),cos(twist))*(.036+.088*abs(spread.y));
 p.y+=curl.x;
 p.xz+=curl.y*across(j.axis);
 p+=spread*(vec3(.124,.159,.192)+fly*.295);
 // Ballistic fragments peel away from the turning powder.
 float kick=smoothstep(.57,.95,inertia)*fly;
 p.xz+=kick*(1.28*face-.42*rail);
 p.y-=kick*up*(1.28-.99*fly);
 // Remove inward slip even on the outside edge of the stream.
 vec2 q=labFrame(p.xz),gap=abs(q)-shell;
 if(max(gap.x,gap.y)<.025&&p.y> -2.536)
   p.xz+=face*(.025-gap.y);
 return p;
}
uniform int crestCount;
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
 bool localJet=gl_VertexID>=crestCount;
 if(localJet){
   Jet jet=breaker(frame<160.?81.:(a.y<.46?276.:315.));
   if(jet.time< -1.45||jet.time>1.53)return;
   // Small packets share the crest and fan out in the eddy.
   state=mixBits(uint(gl_VertexID)/17u+391u);
   vec3 lane=noise3(),puff=noise3();
   float flank=lane.y<.68?-1.:1.;
   float up=lane.z<.68?1.:-1.;
   float delay=(lane.x-.5)*.72+.084*flank+.095*(a.z-.5);
   float sec=jet.time-delay;
   if(sec< -1.33||sec>1.1)return;
   vec3 spread=(puff-.5)*1.67+.82*(b-.5);
   float inertia=.55*puff.x+.45*c.y;
   p=ride(jet,sec,flank,up,spread,inertia);
   v=(ride(jet,sec+.008,flank,up,spread,inertia)
     -ride(jet,sec-.008,flank,up,spread,inertia))*62.5;
   force=smoothstep(-1.33,-.8,sec)*(1.-smoothstep(.56,1.1,sec));
   force*=smoothstep(-1.45,-1.09,jet.time)*(1.-smoothstep(1.1,1.53,jet.time));
   // The metal kicks a sharper fan out of the slower powder.
   float glint=exp(-abs(sec)*8.);
   force*=.79+.22*smoothstep(.2,.9,puff.z)+.29*glint;
   if(compact)force*=1.15;
   if(flank<0.)force*=1.11;
   heat=smoothstep(.906,1.,c.z)*(.38+.94*b.z);
   // A compressed pulse at contact scours a fan of loose grit
   // from the casing. Harder grains leave the flow ballistically.
   if(a.z<.155){
     float dt=jet.time-(lane.x-.5)*.22;
     if(dt<0.||dt>1.)return;
     float kick=2.5+3.59*puff.z;
     vec2 outDir=face*(.14+.77*b.y)+rail*(puff.x-.85);
     v=normalize(vec3(outDir.x,-up*(.36+.92*b.z),outDir.y))*kick;
     p=jet.hit+.061*spread;
     p+=v*((1.-exp(-2.9*dt))/2.9);
     p.y+=1.35*dt*dt;
     v*=exp(-2.9*dt);
     v.y+=2.7*dt;
     force=1.36*(1.-smoothstep(.16,.84,dt));
     heat+=smoothstep(.72,.98,c.y)*exp(-5.*dt);
   }
   duration=0.;
 }else if(impact){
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
 if(localJet){
   width=max(compact?1.04:.87,(.55+1.18*sq(c.x))*size*2.51/center.w);
   axis*=.63;
   span*=.63;
 }
 float diameter=clamp(span+2.3*width,1.8,maxDiameter);
 float spin=t*(5.+c.z*8.)+b.y*24.;
 float face=abs(cos(spin));
 float light=(.26+.66*face)*(.57+.64*c.y);
 float shade=mix(.046,light,smoothstep(.48,.63,b.x));
 glow=vec3(.94,.89,.81)*shade+vec3(1.59,.46,.055)*heat;
 if(localJet){
   glow=vec3(1.,.91,.79)*mix(.029,.38+.71*light,smoothstep(.34,.51,b.x))
      +vec3(1.15,.31,.042)*heat;
 }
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
 float a=min(1.,footprint*shard.y*(.64+.27*streak.w));
 if(a<.022)discard;
 pixel=vec4(glow*a,a);
}`
