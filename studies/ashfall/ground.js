// Station along the valley, centre and half width of each channel in metres.
// The spill winds east, then crosses the trunk at the saddle. Both beds
// are part of the same relief from every viewpoint, including under the lab.
const beds=[
 [0,2.82,.26,3.48,.13],[1.2,2.1,.35,2.95,.17],[1.65,1.7,.35,2.46,.14],
 [2.02,1.907,.304,2.57,.124],[2.36,1.893,.27,2.689,.108],[2.62,1.687,.246,2.672,.117],
 [2.96,1.58,.218,2.439,.108],[3.21,1.492,.22,2.183,.095],[3.46,1.251,.23,1.799,.116],
 [3.73,.81,.225,1.29,.155],[3.98,.567,.156,1.036,.156],[4.32,.528,.126,.815,.164],
 [4.65,.705,.133,.91,.133],[4.97,.971,.112,1.044,.156],[5.21,.918,.115,1.181,.158],
 [5.62,.591,.144,1.46,.179],[5.82,.533,.152,1.574,.186],[6.13,.699,.141,1.639,.192],
 [6.59,1.031,.149,1.53,.141],[7.,1.22,.154,1.384,.13],[7.49,1.317,.147,1.153,.162],
 [7.93,1.509,.166,1.025,.151],[8.62,1.818,.129,.934,.179],[9.19,1.864,.17,1.232,.189],
 [9.75,1.876,.159,1.447,.197],[10.5,1.884,.211,1.919,.231],[11.12,2.228,.229,2.12,.222],
 [12.24,2.598,.197,2.47,.21],[12.91,2.812,.222,3.042,.219],[14.,2.89,.326,4.42,.27],
 [15.23,3.42,.26,5.12,.23],[17.,3.62,.22,4.73,.10],[20.,3.36,.08,4.57,.09]
]
const width=1024
function makeBeds(){
 const data=new Float32Array(4*width)
 let j=0
 for(let i=0;i<width;i++){
   const z=i*20/(width-1)
   while(z>beds[j+1][0])j++
   const a=beds[j],b=beds[j+1],c=beds[Math.max(0,j-1)],d=beds[Math.min(beds.length-1,j+2)]
   const span=b[0]-a[0],u=(z-a[0])/span
   for(let k=1;k<=4;k++){
     const v=(b[k]-c[k])/(b[0]-c[0]),w=(d[k]-a[k])/(d[0]-a[0])
     data[4*i+k-1]=a[k]+(b[k]-a[k])*u*u*(3-2*u)+span*u*(1-u)*((1-u)*v-u*w)
   }
 }
 return data
}
const bedData=makeBeds()
// Match the two nearest-filter samples read in the vertex and fragment stages.
export function channelProfile(z){
 const u=Math.max(0,Math.min(width-1,z*(width-1)/20))
 const i=Math.min(width-2,Math.floor(u)),v=u-i
 return [0,1,2,3].map(k=>bedData[i*4+k]*(1-v)+bedData[i*4+4+k]*v)
}
// Every flow has a toe, a bearing and a width. Later breakouts inflate
// the top of older flows. The two active cuts are applied last, in height().
// A texel covers 25 mm. Build this once, sharing the same relief with the
// camera sweep. Red stores millimetre-scale relief, green the cooled folds,
// blue wind shelter and alpha the occlusion under the next shelf.
// Retain the original 320-sector spacing across the impact apron and
// its baked shard contacts. Concentrate extra samples in the two cuts.
export const sectors=544, rings=226, span=19.2, side=768
const join=57, north=384
export function radialIndex(j){
 return j<=join?j:join+(j-join)*(169-join)/(rings-join)
}
export function bearing(i){
 return Math.PI*(i<north?i/north:1+(i-north)/160)
}
export function cellAt(x,z){
 const angle=(Math.atan2(z,x)+2*Math.PI)%(2*Math.PI)
 const i=Math.min(sectors-1,Math.floor(angle<Math.PI?angle*north/Math.PI:north+(angle/Math.PI-1)*160))
 const a=bearing(i),b=bearing(i+1)
 const r=Math.sqrt(x*x+z*z)*Math.cos(angle-(a+b)*.5)/Math.cos((b-a)*.5)
 const j=169*(Math.max(0,r-.005)/22)**(1/1.74)
 const k=r<.005?-1:Math.floor(j<=join?j:join+(j-join)*(rings-join)/(169-join))
 return {i,k}
}
export function flowField(chips=stones(),blocks=pressureRidges()){
 const step=span/side, half=side/2
 const data=new Uint8Array(side*side*4)
 const shelf=new Float32Array(side*side)
 const wake=new Float32Array(side*side)
 const saturate=x=>Math.min(1,Math.max(0,x))
 const smooth=x=>{x=saturate(x);return x*x*(3-2*x)}
 function patch(x,z,rx,rz,visit){
   const lo=Math.max(0,Math.floor(half+(x-rx)/step)), hi=Math.min(side,Math.ceil(half+(x+rx)/step))
   const top=Math.max(0,Math.floor(half+(z-rz)/step)), bottom=Math.min(side,Math.ceil(half+(z+rz)/step))
   for(let j=top;j<bottom;j++) for(let i=lo;i<hi;i++)
     visit(i+j*side,(i+.5-half)*step-x,(j+.5-half)*step-z)
 }
 // X,Z centre, semi-width, length, bearing from +Z, inflated thickness.
 // Breakout tongues merge below the east bluff, separated by a dry chute.
 const flows=[
   [3.74,6.01,2.52,3.12,.44,.21],[3.38,5.62,1.92,2.6,.57,.29],
   [3.21,5.93,1.52,2.34,.75,.28],[3.6,6.1,1.04,2.58,.71,.33],
   [4.78,6.29,1.03,2.92,.43,.23],[2.97,6.93,.71,1.94,.86,.24],
   [2.89,4.96,.49,1.45,1.02,.17],[2.34,4.54,.42,1.09,.88,.12],
   [4.89,3.76,1.03,2.14,1.07,.13],[2.71,3.44,.56,1.06,.95,.14],
   [3.34,4.15,.37,1.72,1.53,.21],[3.39,4.41,.34,1.56,1.42,.20],
   [3.61,4.96,.58,1.67,1.25,.24],[3.34,5.52,.41,1.68,1.12,.27],
   [1.47,2.17,.54,1.32,.54,.11],[.86,1.78,.46,.86,.83,.11],
   [.15,2.95,.71,1.32,-.16,.12],[-.29,3.1,.68,1.24,.08,.13],
   [-2.05,5.66,2.22,3.56,-.5,.22],[-2.31,5.89,1.9,2.73,-.64,.28],
   [-2.17,5.91,1.28,2.36,-.74,.26],[-2.3,5.47,.78,1.9,-.53,.24],
   [-1.3,5.7,.63,1.54,-.23,.25],[-1.73,6.12,.45,1.4,-.32,.19],
   [-3.9,4.9,.81,2.4,-.95,.19],[-3.45,4.06,.52,1.71,-.91,.15],
   [-1.11,3.29,.31,1.06,-1.36,.15],[-1.32,3.88,.41,1.1,-1.38,.13],
   [-1.98,2.7,.65,1.46,-.86,.19],[-1.95,2.84,.48,1.31,-.7,.12],
   [-2.65,1.74,.69,1.37,-1.14,.08],[-1.34,1.19,.42,1.03,-1.01,.09],
   [.81,.05,.37,.94,-.88,.061],[1.12,-.28,.55,1.22,-.79,.063],
   [1.68,-.44,.46,1.38,-.63,.057],[1.65,-1.02,.68,1.21,-.37,.055],
   [2.78,.21,.68,2.13,-.14,.084],[-.09,-2.38,.88,1.49,-1.09,.052],
   [5.34,-2.8,1.46,3.35,-.27,.27],[5.96,-2.25,1.2,3.14,-.24,.33],
   [5.74,-3.61,.87,2.41,-.48,.29],[4.91,-4.98,.87,1.41,-.73,.25],
   [-.98,-6.71,1.52,3.23,1.38,.36],[-1.75,-6.96,1.25,2.9,1.1,.41],
   [-6.05,-1.08,1.52,3.2,.41,.42],[-6.31,-1.33,1.07,2.9,.49,.35]
 ]
 for(const [x,z,w,l,a,h] of flows){
   const s=Math.sin(a),c=Math.cos(a)
   // The two lateral waves can shift u by at most .225. Outside
   // these padded bounds the original r > 1.22 test always rejects.
   const lateral=1.45*w, longitudinal=1.23*l
   const rx=Math.abs(c)*lateral+Math.abs(s)*longitudinal
   const rz=Math.abs(s)*lateral+Math.abs(c)*longitudinal
   patch(x,z,Math.min(l*1.25,rx),Math.min(l*1.25,rz),(i,dx,dz)=>{
     const v=(s*dx+c*dz)/l
     const offset=(c*dx-s*dz)/w
     if(Math.abs(v)>1.22||Math.abs(offset)>1.45)return
     const u=offset+.16*Math.sin(v*3+x)+.065*Math.sin(v*8+z)
     const r=Math.sqrt(u*u+v*v)
     if(r>1.22)return
     const edge=(1-r)*w+.047*Math.sin(9*dx+3*dz)+.023*Math.sin(21*dz-6*dx)
     const cover=smooth(.53+edge/Math.min(.165,w*.46))
     if(!cover)return
     // Ropes bunch up at the advancing nose, then relax into wrinkled
     // sheet basalt upstream. Keep a steep outer face and a rolled lip.
     const fold=Math.sin(33*edge+1.25*Math.sin(6*dx+4*dz)+a)
     const crease=(.5-.5*fold)**3
     const lip=Math.exp(-Math.abs(edge-.095)*12)
     shelf[i]+=h*cover*(.9+.42*lip-.18*crease-.17*v)
     data[i*4+1]=Math.round(255*cover*(.52+.42*fold))
   })
 }
 // Smooth-sided, abandoned runnels cut several successive layers.
 for(const [x,z,slope,r,depth] of [[3.73,5.11,.46,.23,.43],[3.39,5.81,.69,.105,.21],
     [-2.73,5.17,-.67,.21,.38],[-2.15,5.58,-.42,.13,.19],[1.1,.02,.39,.081,.063]]){
   patch(x,z,3.5,2.2,(i,dx,dz)=>{
     const d=Math.abs(dz-slope*dx-.126*Math.sin(3.67*dx+z))
     shelf[i]-=Math.min(shelf[i]*.8,depth*smooth(1-d/r)*smooth(1.45-.47*Math.abs(dx)))
   })
 }
 // Project the fixed obstacles downwind in the direction of bake.py's
 // mean gust. Each wake tapers behind its obstacle. Do not sum overlaps.
 for(const group of [chips,blocks]) for(let k=0;k<group.length;k+=8){
   const x=group[k],z=group[k+1]
   const r=group[k+2]*(group===chips?1-.53*smooth((z-1.5)/1.5):1)
   if(r<.024)continue
   patch(x-1.9*r,z-.9*r,2.6*r,2.1*r,(i,dx,dz)=>{
     const along=2.1-(.905*dx+.425*dz)/r,across=(.425*dx-.905*dz)/r
     const run=smooth((along-.14)*1.22)*smooth((4.45-along)*.29)
     const taper=smooth(1.31-Math.abs(across)*(1+.24*along))
     wake[i]=Math.max(wake[i],run*taper)
   })
 }
 const taps=[3,7,15,30]
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const n=i+side*j,k=n*4
   const fade=smooth((half-Math.max(Math.abs(i-half),Math.abs(j-half)))/50)
   const h=shelf[n]
   let lee=0,shade=0
   if(i>10&&i<side-32&&j>10&&j<side-16){
     for(const d of taps){
       const rise=shelf[n+d+side*Math.round(.47*d)]-h
       lee=Math.max(lee,(rise-.004*d)/(.051+.005*d))
       shade=Math.max(shade,rise/(.025*d))
     }
     shade+=Math.max(0,(shelf[n-4-2*side]-h)*4)
   }
   // A shallow spillway on the west bank also clears the low orbit.
   const spill=smooth(1.65-Math.abs((i-half)*step+2.44))*smooth(1.45-Math.abs((j-half)*step-3.54))
   const drift=Math.max(wake[n],smooth(lee)*.66)
   data[k]=Math.round(Math.min(255,(h*(.31-.088*spill)+.036*drift)*fade*128))
   data[k+1]=Math.round(data[k+1]*fade)
   data[k+2]=Math.round(255*drift*fade)
   data[k+3]=Math.round(255*saturate(shade)*fade)
 }
 return data
}

