import {rainSurface} from './redline-rain.js?v=4'
import {redlineMotion,redlineRig,redlineDynamics} from './redline-motion.js?v=17'
import {contactMark,shoulderScale,treadWidth,patchDepth,stampGLSL} from './principles/redline.mjs?v=191950291448990'

// One texel covers 13.7 mm. The full swept paths, including both tire
// shoulders, fit inside this square with an untouched border.
const sweepUV=`
vec2 sweepUV(vec2 bed){return (bed+vec2(7.,5.))/14.;}
`
export const sweepGLSL=sweepUV+`
uniform highp sampler2D tireSweep;
vec2 tireField(vec2 bed){return textureLod(tireSweep,sweepUV(bed),0.).rg;}
float cleared(vec2 bed){return tireField(bed).r;}
`

// A 240 Hz footprint moves at most 41 mm between samples in the fastest
// part of the spin. Rotate the front tires by their own steering angles.
// This also covers sideways scrub when travel and heading disagree.
const hz=240,seconds=15,side=1024
function contacts(){
 const marks=new Float32Array((seconds*hz+1)*4*6)
 for(let tick=0;tick<=seconds*hz;tick++){
   const pose=redlineMotion(tick/hz)
   const {tires}=redlineDynamics(tick/hz)
   for(let j=0;j<4;j++)marks.set(contactMark(pose,tires[j],j,redlineRig),(tick*4+j)*6)
 }
 return marks
}

const treadVertex=`#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec4 hub;
layout(location=2) in vec2 state;
out vec2 patchUV;
flat out vec2 contactState;
`+sweepUV+`
void main(){
 float width=gl_InstanceID%4<2?${treadWidth[0]}:${treadWidth[1]};
 patchUV=corner*vec2(${shoulderScale.join(',')});
 vec2 p=hub.xy+mat2(hub.zw,vec2(-hub.w,hub.z))*(patchUV*vec2(width,${patchDepth}));
 contactState=state;
 gl_Position=vec4(sweepUV(p)*2.-1.,0.,1.);
}`
const treadFragment=`#version 300 es
precision highp float;
in vec2 patchUV;
flat in vec2 contactState;
out vec4 pixel;
${stampGLSL}
void main(){
 pixel=vec4(wetStamp(patchUV,contactState),0.,1.);
}`

// Cache the union of all footprints through the requested instant. MAX
// makes repeat visits idempotent. Rebuild the prefix on a backward seek
// or loop, so a direct jump and continuous playback give the same ground.
export function createTireSweep(gl,batch){
 const {p}=batch.add(treadVertex,treadFragment)
 const map=gl.createTexture(),target=gl.createFramebuffer()
 const vao=gl.createVertexArray(),stamps=gl.createBuffer()
 let through=-1
 function prepare(){
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW)
   gl.enableVertexAttribArray(0)
   gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
   gl.bindBuffer(gl.ARRAY_BUFFER,stamps)
   gl.bufferData(gl.ARRAY_BUFFER,contacts(),gl.STATIC_DRAW)
   for(const index of [1,2]){
     gl.enableVertexAttribArray(index)
     gl.vertexAttribDivisor(index,1)
   }
   gl.bindVertexArray(null)
   gl.bindBuffer(gl.ARRAY_BUFFER,null)
   gl.activeTexture(gl.TEXTURE8)
   gl.bindTexture(gl.TEXTURE_2D,map)
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RG8,side,side)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
     gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
   gl.bindFramebuffer(gl.FRAMEBUFFER,target)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   gl.activeTexture(gl.TEXTURE0)
 }
 function update(time){
   const tick=Math.floor(Math.max(0,Math.min(seconds,time))*hz)
   if(tick===through)return
   gl.bindFramebuffer(gl.FRAMEBUFFER,target)
   gl.disable(gl.SCISSOR_TEST)
   gl.disable(gl.CULL_FACE)
   gl.disable(gl.DEPTH_TEST)
   gl.viewport(0,0,side,side)
   if(tick<through||through<0){
     gl.clearBufferfv(gl.COLOR,0,[0,0,0,0])
     through=-1
   }
   gl.useProgram(p)
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,stamps)
   const offset=(through+1)*4*24
   gl.vertexAttribPointer(1,4,gl.FLOAT,false,24,offset)
   gl.vertexAttribPointer(2,2,gl.FLOAT,false,24,offset+16)
   gl.enable(gl.BLEND)
   gl.blendEquation(gl.MAX)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,(tick-through)*4)
   gl.blendEquation(gl.FUNC_ADD)
   gl.disable(gl.BLEND)
   gl.bindVertexArray(null)
   gl.bindBuffer(gl.ARRAY_BUFFER,null)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   through=tick
 }
 function bind(u){
   gl.activeTexture(gl.TEXTURE8)
   gl.bindTexture(gl.TEXTURE_2D,map)
   gl.uniform1i(u.tireSweep,8)
   gl.activeTexture(gl.TEXTURE1)
 }
 return {prepare,update,bind}
}

