import {names,pose} from './rig.js?v=2'
import {skinBuffer} from './skin-buffer.js?v=2901'

// Bind positions double as material coordinates. Use the cofactor for
// normals so a nonuniform forearm stretch cannot move a panel highlight.
const vertex=`
layout(location=0) in vec3 encoded;
layout(location=1) in vec3 unitNormal;
layout(location=2) in float surface;
layout(location=3) in vec2 bones;
layout(location=4) in float weight;
layout(location=5) in float ambient;
uniform mat4 joints[${names.length}];
uniform vec4 materials[16];
out vec3 body, bindPoint, normal, bary, axis;
out float visibility;
flat out vec4 coating;
void main(){
 vec3 rest=encoded/30000.-vec3(0.,1.,0.);
 mat4 skin=joints[int(bones.x)]*(1.-weight)+joints[int(bones.y)]*weight;
 body=anchored((skin*vec4(rest,1.)).xyz);
 mat3 m=mat3(skin);
 mat3 invT=mat3(cross(m[1],m[2]),cross(m[2],m[0]),cross(m[0],m[1]));
 vec3 h=invT*unitNormal;
 normal=length(h)>.0001?normalize(h):unitNormal;
 bindPoint=rest;
 coating=materials[int(surface)];
 visibility=ambient;
 axis=abs(unitNormal);
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 gl_Position=project(body);
}`
const fragment=`
in vec3 body,bindPoint,normal,bary,axis;
in float visibility;
flat in vec4 coating;
uniform float studio,lightAngle;
uniform sampler2D detail;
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

void main(){
 vec3 n=normalize(normal);
 vec3 v=normalize(-cameraPoint(body));
 // Invert the two camera rotations to light in a fixed world frame.
 vec3 eye=vec3(dot(v,turnCamera(vec3(1,0,0))),dot(v,turnCamera(vec3(0,1,0))),dot(v,turnCamera(vec3(0,0,1))));
 vec3 s=bindPoint;
 float finish=coating.a;
 float fabric=1.-step(.05,finish);
 float metal=step(.5,finish);
 float paint=step(.22,finish)*(1.-metal);
 float ao=.19+.81*smoothstep(.03,1.04,visibility);
 vec3 w=pow(axis,vec3(4.));
 w/=max(.0001,w.x+w.y+w.z);
 vec3 q=s*1.91+vec3(.53,.08,.55);
 vec3 wear=w.x*texture(detail,fract(q.yz),-0.65).rgb+
           w.y*texture(detail,fract(q.zx),-0.65).rgb+
           w.z*texture(detail,fract(q.xy),-0.65).rgb;
 vec2 st=vec2(s.x+.568*s.z,s.y+.44*s.z);
 vec3 dirt=texture(detail,fract(st*.97+.32)).rgb;
 float grime=.71+.27*wear.r+.15*dirt.r;
 float pit=smoothstep(.27,.78,wear.g+.13*dirt.g+.08*(1.-ao));
 float scuff=smoothstep(.13,.49,wear.g)*paint;
 vec3 dye=coating.rgb;
 dye=mix(dye,vec3(.73,.68,.604),scuff*.63);
 dye=mix(dye,vec3(.143,.127,.113),pit*.9);
 dye*=grime*(.84+.16*ao)*mix(1.,.74+.41*wear.b,fabric);
 float soot=smoothstep(-.535,-.055,s.y);
 dye*=1.-soot*(.32-.12*dirt.r);
 // Perturb only the short wavelengths. The filtering footprint grows with distance.
 vec3 perturb=vec3(wear.r,wear.b,dirt.r)-.5;
 n=normalize(n+perturb*(.046+.12*fabric+.043*scuff));
 float facing=clamp(abs(dot(n,eye)),.0,1.);
 float edge=pow(1.-facing,3.);
 vec3 source=mix(vec3(.93,-.62,.5),vec3(-.65,-.88,-.86),studio);
 float a=cos(lightAngle),b=sin(lightAngle);
 source.xz=mat2(a,b,-b,a)*source.xz;
 vec3 light=normalize(source);
 vec3 secondary=normalize(mix(vec3(-.65,-.32,-.75),vec3(.87,-.38,.54),studio));
 float key=smoothstep(-.21,1.1,dot(n,light));
 float fill=smoothstep(-.19,1.08,dot(n,secondary));
 vec3 refl=reflect(-eye,n);
 vec3 r=refl;
 r.xz=mat2(a,-b,b,a)*r.xz;
 float rough=clamp(.83-.6*finish+.17*(dirt.r-.5)+pit*.12,.12,1.);
 float spec=pow(max(0.,dot(refl,light)),mix(188.,8.,rough*rough));
 float rim=pow(max(0.,dot(refl,secondary)),26.);
 float contact=1.-.77*smoothstep(-.105,.0,s.y);
 vec3 direct=mix(vec3(.79,.526,.322),vec3(.80,.796,.77),studio);
 vec3 second=mix(vec3(.17,.165,.18),vec3(.50,.32,.195),studio);
 vec3 diffuse=mix(vec3(.303,.249,.24),vec3(.465,.491,.552),studio)*ao;
 diffuse+=mix(vec3(.27,.082,.019),vec3(.054,.05,.047),studio)*max(0.,n.y)*ao;
 diffuse+=(direct*key+second*fill)*(.21+.79*ao);
 vec3 c=diffuse*dye;
 vec3 env=environment(r,rough*.24);
 c+=ao*(spec*direct*(.08+.59*finish)+rim*second*(.12+.65*finish));
 c+=ao*env*(finish*(.10+.23*metal)+edge*(.12+.08*metal));
 c+=edge*(.057+.20*key+.16*fill)*mix(vec3(1.,.546,.32),vec3(.841,.89,1.),studio)*ao;
 if(finish==1.){
   vec3 glass=environment(r,.001);
   float fresnel=.24+.56*edge;
   c=vec3(.012,.016,.024)+glass*vec3(.79,.93,1.)*fresnel+.65*direct*pow(spec,4.);
   c+=vec3(.068,.081,.10)*smoothstep(.33,.92,-r.y);
 }
 if(finish>1.)c=coating.rgb;
 c*=contact;
 float flash=(1.-studio)*(.17*exp(-.135*abs(frame-181.))+.10*exp(-.12*abs(frame-115.)));
 c+=vec3(.84,.29,.057)*flash*max(0.,-n.x);
 c*=1.+(energy-.65)*(.17+.29*key);
 int mode=view();
 if(mode==1)c=vec3(.81,.794,.768)*(.31+.57*key+.19*fill+.15*edge)*contact*(.29+.71*ao);
 if(mode==2)c=vec3(.98,.29,.06)*(.036*key+.06*edge+flash);
 if(mode==4){
   float d=min(bary.x,min(bary.y,bary.z));
   float line=1.-smoothstep(0.,max(fwidth(d)*.64,.0001),d);
   c=mix(vec3(.041,.036,.037),vec3(.74,.591,.402)*(.62+.38*key),line);
 }
 pixel=vec4(c,1.);
}`
export async function createPerformer(api,tracking,studio=false){
 const {gl,bind,program,texture}=api
 const shader=program(vertex,fragment)
 const [poses,detail,draw]=await Promise.all([tracking,texture('surface-detail.webp?v=1'),skinBuffer(gl,shader)])
 const u=Object.fromEntries(['detail','joints','studio','lightAngle'].map(k=>[k,gl.getUniformLocation(shader,k)]))
 const cache=[]
 return s=>{
    const f=s.frame,p=poses[f]
    const matrices=cache[f]??=pose(s,p).matrices
    bind(shader,s)
    gl.uniformMatrix4fv(u.joints,false,matrices)
    gl.uniform1f(u.studio,studio?1:0)
    gl.uniform1f(u.lightAngle,s.lightAngle||0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,detail)
    gl.uniform1i(u.detail,0)
    draw(s.pass===4)
    gl.bindTexture(gl.TEXTURE_2D,null)
 }
}
