// Free camera set. All coordinates are in the lab frame, in metres.
// The cone has a separate, radial mesh so its fluted sides retain their
// silhouette at grazing angles. No camera-dependent surveys are sampled.
const vs=`
layout(location=0) in vec2 st;
uniform sampler3D field;
uniform int layer;
out vec3 terrain;
out vec2 coord;
out float seam;
float n(vec3 p){return textureLod(field,p*.015625,0.).r-.5;}
float ridge(vec3 p){return n(p)+.54*n(2.21*p)+.22*n(5.7*p)+.12*n(14.8*p);}
void main(){
 float a=st.x*6.283185307;
 vec2 dir=vec2(sin(a),cos(a));
 float t=st.y;
 vec3 p;
 seam=0.;
 if(layer==0){
  float el=(t-.5)*3.14159265;
  p=vec3(dir.x*cos(el),sin(el),dir.y*cos(el))*54.;
 }else if(layer==1){
  float radius=9.+t*22.;
  vec2 xz=dir*radius;
  float rough=ridge(vec3(xz*.65,3.7));
  float hills=ridge(vec3(dir*6.,.3))*3.8+1.53*ridge(vec3(dir*14.,2.));
  float peak=.9+abs(1.9+hills);
  float saddle=smoothstep(.12,.56,length(dir-vec2(.526,.85)));
  float rise=(.27+.73*saddle)*peak;
  float y=1.54-smoothstep(0.,.34,t)*(1.64+rough);
  y-=smoothstep(.1,.96,t)*rise;
  y+=smoothstep(.18,.6,t)*(rough*2.+.8*ridge(vec3(xz*.24,3.)));
  p=vec3(xz.x,y,xz.y);
 }else{
  float d=.004+4.88*t;
  vec2 offset=dir*d;
  float ash=ridge(vec3(offset*4.,3.));
  float ribs=ridge(vec3(dir*18.,3.));
  float crest=abs(d-.36);
  float height=-2.15+.15*(1.-smoothstep(0.,.35,d));
  height+=max(0.,d-.39)*(.42+.18*exp(-d*.51));
  height+=smoothstep(0.,.58,d)*(.22*ash+.19*ribs);
  height+=smoothstep(3.,4.85,d)*1.83;
  p=vec3(offset.x+6.55,height,offset.y+10.6);
  seam=(1.-smoothstep(.08,.51,d))+.64*exp(-abs(ribs+.23*ash)*41.)*exp(-.42*d);
 }
 terrain=p;
 coord=st;
 gl_Position=project(anchored(p));
}`
const fs=`
uniform sampler3D field;
uniform int layer;
in vec3 terrain;
in vec2 coord;
in float seam;
out vec4 pixel;
float n(vec3 p){return texture(field,p*.015625).r;}
float fbm(vec3 p){
 return n(p)*.49+n(p*2.19)*.27+n(p*4.62)*.14+n(p*9.83)*.072+n(p*21.74)*.028;
}
vec3 clouds(vec3 dir){
 float t=frame/24.;
 vec3 q=dir*6.+vec3(.012*t*(wind-.5),t*.025,0.);
 float ash=fbm(q+1.65*fbm(q*.87));
 float soot=fbm(q*2.63-1.32*ash);
 float h=exp(-abs(dir.y+.06)*3.46);
 float sun=pow(max(0.,dot(dir,normalize(vec3(.91,-.19,.43)))),6.);
 float light=clamp((.37+.92*ash-.65*soot)*h,0.,1.);
 vec3 c=mix(vec3(.049,.035,.034),vec3(.84,.32,.126),light*light+.12*h);
 c+=vec3(.88,.385,.135)*sun*h*smoothstep(.24,.72,ash-.28*soot+.18);
 c+=vec3(.105,.063,.044)*smoothstep(.21,.64,soot);
 return c;
}
void main(){
 int mode=view();
 vec3 p=terrain;
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 float key=abs(dot(normal,normalize(vec3(.71,-.43,.56))));
 float t=frame/24.;
 vec3 c;
 if(layer==0){
  c=clouds(normalize(p));
  if(mode==2)c*=.21;
 }else{
  float chips=fbm(p*8.);
  float grain=fbm(p*37.);
  float fissure=abs(fbm(p*1.3+vec3(0.,0.,.23*chips))-.53);
  float ember=exp(-48.*fissure)*smoothstep(.39,.85,chips+.09*grain);
  float melt=fbm(p*3.4+vec3(0.,-t*flow,.21*t));
  float hot=(seam*1.2+ember*.41)*(.51+melt)*(.52+energy);
  c=vec3(.174,.096,.065)*(.41+.84*key)*(.24+chips)*(.57+grain);
  c+=vec3(1.36,.315,.047)*hot+vec3(.17,.52,.119)*hot*hot;
  float depth=smoothstep(10.,33.,length(p.xz));
  c=mix(c,vec3(.39,.169,.088),depth*.61);
  if(mode==2)c*=min(1.,.04+hot*1.34);
 }
 if(mode==1||mode==4){
   c=layer==0?vec3(.091,.082,.08):vec3(.32,.305,.295)*(.46+.6*key);
   if(mode==4&&layer>0){
     vec2 index=coord*vec2(layer==1?320.:160.,64.);
     vec2 v=abs(fract(index+.5)-.5)/max(fwidth(index),vec2(.00001));
     c*=.13+1.13*(1.-smoothstep(.15,.68,min(v.x,v.y)));
   }
 }
 pixel=vec4(c,1.);
}`
export function createCaldera({gl,bind,program,afterLinks},field){
 const shader=program(vs,fs)
 let layer,noise
 afterLinks(()=>{
   layer=gl.getUniformLocation(shader,'layer')
   noise=gl.getUniformLocation(shader,'field')
 })
 const surfaces=[80,320,160].map((w,i)=>{
   const cols=w+1,rows=i===0?32:64,points=[],faces=[]
   for(let j=0;j<=rows;j++)for(let k=0;k<=w;k++){
     points.push(k/w,j/rows)
     const l=j*cols+k
     if(j<rows&&k<w)faces.push(l,l+1,l+cols,l+1,l+cols,l+cols+1)
   }
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW)
   gl.enableVertexAttribArray(0)
   gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW)
   gl.bindVertexArray(null)
   return {vao,count:faces.length}
 })
 return s=>{
   bind(shader,s)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.uniform1i(noise,2)
   for(const [i,mesh] of surfaces.entries()){
     gl.uniform1i(layer,i)
     gl.bindVertexArray(mesh.vao)
     gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0)
   }
   gl.bindVertexArray(null)
   gl.activeTexture(gl.TEXTURE0)
 }
}
