// Articulated, closed armor sections. The capture UVs are evaluated in the
// tracked camera, never in the inspection camera. Unobserved faces have
// their own materials and lighting. Reject through-projection across arms.
const vertex=`
layout(location=0) in vec4 section;
layout(location=1) in vec4 startPoint;
layout(location=2) in vec4 endPoint;
layout(location=3) in vec4 style;
out vec3 where, local;
out vec3 smoothed;
flat out vec4 finish;
void main(){
 vec3 a=startPoint.xyz,b=endPoint.xyz;
 vec3 v=b-a;
 vec2 transverse=normalize(vec2(v.y,-v.x)+vec2(.00001,0));
 vec3 axis=normalize(v);
 vec3 side=vec3(transverse,0);
 vec3 back=normalize(cross(side,axis));
 float t=section.y;
 vec2 ring=vec2(section.x,section.z);
 ring=sign(ring)*pow(abs(ring),vec2(style.y));
 float radius=mix(startPoint.w,endPoint.w,t)*section.w;
 vec3 p=mix(a,b,t)+radius*(side*ring.x+back*(ring.y*style.x));
 vec2 normalRing=sign(ring)*pow(abs(ring),vec2(2./style.y-1.));
 float roll=(t-.5)*1.97;
 float cap=style.z==4.?1.:clamp((abs(roll)-.58)*2.5,0.,1.);
 smoothed=normalize((side*normalRing.x+back*normalRing.y/style.x)*sqrt(1.-roll*roll)+axis*roll*cap);
 where=p;
 local=vec3(ring.x,t,ring.y);
 finish=style;
 gl_Position=project(p);
}`
const fragment=`
uniform sampler2D albedo;
uniform vec4 rect, slot;
in vec3 where,local;
in vec3 smoothed;
uniform sampler2D library,visibility;
uniform bool shadow;
vec3 cloth(float tile,vec2 uv){
 return texture(library,(vec2(mod(tile,4.),floor(tile/4.))+clamp(uv,.014,.986))/4.).rgb;
}
flat in vec4 finish;
out vec4 pixel;
float stripe(float x,float a,float b){return smoothstep(a-.015,a,x)*(1.-smoothstep(b,b+.015,x));}
void main(){
 vec2 capture=vec2(640.,352.)+1152.*where.xy/where.z;
 vec2 uv=(capture-rect.xy)/rect.zw;
 vec4 sample0=texture(albedo,slot.xy+clamp(uv,0.,1.)*slot.zw);
 float inside=step(0.,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
 if(shadow){pixel=vec4(1);return;}
 vec3 normal=normalize(smoothed);
 vec3 flatN=normalize(cross(dFdx(where),dFdy(where)));
 if(dot(flatN,normal)<0.)flatN=-flatN;
 normal=normalize(mix(normal,flatN,.14));
 vec3 eye=normalize(-cameraPoint(where));
 if(dot(turnCamera(normal),eye)<0.)normal=-normal;
 float facing=dot(normal,normalize(-where));
 float front=1.-smoothstep(.12,.50,length(vec2(sin(yaw*.5)*2.,pitch)));
 float weight=smoothstep(.13,.77,facing)*sample0.a*inside;
 if(front<1.){
   float nearDepth=texture(visibility,vec2(capture.x/1280.,1.-capture.y/704.)).r;
   float frontZ=.03/(1.0002-nearDepth);
   weight*=1.-smoothstep(.014,.056,where.z-frontZ);
 }
 // A thin field of coverage trims the silhouette of the articulated suit.
 // Never project the opposite side of a glove through a shoulder.
 if(front>.94&&(sample0.a*inside<.40)&&capture.y<703.)discard;
 weight=mix(weight,smoothstep(.24,.48,sample0.a)*inside,front);
 int kind=int(finish.z);
 float t=local.y;
 float seam=stripe(t,.105,.125)+stripe(t,.84,.862);
 vec3 L=normalize(vec3(.86,-.68,.28));
 float key=max(dot(normal,L),0.);
 float edge=pow(1.-clamp(dot(turnCamera(normal),eye),0.,1.),3.);
 float n=fract(sin(dot(floor(local*251.),vec3(34.,72.,51.)))*962.81);
 float grime=.88+.12*n;
 float angle=atan(local.x,local.z);
 vec2 panel=vec2(angle*.63662+.5,t);
 vec2 sheets=vec2(fract(panel.x),t);
 vec2 pieceUV=vec2(local.x*.5+.5,t);
 float id=finish.z;
 if(kind==3&&abs(local.x)>.6)id=10.;
 if(kind==1)id=11.;
 if(kind==5)id=0.;
 if(kind==6)id=9.;
 if(kind==12)id=6.;
 if(kind==13)id=8.;
 vec3 base=cloth(id,sheets);
 base*=mix(.51,1.,smoothstep(0.,.055,min(sheets.x,1.-sheets.x)));
 float bolt=length(vec2(min(sheets.x,1.-sheets.x)-.10,min(t,1.-t)-.17));
 if(kind==4){
   // Local helmet shell, inset visor and rubber seal. Carry the opaque
   // cheek and ear round the profile in the absence of a rear capture.
   vec2 direction=normalize(vec2(-finish.w,-sqrt(max(.0001,1.-finish.w*finish.w))));
   vec2 lateral=vec2(-direction.y,direction.x);
   float e=dot(local.xz,lateral);
   float forward=dot(local.xz,direction);
   vec2 shell=vec2(.5+.49*e,t);
   base=cloth(1.,shell)*.92;
   float band=stripe(abs(e),.31,.44);
   base=mix(base,cloth(10.,vec2(.63,t))*.89,band);
   float eyeCut=smoothstep(.14,.20,forward)*stripe(t+.10*e*e,.18,.67);
   float seal=smoothstep(.12,.16,forward)*stripe(t+.10*e*e,.15,.71);
   base=mix(base,cloth(5.,shell),seal);
   vec3 glass=cloth(13.,shell)*.67;
   vec3 reflected=reflect(-eye,turnCamera(normal));
   glass+=vec3(.168,.084,.036)*smoothstep(.11,.85,reflected.x);
   glass+=vec3(.14,.052,.02)*exp(-abs(reflected.y+.23)*24.);
   base=mix(base,glass,eyeCut);
   base=mix(base,cloth(6.,shell)*.82,stripe(t,.72,.89));
 }else if(kind==14||kind==16){
   vec2 facing=normalize(vec2(-finish.w,-sqrt(max(.0001,1.-finish.w*finish.w))));
   float x=dot(local.xz,vec2(-facing.y,facing.x));
   float outward=dot(local.xz,facing);
   base=cloth(0.,sheets)*.82;
   float panel=smoothstep(.12,.49,outward);
   vec2 plate=vec2(.5+.5*x,t);
   base=mix(base,cloth(kind==14?11.:14.,plate),panel);
   base*=1.-.26*stripe(abs(x),.67,.76);
 }else if(kind==7||kind==13||kind==11||kind==12||kind==3){
   base=cloth(id,pieceUV);
 }else if(kind==0||kind==5||kind==15){
   base*=.53+.18*sin(t*84.);
 }else{
   base*=1.-.52*seam;
   base=mix(base,vec3(.05),1.-smoothstep(.018,.039,bolt));
   base+=vec3(.48,.35,.2)*exp(-abs(bolt-.039)*310.);
 }
 vec3 color=base*grime*(vec3(.57,.54,.48)+vec3(.82,.69,.53)*key);
 float fresnel=pow(max(0.,dot(reflect(-eye,turnCamera(normal)),turnCamera(L))),53.);
 color+=vec3(.31,.125,.053)*(edge*(.16+key)+.49*fresnel);
 color=mix(color,sample0.rgb,weight);
 float flash=exp(-pow(abs(frame-181.)*.35,2.))*.04+.15*exp(-abs(tapAge-2.91)*6.);
 color+=vec3(.99,.36,.11)*max(-normal.x,0.)*flash;
 color*=1.+(energy-.65)*.32*(.27+key);
 int mode=view();
 if(mode==1)color=vec3(.77,.736,.69)*(.29+.67*key+.14*edge);
 if(mode==2)color=vec3(.98,.29,.06)*(.037*key+.06*edge+flash);
 if(mode==4){
   vec2 q=vec2(atan(local.x,local.z)*5.092958,t*12.);
   vec2 d=abs(fract(q+.5)-.5)/max(fwidth(q),vec2(.00001));
   color=mix(vec3(.03,.024,.02),vec3(.68,.54,.39),1.-smoothstep(.16,.65,min(d.x,d.y)));
 }
 pixel=vec4(color,1.);
}`
function shell(gl){
 const vertices=[],indices=[]
 // Barrel, padded sleeve, helmet, spherical bearing and beveled hard plate.
 for(const power of [.36,.58,1.,.22]){
   const start=vertices.length/4
   for(let i=0;i<=12;i++){
     const t=i/12
     const r=i===0||i===12?0:Math.pow(Math.sin(t*Math.PI),power)
     for(let j=0;j<32;j++){
       const a=Math.PI*j/16
       vertices.push(Math.cos(a),.5-.5*Math.cos(Math.PI*t),Math.sin(a),r)
       const k=start+i*32+j,l=k+(j===31?-31:1)
       if(i<12)indices.push(k,l,k+32,k+32,l,l+32)
     }
   }
 }
 const vao=gl.createVertexArray()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
 const instances=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,instances)
 for(let i=1;i<=3;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-1)*16)
   gl.vertexAttribDivisor(i,1)
 }
 gl.bindVertexArray(null)
 return {vao,instances}
}
const smooth=(a,b,v)=>{const u=Math.max(0,Math.min(1,(v-a)/(b-a)));return u*u*(3-2*u)}
function skeleton(p,f,d){
 const [,,, ,hx,hy,r,cx,cy,bx,by,...hands]=p
 const groups=[[],[],[],[]]
 const point=(x,y,z=0)=>[(x-640)*(d+z)/1152,(y-352)*(d+z)/1152,d+z]
 const unit=r*d/1152
 const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
 const add=(g,a,b,ra,rb,material,deep=1,bevel=.9)=>{
   groups[g].push(...a,unit*ra,...b,unit*rb,deep,bevel,material,side)
 }
 const side=1.-.91*smooth(59,111,f)+.72*smooth(162,209,f)-.27*smooth(248,310,f)
 const chest=point(cx,cy),belt=point(bx,by)
 const along=t=>lerp(chest,belt,t)
 add(1,point(hx,hy-.3*r),along(.02),.62,.80,0)
 add(2,point(hx,hy-1.24*r,-.014),point(hx-.04*r,hy+1.21*r,-.014),1.19,1.19,4,1.06)
 add(0,point(hx-.12*r,hy+.57*r,-.05),point(hx-.10*r,hy+.95*r,-.05),.92,.8,0,.92)
 for(const s of [-1,1]){
    const x=hx+s*r*(.83-.44*side)
    const z=-s*side*unit*.78
    add(2,point(x,hy-.41*r,z),point(x,hy+.42*r,z),.41,.41,7,.80)
    add(0,point(x,hy-.24*r,z-.02),point(x,hy+.24*r,z-.02),.24,.24,7,.65)
 }
 add(0,along(-.31),along(1.45),1.51,1.43,0,1.04)
 add(3,along(-.28),along(.68),1.60,1.52,14,.89,.67)
 add(3,along(.46),along(.92),1.68,1.6,16,.87,.72)
 add(3,along(.88),along(1.21),1.56,1.56,6,.85,.74)
 const bend=smooth(308,330,f)
 // Carry the raised breather past the ear and into the inlet.
 const breather=[[.69,.19],[.92,.135],[1.09,.15],[1.22,.21],[1.43,.399],[1.59,.55],[1.72,.67]]
 if(f<65){
   const reach=1.-smooth(49,65,f)
   const points=breather.map(([x,y])=>point(hx+r*x*reach,hy+r*(y+1.-reach),.022))
   for(let j=1;j<points.length;j++)
     add(0,lerp(points[j-1],points[j],-.16),lerp(points[j-1],points[j],1.16),.132,.132,5)
 }
 const bag=point(cx+(side*1.33+.54*bend)*r,cy-r*(.94+.80*bend),.27-.22*side)
 const base=point(bx+side*r*1.21,by-.37*r,.27-.22*side)
 add(3,bag,base,.88,.92,12,1.04,.48)
 const pack=(x,t,z)=>{const v=lerp(bag,base,t);return [v[0]+x*unit,v[1],v[2]+z*unit]}
 add(3,pack(0,.10,.66),pack(0,.94,.66),.65,.71,11,.34,.38)
 for(const s of [-1,1]){
   add(0,pack(s*.69,.11,.14),pack(s*.69,.93,.14),.21,.18,6)
   add(0,pack(s*.64,.14,.62),pack(s*.64,.92,.62),.082,.082,6)
   add(2,pack(s*.67,.12,-.16),pack(s*.67,.40,-.16),.285,.285,13,.81)
   const outlet=point(hx+s*.81*r,hy+.12*r,.068)
   const intake=pack(s*.53,.08,-.16)
   const hose=t=>{const pt=lerp(outlet,intake,t);pt[1]-=Math.sin(t*Math.PI)*unit*.26
     pt[0]+=s*unit*Math.sin(t*Math.PI)*.18;return pt}
   for(let i=0;i<10;i++)add(0,hose(i*.1-.024),hose(i*.1+.124),.11,.11,5)
 }
 for(const t of [.075,.825])add(0,pack(0,t,0),pack(0,t+.094,0),.85,.85,6,1.,.57)
 for(let i=0;i<10;i++){
   const a=i*Math.PI*.2
   const pocket=t=>{const v=along(t);return [v[0]+unit*1.17*Math.sin(a),v[1],v[2]+unit*1.14*Math.cos(a)]}
   add(3,pocket(.49),pocket(.91),.41,.40,2,.65,.48)
 }
 for(let k=0;k<2;k++){
   const sign=k===0?1:-1
   const off=sign*unit*side
   // Outer gear, lock and holster protrude beyond the pelvis and follow
   // the near thigh through the turn. The second hip carries a short box.
   const at=(extent,height)=>point(bx+sign*r*extent*(1.-.54*side),by+height*r,-off*1.14)
   add(3,at(1.47,-.52),at(1.55,.56),.45,.43,2,.93,.44)
   add(0,at(1.59,-.13),at(1.63,.04),.40,.37,6,.96,.35)
   add(3,at(1.57,.51),at(1.74,k?3.29:3.07),k?.42:.31,k?.45:.32,12,1.27,.52)
   if(k)add(3,at(1.87,1.17),at(1.96,3.18),.35,.32,0,.74,.55)
   const hip=point(bx+sign*r*(.80-side*.41),by+.25*r,-off*.62)
   const knee=point(bx+sign*r*(.97-side*.47),by+3.97*r,-off*.58)
   add(0,hip,knee,1.03,.76,0)
   add(3,lerp(hip,knee,.16),lerp(hip,knee,.78),.96,.81,1,.97,.67)
   add(2,lerp(hip,knee,.76),lerp(hip,knee,1.15),.67,.62,6)
   add(1,knee,lerp(hip,knee,2.04),.56,.39,1)
   add(3,lerp(hip,knee,1.89),lerp(hip,knee,2.15),.58,.59,0,1.52)
   const arm=[]
   for(let i=0;i<4;i++){
     const ix=k*8+i*2
     const reach=(i>1?.041:0)*smooth(180,199,f)*(1-smooth(225,253,f))
     const z=-off*(1.21+i*.136)-reach-(k===1?[0,.08,.246,.388][i]:.036)*(1-smooth(17,32,f))
     arm.push(point(hands[ix],hands[ix+1],z))
   }
   const [a,b,c,h]=arm
   const upper=t=>lerp(a,b,t),lower=t=>lerp(b,c,t),hand=t=>lerp(c,h,t)
   add(0,upper(-.36),upper(1.26),.65,.52,0)
   add(1,upper(-.57),upper(.51),.87,.83,3,.98)
   add(3,upper(.18),upper(.84),.68,.59,1,.98,.65)
   add(2,upper(.60),upper(1.33),.6,.55,5)
   add(0,lower(-.16),lower(1.13),.55,.46,0)
   add(3,lower(.05),lower(.86),.59,.49,3,.97,.61)
   add(0,lower(.77),lower(1.06),.52,.46,6)
   add(0,hand(-.27),hand(1.54),.60,.54,1,.72,.78)
   const angle=Math.atan2(h[1]-c[1],h[0]-c[0])
   for(let i=0;i<4;i++){
     const digit=t=>{const v=hand(t);const q=unit*(i-1.5)*.199
       return [v[0]+Math.sin(angle)*q,v[1]-Math.cos(angle)*q,v[2]+unit*t*.018]}
     add(0,digit(.67),digit(1.48+.078*Math.sin(i*1.35)),.118,.101,5)
   }
 }
 return groups
}
export async function createPerformer(api){
 const {gl,program,bind,texture}=api
 const shader=program(vertex,fragment)
 const geometry=shell(gl)
 const starts=[0,16,32,64,96,156,216,276,336]
 const [lib,poses,...sheets]=await Promise.all([texture('surfaces.webp?v=1'),fetch(new URL('pose.json?v=1',import.meta.url)).then(r=>r.json()),
    ...starts.map(n=>texture('suit-'+n+'.webp?v=1'))])
 const rect=gl.getUniformLocation(shader,'rect'),slot=gl.getUniformLocation(shader,'slot')
 const sampler=gl.getUniformLocation(shader,'albedo')
 const libU=gl.getUniformLocation(shader,'library'),compare=gl.getUniformLocation(shader,'visibility')
 const shadow=gl.getUniformLocation(shader,'shadow')
 const depth=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,depth)
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,960,528)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 const camera=gl.createFramebuffer()
 gl.bindFramebuffer(gl.FRAMEBUFFER,camera)
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0)
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete suit depth buffer')
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.bindTexture(gl.TEXTURE_2D,null)
 const cache=poses.map((p,f)=>{
   const d=Math.min(4.23,Math.max(1.565,178/p[6]))
   return {d,groups:skeleton(p,f,d).map(g=>new Float32Array(g))}
 })
 return function draw(s){
   const f=s.frame,i=starts.findLastIndex(k=>f>=k)
   bind(shader,s)
   gl.activeTexture(gl.TEXTURE1)
   gl.bindTexture(gl.TEXTURE_2D,lib)
   gl.uniform1i(libU,1)
   gl.uniform1i(compare,2)
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,sheets[i])
   gl.uniform1i(sampler,0)
   gl.uniform4fv(rect,poses[f].slice(0,4))
   const [x,y,w,h]=poses[f].slice(-4)
   gl.uniform4f(slot,x/w,y/h,poses[f][2]/w,poses[f][3]/h)
   gl.bindVertexArray(geometry.vao)
   gl.bindBuffer(gl.ARRAY_BUFFER,geometry.instances)
   function issue(){for(const [j,data] of cache[f].groups.entries()){
     gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
     gl.drawElementsInstanced(gl.TRIANGLES,2304,gl.UNSIGNED_SHORT,4608*j,data.length/12)
   }}
   gl.activeTexture(gl.TEXTURE2)
   if(Math.hypot(2*Math.sin(s.yaw*.5),s.pitch)>.12){
     gl.bindTexture(gl.TEXTURE_2D,lib)
     gl.bindFramebuffer(gl.FRAMEBUFFER,camera)
     gl.viewport(0,0,960,528)
     gl.clear(gl.DEPTH_BUFFER_BIT)
     bind(shader,{...s,yaw:0,pitch:0})
     gl.uniform2f(gl.getUniformLocation(shader,'resolution'),960,528)
     gl.uniform1i(shadow,1)
     issue()
     gl.bindFramebuffer(gl.FRAMEBUFFER,null)
     gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
     bind(shader,s)
   }
   gl.bindTexture(gl.TEXTURE_2D,depth)
   gl.uniform1i(shadow,0)
   issue()
   gl.activeTexture(gl.TEXTURE0)
   gl.bindVertexArray(null)
   gl.bindTexture(gl.TEXTURE_2D,null)
 }
}
