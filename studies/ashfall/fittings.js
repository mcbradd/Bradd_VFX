// Two Tripo retopologies share one program and the stage depth buffer.
// Lab normals and albedo stay attached to the assembly during installation.
export const seating=`
// The pressure shoe and opposing thumb rest tip out together about
// the long outside lip. Keep their bases buried in the seal and glass.
vec3 gripSeat(vec3 q){
 const float a=radians(12.);
 vec2 lip=vec2(-.441,.051);
 vec2 v=q.xz-lip;
 vec2 turned=lip+mat2(cos(a),sin(a),-sin(a),cos(a))*v;
 if(q.z<0.||abs(q.z-.009)<.00005)turned.y=q.z;
 q.xz=turned;
 return q;
}
vec3 paneSeat(vec3 q){
 if(frame>=39.)return q;
 // Hermite segments from installation.py. Positions in metres, tilt in degrees.
 vec3 k;
 if(frame<5.){
   float t=(frame-0.0)/5.0, u=1.-t;
   k=mix(vec3(0.745000000000,0.309000000000,-16.000000000000),vec3(0.705000000000,0.303000000000,-16.000000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(-0.000000000000,-0.000000000000,0.000000000000)-t*vec3(-0.074921498504,-0.007978193166,0.139620730206));
 }
 else if(frame<10.){
   float t=(frame-5.0)/5.0, u=1.-t;
   k=mix(vec3(0.705000000000,0.303000000000,-16.000000000000),vec3(0.602000000000,0.296000000000,-15.000000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(-0.074921498504,-0.007978193166,0.139620730206)-t*vec3(-0.129314005983,-0.007087227335,2.441517079175));
 }
 else if(frame<15.){
   float t=(frame-10.0)/5.0, u=1.-t;
   k=mix(vec3(0.602000000000,0.296000000000,-15.000000000000),vec3(0.442000000000,0.285000000000,-11.000000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(-0.129314005983,-0.007087227335,2.441517079175)-t*vec3(-0.196822477562,-0.017672897493,5.094310953094));
 }
 else if(frame<20.){
   float t=(frame-15.0)/5.0, u=1.-t;
   k=mix(vec3(0.442000000000,0.285000000000,-11.000000000000),vec3(0.222000000000,0.265000000000,-5.000000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(-0.196822477562,-0.017672897493,5.094310953094)-t*vec3(-0.223396083769,-0.015221182693,7.181239108450));
 }
 else if(frame<24.){
   float t=(frame-20.0)/4.0, u=1.-t;
   k=mix(vec3(0.222000000000,0.265000000000,-5.000000000000),vec3(0.058000000000,0.249000000000,1.000000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(-0.178716867015,-0.012176946154,5.744991286760)-t*vec3(-0.145052893106,-0.031252339448,5.577672357685));
 }
 else if(frame<27.){
   float t=(frame-24.0)/3.0, u=1.-t;
   k=mix(vec3(0.058000000000,0.249000000000,1.000000000000),vec3(-0.026000000000,0.214000000000,4.000000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(-0.108789669829,-0.023439254586,4.183254268264)-t*vec3(-0.047457917902,-0.043113076736,1.252052462275));
 }
 else if(frame<29.){
   float t=(frame-27.0)/2.0, u=1.-t;
   k=mix(vec3(-0.026000000000,0.214000000000,4.000000000000),vec3(-0.039000000000,0.182000000000,4.000000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(-0.031638611934,-0.028742051157,0.834701641517)-t*vec3(0.002813004150,-0.036442382992,-0.641562924284));
 }
 else if(frame<32.){
   float t=(frame-29.0)/3.0, u=1.-t;
   k=mix(vec3(-0.039000000000,0.182000000000,4.000000000000),vec3(-0.018000000000,0.116000000000,2.400000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(0.004219506225,-0.054663574489,-0.962344386426)-t*vec3(0.025339345730,-0.076012512453,-1.866356761284));
 }
 else if(frame<36.){
   float t=(frame-32.0)/4.0, u=1.-t;
   k=mix(vec3(-0.018000000000,0.116000000000,2.400000000000),vec3(0.001000000000,0.022000000000,0.400000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(0.033785794306,-0.101350016603,-2.488475681712)-t*vec3(0.003831615506,-0.063853567871,-1.209612353919));
 }
 else {
   float t=(frame-36.0)/3.0, u=1.-t;
   k=mix(vec3(0.001000000000,0.022000000000,0.400000000000),vec3(0.000000000000,-0.000000000000,0.000000000000),t*t*(3.-2.*t))
      +t*u*(u*vec3(0.002873711629,-0.047890175903,-0.907209265439)-t*vec3(0.000000000000,-0.000000000000,0.000000000000));
 }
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
 seal=gl_VertexID>=sealStart?int(t.x)+1:0;
 xyz=p*.0001;
 bool carry=isPane&&seal>0;
 bool shoe=seal==10||seal==11||seal==17||seal==18;
 vec3 mount=shoe?gripSeat(xyz):xyz;
 vec3 q=carry?paneSeat(mount):mount;
 vec3 rotated=carry?paneSeat(mount+n)-q:n;
 // The thumb rest bonds to the glazing. It shears off into the
 // pressure lock with the punched-out centre, leaving the rail intact.
 float age=tapAge<4.3?tapAge*24.-70.:frame-181.;
 if(seal>=17&&age>0.){
   float s=min(age,12.)/24.;
   float a=4.1*s;
   mat2 tilt=mat2(cos(a),sin(a),-sin(a),cos(a));
   q.yz=tilt*(q.yz-vec2(1.5,.025))+vec2(1.5-4.905*s*s,.025-3.15*s);
   rotated.yz=tilt*rotated.yz;
 }
 norm=labAxis(rotated);
 world=anchored(labAxis(q)+vec3(-1.28,0.,-.94));
 uv=(t+32768.)/65535.;
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 gl_Position=project(world);
 if(seal>=17&&age>12.)gl_Position=vec4(2.,2.,2.,1.);
}
`
const fs=`
uniform vec3 gripPads[10];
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
 // The cant changes the depth of each bevel by a different amount.
 if(seal==10||seal==11||seal==17||seal==18)N=normalize(cross(dp1,dp2));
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
 if(seal==4||seal==5||seal==6||seal>=12){
   vec2 p=xyz.xy*1000.;
   float grain=fract(sin(dot(floor(p*.83),vec2(3.21,21.39)))*721.341);
   float dust=.39*grain+.32*sin(1.48*p.y+sin(.24*p.x))+.29*cos(.61*p.x-.03*p.y);
   // Satin baked enamel, dull graphite rubber and oxide-red keeper tabs.
   vec3 paint=vec3(.685,.651,.565)*(.97+.047*dust);
   if(seal==12)paint=vec3(.071,.066,.057);
   if(seal==13)paint=vec3(.412,.384,.337);
   if(seal==14)paint=vec3(.485,.084,.036);
   if(seal==15)paint=vec3(.101,.106,.119);
   if(seal==16)paint=vec3(.55,.533,.496);
   float shade=.82+.18*smoothstep(2.,24.,abs(p.x+348.));
   float edge=1.-smoothstep(0.,13.,abs(p.y-1030.));
   paint*=shade*(1.-.15*edge);
   c=paint*(vec3(.35,.311,.257)+sky*.19+vec3(.71,.515,.36)*key);
   c+=vec3(1.,.76,.46)*(.16*pow(rim,.57)+.28*sheen);
 }
 if(seal==10||seal==11||seal==17||seal==18){
   // Ribbed rubber, metal bevel and recessed hex fasteners.
   vec2 mm=xyz.xy*1000.-vec2(-398.,1425.);
   float bevel=smoothstep(38.,45.,abs(mm.x));
   float ribs=smoothstep(.18,.75,cos(mm.y*.72))*(1.-bevel);
   vec2 q=vec2(mm.x,abs(mm.y)-261.);
   float hex=max(abs(q.x),dot(abs(q),vec2(.5,.866)));
   float bolt=1.-smoothstep(6.,7.,hex);
   float socket=1.-smoothstep(2.,3.,hex);
   float wear=.67+.33*sin(mm.y*1.83+sin(mm.x*.68));
   vec3 rubber=vec3(.205,.173,.137)*(.86+.24*ribs+.11*wear);
   vec3 steel=vec3(.40,.36,.30)*(.71+.29*wear);
   vec3 baseGrip=mix(rubber,steel,max(bolt,seal==10?bevel:1.));
   c=baseGrip*(.33+.65*key+.22*sky)+vec3(.92,.61,.32)*rim*.11;
   c*=1.-.84*socket;
   if(seal>=17){
     vec2 a=xyz.xy*1000.+vec2(293.,-1500.);
     float taper=smoothstep(33.,44.,abs(a.x));
     float edge=exp(-abs(a.x+45.)*.4);
     float stripe=smoothstep(238.,239.,abs(a.y))*(1.-smoothstep(247.,248.,abs(a.y)));
     vec3 insert=mix(vec3(.255,.237,.202)*(.79+.18*ribs+.06*wear),vec3(.45,.411,.379),taper);
     insert=mix(insert,vec3(.72,.213,.053),stripe);
     c=(seal==18?vec3(.09,.085,.075):insert)*(.39+.42*key+.22*sky)+vec3(.83,.59,.32)*edge*.21;
   }
   if(frame<70.){
     float occlusion=0.;
     for(int j=0;j<10;j+=2){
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
   // Recessed glazing, elastomer seal, rolled lip, enamel face and return.
   const path=[[0,.002],[.05,.007],[.09,.013],[.135,.028],[.21,.0345],[.78,.0345],[.87,.0324],[1,.019],[1,-.077],[0,-.077]]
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
     for(const p of [a,b,c,a,c,d])data.push(...p.map(x=>Math.round(x*1e4)),...n.map(x=>Math.round(32767*x/length)),j===9?0:j,0)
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
   const top=ring(45,278,51),edge=ring(49,282,47),foot=ring(49,282,9)
   for(let i=0;i<8;i++){
     const k=(i+1)%8
     triangle([-398,1425,51],top[i],top[k],9)
     triangle([-398,1425,9],foot[k],foot[i],10)
     for(const [a,b] of [[top,edge],[edge,foot]]){
       triangle(a[i],b[i],b[k],10)
       triangle(a[i],b[k],a[k],10)
     }
   }
   // A sloped thumb rest opposite the ribbed grip. The pad lies
   // against z + .48 * (u + 280) = 34 in the moving pane basis.
   const seat=[[-344,1197],[-331,1184],[-255,1184],[-242,1197],
     [-242,1803],[-255,1816],[-331,1816],[-344,1803]]
   const ramp=seat.map(([x,y])=>[x,y,34-.48*(x+280)])
   const sole=seat.map(([x,y])=>[x,y,-3])
   for(let i=0;i<8;i++){
     const k=(i+1)%8
     triangle([-280,1500,34],ramp[i],ramp[k],16)
     triangle([-280,1500,-3],sole[k],sole[i],17)
     triangle(ramp[i],sole[i],sole[k],17)
     triangle(ramp[i],sole[k],ramp[k],17)
   }
   // Sections use true millimetres. Insets, extrusion sides and
   // fastener heads cast their own silhouettes in oblique views.
   function shell(loop,levels){
     const center=[0,1].map(i=>loop.reduce((s,p)=>s+p[i],0)/loop.length)
     const bands=levels.map(([scale,z])=>loop.map(([x,y])=>[
       center[0]+(x-center[0])*scale,center[1]+(y-center[1])*scale,z]))
     for(let i=0;i<loop.length;i++){
       const k=(i+1)%loop.length
       for(let j=1;j<bands.length;j++){
         const a=bands[j-1],b=bands[j],mat=levels[j-1][2]
         triangle(a[i],a[k],b[i],mat)
         triangle(b[i],a[k],b[k],mat)
       }
       for(const n of [0,bands.length-1]){
         const [,z,mat]=levels[n]
         triangle([...center,z],bands[n][n?i:k],bands[n][n?k:i],mat)
       }
     }
   }
   function fastener(x,y,z){
     const circle=Array.from({length:12},(_,i)=>[x+7*Math.cos(i*Math.PI/6),y+7*Math.sin(i*Math.PI/6)])
     shell(circle,[[1.21,z-3,11],[1.21,z+1,11],[.89,z+1,12],[.81,z+3,15],[.51,z+3,14],[.39,z+.5,14]])
   }
   const cap=[[-308,2085],[-258,2085],[-225,2036],[-214,2030],[-102,2030],[-88,2035],[-53,2085],[5,2085],[-9,2124],[-290,2124]]
   const toe=[[-271,1012],[-27,1012],[-30,1029],[-96,1034],[-130,1082],[-175,1082],[-205,1034],[-270,1032]]
   for(const loop of [cap,toe])shell(loop,[[1.06,15,11],[1.06,41,12],[1,48,3],[.95,51,4]])
   shell([[-180,1031],[-121,1031],[-142,1067],[-162,1067]],[[1,49,11],[1,53,12],[.88,56,13]])
   for(const x of [-230,-67]){
     fastener(x,1026,51)
     fastener(x,2102,51)
   }
   for(const y of [1080,1780,1930,2060])fastener(-405,y,36)
   for(const y of [1090,1284,1655,1880,2030])fastener(111,y,36)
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
 api.firstUse(shader,set[0].vao)
 return (s,contacts)=>{
   bind(shader,s)
   if(s.frame<70)gl.uniform3fv(pads,contacts,0,30)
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
