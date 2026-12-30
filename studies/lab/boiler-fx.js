import {T,V,shader} from './common.js'
import {cinders} from './boiler-cinders.js?v=7'

// Ray distances, not view z. Each layer is premultiplied linear radiance plus
// its opacity moment, so soft vapor and bright flame can carry focus depth.
const volume = `
precision highp sampler3D;
varying vec2 st;
uniform sampler3D flow;
uniform sampler2D surface;
uniform mat4 lens,eye;
uniform vec3 controls;
uniform vec2 planes;
uniform float t,age;
vec3 ro,rd;
float farT,jitter;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
vec4 eddy(vec3 p){return 2.*textureLod(flow,p,0.)-1.;}
vec2 segment(vec3 lo,vec3 hi){
 vec3 u=(lo-ro)/rd, v=(hi-ro)/rd;
 vec3 a=min(u,v), b=max(u,v);
 return vec2(max(.001,max(a.x,max(a.y,a.z))),min(farT,min(b.x,min(b.y,b.z))));
}
struct Layer {vec4 light; float moment;};
Layer emptyLayer(){return Layer(vec4(0.),0.);}
void sampleGas(inout Layer gas,vec3 radiance,float extinction,float dist){
 float w=(1.-gas.light.a)*(1.-exp(-max(extinction,0.)));
 gas.light+=w*vec4(radiance,1.);
 gas.moment+=w*dist;
}
void merge(inout Layer a,Layer b){
 if(b.light.a<.00001)return;
 if(a.moment*b.light.a<b.moment*a.light.a){
  a.moment+=(1.-a.light.a)*b.moment;
  a.light+=(1.-a.light.a)*b.light;
 }else{
  a.moment=b.moment+(1.-b.light.a)*a.moment;
  a.light=b.light+(1.-b.light.a)*a.light;
 }
}

// Narrow sonic core, shear layer and expanding turbulent entrainment zone.
// Local z is the outlet axis. The valve pulse travels downstream.
Layer jet(bool upper){
 Layer gas=emptyLayer();
 float opened=controls.x*(upper?smoothstep(5.1,5.8,t):smoothstep(1.74,2.27,t));
 if(opened<=0.||t>8.7)return gas;
 vec3 origin=upper?vec3(-.105,3.32,.73):vec3(-.37,2.27,2.74);
 vec2 s=upper?segment(origin-vec3(.94,0.,.85),origin+vec3(.94,3.4,.95)):
              segment(origin-vec3(1.66,.76,0.),origin+vec3(.78,.74,3.42));
 if(s.y<=s.x)return gas;
 float stepSize=(s.y-s.x)/36.;
 for(int i=0;i<36;i++){
  float dist=s.x+stepSize*(float(i)+jitter);
  vec3 p=ro+dist*rd-origin;
  if(upper)p=p.xzy;
  float d=p.z-((upper&&p.x>0.) ? .08 : 0.);
  if(d<0.)continue;
  float reach=upper?3.4:2.135+1.265*smoothstep(4.19,6.36,t);
  float u=d/reach;
  if(u>=1.)continue;
  float front=t-d*.16;
  float shut=1.-smoothstep(7.25,7.78,front);
  float r=.013+.093*d;
  p.y-=upper?.13*u*u:-.018*d;
  if(!upper)p.x+=.053*d*d;
  if(upper){
   float dx=.105+.025*d;
   p.x=abs(p.x)-dx;
   r*=.74;
  }
  float radius=length(p.xy);
  if(radius>2.*r)continue;
  vec4 n=eddy(vec3(p.xy*.8,p.z*.45-t*2.6));
  vec4 f=eddy(p*2.2+n.rgb*.13-vec3(0.,0.,t*7.));
  float h=length(p.xy/r+(n.xy+.29*f.xy)*(.14+.43*u));
  float density=sat(1.25-h*h+.31*n.a+.14*f.a);
  density*=mix(12.6,2.,sqrt(u))*(1.-smoothstep(.46,.99,u));
  density*=shut*smoothstep(upper?5.15:1.74,upper?5.32:1.95,front);
  float shade=.87+.16*p.y/r+.14*n.a-.19*density*.065;
  sampleGas(gas,vec3(.39,.35,.304)*shade,density*stepSize*opened,dist);
 }
 return gas;
}

// Inside the box the flame rises through the grate. The rolling orange
// exhaust has forward momentum and a separate, delayed buoyancy term.
Layer hearth(){
 Layer gas=emptyLayer();
 vec2 s=segment(vec3(-1.25,.12,1.33),vec3(1.25,3.9,6.46));
 if(controls.y==0.||s.y<=s.x)return gas;
 float ds=min(.068,(s.y-s.x)/25.);
 ds=max(ds,(s.y-s.x)/68.);
 for(int i=0;i<68;i++){
  float dist=s.x+ds*(float(i)+jitter);
  if(dist>=s.y||gas.light.a>.993)break;
  vec3 p=ro+rd*dist;
  float z=p.z-2.34;
  if(z<.12&&p.y<1.55&&abs(p.x)<.46&&p.y>.77){
   float h=(p.y-.78)*1.47;
   vec3 q=p*vec3(1.7,.91,1.3)-vec3(0.,1.93*t,t*.21);
   vec4 n=eddy(q);
   vec4 f=eddy(q*2.6+.23*n.xyz);
   float tongue=.63-h*.94+.96*n.a+.38*f.a-2.7*p.x*p.x;
   float flame=smoothstep(.08,.29,h)*smoothstep(-.14,.27,tongue)*(1.-smoothstep(-.39,-.06,z))*(1.-smoothstep(.33,.373,abs(p.x)));
   float core=sat(tongue+.19);
   vec3 burn=mix(vec3(2.3,.28,.008),vec3(18.8,7.1,1.62),core);
   sampleGas(gas,burn*controls.y,6.3*ds*flame*controls.y,dist);
  }
  if(z<0.)continue;
  float u=z/4.12, pulse=t-.134*z;
  float push=smoothstep(3.99,4.14,pulse)*(1.-smoothstep(6.62,6.85,pulse))
            +smoothstep(7.66,7.87,pulse)*(1.-smoothstep(9.19,9.47,pulse));
  float rise=1.-push;
  float r=.166+.092*z;
  float y=p.y-1.11-1.19*rise*z*z-.029*push*z;
  float downdraft=smoothstep(10.36,12.95,t);
  if(downdraft>0.&&z<1.77&&p.y<1.64){
   vec3 w=vec3(p.x,p.y-.86,z-.49)*vec3(2.67,2.62,1.83);
   vec4 gust=eddy(.23*w-vec3(.0,-.39,.28)*t);
   w+=.45*gust.xyz;
   float fume=sat(1.31-dot(w,w)+.91*gust.a);
   vec3 scatter=vec3(1.85,.55,.142)*(.45+gust.a*.28)*(.25+.7*p.y);
   sampleGas(gas,scatter,fume*ds*controls.y*downdraft*1.85,dist);
  }
  if(abs(y)>r*2.||abs(p.x)>r*2.)continue;
  vec3 q=p*vec3(.43,.43,.35)-vec3(.067*t,.43*t,.91*t);
  vec4 n=eddy(q);
  vec4 f=eddy(q*2.81+.17*n.xyz+vec3(0.,.57*t,0.));
  vec2 v=vec2(p.x,y)/r+(.13+.74*u)*n.xy+.19*f.xy;
  float dsq=dot(v,v)+1.35*rise*z*z;
  float gasBody=sat(1.21-dsq+.66*n.a+.44*f.a);
  float rim=smoothstep(.33,.88,dsq);
  float density=gasBody*(1.-smoothstep(.04,.86,u))*(2.72-1.44*u);
  float plume=smoothstep(3.3,4.1,t)*mix(.93,1.16,push);
  float hot=exp(-z*(1.23+1.31*rise))*sat(1.-.32*dsq+.28*n.a);
  vec3 lit=mix(vec3(.085,.070,.062),vec3(4.8,1.55,.46),hot);
  lit*=.9+.55*rim+.16*f.a;
  sampleGas(gas,lit,density*ds*controls.y*plume,dist);
 }
 return gas;
}


// Drifting steam around the shoulders and the stack. At the seam the
// leakage picks up the longitudinal glow before the surrounding air lights.
Layer condensate(){
 Layer gas=emptyLayer();
 vec2 s=segment(vec3(-1.52,.14,-3.25),vec3(2.47,7.88,3.06));
 if(s.y<=s.x)return gas;
 float ds=(s.y-s.x)/39.;
 float plume=controls.x*smoothstep(4.25,6.25,t);
 float relief=smoothstep(7.34,8.83,t);
 if(plume==0.&&t<10.4)return gas;
 float split=smoothstep(10.4,13.63,t)*controls.y;
 for(int i=0;i<39;i++){
  float dist=s.x+ds*(float(i)+jitter);
  vec3 p=ro+dist*rd;
  vec4 n=eddy(p*.29-vec3(.02,.33,.03)*t);
  vec4 f=eddy(p*1.14+.16*n.xyz-vec3(.02,.89,.03)*t);
  vec3 q=p+.25*n.xyz+.12*f.xyz;
  float textureWeight=sat(.36+n.a+.49*f.a);
  float h=max(p.y-4.9,0.);
  vec2 a=q.xz-vec2(.19*h,-1.31);
  float soot=sat(1.17-dot(a,a)/sq(.31+.41*h))*smoothstep(4.89,4.95,p.y);
  float top=sat(1.-dot(q.xz-vec2(.31,-1.88),q.xz-vec2(.31,-1.88))/.36);
  float height=p.y-3.3;
  vec2 valve=q.xz-vec2(-.11*height,.73);
  float reliefGas=sat(1.-dot(valve,valve)/sq(.21+.24*max(0.,height)))*relief;
  float side=sat(1.-sq((q.x-1.63)/.58))*sat(1.-sq((q.y-1.53)/1.82))*
    (sat(1.-sq((q.z-1.57)/.63))+sat(1.-sq((q.z+.15)/.51)));
  float steam=side*.46+(top*.48+reliefGas*1.46)*smoothstep(3.23,3.49,p.y);
  float seam=sat(1.-sq((p.x-1.42)/.29)-sq((p.y-1.64)/.147))*smoothstep(1.77-4.5*sat(split),2.08-4.5*sat(split),p.z)*(1.-smoothstep(1.74,2.11,p.z));
  seam*=.14+.86*smoothstep(-2.3,1.98,p.z);
  vec3 pale=vec3(.33,.31,.279)*(.73+n.a*.35+f.a*.19);
  vec3 color=mix(pale,vec3(.054,.056,.057),soot);
  color+=vec3(2.8,.56,.045)*split*seam;
  float density=(plume*(steam+soot*1.87)+split*seam)*textureWeight;
  sampleGas(gas,color,density*ds,dist);
 }
 return gas;
}

// Pressure front. Uplift is slower at the cold edge. The ground surge
// gathers into rolls on both sides of a hotter, low-density central wake.
float bulb(vec3 p,vec3 rad){
 vec3 d=p/rad;
 return 1.-dot(d,d);
}
Layer rupture(){
 Layer gas=emptyLayer();
 vec2 s=segment(vec3(-5.4,.003,-4.75),vec3(8.6,8.,10.));
 if(s.y<=s.x||controls.z<=0.||age<=0.)return gas;
 float w=1.-exp(-age*1.48);
 float kick=1.-exp(-age*4.51);
 float shock=1.-exp(-age*3.83);
 float flash=exp(-age*4.3);
 float cooling=smoothstep(.42,1.04,age);
 float ds=(s.y-s.x)/76.;
 for(int i=0;i<76;i++){
  float dist=s.x+ds*(float(i)+jitter);
  if(gas.light.a>.995)break;
  vec3 p=ro+dist*rd;
  // Local lateral and longitudinal coordinates along the escape route.
  vec3 q=vec3(.87*p.x-.493*p.z,p.y,.493*p.x+.87*p.z);
  float side=2.*smoothstep(-1.78,1.78,q.x)-1.;
  vec3 c=vec3(1.31+w*.79+.17*side,.51+.86*w+.38*sq(age)+side*.18,1.74+w*3.47+age*.81);
  vec3 offset=vec3(abs(q.x),q.yz)-c;
  float curl=age*2.47+.22*offset.z;
  vec3 v=vec3(q.x,offset.yz);
  v.yz=mat2(cos(curl),-sin(curl),sin(curl),cos(curl))*v.yz;
  vec4 n=eddy(v*.183+vec3(.14*side,.09*age,.12*w));
  vec4 f=eddy(v*.65+n.xyz*.145+vec3(.15,.12*age,0.));
  float grit=eddy(v*2.25+f.xyz*.23).a;
  float crust=kick*(.51*n.a+.24*f.a+.125*grit);
  vec3 b=q+kick*(.34*n.xyz+.19*f.xyz);
  float roll=bulb(vec3(abs(b.x)-c.x,b.yz-c.yz),vec3(.21+kick*.68+w*.78+.045*side,.27+kick*.72+w*.77+.10*side,.26+kick*.88+.68*w));
  float surge=bulb(offset+vec3(.26,.73,-.43)+.24*f.rgb,vec3(.28+w*.87,.21+w*.68,.19+w*.7));
  float foot=bulb(vec3(abs(b.x)-1.46,b.y-.15,b.z-1.85-w*3.-age),vec3(.2+1.48*shock,.12+.52*w,.52+1.53*w));
  float back=bulb(b-vec3(2.15+kick*1.67,.72+age*.87,-.94),vec3(.27+2.44*shock,.28+2.55*w,.42+2.65*w));
  float skirt=bulb(vec3(b.x,b.y-.09,b.z-1.-w*3.44),vec3(.6+2.87*shock,.08+.54*kick,.12+2.17*kick));
  float cap=bulb(b-vec3(-.95+w*.88,3.24+.97*age+b.x*.6,1.56+w*2.48),vec3(.34+w*.99,.16+w*.48,.53+w*.73));
  float flank=bulb(b-vec3(-1.49-kick*2.03,.42+.79*w,1.12+.71*w),vec3(.13+2.24*shock,.19+1.44*shock,.27+1.35*shock));
  float wall=max(max(max(roll,foot),max(back,flank)),max(surge,max(skirt*.47,cap-1.8*(1.-smoothstep(.29,.93,age)))));
  // Flash burning outward at the opening, through the side, and at the rear.
  float hatch=bulb(b-vec3(-1.33-.19*cooling,1.33+1.19*age,2.09+.29*w),vec3(.42+.71*kick,.42+1.21*kick,.37+1.17*w));
  float tear=bulb(b-vec3(1.51,1.13,.53),vec3(.66+1.13*kick,.27+.98*kick,.92+1.19*kick));
  float crown=bulb(b-vec3(1.27,2.78+1.35*age,-1.28),vec3(.08+.76*kick,.22+1.13*kick,.59+1.12*kick));
  float underside=bulb(b-vec3(.08,.43,1.72+w),vec3(.31+1.69*shock,.07+.64*kick,.32+1.66*shock));
  float core=max(max(max(hatch,tear),crown),underside)+crust;
  float shell=wall+crust;
  float lip=.035+smoothstep(-.5,.6,n.y+.4*f.r)*.21;
  float contact=smoothstep(.0,lip,p.y);
  if(max(shell,core)<-.25)continue;
  float soot=smoothstep(-.22,.43,shell);
  float fire=smoothstep(-.22,.56,core);
  // Keep an oblique low-density path above the ground surge. The
  // boiler remains visible through this gap as the lobes roll past it.
  float wake=exp(-sq((q.x+.05)*.93)-sq((q.y-1.90+.12*q.z+.35*q.x)*.97));
  float rho=(2.45*soot+2.8*fire)*contact*controls.z*smoothstep(0.,.08,age);
  rho*=1.-.976*smoothstep(.23,.95,wake)*smoothstep(.22,.81,age);
  float reach=length(vec3((q.x-.24-.31*cooling)*.84,q.y*1.23-1.69,q.z-1.73));
  // Estimate attenuation towards the internal flash along a second chord
  // toward the core. Keep an indirect term for the backlit scattering rim.
  vec3 lightDir=normalize(vec3(0.,1.41,1.76)-q);
  float column=soot+sat(wall+eddy(v*.183+lightDir*.13).a*.57+.3);
  float falloff=exp(-.77*reach-.87*column);
  float top=sat(.52+.3*offset.y+.31*n.a+.24*f.a);
  float carve=sat(.54+n.y*.48+f.r*.36+grit*.23);
  float edge=sat(1.13-soot-.22*fire);
  float ground=.4+.6*smoothstep(.0,.47,p.y);
  vec3 ambient=vec3(.223,.23,.24)*top*ground*(.58+carve);
  vec3 halo=vec3(1.,.255,.041)*(14.+flash*61.)*falloff*(.63+.65*carve+.81*edge);
  float temp=sat(.62+.45*n.a+.41*f.a+.21*grit-.33*age);
  vec3 lit=mix(vec3(1.,.135,.009),vec3(1.,.40,.094),temp);
  vec3 burning=lit*(3.7+34.*flash)*(.26+temp)*fire;
  burning+=lit*max(0.,max(back,flank)+crust)*22.*flash;
  // The flame at the hatch cools before the opened seam on the right.
  float front=cooling*(1.-smoothstep(-.91,.16,q.x))*smoothstep(.61,2.4,q.y);
  burning*=1.-.93*front;
  halo*=1.-.8*front;
  vec3 incandescent=vec3(1.,.283,.045)*max(0.,flash-.13)*(.2+carve*1.78);
  float embers=smoothstep(.14,.75,n.a+.57*f.a)*exp(-sq((p.y-.94)*.67));
  halo+=vec3(1.,.31,.034)*(.24+.71*embers)*sat(1.18-abs(q.x)*.49)*smoothstep(.27,.93,age);
  float baseGlow=exp(-sq(p.y-.16)*3.5)*sat(1.32-abs(q.x)*.33);
  halo+=vec3(1.,.23,.041)*baseGlow*(.47+4.26*flash)*(.27+carve+.83*edge);
  float leak=exp(-sq((q.x-1.27)*1.22)-sq((q.y-1.43)*1.2)-sq((q.z-2.13)*.63));
  halo+=vec3(1.,.28,.057)*leak*(2.85*cooling+12.*flash);
  sampleGas(gas,ambient+halo+burning+incandescent,rho*ds,dist);
 }
 return gas;
}
void main(){
 vec4 q=lens*vec4(st*2.-1.,-1.,1.);
 vec3 dir=normalize(q.xyz);
 ro=eye[3].xyz;
 rd=mat3(eye)*dir;
 float depth=texture2D(surface,st).r;
 float nearZ=planes.x,farZ=planes.y;
 farT=nearZ*farZ/((farZ-(farZ-nearZ)*depth)*-dir.z);
 jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 Layer gas=emptyLayer();
 if(age>0.){
  merge(gas,rupture());
 }
 if(age<.42){
  Layer remaining=emptyLayer();
  merge(remaining,jet(false));
  merge(remaining,jet(true));
  merge(remaining,hearth());
  merge(remaining,condensate());
  float fade=1.-smoothstep(.0,.42,age);
  remaining.light*=fade;remaining.moment*=fade;
  merge(gas,remaining);
 }
 float focus=gas.moment*-dir.z/max(.0001,gas.light.a);
 gl_FragDepth=gas.light.a<.001?depth:clamp((farZ-farZ*nearZ/max(focus,.001))/(farZ-nearZ),0.,1.);
 gl_FragColor=gas.light;
}`