const channels=`
// Older deposits do not rotate with the current gust. Broad shallow
// windrows fill hollows and thin over ridges. Use the same bed for
// the mesh, particle collisions and the finer surface shading.
float windrow(vec2 p){
 vec2 q=vec2(dot(p,vec2(.66,.75)),dot(p,vec2(-.75,.66)));
 float fold=textureLod(field,vec3(q*vec2(1.43,2.31),13.)/64.,0.).r;
 float tail=textureLod(field,vec3(q*vec2(2.5,7.08)+fold*1.7,19.)/64.,0.).r;
 return smoothstep(.337,.681,.67*fold+.33*tail+.048*sin(15.*q.y+fold*14.));
}

// The eruption feeds an existing river. The rising front outruns the
// rafts. The tail drains first at the head of the valley.
float lavaSurge(float z){
 float lag=frame-10.8*max(0.,11.4-z)/(.54+.71*flow);
 float pulse=lag-(lag>=331.?331.:111.);
 return smoothstep(19.,46.,pulse)*(1.-smoothstep(57.,104.,pulse));
}
// Shear in short overlapping intervals so the faster midstream
// current cannot stretch a patch indefinitely. +Z is upstream.
vec3 riverDrift(float track,float z){
 float centre=1.-smoothstep(.16,1.24,abs(track));
 float a=fract(frame*flow*.36/24.);
 float b=fract(a+.5);
 float slide=.61+.58*centre;
 return vec3(z+slide*a,z+slide*b,smoothstep(0.,1.,abs(a*2.-1.)));
}
float carry(vec3 phase,float x,float scale,float seed){
 vec2 z=phase.xy*scale;
 float a=textureLod(field,vec3(x,z.x,seed)*.015625,0.).r;
 float b=textureLod(field,vec3(x,z.y,seed)*.015625,0.).r;
 return mix(a,b,phase.z);
}
uniform highp sampler2D beds,geology;
vec4 profile(float z){
 float u=clamp(z*(1023./20.),0.,1023.);
 int i=min(1022,int(u));
 return mix(texelFetch(beds,ivec2(i,0),0),texelFetch(beds,ivec2(i+1,0),0),u-float(i));
}
`
// The ground is modelled in metres around the feet. A common surface drives
// the apron, loose clinker and the footing so that their contact stays fixed.
const vertex = `
layout(location=0) in vec3 mesh;
layout(location=1) in vec4 placement;
layout(location=2) in vec4 detail;
layout(location=3) in vec4 seatAB;
layout(location=4) in vec4 seatCW;
uniform sampler3D field;
${channels}
uniform int part;
out vec3 asset;
out vec3 stagePoint;
out vec3 stone;
out vec2 pad;
out float river;
out float shade;
const vec2 right = vec2(.31,.951);
const vec2 forward = vec2(.951,-.31);
const vec2 origin = vec2(-1.28,-.94);
float rock(vec2 q,float z){
 return textureLod(field,vec3(q,z)*.015625,0.).r-.5;
}
vec2 lab(vec2 q) { return vec2(dot(q-origin,right),dot(q-origin,forward)); }
float distanceToPad(vec2 q){
 vec2 d=abs(lab(q)+vec2(1.13,1.155))-vec2(1.76,1.105);
 return max(d.x,d.y);
}
float stream(vec2 q) {
 float radius=length(q);
 float channel=radius-4.16-.52*sin(q.x*1.35+.33*q.y)-.25*cos(q.y*2.31);
 return abs(channel+rock(q*1.55,5.)*.78);
}
// The meanders and embankment share a distance field. The wider
// bends in the distance sit behind the throat of the valley, beside the cone.
float channelsAt(vec2 q){
 vec4 banks=profile(q.y);
 float bend=rock(q*1.3,3.)*.12;
 float thalweg=abs(q.x-banks.x+bend)-banks.y;
 float overflow=abs(q.x-banks.z-bend)-banks.w;
 return mix(stream(q),max(0.,min(thalweg,overflow)+.16),smoothstep(.6,1.93,q.y));
}
float height(vec2 q) {
 float radius=length(q);
 float rough=rock(q*2.2,4.)+.46*rock(q*6.,3.)+.18*rock(q*13.,1.);
 float crag=rock(q*.87,9.)+.51*rock(q*1.65,7.);
 float contact=min(distanceToPad(q),min(length(q-boots.xy),length(q-boots.zw))-.17);
 float foot=smoothstep(.05,.57,contact);
 float bank=smoothstep(4.7,11.,radius);
 float edge=smoothstep(12.,18.,radius);
 float crest=.42+.66*rock(q*.35,8.)+.62*rock(q*.78,5.);
 float y=foot*(rough*.18+crag*.18)-bank*(.42+.59*crag+crest);
 y+=edge*1.25;
 y+=.064*exp(-stream(q)*7.)*foot;
 // Hold the measured floor under the lab and both boots.
 float river=channelsAt(q);
 float nearBank=smoothstep(1.15,2.48,q.y)*foot;
 float basin=-.135*q.y+.29+.23*smoothstep(6.6,13.,q.y);
 float bed=1.-smoothstep(.21,.82,river);
 float shelf=smoothstep(.25,1.24,river);
 float cliff=smoothstep(.1,1.55,river);
 float lip=smoothstep(.35,.75,river)*(1.-smoothstep(.8,1.85,river));
 float raised=.33*cliff+.12*lip+.23*crag+.226*rough;
 float wall=raised*(.30+.67*smoothstep(1.19,3.,q.x));
 // Leave the throat open and break up the distant benches on either side.
 wall+=smoothstep(1.4,4.6,river)*(.24+.39*crag+.56*rock(q*.48,1.));
 // Crusted shelves climb towards the eastern wall. Keep the lower flank
 // of the volcano clear of the apron and let the west cut fall away.
 wall+=smoothstep(1.55,3.3,q.x)*smoothstep(4.,7.6,radius)*(.062+.16*rough);
 wall-=.21*smoothstep(1.35,3.15,-q.x)*smoothstep(3.6,8.,radius);
 // A lower saddle exposes the talus at the foot of the cone.
 wall-=.304*smoothstep(1.74,3.61,q.x)*smoothstep(4.9,7.31,q.y);
 float rib=smoothstep(1.48,3.95,q.x)*smoothstep(2.94,4.52,q.y)*(1.-smoothstep(5.43,8.,q.y));
 wall+=rib*(.023+.044*crag+.051*rough+.056*sin(5.7*q.x+q.y*1.66));
 float apron=1.-smoothstep(15.,21.,radius);
 y=mix(y,basin-wall*(1.-bed),nearBank*apron);
 y-=.05*shelf*nearBank*apron;
 // Erosion cuts through every older layer at the current meander.
 float thickness=textureLod(geology,q/${span}+.5,0.).r*(255./128.);
 y-=thickness*foot*smoothstep(.32,.96,river)*max(smoothstep(.13,1.55,q.y),smoothstep(4.8,6.5,radius));
 // Build up the lee of the plinth. Keep the boot contacts and
 // incandescent channels clear of the loose cap.
 float clear=smoothstep(.19,.48,min(length(q-boots.xy),length(q-boots.zw)));
 float plinth=distanceToPad(q);
 float banked=exp(-3.75*abs(plinth-.08))*smoothstep(-.02,.063,plinth);
 float drift=windrow(q);
 float dry=smoothstep(.22,.55,river)*(1.-smoothstep(3.8,6.6,radius));
 y-=clear*dry*(.058*drift*foot+banked*(.042+.108*drift));
 return y;
}
float support(){
 if(dot(seatAB,seatAB)==0.)return height(placement.xy);
 vec2 w=seatCW.zw;
 return height(seatAB.xy)*w.x+height(seatAB.zw)*w.y+height(seatCW.xy)*(1.-w.x-w.y);
}
void main(){
 vec3 p=mesh;
 stone=vec3(0.);
 shade=1.;
 if(part==0){
   p.y=height(p.xz);
   // Pull troughs below the static collision envelope. The bank is
   // stationary and both arms of the spill undulate in local metres.
   if(p.z>2.48){
     vec4 bed=profile(p.z);
     vec2 v=p.xx-bed.xz;
     float d=min(abs(v.x)-bed.y,abs(v.y)-bed.w);
     float side=smoothstep(-.04,.075,d);
     if(side<1.){
       float track=abs(v.x)-bed.y<abs(v.y)-bed.w?v.x/(bed.y+.05):v.y/(bed.w+.05);
       float fold=carry(riverDrift(track,p.z),track*1.8,3.2,6.);
       float trough=(.009+.031*fold)*(1.-.79*lavaSurge(p.z));
       p.y+=trough*(1.-side)*smoothstep(2.48,2.91,p.z);
     }
   }
 }else if(part==4){
   // Gas pockets burst through the skin. Travel and exposure length
   // follow the same downslope velocity, with a short ballistic hop.
   float clock=frame*(.56+.68*flow)/24.;
   float period=abs(detail.w);
   float t=fract(clock/period+placement.w)*period;
   vec3 v=detail.xyz;
   vec3 source=vec3(placement.x,height(placement.xy),placement.y);
   vec3 center=source;
   center+=t*(v+vec3((wind-.5)*.39*t,1.35*t,0.));
   float life=clamp(1.-t*1.35/max(.001,-v.y),0.,1.);
   float glow=smoothstep(0.,.29,life)*(.24+.76*life);
   float radius=placement.z*smoothstep(0.,.12,life)*smoothstep(.35,1.07,length(cameraPoint(anchored(center))));
   p=center+radius*mesh+mesh.y*(v+vec3(0.,2.7*t,0.))*.009*glow;
   shade=glow*(.69+1.03*energy);
   if(detail.w<0.){
     // Light ash decouples from the ballistic spray. Advection
     // sweeps it across the flow as the incandescent faces cool.
     float phase=t/period;
     float sustain=smoothstep(.0,.13,phase)*(1.-smoothstep(.74,1.,phase));
     vec3 plume=source;
     vec3 gust=vec3(.21+.64*(wind-.5),-.26,-.027);
     vec3 lift=vec3(.046*sin(6.*t+placement.x),.028*cos(4.*t+placement.w),.037*cos(5.*t));
     plume+=(v+gust)*t+lift;
     float nearby=smoothstep(.55,1.47,length(cameraPoint(anchored(plume))));
     p=plume+nearby*placement.z*sustain*mesh;
     shade=(1.-phase)*(.6+.72*energy);
   }
   stone=mesh;
 }else if(part==3){
   // Cooled blocks of lava have a heavy scalloped crown and a buried
   // lower edge. Each instance follows its actual place on the bank.
   float angle=detail.x;
   vec2 axis=vec2(cos(angle),sin(angle));
   vec3 surface=vec3(placement.x,support(),placement.y);
   vec3 local=mesh;
   local.xz=mat2(axis,vec2(-axis.y,axis.x))*(local.xz*detail.zw);
   local.y*=detail.y;
   float r=placement.z;
   float broken=rock(placement.xy*3.+local.xz*2.45,local.y*3.9);
   local.y+=.36*broken+.23*local.x-.14*local.z;
   local.xz*=1.+.52*broken;
   p=surface+local*r;
   p.y+=.27*r;
   stone=local/vec3(detail.z,detail.y,detail.w);
   shade=placement.w;
 }else if(part==1){
   float a=detail.x;
   vec2 axis=vec2(cos(a),sin(a));
   vec3 n=mesh;
   n.xz=mat2(axis,vec2(-axis.y,axis.x))*n.xz;
   n.y*=detail.y;
   n.x*=detail.z;
   vec3 base=vec3(placement.x,support(),placement.y);
   float clearance=length(cameraPoint(anchored(base)));
   float scale=smoothstep(.42,1.15,clearance);
   float stride=min(length(placement.xy-boots.xy),length(placement.xy-boots.zw));
   scale*=smoothstep(.23,.43,stride);
   scale*=mix(1.,smoothstep(.28,.53,channelsAt(placement.xy)),smoothstep(1.4,3.,length(placement.xy)));
   scale*=1.-.53*smoothstep(1.5,3.,placement.y);
   p=base+n*placement.z*scale;
   p.y-=placement.z*.11*scale;
   shade=placement.w;
   stone=mesh;
 }else{
   p=vec3(origin.x,0.,origin.y)+vec3(right.x,0.,right.y)*mesh.x+
     vec3(forward.x,0.,forward.y)*mesh.z+vec3(0.,mesh.y,0.);
 }
 pad=lab(p.xz);
 river=channelsAt(p.xz);
 asset=p;
 stagePoint=anchored(p);
 gl_Position=project(stagePoint);
}
`;

