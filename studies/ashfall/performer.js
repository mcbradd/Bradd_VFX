import {names,pose} from './rig.js?v=3'
import {skinBuffer} from './operator-buffer.js?v=3202'

// Bind positions double as material coordinates. Use the cofactor for
// normals so a nonuniform forearm stretch cannot move a panel highlight.
const vertex=`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 tangent;
layout(location=3) in vec2 texcoord;
layout(location=4) in vec4 bones;
layout(location=5) in vec4 weight;
uniform mat4 joints[${names.length}];
out vec3 world,rest,N,T,bary;
out vec2 uv;
out float handed;
void main(){
 vec3 axis=vec3(1.,-1.,-1.);
 rest=position*axis;
 mat4 skin=joints[int(bones.x)]*weight.x+joints[int(bones.y)]*weight.y+
           joints[int(bones.z)]*weight.z+joints[int(bones.w)]*weight.w;
 world=anchored((skin*vec4(rest,1.)).xyz);
 mat3 m=mat3(skin);
 mat3 invT=mat3(cross(m[1],m[2]),cross(m[2],m[0]),cross(m[0],m[1]));
 N=normalize(invT*(normal*axis));
 T=normalize(m*(tangent.xyz*axis));
 handed=tangent.w;
 uv=texcoord;
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 gl_Position=project(world);
}`
const fragment=`
in vec3 world,rest,N,T,bary;
in vec2 uv;
in float handed;
uniform float studio,lightAngle;
uniform sampler2D paint,bump,surface,detail;
out vec4 pixel;
float boxLight(vec2 q,vec2 size,float blur){
 vec2 d=abs(q)-size;
 return 1.-smoothstep(0.,blur,max(d.x,d.y));
}
vec3 environment(vec3 r,float spread){
 float above=1.-smoothstep(-.3,.08,r.y);
 float slope=.06*sin(11.*r.x+2.*r.z)+.019*sin(29.*r.x-4.*r.z);
 float hot=exp(-abs(r.y-.13-slope)*mix(52.,9.,spread));
 vec3 sky=mix(vec3(.041,.033,.031),vec3(.16,.18,.21),above);
 sky+=vec3(.87,.39,.13)*hot*(.65+.35*sin(15.*r.x));
 vec3 room=mix(vec3(.055,.056,.068),vec3(.155,.183,.23),above);
 vec3 env=mix(sky,room,studio);
 float strip=boxLight(r.xy-vec2(-.59,-.31),vec2(.057,.38),.012+spread);
 float ceiling=boxLight(r.xy-vec2(.15,-.74),vec2(.45,.042),.025+spread);
 float wall=boxLight(r.xy-vec2(.68,-.13),vec2(.145,.49),.022+spread);
 float pane=boxLight(r.xy-vec2(-.59,-.31),vec2(.28,.39),.022+spread);
 float bars=boxLight(r.xy-vec2(-.7,-.31),vec2(.013,.39),.006+spread*.4);
 env+=mix(vec3(.67,.36,.18),vec3(.82,.91,1.),studio)*
     ((.22*pane+.31*bars+.39*strip)*smoothstep(.0,.28,-r.z)+.54*ceiling);
 env+=mix(vec3(.98,.49,.21),vec3(1.,.87,.64),studio)*wall*smoothstep(-.08,.18,r.z);
 return env;
}


// Trowbridge-Reitz distribution, Smith visibility and Schlick Fresnel.
// Lights and indirect energy are evaluated in linear space.
vec3 fresnel(vec3 base,float cosine){
 return base+(1.-base)*pow(1.-clamp(cosine,0.,1.),5.);
}
vec3 brdf(vec3 n,vec3 v,vec3 l,vec3 base,vec3 f0,float rough){
 vec3 h=normalize(v+l);
 float nv=max(.025,dot(n,v)),nl=max(0.,dot(n,l)),nh=max(0.,dot(n,h));
 float a=rough*rough,aa=a*a;
 float d=nh*nh*(aa-1.)+1.;
 float D=aa/(3.14159*d*d+.00001);
 float V=.5/(nl*sqrt(nv*nv*(1.-aa)+aa)+nv*sqrt(nl*nl*(1.-aa)+aa)+.0001);
 vec3 F=fresnel(f0,dot(h,v));
 return ((1.-F)*base*.31831+D*V*F)*nl;
}
void main(){
 vec3 v=normalize(-cameraPoint(world));
 vec3 eye=vec3(dot(v,turnCamera(vec3(1,0,0))),dot(v,turnCamera(vec3(0,1,0))),dot(v,turnCamera(vec3(0,0,1))));
 vec3 n=normalize(N);
 vec3 t=normalize(T-dot(T,n)*n);
 vec3 b=cross(n,t)*sign(handed);
 vec3 delta=texture(bump,uv).xyz*2.-1.;
 vec3 finish=texture(surface,uv).rgb;
 vec3 color=texture(paint,uv).rgb;
 vec3 wear=texture(detail,fract(2.07*vec2(rest.x+.518*rest.z,rest.y+.62*rest.z))).rgb;
 float visor=(1.-smoothstep(-1.67,-1.635,rest.y))*(1.-smoothstep(-.099,-.036,rest.z))*
   (1.-smoothstep(.126,.164,abs(rest.x)))*(1.-smoothstep(.19,.35,max(color.r,color.g)));
 float textile=(1.-smoothstep(.16,.44,color.r))*(1.-visor);
 float chip=smoothstep(.28,.72,wear.g)*(1.-visor);
 float rough=clamp(.28+.48*finish.g+.14*textile+.11*chip+.14*(wear.r-.5),.28,.93);
 rough=mix(rough,.153,visor);
 float metal=clamp(finish.b*.72+.16*chip,0.,.92);
 float ao=.18+.82*finish.r;
 float dirt=.92+.15*wear.r-.14*smoothstep(-.44,-.035,rest.y);
 color=mix(color,vec3(.19,.155,.112),chip*.81);
 color*=dirt*(.98+.09*(wear.b-.5)*textile);
 color=mix(color,vec3(.02,.026,.042),visor);
 delta.xy*=mix(.49,.016,visor);
 delta.xy+=(wear.rb-.5)*(.024+.067*textile)*(1.-visor);
 n=normalize(mat3(t,b,n)*delta);
 if(dot(n,eye)<0.)n=-n;
 float facing=clamp(dot(n,eye),0.,1.);
 vec3 base=pow(color,vec3(2.2));
 vec3 f0=mix(vec3(.043),base,metal);
 vec3 diffuse=base*(1.-metal);
 float a=cos(lightAngle),s=sin(lightAngle);
 vec3 key=mix(vec3(.96,-.45,.56),vec3(-.76,-.84,-.81),studio);
 key.xz=mat2(a,s,-s,a)*key.xz;
 vec3 fill=mix(vec3(-.68,-.41,-.64),vec3(.84,-.35,-.43),studio);
 vec3 rim=mix(vec3(.4,-.28,.88),vec3(.42,-.13,.84),studio);
 vec3 reflectRay=reflect(-eye,n);
 reflectRay.xz=mat2(a,-s,s,a)*reflectRay.xz;
 vec3 reflectance=environment(reflectRay,rough*rough*.34);
 vec3 h=brdf(n,eye,normalize(key),diffuse,f0,rough)*mix(vec3(3.83,1.86,.78),vec3(3.2,3.12,3.04),studio);
 h+=brdf(n,eye,normalize(fill),diffuse,f0,rough)*mix(vec3(.63,.458,.356),vec3(1.18,1.22,1.31),studio);
 h+=brdf(n,eye,normalize(rim),diffuse,f0,rough)*mix(vec3(1.65,.63,.241),vec3(2.76,1.65,.9),studio);
 float bounce=pow(max(.0,n.y),2.);
 vec3 sky=mix(vec3(.122,.079,.062),vec3(.24,.253,.29),studio)*(.84-.16*n.y);
 sky+=mix(vec3(.37,.071,.009),vec3(.13,.12,.107),studio)*bounce;
 vec3 lit=h*(.43+.57*ao)+diffuse*sky*ao;
 lit+=reflectance*fresnel(f0,facing)*ao*(.15+.72*(1.-rough)+.16*metal);
 float flash=(1.-studio)*(.47*exp(-.131*abs(frame-181.))+.25*exp(-.125*abs(frame-115.)));
 lit+=vec3(1.,.315,.067)*flash*max(0.,-n.x)*(.06+diffuse);
 lit*=1.+(energy-.65)*.35;
 float contact=1.-.77*smoothstep(-.089,.0,rest.y);
 lit*=contact;
 vec3 c=pow(max(vec3(0.),lit*(1.+lit*.18)/(1.+lit*.72)),vec3(.454545));
 c=mix(c,c*.37+reflectance*vec3(.16,.20,.23)+vec3(.007,.013,.025),visor);
 int mode=view();
 if(mode==1)c=vec3(.82,.81,.79)*(.35+.48*max(0.,dot(n,normalize(key)))+.18*max(0.,dot(n,normalize(fill))))*contact*(.41+.59*ao);
 if(mode==2)c=vec3(.98,.29,.06)*(.045*bounce+.03*pow(1.-facing,3.)+flash);
 if(mode==4){
   float d=min(bary.x,min(bary.y,bary.z));
   float line=1.-smoothstep(0.,max(fwidth(d)*.64,.0001),d);
   c=mix(vec3(.041,.036,.037),vec3(.74,.591,.402)*(.62+.38*facing),line);
 }
 pixel=vec4(c,1.);
}`
export async function createPerformer(api,tracking,studio=false){
 const {gl,bind,program,texture}=api
 const shader=program(vertex,fragment)
 const [poses,detail,draw]=await Promise.all([tracking,texture('surface-detail.webp?v=1'),skinBuffer(gl,shader,names)])
 const u=Object.fromEntries(['detail','joints','studio','lightAngle'].map(k=>[k,gl.getUniformLocation(shader,k)]))
 const cache=[]
 return s=>{
    const f=s.frame,p=poses[f]
    const matrices=cache[f]??=pose(s,p).matrices
    bind(shader,s)
    gl.uniformMatrix4fv(u.joints,false,matrices)
    gl.uniform1f(u.studio,studio?1:0)
    gl.uniform1f(u.lightAngle,s.lightAngle||0)
    gl.activeTexture(gl.TEXTURE3)
    gl.bindTexture(gl.TEXTURE_2D,detail)
    gl.uniform1i(u.detail,3)
    draw(s.pass===4)
    gl.bindTexture(gl.TEXTURE_2D,null)
 }
}
