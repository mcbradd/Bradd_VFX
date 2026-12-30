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
 float z=q.y;
 float bend=rock(q*1.3,3.)*.44;
 float x=1.78+.52*cos(1.66*(z-1.48))+.102*(z-5.)+bend;
 x+=.48*(1.-smoothstep(2.1,4.,z));
 x-=.58*smoothstep(5.2,8.2,z);
 x+=.42*smoothstep(14.,20.,z);
 float mainLine=q.x-x;
 float branch=q.x-1.13+.34*sin(z*1.83-2.82)+bend;
 float split=abs(branch)+.149+max(0.,z-3.38);
 float approach=smoothstep(.5,2.,z);
 float valley=min(abs(mainLine),split);
 return mix(stream(q),valley,approach);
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
 float nearBank=smoothstep(1.55,3.1,q.y)*foot;
 float basin=-.135*q.y+.29-.29*smoothstep(8.,15.,q.y);
 float bed=1.-smoothstep(.3,1.1,river);
 float shelf=smoothstep(.25,1.24,river);
 float cliff=smoothstep(.1,1.55,river);
 float lip=smoothstep(.35,.75,river)*(1.-smoothstep(.8,1.85,river));
 float raised=.33*cliff+.12*lip+.31*crag+.49*rough;
 float wall=raised*(.38+.62*smoothstep(1.7,3.,q.x));
 // Leave the throat open and break up the distant benches on either side.
 wall+=smoothstep(1.4,4.6,river)*(.24+.72*crag+.95*rock(q*.48,1.));
 float apron=1.-smoothstep(15.,21.,radius);
 y=mix(y,basin-wall*(1.-bed),nearBank*apron);
 y-=.05*shelf*nearBank*apron;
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
   scale*=mix(1.,smoothstep(.28,.53,channelsAt(placement.xy)),smoothstep(1.4,3.,length(placement.xy)));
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
uniform sampler3D field;
uniform int part;
in vec3 asset;
in vec3 stagePoint;
in vec3 stone;
in vec2 pad;
in float river;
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
   c*=1.-clamp(occlusion,0.,.87);
   c*=.54+.56*smoothstep(.06,.55,river);
   float crack=abs(fieldAt(vec3(q*1.67,5.))-.5+.16*grit);
   float sparks=exp(-abs(chip-.55)*43.)*smoothstep(.55,.69,detail);
   c+=vec3(.67,.21,.056)*sparks*exp(-river*1.63);
   float fissures=exp(-crack*55.)*smoothstep(.5,.8,chip);
   float width=.122+.125*dark+.13*grit;
   float channel=width-river+.092*(rough-.5)+grit*.077;
   float mask=smoothstep(.04,.56,footing)*smoothstep(2.,3.2,distance);
   float band=smoothstep(-.035,.045,channel)*mask;
   float side=exp(-abs(channel)*4.6)*mask;
   // Two phases of elongated streaks pull apart as the crust cools.
   float t=frame*.013*flow;
   float v=river;
   float along=q.y+q.x*.28;
   float bend=fieldAt(vec3(q*4.1,8.))-.5;
   v+=.063*bend+.026*grit+.033*(rough-.5);
   vec2 uvFlow=vec2(v*19.,along*2.65);
   float a=fract(t*.71);
   float b=fract(a+.5);
   float e=fieldAt(vec3(uvFlow+vec2(0.,a*3.),2.));
   float core=fieldAt(vec3(uvFlow+vec2(0.,b*3.),2.));
   float folds=mix(e,core,abs(2.*a-1.));
   float wave=abs(sin(v*36.+(folds-.5)*3.3+grit*.72));
   float ropes=exp(-wave*3.2);
   float crust=smoothstep(.31,.71,folds*.63+grit*.14+.23*rough+.14*dark);
   float lip=exp(-abs(channel)*28.);
   float slag=smoothstep(.22,.61,rough+.42*bend+.23*grit);
   float ash=smoothstep(44.,94.,frame);
   float hot=band*(.059+.21*folds+1.24*ropes)*(1.-.74*crust)*(.38+.62*slag)+.46*lip*mask;
   hot*=1.-.32*ash;
   hot+=fissures*.21*smoothstep(1.25,4.,distance);
   if(part==1)hot*=.15;
   hot*=.36+1.08*energy;
   c+=vec3(.8,.189,.029)*side*(.16+.67*rim+.36*shadow)*(.44+energy);
   c+=vec3(1.72,.45,.031)*hot+vec3(.41,.98,.27)*hot*hot;
   // Suspended ash builds through the eruption and clears near the bed.
   float fog=smoothstep(5.,10.,distance);
   c*=mix(1.13,.76,ash);
   c+=vec3(.135,.065,.026)*fog*(1.-.65*ash);
   embers=hot;
 }
 float atmospheric=smoothstep(5.,15.,distance);
 float air=fieldAt(p*2.7);
 float bank=1.-smoothstep(.2,2.3,river);
 vec3 haze=vec3(.65,.32,.15)*(.47+.43*air+.27*bank);
 c=mix(c,haze,atmospheric*.66);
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
 const sectors=320, rings=169;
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
   const maxHeight=.045+.18*Math.min(1,d/5);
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