const fragment = `
uniform highp sampler2D transport,paths;
uniform sampler3D field;
${channels}
uniform int part;
in vec3 asset;
in vec3 stagePoint;
in vec3 stone;
in vec2 pad;
in float river;
in float shade;
out vec4 pixel;
float fieldAt(vec3 p){return texture(field,p*.015625).r;}
float surveyHeight(vec2 p){
 return dot(textureLod(transport,p/14.+.5,0.).rg,vec2(8.,8./255.))-4.;
}
// Displaced glassy facets and stone dust share the same metric field.
float relief(vec2 uv){
 float slab=fieldAt(vec3(uv*4.1,11.));
 float chips=fieldAt(vec3(uv*13.4+slab*.42,8.));
 float grit=fieldAt(vec3(uv*43.,3.));
 return .028*slab+.012*chips+.004*grit;
}
float boxField(vec2 p,vec2 size) {
 vec2 a=abs(p)-size;
 return length(max(a,0.))+min(0.,max(a.x,a.y));
}
// Evaluate a branch in its own flow coordinates. Interpolating the
// signed offsets across the divide would create a third glowing seam.
vec2 molten(float v,float width,vec2 q,float seam,float grit,float rough,float detail,float filterWidth){
   // Sample two overlapping stretches of the same stream. The flow
   // follows the bed and the thin outer margin moves more slowly.
   float margin=smoothstep(.27,1.14,abs(v)/width);
   float speed=1.-.62*margin;
   float a=fract(frame*.0115*flow),b=fract(a+.5);
   float blend=abs(2.*a-1.);
   vec2 uv=vec2(v*9.7,q.y*2.24);
   vec2 drift=vec2(0.,2.37*speed);
   float swell=mix(fieldAt(vec3(uv+a*drift,2.)),fieldAt(vec3(uv+b*drift,2.)),blend);
   vec2 cell=uv*vec2(2.24,2.18)+vec2(.71*seam,1.13*swell);
   float raft=mix(fieldAt(vec3(cell+2.18*a*drift,9.)),fieldAt(vec3(cell+2.18*b*drift,9.)),blend);
   vec2 braid=cell*vec2(1.67,.71)+vec2(.31*raft,0.);
   float strands=mix(fieldAt(vec3(braid+vec2(0.,1.62*a),6.)),
                     fieldAt(vec3(braid+vec2(0.,1.62*b),6.)),blend);
   // The current opens around clinker. Stretch the folds along the
   // bed, then tear the skin against the slower margins.
   float fold=.63*swell+.37*raft;
   float bend=smoothstep(2.49,3.2,q.y)*(1.-smoothstep(3.68,4.3,q.y));
   float fan=smoothstep(4.14,4.88,q.y)*(1.-smoothstep(6.06,7.3,q.y));
   float crossFlow=v+.036*seam+.007*grit+.033*(fold-.5)+.012*(strands-.5)-.035*bend;
   float edge=width+.019*bend+.042*fan-abs(crossFlow);
   float band=smoothstep(-.034,.037,edge);
   float side=exp(-abs(edge)*7.6);
   float plate=.57*raft+.43*swell+.13*grit+.11*seam;
   float skin=smoothstep(.39,.51,plate)*(1.-smoothstep(.58,.74,plate));
   float split=exp(-abs(plate-.51)*19.);
   float crease=exp(-abs(.71*strands+.29*raft-.5+.09*grit)*24.);
   float lip=exp(-abs(edge)*48.)*(.45+.71*smoothstep(.23,.7,raft+.22*rough));
   float vein=exp(-abs(edge-.075-.077*(swell-.5))*42.);
   float spine=exp(-abs(crossFlow+.101*(swell-.5)+.069*seam)*35.);
   float hot=band*(.054+.26*split+.27*crease+.25*spine+.36*vein)*(1.-.84*skin);
   hot+=band*.29*smoothstep(.57,.74,plate)*(1.-.84*skin);
   hot+=.58*lip;
   float smoothEdge=width-abs(v+.028*seam+.018*grit+.046*(swell-.5));
   hot+=.21*exp(-abs(smoothEdge)*25.)*(.23+.85*raft);
   // Spill beyond the lip in short tongues. The fork grows out of
   // the moving skin, then rejoins the current below each obstacle.
   float throat=fieldAt(vec3(q.y*1.8,sign(v)*2.2,13.));
   float spread=.11+.18*(throat-.5)+.085*(swell-.5);
   float fork=exp(-abs(edge+spread+.047*(strands-.5))*31.);
   float reserve=smoothstep(.16,.55,throat+.4*raft-.24);
   hot+=.58*fork*reserve*(.21+1.17*detail);
   hot+=.11*crease*exp(-abs(edge+.07)*7.);
   // An unbroken meniscus catches the light beside the moving rafts.
   // The trailing filament peels off where the inner stream accelerates.
   float seamDistance=edge-.031-.048*(swell-.5);
   float filament=exp(-abs(seamDistance)*67.);
   float stretch=exp(-abs(crossFlow+.045*seam+.089*(swell-.5))*57.);
   hot+=.19*(filament+.8*stretch)*(.65+.81*raft);
   hot*=.71+.42*detail+.36*rough;
   hot=mix(hot,.16*band+.09*side,filterWidth*.27);
   hot*=1.-.26*smoothstep(.19,.38,width)*(1.-smoothstep(3.,4.6,q.y));
   return vec2(max(0.,hot),side);
}
float boot(vec2 r,float load){
 float spread=dot(r,r*vec2(53.,26.));
 // Only the broad penumbra follows a lifted sole.
 return .72*load*exp(-spread)+.27*mix(.56,1.,load)*exp(-spread*.22);
}
float powderRidge(vec2 r,vec2 sole,float grit){
 // The displaced rim hugs the sole. A coarse patch of ash breaks its edge.
 float distance=length(r*vec2(1.31,.81));
 float offset=distance-sole.y-.014*grit;
 return sole.x*exp(-abs(offset)*67.);
}
void main(){
 if(part==4){
   float edge=clamp(1.-dot(stone,stone),0.,1.);
   vec3 glow=vec3(1.76,.63,.071)*shade+vec3(.37,.42,.19)*shade*shade;
   if(view()==1)glow=vec3(.42);
   if(view()==4)glow=vec3(.86,.33,.09);
   pixel=vec4(glow*(.64+.54*edge),1.);
   return;
 }
 vec3 p=asset;
 vec2 q=p.xz;
 float distance=length(q);
 // Evaluate derivatives before the branch tests. A quad can straddle
 // the divide or the edge of a pressure ridge.
 float filterWidth=smoothstep(.014,.052,length(fwidth(q)));
 vec3 normal=normalize(cross(dFdx(stagePoint),dFdy(stagePoint)));
 if(normal.y>0.) normal=-normal;
 vec3 lamp=normalize(vec3(.72,-.71,.3));
 float light=max(0.,dot(normal,lamp));

 float footing=boxField(pad+vec2(1.13,1.155),vec2(1.76,1.105));
 float occlusion=.81*exp(-max(0.,footing)*4.1);
 occlusion=max(occlusion,boot(q-boots.xy,solePressure.x)+boot(q-boots.zw,solePressure.z));
 float shadowEdge=boxField(pad+vec2(1.26,1.71),vec2(1.82,1.6));
 occlusion=max(occlusion,.52*(1.-smoothstep(-.25,.87,shadowEdge)));
 float grit=fieldAt(p*36.)-.5;
 float rough=fieldAt(p*11.+grit*.3);
 float detail=fieldAt(p*64.+vec3(grit*.23));
 float embers=0.;
 vec3 c;
 if(part==2){
   // Battered concrete plinth with shallow joints, dark weathering and
   // a narrow steel foundation sill on its upper lip.
   float rail=smoothstep(-.07,-.035,p.y)*(1.-smoothstep(-.018,.004,p.y));
   float joint=abs(fract((pad.x+2.8)*1.25+.02)-.5);
   float seam=1.-smoothstep(.005,.016,joint);
   c=mix(vec3(.121,.098,.084),vec3(.22,.167,.124),rough);
   c*=.42+.51*light+.15*detail;
   c*=1.-.48*seam;
   c*=.65+.35*smoothstep(.24,.66,rough+grit*.1);
   c+=vec3(.1,.062,.034)*rail;
 }else{
   float dark=fieldAt(p*3.7);
   float chip=fieldAt(p*18.)+.31*grit;
   vec2 uv=q+vec2(.49,.74)*p.y;
   float h=relief(uv);
   float dx=relief(uv+vec2(.009,0.))-h;
   float dz=relief(uv+vec2(0.,.009))-h;
   vec3 n=normalize(normal+vec3(dx,0.,dz)*95.);
   vec3 cameraAxis=vec3(-sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
   vec3 eye=normalize(focus-stagePoint-cameraAxis*distanceToTarget);
   float rim=max(0.,dot(n,normalize(vec3(.61,-.63,.48))));
   float glint=pow(max(0.,dot(reflect(-lamp,n),eye)),18.);
   float shadow=smoothstep(.009,.032,h);
   float stoneTone=(.31+.68*dark+.38*detail)*(.42+.72*shadow);
   float powder=smoothstep(.55,.77,rough+grit*.18);
   vec3 stoneColor=mix(vec3(.078,.054,.046),vec3(.155,.11,.084),powder);
   c=stoneColor*stoneTone*(.41+1.12*rim+.29*light)*shade;
   c+=vec3(.26,.135,.073)*glint;
   float edge=smoothstep(.47,.77,chip+.19*grit);
   c+=vec3(.57,.25,.132)*pow(rim,6.)*edge;
   c+=vec3(.067,.054,.049)*shadow*edge;
   c+=vec3(.39,.19,.088)*smoothstep(.62,.83,detail)*rim*shadow;
   float slab=fieldAt(vec3(q*3.24,9.));
   float chipRim=pow(max(dot(n,normalize(vec3(.29,-.32,.93))),0.),7.);
   c+=vec3(.716,.427,.266)*chipRim*(.19+1.14*detail);
   c*=.397+.67*slab;
   c*=1.-clamp(occlusion,0.,.87);
   c*=.37+.71*smoothstep(.06,.55,river);
   float crack=abs(fieldAt(vec3(q*1.67,5.))-.5+.16*grit);
   float sparks=exp(-abs(chip-.55)*43.)*smoothstep(.55,.69,detail);
   c+=vec3(.28,.071,.016)*sparks*exp(-river*1.63);
   float fissures=exp(-crack*55.)*smoothstep(.5,.8,chip);
   // The banks and the relief share two cubic channels. Molten threads
   // diverge around cooling slabs and overlap again below the falls.
   vec4 banks=profile(q.y);
   float seam=fieldAt(vec3(q*4.1,8.))-.5;
   float bend=.12*(fieldAt(vec3(q*1.3,3.))-.5);
   vec2 offset=vec2(q.x-banks.x+bend,q.x-banks.z-bend);
   float edgeBlend=smoothstep(.6,1.93,q.y);
   float mask=smoothstep(.04,.56,footing)*smoothstep(1.8,2.5,distance);
   float ash=smoothstep(27.,103.,frame);
   // The overflow cools first. Blend emissive intensity only within
   // the narrow strip where both branches meet on the same bank.
   // Keep the encircling flow separate too. Mixing its unsigned
   // distance with a negative branch offset produced a false seam
   // all the way across the far slope when seen from behind the lab.
   vec2 bank=abs(offset)-banks.yw;
   // At a confluence the secondary branch must not erase the trunk.
   float divide=smoothstep(-.035,.064,bank.x-bank.y)*smoothstep(-.035,.021,bank.x);
   float supply=1.015+.077*smoothstep(5.,10.,distance);
   supply+=mix(-.22,.145,smoothstep(53.,107.,frame))*(1.-smoothstep(2.6,3.2,q.y));
   float pulse=smoothstep(4.11,6.23,q.y)*(1.-smoothstep(8.,12.5,q.y));
   supply+=.063*pulse;
   supply+=.089*smoothstep(23.,62.,frame)*(1.-smoothstep(98.,140.,frame));
   supply+=.282*smoothstep(79.,131.,frame)*smoothstep(3.,4.25,q.y)*(1.-smoothstep(5.2,6.8,q.y));
   supply+=mix(.31,-.358,ash)*smoothstep(6.4,9.,q.y);
   supply*=1.-.401*(1.-ash)*smoothstep(3.,4.2,q.y)*(1.-smoothstep(8.9,10.3,q.y));
   supply-=.154*(1.-ash)*smoothstep(2.44,3.18,q.y)*(1.-smoothstep(3.72,4.32,q.y));
   // The steeper upper reach stays hot in the ash. Crust builds up
   // as the stream slows and bends around the clinker bank.
   float upper=smoothstep(7.9,10.5,q.y);
   float seamHeat=smoothstep(2.8,3.55,q.y)*(1.-smoothstep(4.42,5.51,q.y));
   supply*=.86-.226*pulse+.164*seamHeat;
   supply+=upper*mix(-.28,.34,ash);
   float saddle=smoothstep(4.6,5.2,q.y)*(1.-smoothstep(5.86,6.38,q.y));
   supply*=1.-.28*smoothstep(2.4,2.95,q.y)*(1.-smoothstep(3.4,3.89,q.y));
   supply+=.39*saddle*smoothstep(112.,169.,frame);
   supply+=.38*(1.-ash)*smoothstep(6.12,7.35,q.y);
   supply+=.068*(1.-ash)*smoothstep(2.16,2.99,q.y)*(1.-smoothstep(4.92,5.27,q.y));
   supply-=.125*smoothstep(60.,110.,frame)*smoothstep(3.81,4.21,q.y)*(1.-smoothstep(4.98,5.32,q.y));
   // A receding pulse exposes the secondary bed first at the head
   // of the spill, then farther downstream. The two channels stay
   // in the same terrain, even where they cross below the saddle.
   float station=clamp(q.y,3.,10.);
   float surge=1.-smoothstep(40.,95.,frame+6.8*(station-5.));
   float fork=smoothstep(3.23,3.87,q.y)*(1.-smoothstep(9.5,11.8,q.y));
   float highWater=surge*fork;
   float arc=smoothstep(6.98,8.4,q.y)*(1.-smoothstep(9.6,10.64,q.y));
   supply*=1.-highWater*(.132+.593*arc);
   supply*=1.+.57*ash*smoothstep(8.4,9.33,q.y);
   // Slower moving scum rafts snag on the inside of a bend.
   float pinch=smoothstep(4.17,4.52,q.y)*(1.-smoothstep(4.95,5.23,q.y));
   supply*=1.-.23*pinch*(1.-.77*ash);
   supply*=1.-.12*(1.-surge)*smoothstep(2.25,3.1,q.y)*(1.-smoothstep(3.45,3.95,q.y));
   // The upstream side of the cut crusts over while the nearer
   // bank remains undercut. The slow spill drains into two fingers.
   float ledges=smoothstep(4.1,4.76,q.y)*(1.-smoothstep(5.57,6.53,q.y));
   float valley=smoothstep(5.2,5.9,q.y)*(1.-smoothstep(6.51,7.05,q.y));
   supply*=1.-.32*ledges-.62*valley*surge;
   supply*=1.-.24*(1.-smoothstep(2.71,3.37,q.y))-.25*smoothstep(8.2,9.17,q.y);
   vec2 glow=vec2(0.);
   if(edgeBlend>0. && part!=3){
     if(divide<1.)glow+=(1.-divide)*supply*molten(offset.x,banks.y,q,seam,grit,rough,detail,filterWidth);
     if(divide>0.){
       // Supply recedes in the side branch after the first surge.
       float cooling=smoothstep(87.,163.,frame);
       float spill=mix(.755,.139,cooling);
       spill+=.79*cooling*(1.-smoothstep(3.2,4.1,q.y));
       spill*=1.-.31*ash*(1.-smoothstep(3.2,4.35,q.y))*(1.-cooling);
       spill*=1.-.45*ash*smoothstep(5.35,6.45,q.y);
       // The upper overflow loses heat under a skin of ash. Preserve
       // scattered orange fissures along its inactive shoulder.
       spill*=1.-.54*smoothstep(6.57,7.73,q.y);
       spill+=highWater*(.074+1.16*arc);
       spill*=.82-.35*(1.-smoothstep(3.13,3.52,q.y));
       glow+=divide*spill*molten(offset.y,banks.w+.012*highWater,q,seam,grit,rough,detail,filterWidth);
     }
   }
   if(edgeBlend<1. && part!=3){
     float channel=distance-4.16-.52*sin(q.x*1.35+.33*q.y)-.25*cos(q.y*2.31);
     float ring=abs(channel+.78*(fieldAt(vec3(q*1.55,5.))-.5));
     vec2 run=supply*molten(ring,.18,q,seam,grit,rough,detail,filterWidth);
     glow=mix(run,glow,edgeBlend);
   }
   // A narrow runnel escapes the inside of the bend, then drains
   // into cracks between the rafts before reaching the foundation.
   float rill=smoothstep(1.65,2.39,q.y)*(1.-smoothstep(3.91,4.14,q.y));
   if(part==0 && rill>0.){
     float gully=q.x-.59-.206*cos((q.y-2.72)*3.5)+.128*seam+.047*grit;
     float bubble=fieldAt(vec3(gully*23.,q.y*3.8+frame*.066*flow,4.));
     gully+=.087*(bubble-.5);
     float rimlet=abs(gully)-.089-.075*seam;
     rill*=smoothstep(-.1,.066,bank.x);
     glow.x+=rill*(.68*exp(-abs(rimlet)*52.)+.21*exp(-abs(gully)*13.))*(.04+.64*detail+.54*rough);
     glow.x+=rill*.173*exp(-abs(gully)*8.)*(.15+1.22*bubble);
     glow.y+=rill*.54*exp(-abs(rimlet)*7.);
   }
   // The far reach is veiled by suspended ash and the bed
   // widens into a spray of shorter, broken seams.
   float distant=smoothstep(7.94,10.68,q.y);
   glow.x*=mix(1.,.42+.18*(1.-ash),distant);
   glow.x*=1.+(.03+.046*(1.-ash))*pulse;
   glow.x*=1.+.11*(1.-ash)*smoothstep(3.6,4.52,q.y)*(1.-distant);
   float shallows=smoothstep(2.36,2.88,q.y)*(1.-smoothstep(3.55,3.9,q.y));
   glow.x+=.17*shallows*exp(-abs(bank.x-.094-.15*seam)*36.)*smoothstep(.22,.61,rough);
   glow.x*=1.-.15*ash*smoothstep(3.6,4.2,q.y)*(1.-smoothstep(4.68,5.07,q.y));
   float hot=glow.x*mask;
   // As the ash settles, a skin forms over the shallow lower reach.
   hot*=1.-.13*smoothstep(78.,135.,frame)*(1.-smoothstep(3.75,4.42,q.y));
   float side=glow.y*mask;
   side*=1.-.56*edgeBlend*divide*ash;
   side+=.117*pulse*exp(-max(.0,bank.x)*5.6);
   hot+=fissures*.32*smoothstep(1.25,4.,distance);
   if(part==1)hot*=.12;
   if(part==3){
     // Glassy upper edges pick up the low sun. The fissures nearest
     // the river remain incandescent below the solidifying skin.
     float sky=clamp(-stone.y,0.,1.);
     vec3 lensNormal=normalize(stone*vec3(.84,1.29,1.)+vec3(dx,-.38*grit,dz)*vec3(138.,1.,138.));
     float face=max(0.,dot(lensNormal,normalize(vec3(-.45,-.869,.27))));
     float crest=pow(face,20.)*smoothstep(.01,.75,sky);
     float fresh=exp(-abs(.19*stone.x+.26*stone.z+dark+.57*rough+.165*grit-.77)*73.);
     float scatter=pow(max(.0,1.-abs(dot(lensNormal,eye))),3.);
     float low=smoothstep(-.71,-.15,stone.y);
     c=mix(c*.58,vec3(.075,.046,.033)*(.58+sky)*(.63+.62*rough+.33*detail),.72);
     c*=vec3(.91,.98,1.14);
     float rockRim=pow(max(0.,dot(lensNormal,normalize(vec3(-.13,-.61,.78)))),6.);
     float hotRim=rockRim*(.41+.73*rough)*smoothstep(.42,.76,detail+.12*chip);
     c+=vec3(.21,.142,.091)*hotRim*(.43+.54*sky);
     c+=vec3(.526,.278,.155)*(.85*crest+1.68*scatter*sky)*((.062+1.24*max(0.,chip-.36))*(.35+1.27*rough));
     c+=vec3(.145,.043,.012)*exp(-river*2.5)*low;
     // Broken incandescent rims follow the submerged base and split
     // faces of the clinker. Keep the upper silica skin cool.
     float splitFace=abs(.34+stone.y+.48*grit-.58*rough-.31*chip);
     float joint=exp(-splitFace*44.)*smoothstep(.26,.74,rough+grit*.56);
     hot=exp(-river*.92)*(.91*fresh*low+.44*fissures+.76*low*sparks+.87*joint);
     float glaze=smoothstep(.31,.59,rough+.73*grit);
     c+=vec3(.44,.182,.07)*scatter*(.08+.92*sky)*chip*glaze;
     c+=vec3(.31,.172,.097)*pow(sky,7.)*edge*glaze*chip;
     side*=.21;
   }
   // The east wall screens much of the overhead light. Keep a
   // faint rim on the shadowed side where the lava winds through.
   float sheltered=smoothstep(1.29,2.38,q.x)*smoothstep(4.2,6.7,q.y);
   c*=1.-.3*sheltered;
   if(part==3){
     c*=.224;
     hot*=.54;
     // Basalt catches the raking light at a broken horizon. The
     // low faces still see heat radiating sideways from the stream.
     float crest=pow(max(0.,dot(n,normalize(vec3(-.29,-.37,.89)))),6.);
     float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
     float ridge=smoothstep(-.38,.65,-stone.y);
     c+=vec3(.46,.235,.14)*ridge*(.08+.92*rim)*(.15+.85*crest)*(.19+.81*chip);
     c+=vec3(.31,.172,.11)*crest*(.16+.84*edge)*ridge;
   }
   // Diffuse light from the channel falls on nearby rock, even when
   // intervening rafts hide the bright threads from the viewer.
   float bedDistance=max(.0,min(bank.x,bank.y+.26*ash));
   // Backlight the angled ledges. The sheltered undercuts receive
   // only scattered light from the floor of the valley.
   float terrace=smoothstep(2.1,3.6,q.y);
   float slope=max(0.,dot(n,normalize(vec3(.64,-.49,-.6))));
   float ridgeLight=smoothstep(.46,.9,slope)*smoothstep(.23,.74,slab);
   float sheltering=smoothstep(.12,.55,-normal.y);
   c*=mix(1.,.45+.26*sheltering+.3*ridgeLight,terrace);
   c+=terrace*vec3(.22,.14,.097)*ridgeLight*(.19+.94*edge)*(.26+.74*shadow);
   c+=vec3(.39,.23,.13)*terrace*pow(slope,12.)*smoothstep(.26,.6,detail)*shade;
   float ledge=pow(max(0.,dot(n,normalize(vec3(-.19,-.43,.88)))),5.);
   float crag=abs(slab+.29*chip+.13*grit-.69);
   c+=vec3(.31,.21,.16)*terrace*ledge*exp(-crag*21.)*(.31+.69*detail);
   float bounce=exp(-bedDistance*2.55)*mask*edgeBlend;
   float bankFacing=max(0.,-n.x*clamp(mix(offset.x,offset.y,divide)*6.,-1.,1.));
   float bankLight=bounce*(.42+.58*bankFacing)*(.67+.46*rough);
   // Hot reflected light on the rock faces beside the spillway.
   float shine=exp(-3.05*abs(min(bank.x,bank.y)))*edgeBlend;
   float grazing=pow(1.-clamp(dot(n,eye),0.,1.),3.);
   float highlight=pow(max(.0,dot(n,normalize(vec3(.09,-.39,.91)))),9.);
   float wet=shine*(.28+.79*detail)*(grazing+.69*highlight);
   c+=vec3(.41,.093,.024)*wet;
   c+=vec3(.19,.047,.012)*bankLight*(.36+energy);
   // Long reflected glints come from the nearer arm of the fork.
   // Split the lobe across rough microfacets near a moving seam.
   float facingBed=clamp(mix(offset.x,offset.y,divide)*7.,-1.,1.);
   vec3 imageDir=reflect(-eye,n);
   float reflected=pow(max(0.,-imageDir.x*facingBed),3.)*exp(-abs(imageDir.y-.14)*4.6);
   float reflectivity=pow(1.-clamp(dot(n,eye),0.,1.),2.);
   c+=vec3(.88,.375,.158)*bounce*(.11+1.71*reflected)*(.12+reflectivity)*(.17+.98*chip);
   c+=vec3(.045,.014,.004)*bounce*(1.-smoothstep(.03,.29,bedDistance));
   if(part==1)c+=vec3(.149,.062,.028)*bounce;
   c+=vec3(.047,.018,.007)*bounce*(1.-ash)*smoothstep(.81,1.32,q.y);
   if(part==0){
     // Thin breakouts through the cooling shoulders.
     float fracture=exp(-abs(bank.x-.14-.38*seam-.164*grit)*51.);
     hot+=fracture*smoothstep(.36,.81,detail)*edgeBlend*.4;
   }
   if(part==3){
     float poolRef=exp(-1.2*bedDistance)*mask;
     float edgeLight=pow(max(0.,dot(n,normalize(vec3(-.77,-.14,-.48)))),6.);
     c+=vec3(.46,.104,.024)*poolRef*(.058+edgeLight)*(.36+.59*rough);
     float fault=abs(fieldAt(vec3(q*3.1,p.y*7.))-.49+.22*grit);
     hot+=.42*exp(-fault*58.)*poolRef*smoothstep(.35,.64,chip);
     c+=vec3(.43,.25,.16)*pow(max(0.,-n.y),7.)*smoothstep(.46,.71,detail);
   }
   // Lava laps against the low faces of the clinker above both beds.
   // A moving wetting line and glowing vents at its base show through
   // dark glass. The top still takes its light from the sky.
   if(part==1 || part==3){
     float overflow=1.-smoothstep(3.95,4.87,q.y)*smoothstep(85.,169.,frame)*.78;
     float flood=max(exp(-4.4*max(0.,bank.x)),overflow*exp(-4.4*max(0.,bank.y)));
     float inner=exp(-4.4*abs(q.x-.59+.087*seam-.206*cos((q.y-2.72)*3.5)));
     flood=max(flood,.65*inner*shallows);
     float wash=flood*mask*edgeBlend;
     float wave=fieldAt(vec3(q.x*7.,q.y*5.+frame*.078*flow,1.));
     float bottom=stone.y+.39+.16*(wave-.5)+.23*grit+.19*seam;
     float wet=smoothstep(-.21,.13,bottom);
     float lip=exp(-abs(bottom)*14.);
     float shallow=1.-smoothstep(3.28,4.87,q.y);
     float lead=smoothstep(4.05,4.78,q.y)*(1.-smoothstep(5.5,6.68,q.y));
     float shoulder=wash*(1.+.63*lead+.22*shallow);
     float incidence=.31+.69*bankFacing;
     float wick=(.055+.27*wet+1.07*lip)*(.33+.86*rough);
     hot+=.34*shoulder*wick*(.35+incidence);
     c+=vec3(.44,.16,.056)*shoulder*(.16+.49*incidence+.4*wet);
     c+=vec3(.42,.2,.082)*wash*pow(1.-clamp(dot(n,eye),0.,1.),4.)*(.04+rough);
   }
   // A darker raft shields the trough, leaving a fine incandescent
   // border where the branch moves faster than the broad main pool.
   float raft=smoothstep(.061,.22,-bank.x)*edgeBlend;
   hot*=1.-.21*raft;
   // Compress the ridges of the moving skin. Broad pools stay darker
   // than the thin incandescent joints around the rafts.
   float jointHeat=smoothstep(.11,.52,hot);
   float incandescent=mix(.957,1.163,jointHeat);
   hot*=incandescent*(.37+1.055*energy);
   c*=1.-.19*(1.-smoothstep(45.,110.,frame))*smoothstep(1.8,3.,distance);
   c+=vec3(.96,.128,.017)*side*(.072+.13*rim+.085*shadow)*(.44+energy);
   // The outside of the bend splits around a low mound. The
   // slower inner runnel curls back into the wake of the mound.
   if(part==0 && edgeBlend>0.){
     float crossBed=offset.x;
     float slide=q.y+frame*.014*flow;
     float ripple=fieldAt(vec3(crossBed*13.,slide*5.,18.));
     float low=smoothstep(1.98,2.53,q.y)*(1.-smoothstep(4.44,5.72,q.y));
     float drift=.127*seam+.034*grit+.087*(ripple-.5);
     float shock=abs(crossBed+drift)-banks.y;
     float exposed=exp(-abs(shock-.051)*35.)+.71*exp(-abs(shock-.18-.22*seam)*40.);
     float wrinkle=smoothstep(.27,.72,ripple+.63*grit);
     hot+=mask*edgeBlend*exposed*(.141+.21*low)*(.13+wrinkle);
     float split=fieldAt(vec3(q.y*1.72,1.,11.));
     float arc=smoothstep(2.86,3.57,q.y)*(1.-smoothstep(4.26,4.94,q.y));
     float width=.22+.22*arc+.16*(split-.5);
     float trace=abs(crossBed+width+banks.y+.13*seam+.04*grit+.052*(ripple-.5));
     float fork=exp(-trace*28.)+.69*exp(-abs(trace-.086-.11*seam)*43.);
     hot+=mask*edgeBlend*fork*(.22+.72*detail+.56*rough)*(.23+.7*arc);
     hot*=1.-.11*(1.-filterWidth)*smoothstep(.42,.76,ripple+.38*grit)*low;
   }
   if(part==0){
     float glass=smoothstep(2.64,3.5,q.y)*(1.-smoothstep(4.6,5.24,q.y));
     float late=smoothstep(205.,257.,frame);
     float overflow=exp(-abs(bank.x-.129-.134*seam-.057*grit)*11.);
     float gash=exp(-abs(rough+.33*seam-.42)*24.);
     hot+=late*glass*overflow*(.37+.62*gash)*(.36+.93*detail);
   }
   // The incandescent edges approach yellow under a dark red skin.
   // Crust jams on the inside of the bend. Keep the hot face in
   // narrow seams, with an intermittent breakout on the high bank.
   if(part==0 && q.y>1.65){
     float pool=smoothstep(1.65,2.3,q.y)*(1.-smoothstep(3.17,3.74,q.y));
     float shoal=smoothstep(3.24,3.87,q.y)*(1.-smoothstep(5.43,6.4,q.y));
     float swift=smoothstep(6.04,6.81,q.y)*(1.-smoothstep(7.55,8.69,q.y));
     float shear=bank.x+.14*seam+.067*grit;
     float joint=exp(-abs(shear+.024)*54.);
     float breakout=exp(-abs(shear-.073-.18*seam)*43.);
     hot*=1.-.24*pool-.39*swift*ash;
     hot+=mask*(.5+.57*energy)*(.62*joint+.43*breakout)*
       (.37+.91*detail)*(.16+.64*pool+.32*shoal);
     hot*=1.+.36*smoothstep(3.7,4.05,q.y)*(1.-smoothstep(4.61,5.21,q.y))*(1.-.69*ash);
   }
   hot*=.79;
   float bendHeat=smoothstep(3.59,4.04,q.y)*(1.-smoothstep(6.53,7.29,q.y));
   hot*=1.-.03*bendHeat;
   float cascade=smoothstep(1.83,2.79,q.y)*(1.-smoothstep(3.26,3.83,q.y));
   float tip=exp(-abs(bank.x-.058-.14*seam-.032*grit)*33.);
   hot+=mask*edgeBlend*tip*(.27+.22*cascade)*(.42+.77*detail);
   float strand=abs(bank.x+.12*seam+.036*grit+.051*(rough-.5)-.225);
   hot+=mask*edgeBlend*exp(-strand*40.)*(.23+.18*cascade)*(.36+.85*rough);
   if(part==0){
     float wedge=exp(-abs(q.x-.59-.206*cos((q.y-2.72)*3.5)+.09*seam+.04*grit)*9.);
     hot+=.36*wedge*cascade*(.18+.91*detail);
     float inner=q.x-.72-.38*cos((q.y-2.95)*2.7)+.089*seam+.035*grit;
     float ring=abs(inner)-.145-.064*seam;
     float channel=exp(-abs(ring)*32.)+.46*exp(-abs(inner)*25.);
     hot+=.43*channel*cascade*(.41+.82*detail);
   }
   // Splintered clinker collects at the margins. Thin open joints
   // expose the red underside beneath a dark glassy surface.
   float hotBed=mask*edgeBlend*exp(-max(0.,min(bank.x,bank.y))*2.17);
   float fissure=abs(.64*chip+.28*rough+.18*grit+.11*seam-.49);
   float split=exp(-fissure*39.)*smoothstep(.26,.65,detail);
   float broken=exp(-abs(grit+.4*seam+.3*rough-.164)*48.)*smoothstep(.42,.68,chip);
   hot+=hotBed*(.4*split+.41*broken)*(.36+.74*rough);
   hot*=.73+.64*detail+.12*grit;
   // Crust floats with the current. A new surge lifts the rafts and
   // opens broader gaps, then the cooler islands weld back together.
   float fresh=0.;
   if(part==0 && edgeBlend>0. && min(bank.x,bank.y)<.33){
     bool fork=bank.y<bank.x;
     float surge=lavaSurge(q.y);
     float lateral=q.x-(fork?banks.z:banks.x);
     float halfBed=(fork?banks.w:banks.y)+.05+.039*seam;
     float track=lateral/halfBed;
     vec3 phase=riverDrift(track,q.y);
     float roll=carry(phase,track*1.8,3.2,6.)-.5;
     float crossBed=track+.46*roll+.17*seam;
     vec3 bend=vec3(phase.xy+.094*roll+.037*sin(3.1*crossBed),phase.z);
     float slab=carry(bend,crossBed*3.2,6.4,13.);
     float folds=carry(bend,crossBed*8.7+slab,17.,18.);
     float foam=carry(bend,crossBed*21.+1.41*folds,39.,11.);
     // The cracked rind rides on the same folds as its hot underside.
     float skin=.68*slab+.32*folds+.12*roll+.14*(foam-.5);
     float crack=abs(skin-.48);
     float width=.029+.039*surge+.013*filterWidth;
     float tear=1.-smoothstep(width*.36,width+.036,crack);
     float joint=1.-smoothstep(.006,.044,abs(folds+.19*foam-.57));
     float rapids=smoothstep(.55,.78,slab+.26*roll+.18*surge);
     float scum=smoothstep(.32,.58,folds+.12*grit);
     float side=abs(crossBed)-.98-.21*surge-.08*(foam-.5);
     float cover=1.-smoothstep(-.14,.21,side);
     float lip=exp(-abs(side)*7.7)*(.25+.72*foam);
     float run=mask*edgeBlend*(1.-smoothstep(9.5,13.6,q.y));
     run*=fork ? .21+.39*surge : 1.;
     float heat=.052+.29*tear+.105*joint+.29*rapids+.22*lip;
     heat+=surge*(.084+.17*scum+.092*tear);
     heat*=1.-.64*smoothstep(.19,.27,crack);
     heat*=.68+.42*foam+.17*folds;
     float coverage=run*cover;
     hot=mix(hot,heat*(.48+.8*energy)+.12*hot,coverage);
     hot+=run*.24*lip*(.26+.74*surge);
     fresh=coverage*(.39+.61*surge);
     c*=1.-coverage*.63*(1.-tear);
     c+=vec3(.23,.036,.004)*run*exp(-abs(side)*1.7)*(.44+.72*detail);
   }
   float flash=hot*hot*(1.+.72*smoothstep(.28,.72,hot));
   vec3 core=vec3(2.56,.47,.021)*hot+vec3(.51,.81,.19)*flash;
   vec3 radiance=min(core,vec3(1.46,.58,.145)+vec3(.31,.118,.13)*smoothstep(.7,1.3,hot));
   if(part==0 && edgeBlend>0.){
     // Keep yellow confined to the hottest crests. The cooler
     // orange around each thread still lights the adjacent crust.
     float reach=smoothstep(1.94,2.74,q.y)*(1.-smoothstep(8.6,10.7,q.y));
     float streakHeat=smoothstep(.4,.93,hot);
     radiance*=mix(vec3(1.),vec3(1.16,.43,.51),reach*edgeBlend);
     radiance+=reach*edgeBlend*streakHeat*vec3(.21,.21,.067);
     radiance=mix(radiance,vec3(1.98,.18,.011)*hot+vec3(.51,.88,.081)*hot*hot,fresh);
   }
   // Fresh fissures expose a hot yellow interior. Keep the bank dark.
   float liquid=smoothstep(.18,.69,hot);
   c+=radiance+liquid*vec3(.15,.078,.013);

   if(part==3){
     // A low red reflection under the ledge catches the scalloped
     // side of the cold clinker where it touches the flow.
     float facing=smoothstep(-.55,.05,stone.y);
     float pool=exp(-1.9*river)*smoothstep(1.75,2.9,q.y)*(1.-smoothstep(6.6,9.7,q.y));
     float seamLight=exp(-abs(.32*stone.y+.48*rough+.33*grit+.22*chip-.41)*33.);
     c+=pool*facing*vec3(.72,.138,.036)*(.14+.84*seamLight)*(.37+.64*rough);
   }
   float sparkle=smoothstep(.63,.78,detail+.24*grit)*smoothstep(.49,.65,chip);
   c+=vec3(.27,.078,.018)*sparkle*(.15+.67*bankFacing)*bounce;
   c+=vec3(.47,.23,.11)*pow(max(0.,dot(n,normalize(vec3(.45,-.61,.65)))),9.)*edge*shade;
   float lee=smoothstep(1.72,2.74,q.y)*(1.-smoothstep(3.4,4.56,q.y));
   c+=vec3(.06,.018,.004)*lee*exp(-1.74*bedDistance)*mask*(.53+dark);
   float fog=smoothstep(4.5,11.,distance);
   // The porous basalt below the shiny crust receives very little
   // skylight. Keep the wet, grazing reflections and molten seams.
   float shelter=(1.-smoothstep(.14,.48,c.r))*(1.-smoothstep(.015,.19,hot));
   c*=mix(1.036,.91,ash)*(1.-.39*shelter);
   c+=vec3(.019,.009,.006)*fog*(1.-.19*ash);
   embers=hot;
 }
 // Low sunlight catches the folded faces of dark glass. A longer
 // wavelength parallel to the bank gives the ledges a broken edge.
 if(part!=2 && q.y>1.25){
   float bench=smoothstep(1.25,2.88,q.y)*(1.-smoothstep(7.3,10.8,q.y));
   vec3 grain=p*vec3(3.8,13.1,8.5)+vec3(rough*.27,grit*.24,0.);
   float roll=fieldAt(grain);
   float plane=fieldAt(grain*vec3(1.83,2.1,1.7)+roll*.5);
   float fold=.71*roll+.29*plane;
   float joint=abs(fold-.5+.068*grit);
   float crest=exp(-joint*47.);
   float cooled=1.-smoothstep(.017,.124,embers);
   float shoulder=bench*cooled*smoothstep(.1,.54,river);
   float sun=max(0.,dot(normal,normalize(vec3(-.21,-.52,.86))));
   float top=clamp(-normal.y,0.,1.);
   float skim=pow(sun,4.)+.26*top;
   float rim=pow(1.-top,3.);
   c*=1.-shoulder*(.62-.15*smoothstep(.52,.73,fold));
   c+=vec3(.55,.36,.253)*shoulder*(.06+skim+.37*rim)*crest*(.21+1.23*detail);
   c+=vec3(.103,.058,.037)*shoulder*skim*smoothstep(.52,.71,fold+.12*grit);
 }
 vec3 ray=normalize(stagePoint-focus+distanceToTarget*vec3(-sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)));
 // Slag cools into glassy plates. The raised shoulder has a narrow
 // reflection of the orange sky, interrupted by rough patches of ash.
 if(part==3 || part==1){
   float bluff=smoothstep(1.89,3.14,q.y)*(1.-smoothstep(6.8,10.34,q.y));
   vec3 facet=normalize(stone+.16*normal+.15*vec3(grit,rough-.5,detail-.5));
   float sky=smoothstep(.02,.85,-facet.y);
   float weather=smoothstep(.22,.71,rough+.37*grit);
   float sunward=max(0.,dot(facet,normalize(vec3(-.26,-.53,.89))));
   float face=abs(dot(facet,ray));
   float shoulder=abs(facet.y+.63+.27*(rough-.5)+.08*grit);
   float contour=exp(-shoulder*39.);
   float crack=abs(.11*grit+.44*facet.z+.34*facet.x+.23*(rough-.5)+.14);
   float fissure=exp(-crack*40.);
   float fresnel=pow(1.-face,4.);
   float apex=pow(sunward,12.);
   float sheen=(.12+.85*sky)*(.34+.76*weather)*(.56+.8*detail);
   float shine=.74*(.67*contour+.44*apex+.53*fresnel)*sheen;
   float red=exp(-1.64*river)*(.51+.69*energy)*(.36+.9*rough);
   float wick=(.027+fissure)*(.25+.81*(1.-sky));
   c*=1.-bluff*(.54+.29*(1.-sky));
   c+=vec3(1.,.59,.36)*bluff*shine;
   c+=vec3(.98,.284,.05)*bluff*wick*red*.76;
 }
 // Across a cut face the older beds pitch under a younger flow.
 // At the surface the same layers bend into rolled pressure fronts.
 vec4 bedrock=texture(geology,q/${span}+.5);
 float bedding=fieldAt(vec3(q*vec2(1.16,1.57),17.));
 float scar=fieldAt(p*vec3(19.,27.,22.)+vec3(rough*.37));
 float dip=p.y+.138*q.y-.057*q.x+.092*sin(q.x*3.17+1.28*q.y)+.195*(bedding-.5);
 dip+=.037*(rough-.5)+.013*grit+.009*(scar-.5);
 float lamina=dip*49.+1.03*sin(13.1*dip)+.57*sin(7.2*q.y+q.x);
 float visible=1.-smoothstep(1.8,5.2,fwidth(lamina));
 float crest=sin(lamina+.6*sin(lamina*2.8));
 float splitLine=pow(.5+.5*crest,5.)*visible;
 float lip=pow(.5+.5*cos(lamina+.41),6.)*visible;
 float top=clamp(-normal.y,0.,1.);
 // Shallow folds lie below the mesh spacing. Differentiate displacement
 // in local metres to pick up broken ridges in the skylight.
 vec2 e=vec2(1./${side}.,0.);
 vec2 st=q/${span}+.5;
 vec2 grad=vec2(texture(geology,st+e).r-texture(geology,st-e).r,
                texture(geology,st+e.yx).r-texture(geology,st-e.yx).r);
 float strength=part==0?smoothstep(.07,1.03,q.y)*smoothstep(.25,.72,river):0.;
 vec3 pores=vec3(grit,.0,rough-.5)+vec3(detail-.5,.0,grit)*.55;
 vec3 fine=normalize(normal-vec3(grad.x,0.,grad.y)*27.*strength+pores*.81);
 float cool=smoothstep(.19,.37,river)*(1.-smoothstep(.02,.175,embers));
 float shelter=bedrock.b;
 // The leeward corner of the stepped foundation breaks the wind.
 float lowSide=smoothstep(.12,.59,-pad.x-2.39);
 float toe=(1.-smoothstep(.045,.34,footing))*smoothstep(.002,.043,footing);
 shelter=max(shelter,toe*(.49+.51*lowSide));
 if(part==2){
   float dust=smoothstep(.27,.9,top)*smoothstep(.41,.82,rough+.22*grit);
   c=mix(c,vec3(.35,.301,.28)*(.5+.56*light),dust*.89);
 }else{
   float cap=part==0?1.:.3;
   float layer=smoothstep(.04,.61,1.+fine.y)*(.55+.6*rough);
   float curl=bedrock.g*cap;
   float worn=smoothstep(.05,.49,bedrock.r*5.+bedrock.g);
   float shadow=bedrock.a;
   float dry=smoothstep(.035,.49,footing)*cool;
   // Orange rim light across a broken lip. Narrow seams recede where
   // the front lies in the shadow of an older ledge above it.
   vec3 sun=normalize(vec3(.42,-.54,.81));
   float wedge=max(0.,dot(fine,sun));
   float skim=pow(wedge,7.);
   float glow=exp(-river*1.82);
   vec3 bounce=vec3(.52,.146,.046)*glow*(.2+.8*max(0.,-normal.x));
   vec3 slate=vec3(.125,.088,.077)*(.59+.6*rough)*(.36+.58*top+.3*light);
   slate+=bounce*(.36+.83*layer)+vec3(.93,.57,.347)*skim*(.33+.92*detail);
   slate+=vec3(.89,.55,.39)*(lip*layer*(.32+.64*wedge)+curl*curl*(.09+.35*skim))*(.53+.66*rough);
   slate*=1.-splitLine*layer*.88;
   slate*=1.-.62*shadow;
   // Broken pillars in the exposed cliff split along cooling joints.
   float block=fieldAt(vec3(q*vec2(5.1,3.7)+.46*dip,23.));
   float split=abs(block-.5+.13*grit);
   float gap=exp(-split*38.)*layer;
   slate*=1.-.71*gap;
   slate+=vec3(.67,.27,.124)*exp(-abs(split-.071)*35.)*layer*wedge*detail;
   // Successive folds preserve their broad curved contours as the
   // cut retreats. Thin bright upper rims give way to undercut seams.
   float bluff=smoothstep(1.6,3.24,q.y)*(1.-smoothstep(6.8,9.3,q.y));
   float slip=fieldAt(vec3(q*vec2(2.4,1.9)+dip*.5,15.));
   float fault=smoothstep(.466,.532,slip+.076*grit);
   float roll=lamina*(.45+.19*bedding)+1.7*bedding+.34*(scar-.5)+1.5*fault;
   roll+=.74*sin(roll*.52+.51*q.x);
   float fracture=exp(-abs(slip+.076*grit-.5)*47.);
   float ledge=pow(.5+.5*sin(roll),2.);
   float knife=pow(.5+.5*sin(roll-.68),22.);
   float arc=pow(.5+.5*sin(roll+2.37),3.);
   float breakage=smoothstep(.18,.61,scar+.31*grit);
   float terraces=bluff*layer*visible;
   slate*=1.-terraces*(.44+.52*arc);
   slate+=vec3(.83,.42,.226)*terraces*(.19+1.08*breakage)*(.17*ledge+.54*knife);
   slate+=vec3(.5,.31,.226)*terraces*lip*detail;
   float blend=mix(.36,.81,worn)*dry;
   c=mix(c,slate,blend);
   c*=1.-.37*shadow*dry;
   // Ash catches in the lee of every obstacle, while windward rims
   // scour clean. A soft edge follows the gust and a denser core stays.
   if(part!=0){
     float lee=-.905*normal.x-.425*normal.z;
     shelter=max(.35*shelter,smoothstep(-.21,.72,lee)*smoothstep(-.21,.72,-stone.y));
   }
   vec2 upstream=normalize(vec2(.69+.93*(wind-.5),.78-.59*(wind-.5)));
   float along=-dot(q,upstream),across=dot(q,vec2(-upstream.y,upstream.x));
   float speed=.54+.43*wind;
   float gust=fieldAt(vec3(along*2.8-frame*.041*speed,across*14.,4.+frame*.006));
   float drift=fieldAt(vec3(along*2.7,across*19.,3.));
   float pocket=pow(top,3.)*smoothstep(.24,.77,drift+.22*grit)*.47;
   float rind=.11*(scar-.5)+.072*(detail-.5);
   float powder=smoothstep(.39,.83,shelter+(.17+.09*top)*gust+.18*drift+.2*grit+pocket-.15+rind);
   powder*=1.-bluff*(.18+.41*layer);
   float fall=.71+.29*smoothstep(15.,141.,frame);
   float coverage=powder*fall*smoothstep(.04,.82,-fine.y)*cool*(1.-.61*occlusion);
   vec3 ash=vec3(.41,.36,.326)*(.4+.48*light+.17*top+.27*detail);
   ash+=vec3(.49,.315,.22)*skim+bounce*.74;
   ash+=vec3(.147,.087,.037)*exp(-18.*abs(.63-powder))*smoothstep(.38,.72,gust);
   ash*=1.-.4*shadow;
   // Heat keeps loose ash off freshly split clinker near the bed.
   float scour=bluff*exp(-1.01*river);
   c=mix(c,ash,coverage*(1.-.84*scour));

   c*=1.-.52*arc*terraces*dry;
   c*=1.-.76*fracture*dry*bluff;
   c+=vec3(.23,.095,.048)*exp(-abs(split-.1)*54.)*bluff*dry*skim;
   float fissure=exp(-abs(split-.043)*82.)*layer;
   float buried=smoothstep(.42,.74,bedding+.28*scar);
   c+=vec3(.86,.158,.018)*fissure*(.13+.89*arc)*dry*bluff*buried*(.1+.81*glow);
 }
 if(part!=2){
   // A thin glass rind reflects the sky in interrupted highlights
   // across the crest. Leave the shadow side of each fold in relief.
   float apron=smoothstep(2.1,3.7,q.y)*(1.-smoothstep(7.3,10.1,q.y));
   float well=apron*smoothstep(.04,.66,footing);
   float edge=pow(max(0.,dot(fine,normalize(vec3(-.29,-.59,.83)))),7.);
   float glance=pow(1.-abs(dot(fine,ray)),3.);
   float glaze=smoothstep(.22,.72,rough+.57*grit);
   float chipped=exp(-abs(.53*scar+.47*rough+.13*grit-.56)*43.);
   c*=1.-well*(.79-.43*glaze)*(1.-smoothstep(.026,.37,embers));
   c+=well*vec3(.71,.397,.227)*(.68*edge+.53*glance)*(.67*chipped+.36*glaze)*(.23+detail);
   c+=well*vec3(.31,.131,.062)*glance*lip*glaze;
   // Grazing sunlight skims the folded skin above the lee of the
   // clinker. The base of each lobe reflects the channel below it.
   vec3 surfaceN=part==0?fine:normalize(stone+.31*fine);
   float facing=clamp(dot(surfaceN,-ray),0.,1.);
   float fresnel=pow(1.-facing,4.);
   float sunlit=smoothstep(-.22,.51,dot(surfaceN,normalize(vec3(.21,-.54,.86))));
   float crestLight=fresnel*sunlit*(.45+.55*glaze);
   float weld=exp(-abs(.38*rough+.62*scar+.16*grit-.53)*41.);
   float clinker=well*cool;
   c+=clinker*(vec3(.78,.485,.324)*crestLight*(.17+1.09*lip+.77*weld)
      +vec3(1.24,.188,.014)*exp(-river*1.77)*weld*(.19+.91*glaze));

 }
 // Incandescent dust lifts off the valley as the second cloud rolls in.
 float atmospheric=smoothstep(5.,15.,distance);
 float air=fieldAt(p*2.7);
 float driftLight=smoothstep(172.,246.,frame)*smoothstep(2.,4.2,distance);
 c+=vec3(.006,.003,.003)*driftLight*(.61+.81*air);
 float bank=1.-smoothstep(.2,2.3,river);
 // Broken basalt absorbs light on the cut face. Partial transmission
 // through the hot crust stays red at the edge of the flow.
 float reach=smoothstep(1.7,2.85,q.y)*(1.-smoothstep(7.,10.7,q.y));
 c*=1.-reach*vec3(.23,.37,.41)*(1.-smoothstep(.17,.57,c.r));
 c*=1.-reach*vec3(.0,.113,.22)*smoothstep(.16,.41,c.r-c.b);
 c.r+=.056*reach*smoothstep(.14,.39,c.r-c.b);
 // Warm banks of low-lying dust catch the light between the flows.
 float dust=smoothstep(5.,10.5,distance)*(.36+.54*air);
 c+=vec3(.021,.01,.006)*dust;
 vec3 haze=vec3(.79,.44,.21)*(.47+.43*air+.26*bank);
 // Dark, solid clinker lies in the occlusion of its own ledge.
 // Leave the distant river against a luminous layer of hot dust.
 float closeRocks=(1.-smoothstep(2.2,6.5,distance))*smoothstep(37.,105.,frame);
 c*=1.-.29*closeRocks*(1.-smoothstep(.16,.52,c.r));
 c+=vec3(.048,.027,.016)*smoothstep(4.6,8.7,distance)*smoothstep(.13,.59,c.r);
 // Silhouette the far ridge against the luminous base of the falls.
 float ridge=smoothstep(7.,11.,distance)*smoothstep(2.,4.5,q.x);
 haze*=1.-ridge*(.51-.21*air);
 c=mix(c,haze,atmospheric*(.41-.19*smoothstep(.04,.54,embers)));
 float veil=smoothstep(3.9,8.2,q.y)*smoothstep(30.,75.,frame);
 c+=veil*vec3(.059,.042,.03)*(.36+.87*air)*(.41+.59*bank);
 // Light, low-lying wisps collect in hollows. Confine them to the
 // basalt surface, away from the plinth and moving boots.
 float ashBed=smoothstep(3.3,5.9,distance)*(1.-smoothstep(5.8,9.4,distance));
 // Read the rising vapor above the channel along the viewing ray.
 // The ridge of the haze trails downwind and fades into the valley.
 vec3 mist=p-.38*ray;
 float phase=frame*.019;
 vec3 drift=mist*vec3(2.1,3.4,1.6)+vec3(phase*.44*wind,phase,0.);
 float vapor=fieldAt(drift);
 float fallout=fieldAt(drift*2.82+vec3(.7*vapor,0.,4.));
 float steam=smoothstep(.39,.68,.64*vapor+.36*fallout);
 float lee=exp(-abs(river-.48)*2.8);
 c+=vec3(.116,.061,.033)*ashBed*steam*(.22+.78*lee)*(1.-.76*smoothstep(.15,.52,embers));
 // Little scattered light reaches the leeward faces below the ash.
 // Keep the occasional sunlit horn against those dark hollows.
 if(part==3){
   float shelter=smoothstep(2.1,3.9,q.y)*(1.-smoothstep(6.81,9.01,q.y));
   c*=1.-0.31*shelter*(1.-smoothstep(.17,.63,c.r));
 }
 // Sun through the western pass behind the broken apron.
 float cutWest=1.-smoothstep(-.1,1.02,q.x);
 float lift=(1.-smoothstep(66.,128.,frame))*smoothstep(3.1,9.8,q.y);
 c+=vec3(.154,.084,.059)*lift*cutWest*(.29+.82*air)*0.84;
 if(frame>=181.)c=runoffLight(c,p,normal,reflect(ray,normal),.38+.76*detail);
 // Powder drapes over the basalt in long broken fans. Keep the deep
 // bed fixed and erode only a narrow margin as the moving veil passes.
 if(distance<7.&&embers<.22&&pass!=1&&pass!=4){
   vec2 n=normalize(vec2(.69+.93*(wind-.5),.78-.59*(wind-.5)));
   vec2 side=vec2(-n.y,n.x);
   float a=dot(q,n),b=dot(q,side);
   float t=frame/24.,speed=2.04+.59*(wind-.5);
   vec4 slope=texture(transport,q/14.+.5);
   float stoss=max(0.,slope.b*2.-1.),lee=max(0.,1.-slope.b*2.);
   vec4 path=texture(paths,q/9.+.5);
   vec2 shift=(path.xy-.5)*4.*(1.-smoothstep(3.78,4.5,distance));
   float run=a+dot(n,shift)+speed*(t-2.52)-.054*b*b+.29*sin(1.61*b+.37*t);
   float lag=speed*9.84;
   float fall=.1*smoothstep(.09,2.26,run)+.07*smoothstep(.05,2.41,run-lag);
   float strip=windrow(q);
   float cuff=exp(-3.86*abs(footing-.105));
   // Powder rounds over the long facets of the radial terrain mesh.
   // Estimate its slope over a 9 cm span in the collision survey so
   // the soft surface does not pick up spoke-like bands of highlights.
   vec3 grainNormal=normal;
   if(part==0){
     vec2 stepSize=vec2(.045,0.);
     float dx=surveyHeight(q+stepSize)-surveyHeight(q-stepSize);
     float dz=surveyHeight(q+stepSize.yx)-surveyHeight(q-stepSize.yx);
     grainNormal=normalize(vec3(dx,-.09,dz));
   }
   float top=clamp(-grainNormal.y,0.,1.);
   float lightOnBed=max(.0,dot(grainNormal,lamp));
   float ripples=fieldAt(vec3(a*5.9,b*15.+3.7*rough+1.4*slope.a,6.));
   float fine=fieldAt(vec3(a*23.7,b*36.+4.*ripples+2.8*detail,9.));
   float crest=fieldAt(vec3((a+t*(1.72+.53*(wind-.5)))*2.7+1.1*rough,b*9.+ripples,8.4));
   float skip=smoothstep(.54,.84,crest+.13*grit)*(.21+.79*stoss);
   float bed=.32*strip+.19*ripples+.088*fine+.139*grit+.28*lee-.24*stoss;
   bed+=.31*cuff+.21*top+fall-.134*skip-.14*(part==1||part==3?1.:0.);
   float cover=smoothstep(.36,.723,bed)*smoothstep(.17,.77,top);
   cover*=1.-smoothstep(.004,.131,embers);
   cover*=smoothstep(.14,.44,river)*(1.-smoothstep(3.66,7.,distance));
   cover*=1.-.88*min(1.,boot(q-boots.xy,solePressure.x)+boot(q-boots.zw,solePressure.z));
   float powderBand=powderRidge(q-boots.xy,solePressure.xy,grit)
              +powderRidge(q-boots.zw,solePressure.zw,grit);
   cover+=.41*powderBand*(1.-cover)*top*(1.-smoothstep(.02,.13,embers));
   // Short bright wind-facing crests, a cool matte lee, dark contact
   // under overhangs. The dark substrate shows at the scalloped edges.
   float edge=exp(-23.*abs(bed-.55));
   float sky=(.32+.32*lightOnBed+.21*top+.23*fine+.29*grit)*(1.-.59*min(1.,occlusion));
   vec3 dust=vec3(.557,.559,.579)*sky+vec3(.165,.076,.029)*lightOnBed;
   dust+=vec3(.22,.161,.112)*(edge+.42*skip)*(.46+.54*lightOnBed);
   dust+=vec3(.114,.087,.054)*powderBand*(.45+.55*lightOnBed);
   c=mix(c,dust,cover*.96);
   // Loose powder scuds over exposed windrows before being stripped
   // away. The same oblique shear feeds the lower airborne streamers.
   vec2 fast=normalize(n+vec2(.39,-.24));
   float u=dot(q,fast)+t*(2.35+.6*(wind-.5));
   float v=dot(q,vec2(-fast.y,fast.x))+.036*sin(u*3.42+1.7*b);
   float skim=fieldAt(vec3(2.3*u,46.*v+.57*fine,47.));
   float scud=smoothstep(.39,.82,skim+.13*grit)*smoothstep(.33,.76,crest);
   c+=vec3(.217,.2,.194)*(.52*skip+scud)*cover;
 }
 int mode=view();
 if(mode==1)c=vec3(.36,.325,.3)*(.42+.74*light)*(1.-occlusion*.34);
 if(mode==4){
   vec2 coords=part==2?pad*6.:q*8.;
   if(part==1||part==3) coords=stone.xz*3.;
   vec2 d=abs(fract(coords+.5)-.5)/max(fwidth(coords),vec2(.00001));
   c=vec3(.32,.284,.247)*(.13+1.28*(1.-smoothstep(.15,.65,min(d.x,d.y))));
 }
 if(mode==2)c*=min(1.,embers*1.44+.04);
 pixel=vec4(c,1.);
}
`;

