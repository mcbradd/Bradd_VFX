import {flightPoint,panePoint} from './flight-world.js?v=64508'

// Continuous sweep through the gas centres. Each ring provides the local
// tangent, radius and age for a short ray integral through the hot column.
const sides=14, max=176, stride=10
const vs=`
uniform int kind;
layout(location=0) in vec3 pos;
layout(location=1) in vec4 parcel;
layout(location=2) in vec3 tangent;
out vec3 p,axis;
out vec4 arc;
void main(){
 p=pos;arc=parcel;axis=tangent;
 vec3 point=kind==0?approachPoint(pos,frame-parcel.w):pos;
 gl_Position=project(anchored(point));
}`
const fs=`
uniform highp sampler3D turbulence;
uniform vec3 core;
uniform int kind;
in vec3 p,axis;
in vec4 arc;
out vec4 pixel;
void main(){
 if(view()==1||view()==4)discard;
 vec3 tangent=normalize(axis);
 vec3 v=normalize(cameraPoint(anchored(p)));
 vec3 ray=vec3(dot(v,turnCamera(vec3(1,0,0))),dot(v,turnCamera(vec3(0,1,0))),dot(v,turnCamera(vec3(0,0,1))));
 vec3 radial=arc.xyz-tangent*dot(arc.xyz,tangent);
 vec3 perp=ray-dot(ray,tangent)*tangent;
 float entering=-dot(radial,perp);
 if(entering<=0.)discard;
 float radius=max(.012,length(radial));
 float span=min(3.84*radius,2.*entering/max(.17,dot(perp,perp)));
 bool rising=kind>0;
 float stepT=span/float(STEPS);
 float age=arc.w;
 float t=frame/24.;
 float mixAir=clamp(energy+.36,.4,1.6);
 float tr=1.;
 vec3 sum=vec3(0.);
 float retire=kind==0?1.-smoothstep(200.,222.,frame):
              kind==1?1.-smoothstep(211.,241.,frame):
              kind==2?1.-smoothstep(194.,237.,frame):1.-smoothstep(231.,295.,frame);
 for(int i=0;i<STEPS;i++){
   float d=(float(i)+.5)*stepT;
   vec3 q=p+ray*d;
   vec3 r=(radial+perp*d)/radius;
   float a=max(0.,age+d*dot(ray,tangent)*(rising?32.:4.65));
   // Small scales shear faster than the broad folds. Break the
   // flame into tongues along the longitudinal velocity gradient.
   vec3 jet=q-core;
   vec3 crossFlow=jet-tangent*dot(jet,tangent);
   vec3 drift=rising?vec3(.16,.82,.04):vec3(.39,.24,.22);
   vec3 uv=(q+drift*t)*.69;
   vec3 warp=textureLod(turbulence,uv,0.).rgb-.5;
   vec3 ribs=textureLod(turbulence,uv*2.17+warp*.34,0.).rgb-.5;
   vec3 streams=textureLod(turbulence,crossFlow*2.65+jet*.21+warp*.15-tangent*(.71*t),0.).rgb-.5;
   float fold=dot(warp,vec3(.93,.72,.35))+.49*ribs.y+.37*ribs.z;
   float turbulenceAge=smoothstep(.4,8.,a);
   float billow=kind==0?smoothstep(5.,12.,a):0.;
   float born=frame-a;
   float diffuse=kind==0?smoothstep(5.,24.,a):0.;
   // Keep folds on their parcel as the gas ages, then progressively
   // erode the cross section. No fixed-opacity core down the old path.
   float phase=mix(a*1.19+.082*frame,.89*born+.114*a,diffuse)+3.*fold;
   // Shear the broad vortices across the stream. Parcels on the shaded
   // side roll at a different phase from the sunlit outer edge.
   float twist=dot(r,vec3(.6,-.74,.25))*2.7+dot(warp,vec3(4.,-2.,3.));
   float roll=sin(phase+billow*(twist+1.5*sin(.33*a+.03*frame)));
   // Convect larger rolls along the core, then curl their edges with
   // finer turbulence. Gas nearer the axis travels faster.
   float spread=kind==0?turbulenceAge:0.;
   float eddy=sin(.83*a+.062*frame+3.7*fold+2.5*dot(r,warp)+billow*(twist+1.9*sin(.24*a-.061*frame)));
   float swell=spread*(.082*eddy+.039*roll);
   float envelope=.594-length(r+warp*(.48+.57*turbulenceAge+.18*billow))+.60*fold+.46*ribs.b+.29*streams.g+.061*roll+swell;
   envelope+=billow*(-.042+.24*warp.y+.13*ribs.x+.05*streams.b);
   float pocket=sin(.57*born+.13*a+2.9*fold+.96*sin(.29*born)+.84*warp.x);
   float shred=smoothstep(-.46,.57,pocket+fold*1.65+.81*ribs.x);
   envelope+=diffuse*(.19*eddy+.17*fold-.36*(1.-shred));
   float back=smoothstep(.28,.78,r.x*.48-r.y*.72+.6*fold+.4*ribs.x);
   float cover=smoothstep(-.174,.224,envelope)*(1.-smoothstep(.64,.956,length(r)));
   if(cover<.002)continue;
   float sunward=dot(r,vec3(.63,-.47,.25));
   float scallop=smoothstep(.1,.68,sunward+.52*fold+.59*ribs.g);
   float shield=smoothstep(.05,.44,envelope+.076*roll);
   vec3 smoke=mix(vec3(.116,.053,.032),vec3(.026,.017,.015),shield);
   smoke+=vec3(.68,.322,.144)*(.07+.9*scallop+.43*back)*(.06+1.13*(1.-shield));
   if(kind==0){
     // Scattered furnace light rims the billows while their cooler
     // interiors stay dark. The light falls off into the sky.
     // In the mature column, integrated gas scatters along its surface.
     // Let the broad folds carry this light through the darker eddies.
     float rim=1.-smoothstep(-.018,.38,envelope+.038*eddy);
     rim=mix(rim,1.-smoothstep(-.03,.44,envelope+.04*fold),billow*.72);
     float flank=dot(r,vec3(.37,-.82,-.23));
     float shaft=smoothstep(3.5,8.,a);
     float entrained=smoothstep(.07,.73,flank+.54*fold+.56*ribs.y+.28*warp.z);
     vec3 cool=vec3(.065,.03,.019)*(.68+.29*fold+.14*eddy);
     cool+=vec3(.56,.34,.25)*rim*(.44+.49*entrained+.10*eddy);
     smoke=mix(smoke,cool,.82*shaft*smoothstep(143.,162.,frame));
     smoke=mix(smoke,vec3(.028,.016,.014),.72*spread*shield);
     smoke+=spread*vec3(.159,.104,.082)*rim*(.71+.32*eddy+.29*fold)*(1.-.84*shaft*smoothstep(143.,162.,frame));
   }
   float furnace=1.-smoothstep(119.,147.,frame);
   float plumeHeat=kind==0?1.-smoothstep(177.,182.,frame):
                   kind==1?.44*(1.-smoothstep(196.,221.,frame)):
                   kind==2?.91*(1.-smoothstep(183.,204.,frame)):
                   .5*(1.-smoothstep(217.,254.,frame));
   float lip=length(q-core);
   float hotAge=rising?a*.56:a;
   float comb=dot(streams,vec3(1.,.79,.37))+.45*ribs.r;
   float edge=length(r);
   float front=1.-smoothstep(.72,6.3+1.6*furnace,hotAge-.9*comb);
   float fuel=clamp(1.12-.15*hotAge+1.17*comb+.42*fold-.42*edge+.138*furnace,0.,1.);
   float ignition=front*plumeHeat*mixAir;
   if(kind==0){
     ignition*=1.-.61*smoothstep(158.,172.,frame);
     ignition*=1.-.43*smoothstep(118.,128.,frame)*(1.-smoothstep(155.,170.,frame));
   }
   vec3 fire=mix(vec3(1.03,.061,.005),vec3(1.46,.33,.015),smoothstep(.17,.81,fuel));
   fire+=vec3(.46,.31,.15)*smoothstep(.75,1.,fuel);
   float luminous=ignition*smoothstep(.075,.58,fuel);
   smoke+=vec3(.35,.08,.014)*plumeHeat*exp(-hotAge*.24)*(.8+fold);
   if(kind==0){
     // A short white-hot throat feeds a stream of incandescent gas.
     // As the vent subsides the charge cools first on the outside.
     float launch=1.-smoothstep(117.,124.,frame);
     float inlet=1.-smoothstep(112.,119.,frame-a);
     float slope=1.-smoothstep(166.,181.,frame);
     float throat=1.-smoothstep(.28,.68,lip-.052*comb);
     float ribbon=1.-smoothstep(.21,.66,edge-.11*comb);
     float band=1.-smoothstep(1.7,5.8,hotAge-.55*comb);
     float heat=max(throat,band*ribbon);
     float cooling=smoothstep(128.,147.,frame);
     float white=launch*ribbon*band+.53*throat*slope;
     fire+=(vec3(.42,.77,.44)*white+vec3(.19,.29,.065)*heat)*(.55+.45*launch);
     luminous=max(luminous,heat*plumeHeat*mixAir*(.42+.16*slope+.42*launch-.17*cooling));
     // The plume is still lit by the vent where it narrows into the
     // original jet. Retain a faint glow as the incandescent gas cools.
     float fountain=1.-smoothstep(113.,124.,frame-a);
     smoke+=vec3(.29,.066,.022)*fountain*(.7+.27*fold);
     float furnaceGlow=inlet*exp(-.046*max(0.,a-12.));
     smoke+=vec3(.62,.183,.048)*furnaceGlow*(.7+.4*fold);
     float embers=furnaceGlow*(.28+.41*launch)*(1.-smoothstep(118.,153.,frame));
     fire+=vec3(.33,.47,.38)*embers;
     luminous=max(luminous,embers);
   }
   float density=cover*(rising?4.2:6.1)*retire;
   if(rising) density*=smoothstep(.5,3.5,age)*(1.-smoothstep(min(23.,frame-(kind==3?203.:181.)-4.),min(26.,frame-(kind==3?203.:181.)),age));
   density*=.38+.93*smoothstep(.3,2.1,a);
   if(kind==0){
     // As the mixing radius grows, conserve the released soot
     // across its area. Different eddies retain it for different spans.
     float tail=max(0.,a-5.);
     float spreadRadius=1.+.042*tail;
     float loss=exp(-tail*(.033+.024*(1.-shred)));
     float thin=loss/(spreadRadius*spreadRadius);
     float strand=mix(1.,.035+1.28*shred,diffuse);
     density*=thin*strand*(1.-smoothstep(25.,48.,a));
     smoke=mix(smoke,vec3(.255,.179,.142)+.14*scallop,.46*diffuse);
     float nearTip=1.-smoothstep(.36,.68,lip);
     density*=1.-.96*nearTip;
     density*=1.-.43*smoothstep(168.,180.,frame)*(1.-smoothstep(2.,7.,a));
     density*=smoothstep(.85,5.2,frame-a-111.);
     density*=smoothstep(.14,.238,lip);
   }else if(kind==1)density*=smoothstep(.091,.186,lip);
   density*=mix(.82,1.18,turbulenceAge);
   float lost=tr*(1.-exp(-stepT*density));
   sum+=lost*mix(smoke,fire,clamp(luminous,0.,1.));
   tr-=lost;
   if(tr<.027)break;
 }
 pixel=vec4(sum,1.-tr);
}`

