import {createHabitat,habitatSpace,weathering} from './habitat.js?v=4'

// The casing, glazing and every shard share one rigid laboratory mount.
// The stored cross sections use sixteenths of a drafting unit in X/Y
// and millimetres of recess in Z. The pane faces out along lab +Z.
const mount=habitatSpace+`
uniform float since;
vec3 surface(vec2 uv,float depth){
 float q=uv.x-178.;
 float h=1.43-(uv.y-414.-.20*q)*(.00230+.0000034*q);
 return labPoint(vec3(.00355*q,h,.038-depth));
}
`
const inputs=`
in vec3 world, corners;
in vec2 uv;
flat in int part;
flat in float recess;
`
const vertex=mount+`
layout(location=0) in vec4 point;
`+inputs.replaceAll('in ','out ')+`
void main(){
 part=int(point.w);
 uv=point.xy*.0625;
 recess=point.z;
 corners=vec3(0.);
 corners[gl_VertexID%3]=1.;
 world=surface(uv,point.z*.001);
 if(part>=9&&part<=12){
   float mountY=.97-(uv.y-648.)*.00064;
   world=labPoint(vec3((uv.x-178.)*.00355,mountY,.038-point.z*.001));
 }
 gl_Position=project(world);
 // Swap only the intact and pierced panes and their edge faces on contact.
 if(((part==1||part==6)&&since>=0.)||((part==2||part==5)&&since<0.))gl_Position=vec4(2.,2.,2.,1.);
}
`
const fragment=inputs+weathering+`
uniform float since;
out vec4 pixel;

// Crazing radiates from the actual hole. The tiny branches narrow with
// distance from the impact, with pixel coverage maintained on a wide lens.
float cracks(vec2 offset,float radius,float width){
 float theta=atan(offset.y,offset.x);
 float sector=theta*3.8197186+.14*sin(theta*9.);
 float ray=floor(sector+.5);
 float seed=hash(vec3(mod(ray,24.),8.,5.));
 float chip=grain(vec3(offset*.23,8.))-.5;
 float fork=grain(vec3(offset*.064,3.))-.5;
 float spoke=abs((sector-ray+.38*(seed-.5)+.27*fork)*radius*.2618+.9*chip);
 float arc=abs(fract((radius+fork*13.+chip*5.+7.*seed)*.068)*14.70588-7.35);
 float d=min(spoke,mix(arc,18.,smoothstep(-.12,.19,fork)));
 float fall=1.-smoothstep(35.+20.*seed,68.+63.*seed,radius);
 return (1.-smoothstep(.09,.23+width,d))*fall*min(1.,.72/width);
}

vec3 glazing(vec3 reflection,float fresnel,float streak,float grit){
 // A smoke-filled horizon reflected in bronze glass. Work in world
 // directions so it moves with the eye while grime stays on the pane.
 float cloud=grain(reflection*vec3(6.,9.,7.));
 float ash=grain(reflection*vec3(16.,24.,15.)+cloud);
 float clinker=grain(reflection*vec3(59.,39.,71.));
 float h=reflection.y+.058+.13*(cloud-.5)+.024*(ash-.5)+.018*(clinker-.5);
 float sky=1.-smoothstep(-.12,.04,h);
 float haze=exp(-6.*abs(h));
 float vein=exp(-118.*abs(h-.146-.063*ash));
 vec3 reflected=vec3(.061,.057,.076)+sky*vec3(.14,.104,.094)*cloud;
 reflected+=vec3(.89,.435,.189)*haze*(.2+.72*ash);
 reflected+=vec3(1.5,.51,.125)*vein*(.18+ash)*(.44+.54*energy);
 float ridge=smoothstep(.074,.103,h+.15*(ash-.5)+.07*(clinker-.5));
 reflected*=1.-.47*ridge;
 reflected+=vec3(.22,.114,.047)*ash*clinker;
 vec3 color=vec3(.094,.058,.034)+reflected*(.68+.65*fresnel);
 color+=vec3(.19,.132,.077)*fresnel;
 float edge=min(uv.x-133.,237.-uv.x);
 color*=.54+.46*smoothstep(0.,9.,edge);
 float scratches=grain(vec3(uv*vec2(1.48,.041),.43));
 float dust=smoothstep(.53,.89,.55*scratches+.45*streak);
 color+=vec3(.135,.077,.052)*(.42*grit+.24*streak+.65*dust);
 color+=vec3(.21,.108,.041)*exp(-abs(edge-1.2)*1.7);
 return color;
}

void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 eye=normalize(-cameraPoint(world));
 if(dot(turnCamera(n),eye)<0.)n=-n;
 vec3 v=vec3(dot(eye,turnCamera(vec3(1,0,0))),dot(eye,turnCamera(vec3(0,1,0))),dot(eye,turnCamera(vec3(0,0,1))));
 vec3 r=reflect(-v,n);
 float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
 float sun=max(0.,dot(n,normalize(vec3(.79,-.56,.18))));
 float sky=max(0.,dot(n,normalize(vec3(-.22,-.71,-.54))));
 float shine=pow(max(0.,dot(r,normalize(vec3(.69,-.37,-.56)))),36.);
 float edge=min(min(corners.x,corners.y),corners.z);
 float line=1.-smoothstep(0.,max(fwidth(edge)*.84,.0001),edge);
 float footprint=max(.01,length(fwidth(uv)));
 vec2 offset=(uv-vec2(178.,414.))*vec2(1.,.60);
 float radius=length(offset);
 float glow=exp(-radius*radius/7800.)*exp(-.42*abs(since+.5))*(.32+energy);
 vec3 flash=glow*vec3(.96,.325,.079);
 int mode=view();
 if(mode==4){
   pixel=vec4(mix(vec3(.03,.044,.055),vec3(.49,.83,.89),line),1.);
   return;
 }
 if(mode==1){
   float ao=part==4?.27:part==3?.74:part==7?.77:part==1||part==2?.86:1.;
   pixel=vec4((vec3(.39,.37,.345)*(.52+.79*sun+.25*sky)+vec3(.045))*ao,1.);
   return;
 }
 vec3 p=vec3(uv,recess);
 float stain=grain(p*vec3(.13,.017,.05));
 float pits=grain(p*.57);
 float grit=(hash(floor(p*2.7))-.5)*(1.-smoothstep(.14,1.3,footprint));
 vec3 rgb;
 float fracture=0.;
 if(part==1||part==2){
   rgb=glazing(r,grazing,stain,grit);
   if(part==2){
     fracture=cracks(offset,radius,max(.36,footprint*.56));
     float bloom=1.-smoothstep(32.,75.,radius+12.*stain);
     rgb+=vec3(.69,.58,.48)*(1.31*fracture+.32*bloom*pits);
   }
 }else if(part==4){
   float ribs=smoothstep(.74,.9,cos(.163*uv.y));
   rgb=vec3(.041,.033,.034)*(.5+.68*stain+.39*ribs);
 }else if(part==5){
   // Broken cross-section of the seven-millimetre pane.
   rgb=vec3(.85,.73,.63)*(.25+.47*sun+.3*pits+.25*grazing);
 }else{
   vec3 base=vec3(.123,.128,.149);
   if(part==0){
     base=vec3(.39,.365,.34);
     if(recess==24.)base=vec3(.074,.065,.073);
     if(recess==8.||recess==26.||recess<0.)base=vec3(.67,.49,.31);
     if(recess==4.||recess==54.||recess>68.)base=vec3(.135,.156,.198);
     if(recess==2.||recess==10.)base=vec3(.55,.54,.53);
     if(recess==-4.){
       float dy=min(min(abs(uv.y-206.),abs(uv.y-295.)),min(abs(uv.y-414.),abs(uv.y-607.)));
       if(length(vec2(uv.x-125.,dy))<2.9)base*=.17;
     }
   }
   if(part==8||part==11)base=vec3(.52,.51,.49);
   if(part==10)base=vec3(.47,.263,.139);
   if(part==12||part==13)base=vec3(.096,.074,.061);
   float brushing=sin(uv.x*2.1+1.8*stain)*(1.-smoothstep(.38,1.7,footprint));
   float scuff=smoothstep(.65,.88,.56*pits+.44*stain);
   base=mix(base,vec3(.188,.089,.041),scuff*.77);
   base*=.81+.28*stain+.22*grit+.075*brushing;
   vec3 light=vec3(.38,.32,.32)+vec3(.73,.49,.31)*sun+vec3(.21,.25,.34)*sky;
   light+=vec3(.34,.113,.036)*(.41+.78*energy)*max(0.,n.x+.75*n.y);
   rgb=base*light+vec3(.82,.568,.36)*(.56*shine+.18*grazing);
   if(part==0){
     // Machined highlights and a recessed copper retaining strip.
     float x=uv.x;
     float seam=min(abs(x-60.),abs(x-86.));
     float trim=min(abs(x-119.),abs(x-256.));
     float ridge=min(abs(x-31.),abs(x-81.));
     float run=smoothstep(101.,139.,uv.y)*(1.-smoothstep(640.,678.,uv.y));
     float lip=step(abs(recess-8.),.01);
     rgb*=1.-.52*run*exp(-seam*.35)-.31*lip*exp(-trim*.29);
     rgb+=vec3(.47,.285,.171)*(run*exp(-ridge*.43)+lip*exp(-abs(trim-2.5)*.71));
     rgb+=vec3(.35,.251,.193)*run*exp(-abs(seam-2.8)*.83);
     if(recess==24.)rgb+=vec3(.11,.052,.022)*exp(-abs(x-130.)*.85);
   }
   if(part==3||part==12)rgb*=vec3(.45,.54,.64);
 }
 if(part!=1&&part!=2&&part!=5)rgb*=vec3(.73,.77,.84);
 if(mode==2)rgb*=part==2||part==5?.84:.085;
 rgb+=flash*(part==4?.008:mode==2?1.:.21+.45*fracture);
 pixel=vec4(rgb,1.);
}
`