// The stain and the raised clay sample the same two runoff channels.
// x = bank noise, y = wash strength, z = old tire drag, w = distance to rut.
export const runoffGLSL=sweepGLSL+`
vec4 runoff(vec2 bed){
 float bank=n(vec3(bed*vec2(.58,1.7),42.));
 float stream=bed.y-2.85-.19*bed.x-.56*sin(.86*bed.x)-.76*(bank-.5);
 float fan=smoothstep(-7.,1.,bed.x)*(1.-smoothstep(8.,14.,bed.x));
 float wash=fan*exp(-sq(stream/(.93+1.43*fan)));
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

// Long shallow seams follow the runoff and the two old tire channels.
// Their ends taper into the wet film. Each row has a ragged offset crest.
function deposits(){
 let seed=43519
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const data=[]
 for(let i=0;i<2460;i++){
   let x,z,angle
   if(i<1680){
     x=-3.8+rand()**1.28*14.6
     z=2.85+.19*x+.56*Math.sin(.86*x)+3.8*(rand()-rand())
     angle=Math.atan(.19+.48*Math.cos(.86*x))
   }else if(i<2140){
     z=rand()*7-2.7
     x=1.88+.34*z+.44*Math.sin(1.8*z)+1.7*(rand()-rand())
     angle=Math.atan2(1,.34+.79*Math.cos(1.8*z))
   }else{
     z=rand()*8-2
     x=(rand()<.5?-1:1)*.92-.06*z+(rand()<.5?-1:1)*(.18+.14*rand())
     angle=1.63
   }
   angle+=(rand()-.5)*.56
   const length=.026+.114*rand()**2
   const width=Math.min(.43*length,.009+.025*rand())
   const height=Math.min(.007,width*(.12+.195*rand()))
   data.push(x,z,length,width,Math.cos(angle),Math.sin(angle),height,rand())
 }
 return new Float32Array(data)
}

function topology(){
 const ids=[]
 for(let row=0;row<6;row++)for(let j=0;j<2;j++){
   const a=row*3+j
   ids.push(a,a+1,a+3,a+3,a+1,a+4)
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
   float row=float(id/3),across=float(id%3)-1.;
   float seed=shape.w*180000.+row*5.;
   float along=(row-3.)/3.;
   float taper=1.-along*along;
   float width=(.31+.86*hash(seed))*(.12+.88*taper);
   float bend=.84*(hash(seed+1.)-.5);
   vec2 point=vec2(along+.095*across*(hash(seed+2.)-.5),bend+width*across);
   vec2 xz=bed.xy+axes*(point*bed.zw);
   float remaining=1.-cleared(xz);
   float h=shape.z*load*remaining;
   crown=taper*(1.-abs(across))*(.41+.83*hash(seed+3.));
   world=vec3(xz.x,h*crown,xz.y);
   vec2 slope=axes*vec2(.035*along,across*h/bed.w);
   normal=vec3(slope.x,1.,slope.y);
   edge=vec3(0.);
   edge[gl_VertexID%3]=1.;
 }
 gl_Position=project(world);
}
`

