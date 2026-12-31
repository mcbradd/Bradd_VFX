import {ventPoint} from './flight-world.js?v=64283'
// Raymarch the gases above the fixed caldera vents. Each box is an
// integration domain in world metres. The opaque summit hides the roots.
// The shorter summit box uses the same number of samples over a
// shorter path, resolving the thin overhang above the lava.
const domain=`
uniform vec3 origin;
uniform bool summit;
vec3 extent(){return summit?vec3(3.5,1.9,2.8):vec3(5.2,4.,4.);}
vec3 offset(){return vec3(0.,summit?-1.51:-3.72,0.);}
`
const vs=domain+`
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
 location=origin+offset()+q*extent();
 gl_Position=project(anchored(location));
}`
const fs=domain+`
uniform sampler3D field;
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
 vec3 toEdge=(sign(ray)*extent()-p+offset())/ray;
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
   if(height<-.38||height>7.46)continue;
   float base=smoothstep(-.09,.55,height);
   float cap=1.-smoothstep(4.65,7.45,height);
   float spread=.58+height*.231+.17*rush;
   q.x+=(.238+(.5-wind)*.41)*height;
   q.z-=.08*height;
   float r=length(q.xz)/spread;
   if(!summit && r>2.6)continue;
   if(summit && (height>=3.3||r>3.9))continue;
   // Warp moves the summit in XZ by at most .36 * sqrt(.5).
   // Beyond this padded radius the taper gives exactly zero density.
   if(summit && length(vec2(q.x-.162*height,q.z))>2.58)continue;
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
     float onset=smoothstep(123.,163.,frame);
     float fall=smoothstep(331.,354.,frame);
     // A low taper supplies two rolling lobes. The stem expands
     // while cooling, then receives a separate short pulse.
     vec3 w=vec3(q.x-.162*height,height,q.z);
     w+=warp*.36;
     float h=.09+rise*.05+fall*.26;
     float l=length((w-vec3(.12,h,.12))*vec3(1.04,1.08,1.06));
     float ruff=length((w-vec3(-.395,h-.12,-.14))*vec3(1.26,1.11,1.22));
     float skirt=length((w-vec3(.59,h-.14,.16))*vec3(.89,1.36,.93));
     float bowl=max(max(.67-l,.65-ruff),.56+.14*loft-skirt);
     // A pair of fast scoria rolls rides over the rim as the
     // fountain collapses. The late jet lifts both sides again.
     float surge=smoothstep(135.,172.,frame)*(1.-smoothstep(181.,210.,frame))+.82*fall;
     float bank=length((vec3(abs(w.x-.11),w.y,w.z)-vec3(.85,.08+.32*surge,.09))*vec3(1.05,.93,1.33));
     bowl=max(bowl,.14+.43*surge-bank);
     float drift=-.152+loft*.07+dispersal*.09;
     // A stem column mushrooms under the inversion layer. The upper
     // lobe rises through the first burst and detaches in the crosswind.
     float capY=.74+loft*.075+dispersal*.595+.48*smoothstep(258.,357.,frame);
     vec3 crown=w-vec3(-.32-drift,capY,.06);
     float pillar=.46+.19*dispersal-length(crown*vec3(.85,1.16,1.15));
     float ear=.454+.14*dispersal-length((crown-vec3(1.08-.05*dispersal,.122*dispersal-.11,-.11))*vec3(.89,1.04,1.02));
     float curl=.23+.123*loft-.247*dispersal;
     float wisp=curl-length((crown-vec3(.53,.89,.35))*vec3(.69,1.28,1.02));
     float fold=.59*dispersal-length((crown-vec3(.56,-.13,-.42))*vec3(.75,1.,1.13));
     float billow=max(max(pillar,ear),max(wisp,fold))-1.6*(1.-smoothstep(142.,188.,frame));
     float chute=.445+.08*surge-length(w.xz-vec2(.04,0.))*.89;
     float mass=max(bowl, max(billow,chute-1.6*smoothstep(1.2,2.25,height)));
     float turbulent=mass+.59*(f-.5)+.48*(turb(uv*4.37+.64*warp)-.5);
     shape=smoothstep(-.065,.28,turbulent)*(.66+.64*f);
     shape*=mix(.75,1.,rise)*onset;
     shape*=1.-smoothstep(2.65,3.3,height);
     shape*=smoothstep(-.34,.07,height-.127*length(w.xz)+.089*warp.y);
     shape*=1.-smoothstep(1.55,2.3,length(w.xz));
     if(shape<=0.)continue;
     float density=shape*stepT*5.38;
     float roll=n(w*3.4+warp+vec3(0.,-.6*t,1.));
     float a=1.-exp(-density);
     float edge=smoothstep(-.13,1.46,w.x+.62*warp.x-.31*w.z);
     vec3 ash=mix(vec3(.086,.038,.029),vec3(.49,.234,.102),edge*.29+.134*f);
     ash+=vec3(.219,.105,.052)*(.28+.72*edge)*smoothstep(.24,.64,roll+.27*warp.x);
     ash+=vec3(.78,.381,.165)*exp(-3.39*shape)*(.33+.67*edge)*(.39+f);
     // The higher curls catch the sun where the column rolls out.
     ash+=vec3(.22,.11,.048)*smoothstep(.18,.72,roll)*smoothstep(.46,.95,height)*exp(-4.6*abs(turbulent-.12));
     float fire=exp(-max(0.,height+.146)*3.2)*(.26+.49*rush);
     fire*=1.-smoothstep(.18,1.3,length(w.xz)*.8);
     ash+=vec3(.827,.251,.038)*fire*(.49+f);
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
   float climb=smoothstep(16.,84.,frame);
   float baseLobe=.87+.13*climb-length((puff-vec3(.62+.15*climb,.82,-.25))*vec3(1.12,1.12,1.45));
   float midLobe=1.+.158*climb-length((puff-vec3(.66+.55*climb,2.34,-.2))*vec3(.84,1.11,1.04));
   float lean=.14+.59*climb+.34*smoothstep(152.,272.,frame);
   float bud=.73+.46*climb+.187*smoothstep(170.,283.,frame)
             -length((puff-vec3(lean,3.36,.21))*vec3(.87,1.25,.98));
   float shoulder=.62*climb-length((puff-vec3(1.335,2.76,-.34))*vec3(1.4,.98,1.32));
   float rolls=max(max(baseLobe,midLobe),max(bud,shoulder));
   vec2 local=off/radius;
   float d=length(local);
   float capNoise=turb(uv*3.9+warp*1.96);
   float windLift=smoothstep(119.,225.,frame);
   float mushroom=.55*climb+.44*windLift-length((puff-vec3(1.75,3.86,.06))*vec3(.85,1.19,1.14));
   // Knuckles on the lee side leave open channels between eddies.
   float toe=.58-length((puff-vec3(1.4,.8,.23))*vec3(1.08,1.28,1.3));
   float bank=1.04-length((puff-vec3(-1.06,1.44,.12))*vec3(.88,.88,1.1));
   float billow=max(max(rolls,max(toe,bank)),mushroom);
   float core=max(1.-d,billow)+.64*(f-.5)+.48*(capNoise-.5);
   float fine=n(uv*7.63+warp*3.2);
   core+=.18*(fine-.5);
   float opacity=smoothstep(-.058,.32,core);
   if(opacity==0.)continue;
   float density=opacity*base*cap*(1.06+rush)*1.85;
   float a=1.-exp(-stepT*density);
   // Light penetrates the thinner, sunward edges, with each pocket
   // of ash attenuating the next. A separate warm bounce rises from
   // the lava below the column.
   float shadow=n(uv*1.8+warp*1.64+vec3(.52,-.19,-.17));
   float rim=smoothstep(-.50,1.41,local.x+.54*local.y+.68*(.52-shadow));
   rim*=.55+.45*(1.-smoothstep(2.33,4.82,height));
   float scatter=exp(-3.78*max(core,0.))*rim;
   float roll=smoothstep(.19,.78,shadow+.32*warp.y);
   scatter*=.49+1.14*roll;

   float low=exp(-max(0.,height-.39)*.83);
   vec3 c=vec3(.039,.019,.015)+vec3(.119,.066,.044)*f;
   c+=vec3(.94,.445,.21)*scatter*(.08+.86*f+.84*fine);
   c+=vec3(.66,.31,.15)*low*(.34+rush)*(.2+f+.73*fine);
   float spill=smoothstep(3.65,6.4,height)*(.13+.87*capNoise);
   c+=vec3(.154,.071,.036)*spill;
   // The far bank receives bounce from the vent. The closer updraft
   // is in its shadow, except along the sun-facing shoulder.
   float back=step(4.,origin.x);
   float lee=smoothstep(.2,.85,puff.x);
   float lip=exp(-abs(billow-.09)*6.)*lee;
   c*=mix(.82,1.,back);
   // Thin, sun-facing layers are lit before the pockets below.
   c+=vec3(.26,.127,.059)*lip*(.3+.7*roll)*smoothstep(.9,1.94,height)*(1.-.68*back);
   c*=1.-.18*smoothstep(.14,.44,billow)*lee;
   c+=vec3(.195,.092,.042)*back*climb*(1.-smoothstep(1.85,3.6,height))*(.5+.64*fine);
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
   u=Object.fromEntries(['field','origin','activity','summit'].map(k=>[k,gl.getUniformLocation(shader,k)]))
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
   for(const [x,y,z,a] of [[-8.2,-1.8,15.,.36],[4.54,-1.04,14.3,.26],[1.15,-1.09,12.8,.26],[...ventPoint,(.062+.31*ramp(110,124,s.frame))+burst]]){
     // Summit density is zero until ash reaches the rim.
     if(x===ventPoint[0] && s.frame<=123)continue
     gl.uniform1i(u.summit,x===ventPoint[0]?1:0)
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