// A fixed seed makes the debris fully scrubbable. Each glass chip is a
// spinning tetrahedron emitted from the torn circumference, in metres.
const chipVertex=mount+`
out float brightness, alpha, grit;
out vec3 bary;
float hash(float n){return fract(sin(n*12.781)*4347.568);}
void main(){
 float id=float(gl_InstanceID)+1.;
 float a=6.283185*hash(id);
 float r=hash(id+19.),e=hash(id+38.),spin=hash(id+400.);
 bool dust=id>146.;
 grit=dust?1.:0.;
 float t=(since+.65)/24.-.115*pow(hash(id+46.),2.);
 // The near cone peels off the front of the glass as the clast rebounds.
 bool veil=mod(id,4.)==0.;
 float life=.80+.68*spin;
 vec2 dir=vec2(cos(a),sin(a));
 vec2 impact=vec2(178.,414.)+vec2(34.,96.)*dir*(.55+.49*r);
 vec3 start=surface(impact,.033);
 if(veil){
   // At the sampled exposure some shards have already overtaken the rock.
   start=surface(vec2(178.,436.)+dir*vec2(56.,81.)*(.45+.75*r),.029);
   start+=vec3(.951,0.,-.31)*(.021+.044*e);
 }
 float size=dust?.0025+.0058*r:.008+.021*r*r;
 float kick=(dust?1.:.73)*(.58+.66*e)*(.78+.32*energy);
 vec3 velocity=vec3(.31+.57*hash(id+99.)+.19*dir.x,.79*dir.y-.08,(r-.74)*.99)*kick;
 // Pulverized glass dragged down the pane travels more slowly in X.
 if(id>1800.)velocity*=vec3(.57,.67,1.);
 if(veil)velocity=vec3(.49+dir.x*.63,dir.y*.67,-.36-.58*r)*kick;
 float drag=dust?.56:.16;
 float flight=(1.-exp(-drag*t))/drag;
 vec3 center=start+flight*velocity+vec3(.09*(wind-.5),.73,0.)*t*t;
 if(id>1800.)center.y+=.18*t;
 // A narrow curtain of fast, downward fragments shears away from the sill.
 bool fall=dust&&id>2120.&&!veil;
 if(fall){
   float age=max(t,0.);
   velocity=vec3(.13+.53*e+.16*dir.x,.26+.61*r,-.16-.26*spin);
   center=surface(vec2(180.+dir.x*38.,481.+dir.y*43.),.008)
     +flight*velocity+vec3(.18*(wind-.5),.41,0.)*age*age;
   size*=1.18;
 }
 if(veil)life*=.59;
 int v=int[12](0,1,2,2,1,3,3,0,2,3,1,0)[gl_VertexID];
 vec3 local=vec3[4](vec3(-1.,-.28,.0),vec3(.3,.87,-.1),vec3(.6,-.52,.08),vec3(.26,.03,.38))[v];
 float w=a+t*(spin-.5)*17.;
 local.xy=mat2(cos(w),sin(w),-sin(w),cos(w))*local.xy;
 w=1.1*a+t*(e-.5)*13.;
 local.yz=mat2(cos(w),sin(w),-sin(w),cos(w))*local.yz;
 if(dust){
   vec3 motion=normalize(velocity+vec3(.0,t*1.46,.0));
   local+=motion*dot(local,motion)*1.9;
 }
 brightness=.46+.51*pow(abs(cos(w+float(gl_VertexID/3))),3.);
 alpha=(dust?.20:.43)*(.55+.45*e)*(1.-smoothstep(.61*life,life,t));
 alpha*=1.14;
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 gl_Position=t<0.||t>life?vec4(2.,2.,2.,1.):project(center+local*size);
}
`
const chipFragment=`
in float brightness, alpha, grit;
in vec3 bary;
out vec4 pixel;
void main(){
 int mode=view();
 vec3 c=vec3(1.,.79,.65)*brightness;
 if(mode==1)c=vec3(brightness);
 if(mode==4)c=mix(vec3(.49,.83,.89),vec3(.03,.044,.055),smoothstep(0.,.15,min(min(bary.x,bary.y),bary.z)));
 float cover=smoothstep(0.,.19,min(min(bary.x,bary.y),bary.z));
 pixel=vec4(c,alpha*mix(.32+.68*cover,cover,grit));
}
`
export async function createHatch(api,meshes){
 const {gl,program,bind}=api
 const habitatReady=createHabitat(api,meshes)
 const casing=program(vertex,fragment), debris=program(chipVertex,chipFragment)
 const hatchReady=fetch(new URL('./hatch.bin?v=1',import.meta.url)).then(r=>{
     if(!r.ok)throw Error('Ashfall hatch mesh failed to load')
     return r.arrayBuffer()
   }).then(async buffer=>({buffer,mesh:await meshes.request('hatch',buffer)}))
 const [geometry,habitat]=await Promise.all([hatchReady,habitatReady])
 const vao=gl.createVertexArray()
 const array=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
 const previous=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 const drawMesh=meshes.upload(geometry.mesh,()=>geometry.buffer,2)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,4,gl.SHORT,false,0,0)
 gl.bindVertexArray(array)
 gl.bindBuffer(gl.ARRAY_BUFFER,previous)
 const casingAge=gl.getUniformLocation(casing,'since')
 const debrisAge=gl.getUniformLocation(debris,'since')
 function draw(s,deferSpray=false){
   const age=s.tapAge<4.3?24*s.tapAge-70:s.frame-181
   const old=gl.getParameter(gl.CURRENT_PROGRAM), oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
   habitat(s)
   bind(casing,s)
   gl.uniform1f(casingAge,age)
   gl.bindVertexArray(vao)
   drawMesh()
   gl.bindVertexArray(oldVAO)
   gl.useProgram(old)
   if(!deferSpray)spray()
   function spray(){
     if(age<0||age>=39)return
     const before=gl.getParameter(gl.CURRENT_PROGRAM),vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
     const opaque=!gl.isEnabled(gl.BLEND),write=gl.getParameter(gl.DEPTH_WRITEMASK)
     const prev=[gl.BLEND_SRC_RGB,gl.BLEND_DST_RGB,gl.BLEND_SRC_ALPHA,gl.BLEND_DST_ALPHA].map(k=>gl.getParameter(k))
     bind(debris,s)
     gl.uniform1f(debrisAge,age)
     gl.bindVertexArray(null)
     gl.depthMask(false)
     gl.enable(gl.BLEND)
     gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
     gl.drawArraysInstanced(gl.TRIANGLES,0,12,3700)
     gl.blendFuncSeparate(...prev)
     if(opaque)gl.disable(gl.BLEND)
     gl.depthMask(write)
     gl.bindVertexArray(vao)
     gl.useProgram(before)
   }
   draw.spray=spray
 }
 draw.spray=()=>{}
 return draw
}
