// Dust picked up in short gusts. X and Z point upwind, Y down.
// Centre exposure, half-duration in frames, centre in lab metres, speed,
// lift, radii along / vertical / crosswind, peak extinction per metre,
// optional shorter decay in frames.
// Keep the handoff, breaking glass and raised glove legible in the gaps.
const gusts=[
 [ 12,24, -.56,-1.18,-1.55,1.55, .06,1.19,.28,.36,12.6],
 [ 58,29,  .26,-1.66,  .54,2.28, .19,2.18,.61,.83, 8.4],
 [ 81,23, -.11,-1.34, -.96,1.85,-.14,1.43,.34,.47,13.4],
 [122,33,  .42,-1.03,-1.33,3.02, .23,2.46,.64,.78,13.2],
 // Let the high drift disperse before the incandescent wake crosses it.
 [152,33,  .29,-2.33, 2.21,3.64, .53,3.02,.92,1.14,9.6,20],
 [212,29,  .66, -.94, -.89,2.85, .12,1.94,.47,.75,12.5],
 [249,29, 1.14,-1.53, 1.13,2.10,-.12,2.77,.62,.86, 7.4],
 [282,25, -.18,-1.13,-1.19,1.98, .14,1.68,.38,.51,14.7],
 [309,29,  .78,-1.84, 1.76,2.74, .16,2.74,.82,.95, 9.3],
 [352,29,  .41, -.81,-1.37,3.01, .12,2.51,.55,.73,12.8]
].map(([at,span,x,y,z,speed,lift,a,b,c,load,tail=span])=>({
 at,span,x,y,z,speed,lift,a,b,c,load,tail,start:at-span,end:at+tail
}))

// Each start must fit into one of the two shader slots.
for(const {start} of gusts){
 const active=gusts.filter(g=>g.start<=start&&g.end>start)
 if(active.length>2)throw Error('Too many ash tracks at '+start)
}
export function gustTracks(){
 const data=new Float32Array(16),motion=new Float32Array(4)
 return ({frame,wind})=>{
   data.fill(0)
   let i=0
   for(const g of gusts){
     if(frame<=g.start||frame>=g.end)continue
     const {at,span,x,y,z,speed,lift,a,b,c,load,tail}=g
     const age=(frame-at)/(frame>at?tail:span)
     const dt=(frame-at)/24,drift=speed*(1.-.45*(wind-.5)),run=dt*drift
     motion.set([drift,lift],i/4)
     const fade=1.-age*age
     const spread=1.+.19*(frame-at)/span
     data.set([x-run*.92848,y-dt*lift,z-run*.37139,load*fade*fade,
               1./(a*spread),1./(b*spread),1./c,at],i)
     i+=8
   }
   return {data,motion}
 }
}

const common=`
uniform vec4 gustTrack[4];
float sweep(vec3 q,float at,float age){
 return .19*sin(5.4*q.x+1.4*q.z-age*1.8+.26*at)+(.33*sin(1.73*at)-.08)*q.x;
}
`

// Travel with the powder. Several flakes peel off the same eddy at
// different speeds. Seed by cue so an expiring neighbour cannot reseed it.
export const blownGrains=common+`
uniform vec4 gustMotion;
void scud(int id){
 bool first=(id&1)==0;
 vec4 center=first?gustTrack[0]:gustTrack[2];
 if(center.w<=0.)return;
 vec4 size=first?gustTrack[1]:gustTrack[3];
 vec2 speed=first?gustMotion.xy:gustMotion.zw;
 float age=(frame-size.w)/24.;
 state=mixBits(uint(id/10)+uint(size.w)*571u);
 vec3 q=(noise3()-.5)*vec3(1.93,1.14,1.24);
 state=mixBits(state+uint(id/2));
 vec3 seed=noise3();
 q+=(seed-.5)*vec3(.19,.11,.17);
 q.x+=age*(.5-seed.z)*.27;
 float edge=1.-smoothstep(.38,1.,dot(q,q));
 if(edge<=0.)return;
 float spin=seed.y*6.283+age*(3.+seed.x*4.);
 q.y+=.071*sin(spin)+age*.09-sweep(q,size.w,age);
 q.z+=.078*cos(spin);
 vec3 offset=q/size.xyz;
 vec3 axis=vec3(.92848,0.,.37139);
 vec3 p=center.xyz+axis*offset.x+vec3(-.37139*offset.z,offset.y,.92848*offset.z);
 if(p.y>-.02||insideLab(p))return;
 vec4 clip=project(anchored(p));
 if(clip.w<.36||max(abs(clip.x),abs(clip.y))>1.08*clip.w)return;
 gl_Position=clip;
 vec3 v=-axis*speed.x+vec3(.16*(seed.z-.5),-speed.y+.29*cos(spin),-.24*sin(spin));
 vec3 cv=turnCamera(v);
 vec2 drift=cv.xy-cv.z*cameraPoint(anchored(p)).xy/clip.w;
 float angle=atan(drift.y,drift.x+.0001);
 float scale=resolution.y/704.;
 float r=mix(.58,1.78,seed.x*seed.x)*scale;
 float blur=min(14.*scale,length(drift)*scale*(6.+seed.z*7.)/clip.w);
 float major=r+blur*.5;
 gl_PointSize=max(1.,major*2.);
 shape=vec4(cos(angle),sin(angle),major/max(.45,r),0.);
 facet=seed;
 float lit=smoothstep(-.51,.69,cos(spin));
 vec3 tint=rnd()<.51?vec3(.048,.041,.038):mix(vec3(.46,.37,.28),vec3(.96,.83,.64),lit);
 float a=edge*min(1.,center.w*.14)*(.47+.51*seed.y)*budget;
 pigment=vec4(tint,a*smoothstep(.38,.81,clip.w)*sqrt(r/major));
}
`

