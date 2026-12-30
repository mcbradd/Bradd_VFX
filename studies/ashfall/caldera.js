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
  float d=.004+4.88*t*t;
  vec2 offset=dir*d;
  float ash=ridge(vec3(offset*3.34,3.));
  float ribs=ridge(vec3(dir*18.,3.));
  // The bowl dips beneath the outlet. A low saddle in the near lip
  // feeds the overflow while the broken back wall rises above the jets.
  float outer=smoothstep(.67,1.36,d);
  float bank=smoothstep(.28,1.11,d);
  float wall=smoothstep(-.6,.25,dir.y);
  float height=-2.5-bank*(-.03+.76*wall);
  height+=max(0.,d-1.1)*(.46+.16*exp(-d*.51));
  height+=smoothstep(.44,1.18,d)*(.12*ash+.155*ribs);
  height+=smoothstep(.98,3.5,d)*.24*ash;
  height+=smoothstep(3.,4.85,d)*1.77;
  height+=.18*exp(-pow(length(dir-vec2(.64,-.77))*6.,2.))*bank;
  height-=outer*.21*exp(-pow(length(dir-vec2(.78,.63))*4.,2.));
  p=vec3(offset.x+5.845,height,offset.y+10.6);
  seam=1.-smoothstep(.4,1.14,d);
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
 // The distant ash bank sits on the outer shell. A shallow band of
 // clearer air below it catches light from the far side of the valley.
 float t=frame/24.;
 vec3 q=dir*5.6+vec3(t*(.022-.045*wind),.018*t,0.);
 float ash=fbm(q+1.3*fbm(.78*q));
 float soot=fbm(q*2.19-1.45*ash);
 float bank=fbm(q*vec3(1.6,6.8,1.6)+ash);
 float haze=exp(-abs(dir.y+.045)*5.5);
 float sun=pow(max(0.,dot(dir,normalize(vec3(.56,-.17,.81)))),57.);
 float gap=smoothstep(.38,.69,bank*.69+ash*.31);
 float shade=clamp(1.42*ash-.68*soot+.36*bank,0.,1.);
 vec3 c=mix(vec3(.035,.029,.028),vec3(.11,.082,.082),shade*shade);
 c+=vec3(.045,.018,.008)*smoothstep(156.,224.,frame)*(1.-haze);
 c+=vec3(.46,.252,.147)*haze*(.6+.8*gap);
 c+=vec3(.85,.415,.216)*sun*(.53+.83*shade);
 c+=vec3(.31,.145,.065)*sun*haze*(.54+.66*gap);
 // A deepening blanket of ash screens the low sun between the two
 // vents. The backlight leaks through as the bank blows over the ridge.
 float cover=dot(dir,normalize(vec3(.35,-.19,.91)));
 float shadow=smoothstep(.923,.998,cover+.021*(soot-.5));
 float open=smoothstep(60.,101.,frame);
 c*=1.-.49*shadow*(1.-open);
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
  float hot=(seam*.055+ember*.14)*(.51+melt)*(.52+energy);
  c=vec3(.139,.081,.063)*(.41+.84*key)*(.24+chips)*(.57+grain);
  c+=vec3(1.36,.315,.047)*hot+vec3(.17,.52,.119)*hot*hot;
  if(layer==2){
    vec2 offset=p.xz-vec2(5.845,10.6);
    float r=length(offset);
    vec2 unitDir=offset/max(.001,r);
    float angle=atan(unitDir.x,-unitDir.y);
    float bend=n(vec3(p.xz*2.75,3.))-.5;
    float ripples=fbm(p*10.5)-.5;
    float channel=angle-.047-.055*sin(3.1*r)-.094*bend-.04*ripples;
    float side=angle+.94-.083*sin(r*2.1)-.12*bend;
    float fork=channel-.088*smoothstep(1.25,2.7,r)-.08*ripples;
    float runout=smoothstep(124.,164.,frame)*(1.-smoothstep(2.5,4.45,r));
    float current=fbm(vec3(angle*9.,r*4.-t*flow*3.,2.));
    float w=.024+.025*current;
    float stream=exp(-abs(channel)/w)+.76*exp(-abs(fork)/(.47*w));
    stream+=.49*exp(-abs(side)/(.52*w))+.36*exp(-abs(channel+.2)/(.3*w));
    stream+=.52*exp(-abs(channel-.48)/(.46*w));
    // The cooling surface loses its yellow core first. Overlapping
    // branches share the same discharge at the lip.
    float cooling=1.-.41*smoothstep(192.,277.,frame);
    float flowHeat=(.66+.79*current)*runout*min(1.07,stream)*(.5+energy)*cooling;
    float flare=max(exp(-abs(frame-124.)*.054),exp(-abs(frame-343.)*.061));
    float glow=exp(-max(0.,r-.76)*2.45)*(.15+flare)*(.62+.66*chips);
    float ridges=fbm(vec3(unitDir*14.,r*2.8));
    float relief=smoothstep(.23,.86,grain*.41+chips*.38+ridges*.36);
    c*=.68+relief*.82;
    c+=vec3(.098,.055,.038)*relief*key;
    c+=vec3(.057,.034,.025)*(.41+.4*chips);
    c+=vec3(.58,.18,.036)*glow;
    c+=vec3(.45,.126,.018)*exp(-max(0.,r-.7)*3.)*smoothstep(134.,202.,frame);
    c+=vec3(1.93,.54,.072)*flowHeat+vec3(.25,.39,.26)*flowHeat*flowHeat;
    hot+=flowHeat+glow;
  }
  float depth=smoothstep(8.,32.,length(p.xz));
  c=mix(c,vec3(.43,.223,.149),depth*(layer==2?.39:.65));
  if(mode==2)c*=min(1.,.04+hot*1.34);
 }
 if(mode==1||mode==4){
   c=layer==0?vec3(.091,.082,.08):vec3(.32,.305,.295)*(.46+.6*key);
   if(mode==4&&layer>0){
     vec2 index=coord*vec2(layer==1?928.:256.,64.);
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
 const surfaces=[80,928,256].map((w,i)=>{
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
