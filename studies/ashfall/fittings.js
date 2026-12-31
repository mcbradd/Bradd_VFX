// Two Tripo retopologies share one program and the stage depth buffer.
// Lab normals and albedo stay attached to the assembly during installation.
export const seating=`
vec3 paneSeat(vec3 q){
 if(frame>=26.)return q;
 // Clamped lift_curve in tripo/performance.py, in metres and
 // degrees. Interior tangents keep the load moving through both marks.
 vec3 a0=vec3(0.215,0.125,5.5);
 vec3 a1=vec3(0.132,0.082,3.4);
 vec3 a2=vec3(0.024,0.019,0.8);
 vec3 v1=vec3(-0.012452459016,-0.006632786885,-0.29868852459);
 vec3 v2=vec3(-0.007490163934,-0.005268852459,-0.215245901639);
 float t=frame<10.?frame*.1:frame<20.?(frame-10.)*.1:(frame-20.)/6.;
 float u=1.-t, w=t*t*(3.-2.*t);
 vec3 k=frame<10.?mix(a0,a1,w)-10.*t*t*u*v1:
        frame<20.?mix(a1,a2,w)+10.*t*u*(u*v1-t*v2):
                  (1.-w)*a2+6.*t*u*u*v2;
 float a=radians(k.z), c=cos(a), s=sin(a);
 vec2 yz=mat2(c,s,-s,c)*vec2(q.y-1.597,q.z);
 return vec3(q.x,yz.x+1.597-k.x,yz.y+k.y);
}
`
const vs=seating+`
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec2 t;
uniform bool isPane;
uniform int sealStart;
flat out int seal;
out vec2 uv;
out vec3 xyz,world,norm,bary;
vec3 labAxis(vec3 q){return vec3(.31*q.x+.951*q.z,-q.y,.951*q.x-.31*q.z);}
void main(){
 seal=(isPane&&gl_VertexID>=sealStart)?int(t.x)+1:0;
 xyz=p*.0001;
 vec3 q=isPane?paneSeat(xyz):xyz;
 vec3 rotated=isPane?paneSeat(xyz+n)-q:n;
 norm=labAxis(rotated);
 world=anchored(labAxis(q)+vec3(-1.28,0.,-.94));
 uv=(t+32768.)/65535.;
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 gl_Position=project(world);
}
`
const fs=`
uniform vec3 gripPads[8];
uniform highp sampler2D enamel,finish;
uniform bool isPane;
flat in int seal;
in vec2 uv;
in vec3 xyz,world,norm,bary;
out vec4 pixel;
void main(){
 int mode=view();
 vec3 dp1=dFdx(world), dp2=dFdy(world);
 vec2 dt1=dFdx(uv),dt2=dFdy(uv);
 vec3 a=texture(enamel,uv).rgb;
 vec4 maps=texture(finish,uv);
 if(seal>0){
   a=seal==4||seal==6?vec3(.46,.445,.395):vec3(.116,.105,.089);
   maps=vec4(.5,.5,.39,.52);
 }
 vec3 N=normalize(norm);
 vec3 S=cross(dp2,N),T=cross(N,dp1);
 vec3 U=S*dt1.x+T*dt2.x,V=S*dt1.y+T*dt2.y;
 float gain=inversesqrt(max(1.e-18,max(dot(U,U),dot(V,V))));
 vec2 m=(maps.rg*2.-1.)*vec2(.74,-.74);
 vec3 n=normalize(N*sqrt(max(.05,1.-dot(m,m)))+gain*(m.x*U+m.y*V));
 vec3 dir=normalize(-cameraPoint(world));
 if(dot(turnCamera(n),dir)<0.)n=-n;
 vec3 v=turnCamera(n);
 vec3 light=normalize(vec3(.82,-.37,.41)), sun=turnCamera(light);
 float key=max(0.,dot(n,light)),sky=clamp(.45-.52*n.y,.0,1.);
 float rim=pow(max(.0,1.-dot(dir,v)),3.);
 float rough=clamp(maps.b,.24,.94),metal=maps.a;
 float sheen=pow(max(0.,dot(reflect(-sun,v),dir)),mix(96.,8.,rough));
 float orange=smoothstep(.12,.39,a.r-a.b);
 // Warm ceramic against a cooler steel shoulder. Keep the dark recessed
 // fasteners and worn exposed metal from the bake.
 float tone=dot(a,vec3(.3,.6,.1));
 vec3 base=mix(a,a*vec3(1.53,1.57,1.65)+vec3(.111,.118,.124)*smoothstep(.11,.48,tone),
               (1.-orange)*(1.-.7*metal)*(isPane?1.:.62));
 float ash=smoothstep(.52,.96,-n.y)*(.27+.24*sin(13.*xyz.x+7.*xyz.z));
 base=mix(base,vec3(.51,.47,.44),ash);
 vec3 c=base*(vec3(.29,.24,.203)+vec3(.23,.225,.229)*sky+
   vec3(.69,.408,.23)*key);
 c+=vec3(.85,.601,.387)*(.061*rim+(.30+.39*metal)*sheen);
 c*=.71+.29*smoothstep(.01,.59,xyz.y);
 if(seal>=10){
   // Ribbed rubber, metal bevel and recessed hex fasteners.
   vec2 mm=xyz.xy*1000.-vec2(-398.,1425.);
   float bevel=smoothstep(38.,45.,abs(mm.x));
   float ribs=smoothstep(.18,.75,cos(mm.y*.72))*(1.-bevel);
   vec2 q=vec2(mm.x,abs(mm.y)-99.);
   float hex=max(abs(q.x),dot(abs(q),vec2(.5,.866)));
   float bolt=1.-smoothstep(6.,7.,hex);
   float socket=1.-smoothstep(2.,3.,hex);
   float wear=.67+.33*sin(mm.y*1.83+sin(mm.x*.68));
   vec3 rubber=vec3(.205,.173,.137)*(.86+.24*ribs+.11*wear);
   vec3 steel=vec3(.40,.36,.30)*(.71+.29*wear);
   vec3 baseGrip=mix(rubber,steel,max(bolt,seal==10?bevel:1.));
   c=baseGrip*(.33+.65*key+.22*sky)+vec3(.92,.61,.32)*rim*.11;
   c*=1.-.84*socket;
   if(frame<54.){
     float occlusion=0.;
     for(int j=0;j<8;j+=2){
       vec3 a=gripPads[j],d=gripPads[j+1]-a;
       vec3 r=world-anchor-a;
       r-=d*clamp(dot(r,d)/max(dot(d,d),1.e-6),0.,1.);
       occlusion=max(occlusion,exp(-dot(r,r)/.00112));
     }
     c*=1.-.94*occlusion;
   }
 }
 float age=tapAge<4.3?tapAge*24.-70.:frame-181.;
 float strike=exp(-abs(age)*.21)*exp(-length(xyz-vec3(-.17,1.6,0.))*2.4);
 c+=vec3(1.6,.37,.074)*strike*(.4+.83*key);
 c=runoffLight(c,world-anchor,n,reflect(-dir,v),.75);
 if(mode==1)c=vec3(.46,.44,.42)*(.38+.58*key+.28*sky);
 if(mode==2)c*=.071;
 if(mode==4){
   vec3 d=bary/max(fwidth(bary),vec3(.0001));
   c=mix(vec3(.038,.049,.062),vec3(.54,.85,.89),1.-smoothstep(.06,1.,min(d.x,min(d.y,d.z))));
 }
 pixel=vec4(c,1.);
}
`
export async function loadFittings(api){
 const {gl,program,bind,texture}=api
 const shader=program(vs,fs)
 let pane,color,detail,start,pads
 api.afterLinks(()=>{
   start=gl.getUniformLocation(shader,'sealStart')
   pads=gl.getUniformLocation(shader,'gripPads[0]')
   pane=gl.getUniformLocation(shader,'isPane')
   color=gl.getUniformLocation(shader,'enamel')
   detail=gl.getUniformLocation(shader,'finish')
 })
 // Tie the rectangular carrier to the tapered three-layer glazing.
 // This closed extrusion overlaps both seats, even seen from the rear.
 function gasket(){
   const pane=[[133,213],[136,202],[232,263],[237,272],[237,588],[233,604],[133,620]]
   const aperture=pane.map(([u,v])=>{
     const q=u-178
     return [.00385*q-.176,1.597-(v-414-.20*q)*(.00243+.0000034*q)]
   })
   const rim=[[-.47,2.11],[-.41,2.18],[.123,2.18],[.18,2.118],[.18,1.012],[.121,.955],[-.47,.955]]
   // Keep the rubber land behind the fixed 14 mm retaining face.
   // The inner return sits under the lip, clear of the glass sidewall.
   const path=[[0,.002],[.05,.007],[.09,.008],[.135,.011],[.76,.011],[.84,.017],[1,.017],[1,-.077],[0,-.077]]
   const data=[]
   function corner(i,j){
     const [ratio,z]=path[j],a=aperture[i],b=rim[i]
     const t=ratio||.012
     return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z]
   }
   for(let i=0;i<aperture.length;i++)for(let j=0;j<path.length;j++){
     const k=(i+1)%aperture.length,l=(j+1)%path.length
     const a=corner(i,j),b=corner(k,j),c=corner(k,l),d=corner(i,l)
     const u=b.map((x,i)=>x-a[i]),v=d.map((x,i)=>x-a[i])
     const n=u.map((_,i)=>u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3])
     const length=Math.hypot(...n)
     for(const p of [a,b,c,a,c,d])data.push(...p.map(x=>Math.round(x*1e4)),...n.map(x=>Math.round(32767*x/length)),j,0)
   }
   // Closed grip shoe on the moving bezel. Its face stands 21 mm
   // proud of the stationary jamb. All dimensions in millimetres.
   function ring(w,h,z){
     return [[-w+8,-h],[w-8,-h],[w,-h+8],[w,h-8],
             [w-8,h],[-w+8,h],[-w,h-8],[-w,-h+8]].map(([x,y])=>[x-398,y+1425,z])
   }
   function triangle(a,b,c,material){
     const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i])
     const n=u.map((_,i)=>u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3])
     const length=Math.hypot(...n)
     for(const p of [a,b,c])data.push(...p.map(x=>10*x),...n.map(x=>Math.round(32767*x/length)),material,0)
   }
   const top=ring(45,116,51),edge=ring(49,120,47),foot=ring(49,120,9)
   for(let i=0;i<8;i++){
     const k=(i+1)%8
     triangle([-398,1425,51],top[i],top[k],9)
     triangle([-398,1425,9],foot[k],foot[i],10)
     for(const [a,b] of [[top,edge],[edge,foot]]){
       triangle(a[i],b[i],b[k],10)
       triangle(a[i],b[k],a[k],10)
     }
   }
   return data
 }
 async function load(name){
   const request=fetch(new URL('./'+name+'.bin?v=1',import.meta.url)).then(r=>{
     if(!r.ok)throw Error('Missing lab fitting '+name)
     return r.arrayBuffer()
   })
   const [raw,albedo,material]=await Promise.all([request,texture('./'+name+'.webp?v=1'),texture('./'+name+'-pbr.webp?v=1')])
   const [vertices,count]=new Uint32Array(raw,0,2)
   if(!count||count%3||raw.byteLength!==8+vertices*16+count*2)throw Error('Lab fitting size')
   const data=new Int16Array(raw,8,vertices*8),ids=new Uint16Array(raw,8+vertices*16),extra=name==='bezel'?gasket():[],dst=new Int16Array(count*8+extra.length)
   for(let i=0;i<count;i++){
     const index=ids[i]*8
     for(let j=0;j<8;j++)dst[8*i+j]=data[index+j]
   }
   dst.set(extra,count*8)
   const previous=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
   const previousBuffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,dst,gl.STATIC_DRAW)
   for(let i=0;i<3;i++){
     gl.enableVertexAttribArray(i)
     gl.vertexAttribPointer(i,i===2?2:3,gl.SHORT,i===1,16,6*i)
   }
   gl.bindVertexArray(previous)
   gl.bindBuffer(gl.ARRAY_BUFFER,previousBuffer)
   return {vao,start:count,count:dst.length/8,albedo,material,moving:name==='bezel'}
 }
 const set=await Promise.all(['bezel','module'].map(load))
 return (s,contacts)=>{
   bind(shader,s)
   if(s.frame<54)gl.uniform3fv(pads,contacts,0,24)
   gl.uniform1i(color,6)
   gl.uniform1i(detail,7)
   for(const h of set){
     gl.uniform1i(pane,h.moving?1:0)
     gl.uniform1i(start,h.start)
     gl.activeTexture(gl.TEXTURE6)
     gl.bindTexture(gl.TEXTURE_2D,h.albedo)
     gl.activeTexture(gl.TEXTURE7)
     gl.bindTexture(gl.TEXTURE_2D,h.material)
     gl.bindVertexArray(h.vao)
     gl.drawArrays(gl.TRIANGLES,0,h.count)
   }
   gl.activeTexture(gl.TEXTURE0)
 }
}
