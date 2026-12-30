// The ground is modelled in metres around the feet. A common surface drives
// the apron, loose clinker and the footing so that their contact stays fixed.
const vertex = `
layout(location=0) in vec3 mesh;
layout(location=1) in vec4 placement;
layout(location=2) in vec4 detail;
uniform sampler3D field;
uniform int part;
out vec3 asset;
out vec3 stagePoint;
out vec3 stone;
out vec2 pad;
out float melt;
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
float channelsAt(vec2 q){
 float x=q.x;
 float z=q.y;
 float bend=rock(q*1.3,3.)*.56;
 float trunk=z-5.35-.73*x+.067*x*x+.86*sin(x*1.65)+bend;
 float branch=z-4.36+.68*x-.71*sin(x*1.8)+bend;
 float upper=z-9.6-.24*x+.78*sin(x*1.7+.7)+bend;
 float feeder=x-2.65+.44*sin(z*2.3)+bend;
 float lower=min(abs(trunk)-.14,abs(branch)+.07);
 float far=min(abs(upper),abs(feeder)+max(0.,6.-z))+max(0.,z-10.8);
 float channels=min(lower,far+.08);
 float ahead=smoothstep(1.,3.,z);
 float inland=1.-smoothstep(-1.,-.05,x);
 return mix(stream(q),channels,smoothstep(-1.,.85,x)*ahead)+inland*ahead;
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
 // Retain the measured contact surface inside five metres.
 float river=channelsAt(q);
 float nearBank=smoothstep(5.,6.8,radius);
 float basin=-.16-.11*(radius-5.);
 float gorge=1.-smoothstep(.28,1.62,river);
 y=mix(y,basin,nearBank*gorge*.72*(1.-smoothstep(9.,12.,radius)));
 y-=nearBank*.14*smoothstep(.31,.94,river)*(1.-smoothstep(.94,1.72,river));
 return y;
}
void main(){
 vec3 p=mesh;
 stone=vec3(0.);
 shade=1.;
 if(part==0){
   p.y=height(p.xz);
 }else if(part==1){
   float a=detail.x;
   vec2 axis=vec2(cos(a),sin(a));
   vec3 n=mesh;
   n.xz=mat2(axis,vec2(-axis.y,axis.x))*n.xz;
   n.y*=detail.y;
   n.x*=detail.z;
   vec3 base=vec3(placement.x,height(placement.xy),placement.y);
   float clearance=length(cameraPoint(anchored(base)));
   float scale=smoothstep(.42,1.15,clearance);
   float stride=min(length(placement.xy-boots.xy),length(placement.xy-boots.zw));
   scale*=smoothstep(.23,.43,stride);
   scale*=mix(1.,smoothstep(.24,.58,channelsAt(placement.xy)),smoothstep(4.1,5.,length(placement.xy)));
   p=base+n*placement.z*scale;
   p.y-=placement.z*.11*scale;
   shade=placement.w;
   stone=mesh;
 }else{
   p=vec3(origin.x,0.,origin.y)+vec3(right.x,0.,right.y)*mesh.x+
     vec3(forward.x,0.,forward.y)*mesh.z+vec3(0.,mesh.y,0.);
 }
 pad=lab(p.xz);
 melt=channelsAt(p.xz);
 asset=p;
 stagePoint=anchored(p);
 gl_Position=project(stagePoint);
}
`;