// March the small near-field volumes on their own intervals. The long
// valley ray can otherwise step over an entire stream. No history buffer.
export const squalls=common+`
layout(location=1) out vec4 powder;
vec3 inGust(vec3 d){
 return vec3(dot(d.xz,vec2(.92848,.37139)),d.y,dot(d.xz,vec2(-.37139,.92848)));
}
vec4 stream(vec3 eye,vec3 ray,float stop,vec4 center,vec4 size,out float nearT){
 nearT=1.e3;
 if(center.w<=0.)return vec4(0.);
 vec3 o=inGust(eye-center.xyz)*size.xyz;
 vec3 d=inGust(ray)*size.xyz;
 float inv=1./dot(d,d),mid=-dot(o,d)*inv;
 vec3 foot=o+d*mid;
 float span2=(1.-dot(foot,foot))*inv;
 if(span2<=0.)return vec4(0.);
 float halfSpan=sqrt(span2);
 nearT=max(.055,mid-halfSpan);
 float farT=min(stop,mid+halfSpan);
 if(farT<=nearT)return vec4(0.);
 float ds=(farT-nearT)/float(PUFF_SAMPLES);
 float age=(frame-size.w)/24.;
 vec3 seed=vec3(.31,.73,.19)*size.w;
 float density=0.,top=0.,flecks=0.;
 for(int j=0;j<PUFF_SAMPLES;j++){
   float t=nearT+(float(j)+.5)*ds;
   vec3 q=o+d*t;
   vec3 p=eye+ray*t;
   // Shear and updrafts from the same moving solids as the flakes.
   float local=localWeight(p);
   vec4 v=local>=1.?localFlow(p,frame):valleyFlow(p,frame);
   if(local>0.&&local<1.)v=mix(v,localFlow(p,frame),local);
   vec3 warp=inGust(v.xyz+vec3(.56,-.038,.245));
   q-=clamp(warp*size.xyz*.085,vec3(-.22),vec3(.22));
   vec3 uv=seed+q*vec3(3.71,1.76,1.12);
   float roll=noiseAt(uv+vec3(.31*age,-.58*age,0.))-.5;
   float wave=noiseAt(uv*1.82+vec3(6.,2.3*roll,.67*age))-.5;
   // A rolling head sheds stretched filaments in the slower air above
   // and below the core. Break up the rim without boiling the centre.
   float bend=.51*roll+.24*wave+sweep(q,size.w,age);
   vec3 k=q;
   k.y+=bend;
   k.z+=.26*wave;
   vec3 thread=k*vec3(6.5,10.4,2.41)+seed;
   thread.x+=.83*age+1.5*k.y;
   float n=noiseAt(thread)-.5;
   float fine=noiseAt(thread*2.41+vec3(.28*age,.84*n,1.8*roll))-.5;
   float grain=noiseAt(thread*5.1+vec3(-.73*age,n,2.9*wave))-.5;
   float ridge=k.y+.095*n+.04*fine;
   float erosion=.41+1.18*roll+.81*wave+.79*n+.64*fine+.58*grain;
   float core=exp(-14.7*ridge*ridge-4.9*k.z*k.z);
   float streamlet=exp(-121.*pow(abs(ridge+.39+.095*wave),2.)-5.9*pow(abs(k.z-.16),2.));
   float skirt=exp(-146.*pow(abs(ridge-.38+.12*roll),2.)-4.5*pow(abs(k.z+.16),2.));
   float edge=1.-smoothstep(.29,1.,dot(o+d*t,o+d*t));
   float load=(core+.64*streamlet+.47*skirt)*edge*smoothstep(.22,.87,erosion);
   float mass=load*ds;
   density+=mass;
   top+=mass*clamp(.48-ridge+.25*wave+.19*fine,0.,1.);
   flecks+=mass*(grain+.5*fine+.37*n);
 }
 float tau=density*center.w*(.15+1.31*energy);
 float opacity=1.-exp(-tau);
 float norm=1./max(density,.0001);
 float lit=top*norm;
 // The dense body is in its own shadow. A much thinner, wind-torn
 // upper edge catches warm light through the storm.
 float rim=exp(-.58*tau);
 float sun=smoothstep(-1.7,2.4,eye.x+ray.x*mid);
 vec3 tint=vec3(.074,.062,.054)+vec3(.211,.18,.16)*lit;
 tint+=(vec3(.32,.205,.126)+vec3(.214,.075,.019)*sun)*rim*(.32+.96*lit);
 tint+=vec3(.18,.09,.05)*sun*lit*lit;
 tint+=vec3(.34,.285,.245)*(flecks*norm-.18);
 return vec4(tint*opacity,opacity);
}
vec4 ashStreams(vec3 eye,vec3 ray,float stop){
 float ta,tb;
 vec4 a=stream(eye,ray,stop,gustTrack[0],gustTrack[1],ta);
 vec4 b=stream(eye,ray,stop,gustTrack[2],gustTrack[3],tb);
 return ta<tb?a+(1.-a.a)*b:b+(1.-b.a)*a;
}
`