export async function atmosphere(){
 const data=await fetch(new URL('./assets/boiler-flow.rgba',import.meta.url))
 if(!data.ok)throw new Error(`Boiler flow request failed (${data.status})`)
 const bytes=new Uint8Array(await data.arrayBuffer())
 if(bytes.byteLength!==64**3*4)throw new Error('Missing or incomplete boiler turbulence field')
 const field=new T.Data3DTexture(bytes,64,64,64)
 field.format=T.RGBAFormat
 field.wrapS=field.wrapT=field.wrapR=T.RepeatWrapping
 field.minFilter=field.magFilter=T.LinearFilter
 field.needsUpdate=true
 const gas=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const mat=shader(`
 varying vec2 st;
 void main(){
  st=uv;gl_Position=vec4(position.xy,0.,1.);
 }`,volume,{flow:field,surface:null,lens:null,eye:null,planes:new T.Vector2(),controls:V(),t:0,age:-1},
 {depthFunc:T.AlwaysDepth,blending:T.NoBlending})
 const u=mat.uniforms,embers=cinders()
 gas.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 return {
  update(t,gain,variant,age,heat){
   embers(t,gain,age,heat)
   u.t.value=t
   u.age.value=age
   u.controls.value.set(variant>=2?0:gain,variant===1?0:heat,gain)
  },
  render(renderer,camera,opaque,scale=1){
   target.texture.type=opaque.texture.type
   const k=Math.min(.68*scale,Math.sqrt((scale>1?1200000:345000)/(opaque.width*opaque.height)))
   target.setSize(Math.ceil(opaque.width*k),Math.ceil(opaque.height*k))
   u.surface.value=opaque.depthTexture
   u.lens.value=camera.projectionMatrixInverse
   u.eye.value=camera.matrixWorld
   u.planes.value.set(camera.near,camera.far)
   renderer.setRenderTarget(target)
   renderer.render(gas,ortho)
   target.texture.depthTexture=target.depthTexture
   return target.texture
  }
 }
}