const {sin,cos,PI}=Math
const unit=v=>{const s=Math.hypot(...v)||1;return v.map(x=>x/s)}
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const zero=[0,0,0]
export function createColumn(api,field){
 const {gl,bind,program}=api
 const count=matchMedia('(pointer:coarse)').matches?7:12
 const shader=program(vs,fs.replaceAll('STEPS',String(count)))
 const mesh=new Float32Array(max*sides*stride),triangles=[]
 const vao=gl.createVertexArray(),vbo=gl.createBuffer()
 const prev=gl.getParameter(gl.VERTEX_ARRAY_BINDING),buf=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
 gl.bufferData(gl.ARRAY_BUFFER,mesh.byteLength,gl.DYNAMIC_DRAW)
 for(let i=0;i<3;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,[3,4,3][i],gl.FLOAT,false,stride*4,[0,12,28][i])
 }
 for(let i=0;i<max-1;i++)for(let k=0;k<sides;k++){
   const a=i*sides+k,b=i*sides+(k+1)%sides
   triangles.push(a,b,a+sides,a+sides,b,b+sides)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW)
 gl.bindVertexArray(prev)
 gl.bindBuffer(gl.ARRAY_BUFFER,buf)
 let loc
 api.afterLinks(()=>{loc=['turbulence','core','kind'].map(k=>gl.getUniformLocation(shader,k))})
 function tube(points,kind){
   if(points.length<3)return
   // Fair the carrier before sweeping it. A bend tighter than the
   // radius would fold the outside of the integrator through itself.
   for(let pass=0;pass<(kind===0?24:9);pass++){
     let last=points[0][0]
     for(let i=1;i<points.length-1;i++){
       const current=points[i][0]
       // Keep the short, bright inlet attached to the clast. Further
       // along the wake the gas smooths out over a wider arc.
       if(pass<9 || points[i][2]>6)points[i][0]=current.map((x,j)=>(2*x+last[j]+points[i+1][0][j])*.25)
       last=current
     }
   }
   let cursor=0,side=[0,1,0]
   for(let i=0;i<points.length;i++){
     const [pos,r,age]=points[i]
     const b=points[Math.max(0,i-1)][0],a=points[Math.min(points.length-1,i+1)][0]
     const tangent=unit(a.map((v,j)=>v-b[j]))
     if(i===0&&Math.abs(tangent[1])>.85)side=[1,0,0]
     const up=unit(cross(side,tangent))
     side=cross(tangent,up)
     const radius=r*Math.min(1,.018+i*.49,.019+(points.length-i-1)*.265)
     for(let j=0;j<sides;j++){
       const x=radius*cos(j*PI*2/sides),y=radius*sin(j*PI*2/sides)
       for(let k=0;k<3;k++){
         const d=x*side[k]+y*up[k]
         mesh[cursor+k]=pos[k]+d;mesh[cursor+k+3]=d;mesh[cursor+k+7]=tangent[k]
       }
       mesh[cursor+6]=age
       cursor+=stride
     }
   }
   gl.uniform1i(loc[2],kind)
   gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh,0,cursor)
   gl.drawElements(gl.TRIANGLES,6*sides*(points.length-1),gl.UNSIGNED_SHORT,0)
 }
 return (s,drift)=>{
   const f=s.frame
   if(f<112||f>=295||s.pass===1||s.pass===4)return
   bind(shader,s)
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
   gl.activeTexture(gl.TEXTURE3)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.uniform1i(loc[0],3)
   const core=flightPoint(zero,f)
   gl.uniform3fv(loc[1],core)
   gl.disable(gl.CULL_FACE)
   gl.enable(gl.BLEND)
   // Surface alpha tracks how much distant background remains behind the column.
   gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
   gl.depthMask(false)
   if(f<222){
     const arc=[]
     for(let born=Math.min(f,181);born>=111&&f-born<=51;born-=.5){
       const age=f-born,q=flightPoint(zero,born)
       drift(q,born)
       const curl=Math.min(age/13,1)
       q[0]+=curl*(.022*sin(born*.44+age*.074)+.0018*age*(s.wind-.5))
       q[1]+=curl*.023*sin(born*.43+.065*age)
       q[2]+=curl*.036*cos(born*.29+.074*age)
       const swell=Math.min(1,age*.085)
       q[1]+=swell*(.047+.031*sin(born*.46+age*.052))
       const radius=.257+.099*Math.min(1,age*.14)+.0041*age+curl*(.046*sin(born*.49)+.022*cos(born*.83))
         +swell*(.054*sin(born*1.12+.085*age)+.026*cos(born*.76))
       // Older parcels rise unevenly as the column bends into the descent.
       const lag=Math.min(1,Math.max(0,(f-137)/19))*Math.min(1,Math.max(0,(age-6)/6))
       const curlPhase=sin(1.15*born+.09*age+1.38*sin(.36*born)+.64*cos(.19*born))
       q[0]+=lag*.039*sin(.72*born+.047*age)
       q[2]+=lag*.035*cos(.55*born+.11*age)
       q[1]-=lag*(.089+.042*curlPhase)
       // A wider integration volume catches the dispersed, much
       // less opaque margins of older eddies.
       const spread=1+.026*Math.max(0,age-5)
       arc.push([q,Math.min(.93,radius*spread)*(1-lag*(.18-.052*curlPhase)),age])
     }
     tube(arc,0)
   }
   if(f>=181){
     // The newly exposed melt smokes independently of the sheared-off
     // approach plume. A thin wisp follows the freshly torn stone.
     if(f<241){
       const plume=[]
       for(let i=0;i<=Math.min(f-181,26);i++){
         const q=flightPoint(zero,f-i)
         q[0]+=.022*i+.016*sin(i*.24+.14*f)
         q[1]-=.037*i+.06
         q[2]+=.019*i
         plume.push([q,.064+.0029*i,i])
       }
       tube(plume,1)
     }
     for(let kind=2;kind<=3;kind++){
       const birth=kind===2?181:203
       if(f<birth||kind===2&&f>=237)continue
       const origin=kind===2?panePoint:flightPoint(zero,birth)
       const puff=[]
       for(let j=0;j<=Math.min(28,f-birth);j++){
         const w=j/28
         const q=[origin[0]+.113+w*(.148+.054*sin(.27*j+.17*f)),
           origin[1]+(kind===2?.21:.054)-.049*j,
           origin[2]-.083+w*(.22+.068*sin(.22*j-.11*f))]
         puff.push([q,.124+.14*w,j])
       }
       tube(puff,kind)
     }
   }
   gl.depthMask(true)
   gl.blendFunc(gl.ONE,gl.ZERO)
   gl.disable(gl.BLEND)
   gl.bindBuffer(gl.ARRAY_BUFFER,buf)
   gl.bindVertexArray(prev)
   gl.bindTexture(gl.TEXTURE_3D,null)
   gl.activeTexture(gl.TEXTURE0)
 }
}
