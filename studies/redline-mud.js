import {rainField} from './redline-rain.js?v=4'

// The stain and the raised clay sample the same two runoff channels.
// x = bank noise, y = wash strength, z = old tire drag, w = distance to rut.
export const runoffGLSL=`
vec4 runoff(vec2 bed){
 float bank=n(vec3(bed*vec2(.58,1.7),42.));
 float stream=bed.y-2.85-.19*bed.x-.56*sin(.86*bed.x)-.76*(bank-.5);
 float fan=smoothstep(-5.,2.,bed.x)*(1.-smoothstep(8.,14.,bed.x));
 float wash=fan*exp(-sq(stream/(.72+1.35*fan)));
 float branch=bed.x-1.88-.34*bed.y-.44*sin(1.8*bed.y)-.9*(bank-.5);
 wash=max(wash,.82*exp(-sq(branch/.95)-sq((bed.y-.72)/3.45)));
 float track=abs(abs(bed.x+.06*bed.y)-.92);
 float drag=exp(-sq(track*4.2))*smoothstep(-4.,2.,bed.y)*(1.-smoothstep(3.,8.,bed.y));
 return vec4(bank,wash,drag,track);
}
// The waterline can shimmer at the edge. The compressed earth below
// follows the same grooves with zero ripple and no view-dependent fade.
float driftGrooves(vec2 bed,float ripple){
 vec2 r=bed-vec2(-2.36,2.95);
 float d=length(vec2(dot(r,vec2(.736,-.736)),dot(r,vec2(.674,.674))))+ripple;
 float a=abs(fract((d-3.35)/.47+.5)-.5)*.47;
 float b=abs(fract((d-4.72)/.47+.5)-.5)*.47;
 float inner=(1.-smoothstep(.061,.124,a))*smoothstep(2.92,3.36,d)*(1.-smoothstep(4.85,5.,d));
 float outer=(1.-smoothstep(.087,.17,b))*smoothstep(4.84,5.06,d)*(1.-smoothstep(5.69,5.99,d));
 return max(inner,.51*outer);
}
float siltGrain(vec2 p){
 vec3 q=vec3(dot(p,vec2(3.7,2.2)),dot(p,vec2(-2.7,4.1)),47.+dot(p,vec2(1.5,-2.8)));
 return .65*n(q)+.35*n(q.zxy*2.68);
}
vec3 siltColor(float grain){
 return mix(vec3(.088,.057,.034),vec3(.29,.207,.135),grain);
}
`

// Scatter in metres along the two channels and both edges of each rut.
// The main lobes break up into smaller crumbs along the torn edges.
function deposits(){
 let seed=43519
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const banks=[],crumbs=[]
 for(let i=0;i<2230;i++){
   const rut=i>=2020,branch=i>=1560
   let x,z
   if(rut){
     z=rand()*8-2
     x=(rand()<.5?-1:1)*.92-.06*z+(rand()<.5?-1:1)*(.18+.14*rand())
   }else if(branch){
     z=rand()*7-2.7
     x=1.88+.34*z+1.7*(rand()-rand())
   }else{
     x=-1.9+rand()**1.42*13.6
     z=2.85+.19*x+3.2*(rand()-rand())
   }
   const angle=(branch ? 1.67 : .21)+(rand()-.5)*(rut ? .4 : 2.4)
   const dx=Math.cos(angle),dz=Math.sin(angle)
   const size=(rut ? .055 : .015)+.111*rand()**2
   const width=size*(.18+.47*rand())
   const height=Math.min(.033,width*(.28+.51*rand()))*(rut ? .68 : 1)
   for(let j=0;j<5;j++){
     const scale=j===0 ? 1 : j===1 ? .5+.41*rand() : .14+.33*rand()
     const r=j===0?0:(2.5-1.52*scale)*Math.sqrt(rand()),a=rand()*2*Math.PI
     const u=r*size*Math.cos(a),v=r*width*Math.sin(a)
     const rot=angle+(rand()-.5)*(1-scale)*3
     const data=width*scale<.015 ? crumbs : banks
     data.push(x+dx*u-dz*v,z+dz*u+dx*v,size*scale,width*scale,
               Math.cos(rot),Math.sin(rot),height*scale,rand())
   }
 }
 return [banks,crumbs].map(data=>new Float32Array(data))
}