const fragment=rainSurface+runoffGLSL+`
uniform bool shadow;
in vec3 world,normal,edge;
in vec2 footprint;
in float crown;
out vec4 pixel;
void main(){
 vec3 eyeRay=camera()-world;
 float wipe=cleared(world.xz);
 float distanceFade=1.-smoothstep(12.,21.,length(eyeRay));
 if(shadow){
   if(wipe>.98)discard;
   pixel=vec4(0.,0.,0.,.17*(1.-wipe)*crown*distanceFade*(1.-smoothstep(.05,.53,dot(footprint,footprint))));
   return;
 }
 vec3 V=normalize(eyeRay);
 vec3 face=normalize(cross(dFdx(world),dFdy(world)));
 float pixelSize=length(fwidth(world));
 if(wipe>.98)discard;
 vec3 N=normalize(mix(normalize(normal),face,.41));
 float ao=.62+.38*smoothstep(0.,.75,crown);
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
 float detail=1.-smoothstep(.002,.012,pixelSize);
 float visible=1.-smoothstep(.008,.032,pixelSize);
 vec3 q=world*vec3(203.,266.,211.);
 float grit=n(q)-.5;
 float coarse=n(q.zxy*.36+4.)-.5;
 float sand=n(q.yzx*2.68)-.5;
 float fleck=visible*.69*grit+.44*coarse+detail*.8*sand;
 vec2 slope=visible*vec2(grit,n(q.zxy+11.)-.5)+detail*.75*vec2(sand,n(q*2.45)-.5);
 // The same impact clock and position deform the raised film and road.
 vec3 wave=rainWave(world,length(eyeRay));
 slope+=.44*wave.xy;
 N=normalize(N+vec3(slope.x,0.,slope.y)*.71);
 vec3 clay=siltColor(siltGrain(world.xz))*clamp(.84+1.48*fleck,.13,1.55);
 vec3 R=reflect(-V,N);
 float wet=sat(amount*(1.19-.44*crown+.28*coarse)+wave.z);
 float rough=clamp(.56-.19*wet+.28*coarse+.13*grit,.23,.78);
 clay*=1.-.21*wet;
 vec3 f=envBRDF(vec3(.026),rough,sat(dot(N,V)));
 vec3 c=clay*(.041+.19*sat(dot(N,normalize(vec3(.42,.87,.38))))+.19*skyIrradiance(N));
 c+=f*(.65*skyRadiance(R,rough)+panels(world,R))*(.37+.69*wet);
 c+=serviceLight(clay,vec3(.025),rough,N,V,normalize(vec3(-.48,.54,-.8)))*vec3(.43,.39,.34);
 c+=vec3(.68,.81,1.)*lamp*inBeam(world)*clay;
 // Thin water gathered around the base catches the red service rail.
 float glaze=(1.-smoothstep(.03,.49,crown))*smoothstep(.57,.92,N.y);
 c+=vec3(.045,.002,.004)*glaze*amount*max(0.,-R.z);
 c*=ao*(.018+.982*light)*clamp(.91+1.05*fleck,.26,1.34);
 if(pass==2)c*=.106;
 pixel=vec4(film(c),(.2+.65*smoothstep(0.,.58,crown))*(1.-wipe));
}
`

export function mudLayer(gl,motion,fixtures){
 const triangles=topology()
 let vao,count
 function prepare(){
   const data=deposits()
   count=data.length/8
   vao=gl.createVertexArray()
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
 }
 function draw(gl,small,pass,u){
   if(pass>=5)return
   gl.disable(gl.DEPTH_TEST)
   gl.enable(gl.BLEND)
   gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA)
   gl.uniform1i(u.shadow,1)
   gl.bindVertexArray(vao)
   gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count)
   gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
   gl.enable(gl.DEPTH_TEST)
   gl.depthFunc(gl.LESS)
   gl.depthMask(true)
   gl.uniform1i(u.shadow,0)
   if(pass===4){
     gl.enableVertexAttribArray(2)
     gl.drawArraysInstanced(gl.TRIANGLES,0,triangles.length,count)
     gl.disableVertexAttribArray(2)
   }else gl.drawElementsInstanced(gl.TRIANGLES,triangles.length,gl.UNSIGNED_BYTE,0,count)
   gl.disable(gl.BLEND)
   gl.bindVertexArray(null)
 }
 return {vertex:motion+vertex,fragment:motion+fixtures+fragment,prepare,draw}
}
