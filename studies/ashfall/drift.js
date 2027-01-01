// A continuous feed of fine, solid ash. The broad population starts
// upstream far enough to cross the valley for the whole take. Closer to
// the set the wind needs more samples in both space and time.
export const drift=`
uniform int valleyCount;
const vec3 normal=vec3(.951,0.,-.31),along=vec3(.31,0.,.951);
const vec3 up=vec3(0.,-1.,0.);

// Finite vortex core. The tangential velocity is perpendicular to the
// gradient of the radial falloff, so this adds no divergence.
vec3 eddy(vec3 r,vec3 axis,float radius,float speed){
 r/=radius;
 return cross(axis,r)*(speed*2.27*exp(-.87*dot(r,r)));
}

void main(){
 gl_Position=vec4(3.,3.,3.,1.);
 gl_PointSize=1.;
 int id=gl_VertexID;
 state=mixBits(uint(id)+520793u);
 vec3 a=noise3(),b=noise3(),c=noise3();
 float size=a.x*a.x;
 float radius;
 vec3 p,v;
 float spin=6.28*c.x;
 if(id<valleyCount){
   // Seed a thick slab of material at the start. Its upstream extent
   // supplies all later frames. No recycling as it travels past the set.
   p=mix(vec3(-5.6,-6.7,-5.),vec3(17.2,-.015,17.4),b);
   if(insideLab(p))return;
   radius=(compact?2.05:1.)*(.00096+.00081*size);
   v=vec3(-.54,.05,-.21);
   for(int i=0;i<20;i++){
     float t=float(i)*(compact?36.:18.);
     if(t>=frame)break;
     float h=min(frame-t,compact?36.:18.);
     vec3 mid=p+v*(h/48.);
     float f=t+.5*h;
     vec4 flow=valleyFlow(mid,f);
     float near=localWeight(mid);
     if(near>0.)flow=mix(flow,localFlow(mid,f),near);
     vec3 w=flow.xyz+vec3(.23*(wind-.5),.014+.085*size,0.);
     float dt=h/24.,drag=8.-4.*size;
     float loss=1.-exp(-drag*dt);
     p+=w*dt+(v-w)*(loss/drag);
     v=mix(v,w,loss);
     if(p.y>=floorY(p.xz)||insideLab(p))return;
   }
 }else{
   // Neighbouring grains share a streamline origin, with a spread of
   // release positions, masses and times. Advect each grain separately.
   state=mixBits(uint(id-valleyCount)/(compact?8u:192u)+79531u);
   vec3 crest=noise3(),seed=noise3();
   float birth=mix(-74.,360.,crest.x)+10.*(a.y-.5);
   float age=frame-birth;
   if(age<0.)return;
   int k=int(clamp(birth,0.,360.));
   vec3 head=emission(k,9),chest=emission(k,7);
   vec3 pane=emission(k,3);
   float t=birth/24.;
   float phase=3.57*t+.41*seed.y;
   vec3 jitter=(b+c-1.)*vec3(.032,.021,.029);
   if(crest.y<.47){
     // Feed the windward shoulder, crown and near side of the pack.
     float offset=.41+.95*seed.x;
     float sheet=phase+offset*2.81+crest.z*3.25;
     p=head+vec3(offset,.78*crest.z-.255+.135*sin(sheet),
                 .16*seed.z-.43-.155*crest.z+.35*offset+.13*cos(sheet));
     v=vec3(-1.21,.13*sin(phase),-.46);
   }else if(crest.y<.78){
     // Crossing the outside edge of the reveal, the current turns
     // parallel to the glass. Send some filaments over the top rail.
     p=pane+normal*(.22+.19*seed.z)+along*(.51+.61*seed.x)
        +up*(.57-.98*crest.z+.16*sin(phase+crest.z*2.7));
     v=-along*1.13-normal*.45+up*.17*sin(phase);
   }else{
     // Fine ash between the wall and moving gauntlets.
     p=chest+vec3(.45*seed.x-.02,-.21+.49*crest.z,
                  -.26-.18*seed.z+.07*sin(phase));
     v=vec3(-.84,-.22*cos(phase),-.53);
   }
   p+=jitter;
   if(insideLab(p))return;
   radius=(compact?2.22:1.)*(.00047+.00059*size);
   float drag=16.-7.*size;
   const float stepFrames=compact?4.:2.;
   for(int i=0;i<(compact?112:224);i++){
     float tick=stepFrames*float(i);
     if(tick>=age)break;
     float h=min(stepFrames,age-tick),dt=h/24.;
     float f=birth+tick+.5*h;
     float near=localWeight(p);
     vec4 u=near>=1.?localFlow(p,f):valleyFlow(p,f);
     if(near>0.&&near<1.)u=mix(u,localFlow(p,f),near);
     vec3 w=u.xyz+vec3(.24*(wind-.5),.021+.083*size,0.);
     k=int(clamp(round(f),0.,360.));
     head=emission(k,9);
     chest=emission(k,7);
     // Resolve the shear layers below the wind grid spacing. Vortex
     // centres travel with the suit, jamb eddies stay in lab space.
     float clock=f/24.;
     float curl=.53+.47*smoothstep(.04,.72,u.w);
     vec3 wake=head+vec3(-.236,.063+.082*sin(4.5*clock),-.195);
     w+=curl*(eddy(p-wake,along,.273,1.62)
       +eddy(p-chest-vec3(-.17,.016,-.21),along,.27,-1.24)
       +eddy(p-head-vec3(.08,-.07,-.025),up,.32,.85));
     vec3 lab=p-pane;
     float gap=dot(lab,normal),s=dot(lab,along);
     float jamb=(1.-smoothstep(.10,.57,gap))*smoothstep(-2.66,-2.42,p.y)
              *(1.-smoothstep(.65,.98,s))*smoothstep(-3.25,-2.9,s);
     vec3 core=normal*.16+along*(-.27+.11*sin(clock*2.7));
     w+=curl*(eddy(lab-core+up*.18,normal,.28,1.65)
             +eddy(lab-normal*.165-along*.19-up*.38,normal,.221,-1.36));
     w-=jamb*min(0.,dot(w,normal))*(normal-along*.83);
     // Advected transverse waves stretch and break up the thin cores.
     vec3 q=13.*p+clock*vec3(9.,-1.1,4.2);
     w+=curl*.149*(sin(q.yzx+clock*1.29)+cos(q.zxy*1.34-clock));
     float loss=1.-exp(-drag*dt);
     p+=w*dt+(v-w)*(loss/drag);
     v=mix(v,w,loss);
     if(p.y>=floorY(p.xz)||p.x< -5.6||p.z< -5.)return;
     if(insideLab(p)){
       float dist=dot(p-pane,normal);
       if(dist<-.023)return;
       p+=normal*(.082-dist);
       v-=min(0.,dot(v,normal))*normal;
     }
     if(near>0.){
       slide(p,v,head,head,.207);
       slide(p,v,chest,emission(k,8),.215);
       for(int j=0;j<2;j++){
         vec3 elbow=emission(k,10+j);
         slide(p,v,emission(k,12+j),elbow,.096);
         slide(p,v,elbow,emission(k,4+j),.099);
         vec3 ankle=emission(k,1+j),knee=emission(k,14+j);
         slide(p,v,ankle,emission(k,18+j),.108);
         slide(p,v,ankle,knee,.107);
         slide(p,v,knee,emission(k,16+j),.129);
       }
     }
     spin+=dt*u.w*5.;
   }
 }
 if(insideLab(p)||p.y>=floorY(p.xz)||insideSuit(p,normalWind()))return;
 spin+=frame*(.136+.106*a.z);
 float fleck=.5+.5*sin(spin);
 float light=.15+.14*c.z+.12*fleck+.065*size;
 // The grazing light catches the raised edge of a flake as it rotates.
 if(id>=valleyCount)light+=.115*fleck*fleck+.054*smoothstep(-1.2,-.15,p.x);
 if(c.y<.23)light*=.345;
 if(c.y>.975)light*=1.49;
 if(pass==2)light=light*1.18+.13;
 // Pack projected velocity in RG and the warm-grey reflectance in B.
 // The shared grain shader still writes exactly one binary hit per sample.
 vec4 x=project(anchored(p)),y=project(anchored(p+v/48.));
 vec2 delta=.5*(y.xy/max(.12,y.w)-x.xy/max(.12,x.w));
 vec2 motion=.5+delta*vec2(1280.,704.)/48.;
 // Subpixel losses at the wider dolly are strongest on the sparse
 // handheld population. Keep its count and its projected size cap.
 if(compact)radius*=1.13;
 chip(p,radius,spin,vec3(a.y,.62+.34*fleck,b.z),vec3(motion,light));
}
`