// Three offset octagons from the pavement to the crown, then a centre fan.
// Narrow crumbs use only the perimeter and centre of the same profile.
function topology(crumb){
 const ids=[]
 for(let k=0;k<8;k++){
   const next=(k+1)%8
   if(crumb){ids.push(k,next,24);continue}
   for(let j=0;j<16;j+=8)ids.push(j+k,j+next,j+k+8,j+k+8,j+next,j+next+8)
   ids.push(16+k,16+next,24)
 }
 return new Uint8Array(ids)
}

const vertex=runoffGLSL+`
layout(location=0) in vec4 bed;
layout(location=1) in vec4 shape;
layout(location=2) in float corner;
uniform bool shadow;
out vec3 world,normal,edge;
out vec2 footprint;
out float crown;
void main(){
 vec4 flow=runoff(bed.xy);
 float load=smoothstep(.31,.9,flow.y+.93*flow.z+.33*(flow.x-.5));
 load*=1.-.94*(1.-smoothstep(.096,.219,flow.w))*smoothstep(.08,.35,flow.z);
 load*=1.-.82*driftGrooves(bed.xy,0.);
 if(load<.07){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 axis=shape.xy;
 mat2 axes=mat2(axis,vec2(-axis.y,axis.x));
 if(shadow){
   footprint=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
   vec2 p=bed.xy+axes*(bed.zw*footprint*1.97);
   world=vec3(p.x,0.,p.y);
   crown=load;
 }else{
   int id=pass==4?int(corner):gl_VertexID;
   int ring=id/8;
   float seed=shape.w*180000.;
   float key=seed+float(id%8)*11.;
   float theta=(float(id%8)+.28*float(ring)+.45*(hash(key)-.5))*TAU/8.;
   vec2 unit=vec2(cos(theta),sin(theta));
   float radius=(.67+.63*hash(key+2.))*vec4(1.21,.72,.39,0.)[ring];
   vec2 point=unit*radius+float(ring)*.12*(vec2(hash(seed+97.),hash(seed+98.))-.5);
   vec2 xz=bed.xy+axes*(point*bed.zw);
   float grain=n(vec3(xz*62.,11.));
   crown=vec4(0.,.45,.81,.93)[ring]*(.17+.77*grain+.69*hash(key+float(ring)+4.));
   float h=shape.z*load;
   world=vec3(xz.x,h*crown,xz.y);
   vec2 slope=axes*(point*h/bed.zw*vec4(3.8,2.15,1.37,.4)[ring]);
   normal=vec3(slope.x,1.,slope.y);
   edge=vec3(0.);
   edge[gl_VertexID%3]=1.;
 }
 gl_Position=project(world);
}
`