const fragment = `
uniform sampler3D field;
uniform int part;
in vec3 asset;
in vec3 stagePoint;
in vec3 stone;
in vec2 pad;
in float melt;
in float shade;
out vec4 pixel;
float fieldAt(vec3 p){return texture(field,p*.015625).r;}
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
float boot(vec2 r){
 float spread=dot(r,r*vec2(53.,26.));
 return .72*exp(-spread)+.27*exp(-spread*.22);
}
void main(){
 vec3 p=asset;
 vec2 q=p.xz;
 float distance=length(q);
 vec3 normal=normalize(cross(dFdx(stagePoint),dFdy(stagePoint)));
 if(normal.y>0.) normal=-normal;
 vec3 lamp=normalize(vec3(.72,-.71,.3));
 float light=max(0.,dot(normal,lamp));

 float footing=boxField(pad+vec2(1.13,1.155),vec2(1.76,1.105));
 float occlusion=.81*exp(-max(0.,footing)*4.1);
 occlusion=max(occlusion,boot(q-boots.xy)+boot(q-boots.zw));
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
   float rim=max(0.,dot(n,normalize(vec3(.91,-.29,.49))));
   float glint=pow(max(0.,dot(reflect(-lamp,n),eye)),18.);
   float shadow=smoothstep(.006,.031,h);
   float stoneTone=(.4+.86*dark+.38*detail)*(.54+.71*shadow);
   float powder=smoothstep(.55,.77,rough+grit*.18);
   vec3 stoneColor=mix(vec3(.078,.054,.046),vec3(.155,.11,.084),powder);
   c=stoneColor*stoneTone*(.41+1.12*rim+.29*light)*shade;
   c+=vec3(.39,.23,.14)*glint;
   c+=vec3(.21,.094,.044)*pow(rim,5.)*shadow;
   c*=1.-clamp(occlusion,0.,.87);
   float crack=abs(fieldAt(vec3(q*1.67,5.))-.5+.16*grit);
   float fissures=exp(-crack*55.)*smoothstep(.5,.8,chip);
   float width=.205+.11*dark+.14*grit;
   float channel=width-melt+.092*(rough-.5)+grit*.077;
   float mask=smoothstep(.04,.56,footing)*smoothstep(2.,3.2,distance);
   float band=smoothstep(-.035,.045,channel)*mask;
   float side=exp(-abs(channel)*2.45)*mask;
   float t=frame*.026*flow;
   vec2 streamUV=vec2(q.x+t*.44,melt*7.+.18*rough);
   float e=fieldAt(vec3(streamUV*vec2(2.4,1.6),2.));
   float core=fieldAt(vec3(streamUV*vec2(4.1,3.8),7.));
   float folds=exp(-abs(e-.55+grit*.19)*13.);
   float crust=smoothstep(.38,.73,core*.73+e*.27+grit*.14);
   float lip=exp(-abs(channel)*21.);
   float rope=abs(sin(melt*32.+e*2.+core*1.25));
   float hot=band*(.21+.34*folds+.24*core+.39*exp(-rope*6.))*(1.-.96*crust)+.83*lip*mask;
   hot+=fissures*.29*smoothstep(1.25,4.,distance);
   if(part==1)hot*=.13;
   hot*=.31+1.19*energy;
   c+=vec3(.56,.167,.036)*side*(.16+.71*rim+.25*shadow)*(.44+energy);
   c+=vec3(1.49,.315,.025)*hot+vec3(.41,.61,.19)*hot*hot;
   embers=hot;
 }
 float atmospheric=smoothstep(5.,22.,distance);
 c=mix(c,vec3(.34,.142,.076),atmospheric*.58);
 int mode=view();
 if(mode==1)c=vec3(.36,.325,.3)*(.42+.74*light)*(1.-occlusion*.34);
 if(mode==4){
   vec2 coords=part==2?pad*6.:q*8.;
   if(part==1) coords=stone.xz*3.;
   vec2 d=abs(fract(coords+.5)-.5)/max(fwidth(coords),vec2(.00001));
   c=vec3(.32,.284,.247)*(.13+1.28*(1.-smoothstep(.15,.65,min(d.x,d.y))));
 }
 if(mode==2)c*=min(1.,embers*1.44+.04);
 pixel=vec4(c,1.);
}
`;

function makeGroundMesh() {
 const positions=[], indices=[];
 const sectors=240, rings=116;
 for(let j=0;j<=rings;j++){
   const radius=.005+22*(j/rings)**1.74;
   for(let i=0;i<sectors;i++){
     const a=i*2*Math.PI/sectors;
     positions.push(radius*Math.cos(a),0,radius*Math.sin(a));
     if(j<rings){
       const k=j*sectors+i;
       const l=j*sectors+(i+1)%sectors;
       indices.push(k,l,k+sectors,l,l+sectors,k+sectors);
     }
   }
 }
 const center=positions.length/3;
 positions.push(0,0,0);
 for(let i=0;i<sectors;i++)indices.push(center,i,(i+1)%sectors);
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
   const maxHeight=.045+.26*Math.min(1,d/5);
   const size=.014+random()**3*maxHeight;
   data.push(x,z,size,.65+random()*.69,random()*6.28,.42+.75*random(),.79+.89*random(),0);
 }
 return new Float32Array(data);
}

export function createGround(api,noise){
 const {gl,program,bind}=api;
 const shader=program(vertex,fragment);
 let uniforms
 api.afterLinks(()=>{
   uniforms=Object.fromEntries(['part','field'].map(k=>[k,gl.getUniformLocation(shader,k)]));
 })
 function mesh(data,instances){
   const vao=gl.createVertexArray();
   gl.bindVertexArray(vao);
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data.positions),gl.STATIC_DRAW);
   gl.enableVertexAttribArray(0);
   gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(data.indices),gl.STATIC_DRAW);
   if(instances){
     gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
     gl.bufferData(gl.ARRAY_BUFFER,instances,gl.STATIC_DRAW);
     for(let j=1;j<=2;j++){
       gl.enableVertexAttribArray(j);
       gl.vertexAttribPointer(j,4,gl.FLOAT,false,32,(j-1)*16);
       gl.vertexAttribDivisor(j,1);
     }
   }
   gl.bindVertexArray(null);
   return {vao,count:data.indices.length,instances:instances?instances.length/8:1};
 }
 const meshes=[mesh(makeGroundMesh()),mesh(clinkerMesh(),stones()),mesh(footings())];
 return s=>{
   bind(shader,s);
   gl.activeTexture(gl.TEXTURE2);
   gl.bindTexture(gl.TEXTURE_3D,noise);
   gl.uniform1i(uniforms.field,2);
   for(let i=0;i<meshes.length;i++){
     const {vao,count,instances}=meshes[i];
     gl.uniform1i(uniforms.part,i);
     gl.bindVertexArray(vao);
     gl.drawElementsInstanced(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0,instances);
   }
   gl.bindVertexArray(null);
 };
}
