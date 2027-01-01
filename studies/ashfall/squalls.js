// Finite upstream discharges. Each row gives the mean release frame,
// height (-Y) and Z at the inlet, half duration in frames, cross-section
// radius in metres, carrier speed in m/s and number of grains.
// All the grains enter at X=4.8. Their arrival is a result of transport.
export const inlets=[
 [-30,1.00,1.01,12,.115,3.10,109000],
 [ 18,1.67,2.67,15,.27,3.08,370000],
 [ 42,1.23,1.01,14,.155,3.16,238000],
 [ 90,1.09, .73,18,.206,3.49,445000],
 [116,2.41,3.19,16,.33,3.64,343000],
 [182, .91, .93,15,.178,3.48,345000],
 [220,1.73,2.92,16,.27,3.20,360000],
 [248,1.12, .88,15,.172,3.23,317000],
 [278,1.92,3.57,15,.31,3.45,445000],
 [317, .90, .77,17,.196,3.30,402000]
]

// Fixed-step Lagrangian integration in lab space. The local MAC field and
// valley field store air at different time/space resolutions. Superpose an
// inlet current and small transverse eddies, then integrate Stokes drag.
export const transport=`
uniform vec4 inlet;
uniform vec2 jet;
uniform float inletSpeed;
uniform float checkFrame;
void main(){
 gl_Position=vec4(3.,3.,3.,1.);
 gl_PointSize=1.;
 state=mixBits(uint(gl_VertexID)+uint(jet.y)*193919u);
 vec3 a=noise3(),b=noise3(),c=noise3();
 // Thin windrows feed the gust at different times and heights. Seeds
 // along one row share a point on a breaking crest, then separate in flight.
 float lane=floor(a.x*7.);
 float flank=fract(a.x*7.)*2.-1.;
 float wave=jet.y*2.46+lane*1.92;
 float phase=(a.z+b.z-1.)*.71+.19*sin(wave)+.10*(c.z*2.-1.);
 float birth=inlet.x+phase*inlet.w;
 bool checkAlive=checkFrame>0.;
 float age=(checkAlive?checkFrame:frame)-birth;
 if(age<0.)return;
 float mass=rnd();
 float spin=jet.y*3.73+phase*4.87;
 float bend=sin(spin+.73*wave);
 vec2 crossSection=vec2(.21*(lane-3.)+.23*bend,.57*cos(wave)+.38*sin(spin));
 float scatter=.24+.46*pow(abs(flank),3.)+.135*abs(phase);
 crossSection+=vec2(a.y+b.y-1.,b.x-.5+.8*flank)*scatter;
 crossSection.x+=.15*sin(spin*2.89+wave)+.19*sin(spin*.83+1.32*jet.y);
 vec3 p=vec3(4.8,-inlet.y,inlet.z)+vec3(0.,jet.x*crossSection);
 float speed=(.84+.32*wind)*inletSpeed;
 vec3 mean=vec3(-speed,0.,-.36*speed);
 vec3 v=mean+vec3(c.x-.5,.81*(c.y-.5),a.y-.5);
 float drag=12.-6.*mass;
 float slip=.019+.122*mass*mass;
 const float stepFrames=2.5;
 for(int i=0;i<168;i++){
   float t=float(i)*stepFrames;
   if(t>=age)break;
   float h=min(stepFrames,age-t),dt=h/24.;
   // A partial step may hit the ground before its complete step does.
   // Only completed integration steps can prove permanent deposition.
   if(checkAlive&&h<stepFrames)break;
   float f=birth+t+.5*h;
   float local=localWeight(p);
   vec4 flow=local>=1.?localFlow(p,f):valleyFlow(p,f);
   if(local>0.&&local<1.)flow=mix(flow,localFlow(p,f),local);
   vec3 w=mean+.57*(flow.xyz+vec3(.52,-.04,.22));
   // Each component excludes its own coordinate. These transverse
   // waves add vorticity without compressing the carrier fluid.
   vec3 q=(p-mean*(f/24.))*vec3(5.3,6.1,6.9);
   vec3 roll=sin(q.yzx+vec3(1.3,.8,1.7)*f/24.)+cos(q.zxy*1.59-.071*f);
   w+=roll*(.059+.096*flow.w);
   // Shear folds the sheets in depth. Transverse waves sample the
   // moving air at three scales. Each wave excludes its velocity axis.
   float airmass=jet.y*2.36;
   vec3 r=p-mean*((f-inlet.x)/24.)-vec3(4.8,-inlet.y,inlet.z);
   vec3 q2=r*vec3(8.1,10.7,12.8);
   vec3 front=sin(q2.zxy+.88*sin(q.yzx*1.13+airmass)+vec3(2.3,1.4,-.68)*f/24.+airmass)
             *cos(q2.yzx*vec3(1.47,.73,1.3)-airmass);
   vec3 shear=cos(q2.yzx*.47+.76*cos(q.zxy-.061*f)+.085*f+airmass)
             *sin(q2.zxy*.62-.05*f+airmass*1.89);
   w+=front*vec3(.26,.155,.193)+shear*vec3(.263,.122,.187);
   w+=.072*sin(q2.zxy*2.31+.106*f)*cos(q2.yzx*2.22-.071*f);
   w.y+=slip;
   // Deflect the current around the pressure wall, along its exposed face.
   vec3 n=vec3(.951,0.,-.31),along=vec3(.31,0.,.951);
   vec3 lab=p+vec3(1.28,0.,.94);
   float gap=dot(lab,n),edge=dot(lab,along);
   float wall=(1.-smoothstep(.07,.67,gap))*smoothstep(-2.6,-2.34,p.y)
               *(1.-smoothstep(.48,.9,edge))*smoothstep(-3.4,-2.74,edge);
   w-=wall*min(0.,dot(w,n))*(n-along*.72);
   float loss=1.-exp(-drag*dt);
   p+=w*dt+(v-w)*(loss/drag);
   v=mix(v,w,loss);
   if(p.y>=0.||p.x< -5.5||p.z< -5.)return;
   if(insideLab(p)){
     float dist=dot(p+vec3(1.28,0.,.94),n);
     if(dist<-.34)return;
     p+=n*(.078-dist);
     v-=min(0.,dot(v,n))*n;
   }
   int k=int(clamp(round(f+.5*h),0.,360.));
   if(local>0.&&abs(p.x+.4)<1.2){
     vec3 head=emission(k,9);
     slide(p,v,head,head,.19);
     slide(p,v,emission(k,8),emission(k,7),.211);
     for(int side=0;side<2;side++){
       slide(p,v,emission(k,12+side),emission(k,10+side),.094);
       slide(p,v,emission(k,10+side),emission(k,4+side),.09);
     }
   }
 }
 // Test survival before camera culling. Never retire an offscreen gust.
 if(checkAlive){gl_Position=vec4(0.,0.,0.,1.);return;}
 if(insideLab(p))return;
 float axis=spin+age*(.12+.18*c.x);
 float flake=(compact?3.61:1.)*(.00130+.00077*mass*mass);
 float sun=smoothstep(-1.6,2.4,p.x);
 float light=.54+.35*sun-.34*crossSection.x+.21*sin(axis)+.17*cos(spin*1.95);
 vec3 ash=mix(vec3(.095,.088,.082),vec3(.636,.538,.447),clamp(light*.81,0.,1.));
 ash*=.68+.57*c.y;
 if(b.x<.11)ash*=.36;
 if(c.x>.94)ash*=1.65;
 if(pass==2)ash=ash*1.18+vec3(.14,.122,.099);
 chip(p,flake,axis,vec3(c.x,.58+.41*abs(cos(axis)),a.z),ash);
}
`