const fragment=rainField+runoffGLSL+`
uniform bool shadow;
in vec3 world,normal,edge;
in vec2 footprint;
in float crown;
out vec4 pixel;
void main(){
 vec3 eyeRay=camera()-world;
 float distanceFade=1.-smoothstep(12.,21.,length(eyeRay));
 if(shadow){
   pixel=vec4(0.,0.,0.,.54*crown*distanceFade*(1.-smoothstep(.05,.53,dot(footprint,footprint))));
   return;
 }
 vec3 V=normalize(eyeRay);
 vec3 face=normalize(cross(dFdx(world),dFdy(world)));
 vec3 N=normalize(mix(normalize(normal),face,.41));
 float ao=.37+.63*smoothstep(0.,.75,crown);
 float key=sat(dot(N,normalize(vec3(.42,.87,.38))));
 if(pass==4){
   vec3 e=smoothstep(vec3(0.),max(vec3(.0001),fwidth(edge))*.46,edge);
   pixel=vec4(film(mix(vec3(.046,.22,.28),vec3(.008,.016,.026),min(e.x,min(e.y,e.z)))),1.);
   return;
 }
 if(before()){
   pixel=vec4(film(vec3(.19,.205,.22)*(.21+.79*key)*ao),1.);
   return;
 }
 vec3 local=worldToAxle(world);
 vec2 gap=abs(local.xz-vec2(0.,.13))-vec2(.86,2.13);
 float clearance=length(max(gap,vec2(0.)))+min(max(gap.x,gap.y),0.);
 float light=smoothstep(.06,.73,clearance);
 float pixelSize=length(fwidth(world));
 float detail=1.-smoothstep(.002,.012,pixelSize);
 float visible=1.-smoothstep(.008,.032,pixelSize);
 vec3 q=world*vec3(203.,266.,211.);
 float grit=n(q)-.5;
 float coarse=n(q.zxy*.36+4.)-.5;
 float sand=n(q.yzx*2.68)-.5;
 float fleck=visible*.69*grit+.44*coarse+detail*.8*sand;
 vec2 slope=visible*vec2(grit,n(q.zxy+11.)-.5)+detail*.75*vec2(sand,n(q*2.45)-.5);
 N=normalize(N+vec3(slope.x,0.,slope.y)*1.22);
 vec3 clay=siltColor(siltGrain(world.xz))*clamp(.84+1.48*fleck,.13,1.55);
 vec3 R=reflect(-V,N);
 float rough=clamp(.61-.21*amount+.38*coarse+.16*grit,.26,.78);
 vec3 f=envBRDF(vec3(.026),rough,sat(dot(N,V)));
 vec3 c=clay*(.052+.22*sat(dot(N,normalize(vec3(.42,.87,.38))))+.19*skyIrradiance(N));
 c+=f*(.58*skyRadiance(R,rough)+panels(world,R))*(.37+.69*amount);
 c+=serviceLight(clay,vec3(.025),rough,N,V,normalize(vec3(-.48,.54,-.8)))*vec3(.43,.39,.34);
 c+=vec3(.68,.81,1.)*lamp*inBeam(world)*clay;
 // Thin water gathered around the base catches the red service rail.
 float glaze=(1.-smoothstep(.03,.49,crown))*smoothstep(.57,.92,N.y);
 c+=vec3(.045,.002,.004)*glaze*amount*max(0.,-R.z);
 c*=ao*(.018+.982*light)*clamp(.91+1.05*fleck,.26,1.34);
 if(pass==2)c*=.106;
 pixel=vec4(film(c),1.);
}
`

export function mudLayer(gl,motion,fixtures){
 let groups
 function upload(data,crumb){
   const triangles=topology(crumb)
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
   for(let i=0;i<2;i++){
     gl.enableVertexAttribArray(i)
     gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16)
     gl.vertexAttribDivisor(i,1)
   }
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW)
   // Mesh needs separate barycentrics on every triangle. Use the same
   // indices as vertex data for that pass and share vertices otherwise.
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,triangles,gl.STATIC_DRAW)
   gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,false,1,0)
   gl.bindVertexArray(null)
   gl.bindBuffer(gl.ARRAY_BUFFER,null)
   return {vao,count:data.length/8,indices:triangles.length}
 }
 function prepare(){
   const [banks,crumbs]=deposits()
   groups=[upload(banks,false),upload(crumbs,true)]
 }
 function draw(gl,small,pass,u){
   if(pass>=5)return
   gl.disable(gl.DEPTH_TEST)
   gl.enable(gl.BLEND)
   gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
   gl.uniform1i(u.shadow,1)
   for(const {vao,count} of groups){
     gl.bindVertexArray(vao)
     gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
   }
   gl.disable(gl.BLEND)
   gl.enable(gl.DEPTH_TEST)
   gl.depthFunc(gl.LESS)
   gl.depthMask(true)
   gl.uniform1i(u.shadow,0)
   for(const {vao,count,indices} of groups){
     gl.bindVertexArray(vao)
     if(pass===4){
       gl.enableVertexAttribArray(2)
       gl.drawArraysInstanced(gl.TRIANGLES,0,indices,count)
       gl.disableVertexAttribArray(2)
     }else gl.drawElementsInstanced(gl.TRIANGLES,indices,gl.UNSIGNED_BYTE,0,count)
   }
   gl.bindVertexArray(null)
 }
 return {vertex:motion+vertex,fragment:motion+fixtures+fragment,prepare,draw}
}