// Interpolate the actual bank triangles at the feet of each block.
// Sampling the continuous relief at a block centre instead can leave
// small stones suspended above an eroded shelf. Store XZ and weights
// once per instance, retaining the original impact apron contacts.
function seatPoints(instances){
 const points=new Float32Array(instances.length)
 function point(i,k){
   const a=bearing(i),r=.005+22*(radialIndex(k)/169)**1.74
   return [r*Math.cos(a),r*Math.sin(a)]
 }
 for(let n=0;n<instances.length;n+=8){
   const x=instances[n],z=instances[n+1]
   if(z<1.25&&Math.hypot(x,z)<3.36)continue
   const {i,k}=cellAt(x,z)
   const b=point(i+1,k),c=point(i,k+1)
   let a=point(i,k)
   function weights(){
     const d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
     return [((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(z-c[1]))/d,
       ((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(z-c[1]))/d]
   }
   let uv=weights()
   if(uv[0]<0){a=point(i+1,k+1);uv=weights()}
   points.set([...a,...b,...c,...uv],n)
 }
 return points
}

function makeGroundMesh() {
 const center=(rings+1)*sectors
 const positions=new Float32Array(3*(center+1))
 const indices=new Uint32Array(sectors*(6*rings+3))
 const directions=Array.from({length:sectors},(_,i)=>{
   const a=bearing(i)
   return [Math.cos(a),Math.sin(a)]
 })
 let cursor=0
 for(let j=0;j<=rings;j++){
   const radius=.005+22*(radialIndex(j)/169)**1.74;
   for(let i=0;i<sectors;i++){
     const k=j*sectors+i
     positions[k*3]=radius*directions[i][0]
     positions[k*3+2]=radius*directions[i][1]
     if(j<rings){
       const l=j*sectors+(i+1)%sectors;
       indices[cursor++]=k
       indices[cursor++]=l
       indices[cursor++]=k+sectors
       indices[cursor++]=l
       indices[cursor++]=l+sectors
       indices[cursor++]=k+sectors
     }
   }
 }
 for(let i=0;i<sectors;i++){
   indices[cursor++]=center
   indices[cursor++]=i
   indices[cursor++]=(i+1)%sectors
 }
 return {positions,indices};
}

function clinkerMesh(){
 const positions=[],indices=[];
 const offsets=[.83,1.18,.69,1.05,.88,1.04,.76];
 for(let i=0;i<7;i++){
   const a=i*2*Math.PI/7;
   positions.push(offsets[i]*Math.cos(a),.08*Math.sin(a*4),offsets[i]*Math.sin(a));
   const b=a+.12;
   positions.push(.65*Math.cos(b),-.42+.15*Math.cos(a*3),.78*Math.sin(b));
   const k=i*2,l=(i+1)%7*2;
   indices.push(k,l,k+1,k+1,l,l+1,k+1,l+1,14,k,l,15);
 }
 positions.push(.16,-.68,-.11,0,.52,0);
 return {positions,indices};
}

function footings(){
 const positions=[], indices=[];
 const faces=[[-2.89,.63,-2.26,-.05,-.075,.12],[-2.84,.58,-2.21,-.1,-.102,-.065]];
 for(const [x0,x1,z0,z1,y0,y1] of faces){
   const base=positions.length/3;
   for(const y of [y0,y1])positions.push(x0,y,z0,x1,y,z0,x1,y,z1,x0,y,z1);
   for(const n of [0,1,2,3]){
     const a=base+n,b=base+(n+1)%4;
     indices.push(a,b,a+4,b,b+4,a+4);
   }
   indices.push(base,base+1,base+2,base,base+2,base+3);
   indices.push(base+4,base+5,base+6,base+4,base+6,base+7);
 }
 return {positions,indices};
}

// Instanced crust along the pressure ridges around the east spill.
// The closed profile avoids holes when the viewer sees the bank from below.
export function crustBlock(){
 const positions=[0,-.91,0, 0,.68,0],indices=[]
 const sides=10
 for(const [level,radius] of [[-.78,.61],[-.48,.943],[-.05,1.],[.47,.88]]){
   const row=positions.length/3
   for(let i=0;i<sides;i++){
     const a=2*Math.PI*i/sides+level*.146
     const r=radius*(1+.1*Math.cos(a*4.7+level))
     positions.push(r*Math.cos(a),level+.07*Math.sin(3*a),r*Math.sin(a))
     const u=row+i,v=row+(i+1)%sides
     if(row===2)indices.push(0,u,v)
     else indices.push(u-sides,u,v,v,v-sides,u-sides)
     if(row===2+3*sides)indices.push(1,v,u)
   }
 }
 return {positions,indices}
}
export function pressureRidges(){
 let seed=1274
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const blocks=[]
 function add(x,z,r,h,stretch){
   // Low sills break the current into separate tongues without
   // blocking the hot throat where the two channels overlap.
   const [main,mw,spill,sw]=channelProfile(z)
   const dry=Math.min(Math.abs(x-main)-mw,Math.abs(x-spill)-sw)
   if(z>3.1 && z<6.2 && dry<r+.06)h*=.56+.44*Math.min(1,Math.max(0,dry/r))
   blocks.push(x,z,r*.55,.72+.39*rand(),-1.06+2.09*rand(),h,stretch,.66+.38*rand())
 }
 for(let i=0;i<640;i++){
   const z=3.71+rand()*3.68
   const [a,aw,b,bw]=channelProfile(z)
   const x=a+aw+.2+3.46*rand()**1.58
   const d=Math.min(x-a-aw,Math.abs(x-b)-bw)
   const r=Math.min(d*.49,.035+.195*rand()**1.38)
   if(r<.042 || Math.hypot(x,z)<4.12+r)continue
   add(x,z,r,.47+rand()*.395,.79+.53*rand())
 }
 for(const [x,z,r,h,w] of [
   [1.362,4.18,.18,.88,1.09],[1.381,4.45,.228,.88,.79],
   [1.59,4.83,.214,.91,.89],[1.96,5.26,.32,.77,1.16],
   [2.24,5.61,.261,.89,1.17],[2.21,4.22,.304,.76,.96],
   [2.52,4.09,.31,.79,1.35],[3.09,4.39,.31,.76,1.25]
 ])add(x,z,r,h,w)
 // Serrated margins on the upstream side of the main rapids. Include
 // partially submerged crust islands where the flow fans out.
 for(let i=0;i<95;i++){
   const z=2.55+rand()**1.41*6.72
   const [a,aw,b,bw]=channelProfile(z)
   const k=i%3===0,bank=k?b:a,w=k?bw:aw
   const r=.016+.067*rand()**1.6
   const x=bank+(i%2?1:-1)*(w+r*(.63+rand()*1.9))
   add(x,z,r,.53+.34*rand(),.81+.44*rand())
 }
 for(const [x,z,r,h,w] of [
   [.41,3.47,.117,.77,1.16],[.66,3.29,.088,.71,.95],
   [1.16,3.10,.091,.7,1.18],[.89,3.24,.104,.71,1.15],
   [1.28,3.64,.061,.75,1.15],[.799,4.07,.096,.82,1.26],
   [1.26,4.31,.156,.92,1.08],[1.45,4.13,.166,.83,.99],
   [.334,4.85,.246,.92,1.24],[.55,5.11,.176,.91,1.04]
 ])add(x,z,r,h,w)
 // Overlapping tongues of crust break the silhouette above the
 // outside of the bend. Leave a notch down to the secondary flow.
 for(const [x,z,r,h,w] of [
   [1.81,4.61,.262,1.04,1.11],[2.04,4.65,.305,.96,1.26],
   [2.48,4.69,.428,1.09,1.32],[2.72,4.92,.411,1.22,1.09],
   [2.18,5.04,.26,1.32,1.28],[2.39,5.28,.385,.97,1.47],
   [1.68,4.32,.213,1.27,.91],[1.87,4.17,.19,.93,1.14],
   [1.57,4.19,.184,1.19,.83],[1.66,4.52,.156,1.03,1.2],
   [1.36,4.14,.098,1.02,1.05],[1.66,4.81,.171,1.06,.93]
 ])add(x,z,r,h,w)
 return new Float32Array(blocks)
}

function stones(){
 let seed=537;
 const random=()=>{
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return seed/4294967296;
 };
 const data=[];
 for(let i=0;i<3100;i++){
   const a=random()*Math.PI*2;
   const d=.54+Math.pow(random(),1.53)*12.4;
   const x=Math.cos(a)*d,z=Math.sin(a)*d;
   const side=.31*(x+1.28)+.951*(z+.94);
   const front=.951*(x+1.28)-.31*(z+.94);
   if(side>-3.13&&side<.87&&front>-2.45&&front<.21)continue;
   const maxHeight=.045+.18*Math.min(1,d/5);
   const size=.014+random()**3*maxHeight;
   data.push(x,z,size,.65+random()*.69,random()*6.28,.42+.75*random(),.79+.89*random(),0);
 }
 return new Float32Array(data);
}

// Fixed emitter groups share a pulse. Separate random phases and
// velocities keep the smaller droplets scattered between bursts.
function spatter(){
 let seed=92533;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const a=[];
 for(let i=0;i<32;i++){
   const z=i<6?[4.14,4.82,5.92,6.16,8.93,10.06][i]:2.63+rand()*7.91;
   const [u,w,v,t]=channelProfile(z);
   const east=(i===2||i===3||i%5===4)&&z<7.;
   const x=(east?v:u)+(rand()-.5)*(east?t:w)*1.27;
   const pressure=rand(),phase=rand(),period=1.85+rand()*2.63;
   for(let j=0;j<(i<6?61:25);j++){
     const burst=j<44&&i<6;
     const q=rand(),size=(.004+.010*q*q)*(.82+z*.071);
     const r=burst?.021:.065;
     a.push(x+r*(rand()-.5),z+r*(rand()-.5),size,burst?phase+.096*rand():rand(),
       (rand()-.47)*.89,-(.41+rand()**1.32*(burst?1.41:.89))*(1.13-.37*q+.28*pressure),
       (rand()-.65)*.76,period);
   }
 }
 for(let i=0;i<620;i++){
   const z=2.12+10.4*rand()**1.7;
   const [x,w]=channelProfile(z);
   const size=.001+.007*rand()**2;
   a.push(x+w*(rand()-.5),z,size,rand(),.49*(rand()-.5),-.31*rand(),
          (rand()-.5)*.47,-(1.36+rand()*3.69));
 }
 return new Float32Array(a);
}

export function groundData(){
 const chips=stones(),blocks=pressureRidges()
 const geometry=[makeGroundMesh(),clinkerMesh(),footings(),crustBlock(),
   {positions:[1,0,0,-.5,0,.87,-.5,0,-.87,0,-1,0,0,1,0],
     indices:[0,3,1,1,3,2,2,3,0,0,1,4,1,2,4,2,0,4]}]
 const instances=[null,chips,null,blocks,spatter()]
 const meshes=geometry.map(({positions,indices},i)=>({
   positions:positions instanceof Float32Array?positions:new Float32Array(positions),
   indices:indices instanceof Uint32Array?indices:new Uint32Array(indices),
   instances:instances[i],seats:i===1||i===3?seatPoints(instances[i]):null
 }))
 return {meshes,geology:flowField(chips,blocks)}
}

export async function createGround(api,noise,ready){
 const {gl,program,bind}=api;
 const shader=program(vertex,fragment);
 // Rasterise the same displaced triangles vertically. Include the pressure
 // ridges, loose blocks and footings, skip the ballistic spray.
 const survey=program(vertex.replace('gl_Position=project(stagePoint);',
   'gl_Position=vec4(p.xz/7.,p.y*.25,1.);'),'void main(){}')
 const locations=p=>Object.fromEntries(['part','field','beds','geology','transport','paths'].map(k=>[k,gl.getUniformLocation(p,k)]))
 let lit,relief
 api.afterLinks(()=>{
   lit=locations(shader)
   relief=locations(survey)
 })
 function mesh({positions,indices,instances,seats}){
   const vao=gl.createVertexArray();
   gl.bindVertexArray(vao);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,positions,gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);
   gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
   if(instances){
     gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
     gl.bufferData(gl.ARRAY_BUFFER,instances,gl.STATIC_DRAW);
     for(let j=1;j<=2;j++){
       gl.enableVertexAttribArray(j);
       gl.vertexAttribPointer(j,4,gl.FLOAT,false,32,(j-1)*16);
       gl.vertexAttribDivisor(j,1);
     }
     if(seats){
       gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
       gl.bufferData(gl.ARRAY_BUFFER,seats,gl.STATIC_DRAW)
       for(let j=3;j<=4;j++){
         gl.enableVertexAttribArray(j)
         gl.vertexAttribPointer(j,4,gl.FLOAT,false,32,(j-3)*16)
         gl.vertexAttribDivisor(j,1)
       }
     }
   }
   gl.bindVertexArray(null);
   return {vao,count:indices.length,instances:instances?instances.length/8:1};
 }
 const data=await ready
 if(gl.isContextLost()||!gl.isTexture(noise))throw Error('Ashfall context changed')
 const terrain=data||groundData()
 const beds=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,beds);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,width,1,0,gl.RGBA,gl.FLOAT,bedData);
 for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.NEAREST);
 gl.bindTexture(gl.TEXTURE_2D,null);
 const geology=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,geology)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,side,side,0,gl.RGBA,gl.UNSIGNED_BYTE,terrain.geology)
 gl.generateMipmap(gl.TEXTURE_2D)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE)
 gl.bindTexture(gl.TEXTURE_2D,null)
 const meshes=terrain.meshes.map(mesh)
 function draw(s,top=false){
   const uniforms=top?relief:lit
   bind(top?survey:shader,s);
   if(!top){
     gl.activeTexture(gl.TEXTURE9)
     gl.bindTexture(gl.TEXTURE_2D,s.transport||geology)
     gl.uniform1i(lit.transport,9)
     gl.activeTexture(gl.TEXTURE11)
     gl.bindTexture(gl.TEXTURE_2D,s.paths||geology)
     gl.uniform1i(lit.paths,11)
   }
   gl.activeTexture(gl.TEXTURE1);
   gl.bindTexture(gl.TEXTURE_2D,beds);
   gl.uniform1i(uniforms.beds,1);
   gl.activeTexture(gl.TEXTURE4);
   gl.bindTexture(gl.TEXTURE_2D,geology);
   gl.uniform1i(uniforms.geology,4);
   gl.activeTexture(gl.TEXTURE2);
   gl.bindTexture(gl.TEXTURE_3D,noise);
   gl.uniform1i(uniforms.field,2);
   for(let i=0;i<(top?4:meshes.length);i++){
     const {vao,count,instances}=meshes[i];
     gl.uniform1i(uniforms.part,i);
     gl.bindVertexArray(vao);
     gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_INT,0,instances);
   }
   gl.bindVertexArray(null);
   if(!top){
     gl.activeTexture(gl.TEXTURE11)
     gl.bindTexture(gl.TEXTURE_2D,null)
     gl.activeTexture(gl.TEXTURE9)
     gl.bindTexture(gl.TEXTURE_2D,null)
     gl.activeTexture(gl.TEXTURE0)
   }
 }
 return draw
}
