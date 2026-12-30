import {names,pose} from './rig.js?v=1'
import {makeSuit} from './suit-mesh.js?v=1'

// The same skin, bone palette and depth surfaces serve every camera.
// Each joint matrix already incorporates its inverse bind transform.
const vertex=`
layout(location=0) in vec3 rest;
layout(location=1) in vec3 unitNormal;
layout(location=2) in vec4 swatch;
layout(location=3) in vec3 bones;
uniform mat4 joints[${names.length}];
out vec3 body, bindPoint, normal;
out vec3 bary;
flat out vec4 coating;
void main(){
 mat4 skin=joints[int(bones.x)]*(1.-bones.z)+joints[int(bones.y)]*bones.z;
 body=anchored((skin*vec4(rest,1.)).xyz);
 normal=normalize(mat3(skin)*unitNormal);
 bindPoint=rest;
 coating=swatch;
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 gl_Position=project(body);
}`
const fragment=`
in vec3 body,bindPoint,normal,bary;
flat in vec4 coating;
uniform vec4 rect,slot;
uniform sampler2D albedo,library;
out vec4 pixel;
float noise(vec3 q){
 q=fract(q*.1031);
 q+=dot(q,q.zyx+33.33);
 return fract((q.x+q.y)*q.z);
}
void main(){
 vec3 n=normalize(normal);
 vec3 eye=normalize(-cameraPoint(body));
 vec3 v=turnCamera(n);
 float facing=abs(dot(v,eye));
 float edge=pow(1.-min(facing,1.),3.);
 vec3 light=normalize(vec3(.96,-.68,.40));
 float key=clamp(dot(n,light)*.88+.08,0.,1.);
 vec3 refl=reflect(-eye,v);
 float spec=pow(max(dot(refl,turnCamera(light)),0.),51.);
 float rim=pow(max(dot(n,normalize(vec3(.65,-.54,.95))),0.),3.);
 float fill=max(dot(n,normalize(vec3(-.55,-.24,-.71))),0.);
 float ash=noise(floor(bindPoint*310.));
 float grain=noise(floor(bindPoint*961.));
 float grime=.91+.052*ash+.075*grain-.12*smoothstep(-.61,-.03,bindPoint.y);
 float finish=coating.a;
 // Re-use small source-derived fabric and enamel patches in the bind
 // frame. This pattern cannot swim over the surface as the bones move.
 float tile=finish<.05?(finish<.035?0.:2.):finish<.14?5.:finish>.59?9.:6.;
 vec3 s=bindPoint;
 vec2 uv=vec2(s.x+.57*s.z,s.y+.39*s.z);
 uv=abs(fract(uv*vec2(1.92,1.68)+.21)*2.-1.);
 vec2 cell=vec2(mod(tile,4.),floor(tile/4.));
 vec3 pat=texture(library,(cell+.04+.92*uv)*.25).rgb;
 float reference=tile==0.?.114:tile==2.?.187:tile==5.?.064:tile==9.?.151:.31;
 float worn=clamp(dot(pat,vec3(.31,.58,.11))/reference,.28,1.47);
 float weather=mix(1.,worn,finish<.05?.68:.44);
 float stitches=sin(383.*s.y+12.*sin(s.x*27.)+sin(s.z*41.));
 float cloth=finish<.05?1.:0.;
 grime*=weather*(1.+(.058*stitches-.035)*cloth);
 float contact=1.-.68*smoothstep(-.18,.0,bindPoint.y);
 vec3 diffuse=coating.rgb*grime*contact;
 vec3 c=diffuse*(vec3(.384,.315,.29)+vec3(.73,.54,.39)*key+vec3(.085,.08,.085)*fill);
 c+=diffuse*vec3(.31,.105,.016)*max(0.,n.y);
 c+=vec3(1.,.59,.32)*(.18*rim+.58*edge*key+.78*spec*finish);
 c+=vec3(.12,.059,.021)*pow(edge,.55)*(.5+rim);
 c*=1.-.21*exp(-pow(abs(s.y+1.07)*12.,2.));
 c+=vec3(.054,.029,.012)*max(.0,grain-.73)*max(.0,ash-.63)*4.;
 if(finish==1.){
   // Curved coated glass carries a thin reflected lava horizon.
   float bright=exp(-24.*abs(refl.y-.10-.028*sin(9.*refl.x)));
   c=vec3(.024,.028,.043)+vec3(.20,.126,.083)*smoothstep(.35,1.,refl.x)
     +vec3(.18,.055,.012)*bright+vec3(.75,.56,.33)*spec+vec3(.23,.15,.084)*edge;
 }
 if(finish>1.)c=coating.rgb;
 float flash=.17*exp(-.135*abs(frame-181.))+.10*exp(-.12*abs(frame-115.));
 c+=vec3(.84,.29,.057)*flash*max(0.,-n.x);
 // View-aligned photometric detail terminates before a grazing ray.
 // Rear-facing material, silhouette and joint seams are fully geometric.
 vec2 q=(body.xy/body.z*1152.+vec2(640.,352.)-rect.xy)/rect.zw;
 vec4 dyed=texture(albedo,slot.xy+clamp(q,0.,1.)*slot.zw);
 float coverage=step(0.,min(min(q.x,q.y),min(1.-q.x,1.-q.y)));
 float photo=1.-smoothstep(.001,.64,inspection());
 c=mix(c,dyed.rgb,coverage*photo*smoothstep(.16,.73,dyed.a));
 c*=1.+(energy-.65)*(.17+.29*key);
 int mode=view();
 if(mode==1)c=vec3(.72,.706,.684)*(.36+.55*key+.15*fill+.15*edge)*contact;
 if(mode==2)c=vec3(.98,.29,.06)*(.036*key+.06*edge+flash);
 if(mode==4){
   float d=min(bary.x,min(bary.y,bary.z));
   float line=1.-smoothstep(0.,max(fwidth(d)*.70,.0001),d);
   c=mix(vec3(.033,.025,.02),vec3(.71,.53,.365),line);
 }
 pixel=vec4(c,1.);
}`
export async function createPerformer(api,tracking){
 const {gl,bind,program,texture}=api
 const shader=program(vertex,fragment)
 const starts=[0,16,32,64,96,156,216,276,336]
 const ready=Promise.all(starts.map(n=>texture('suit-'+n+'.webp?v=1')))
 const vertices=makeSuit()
 const vao=gl.createVertexArray()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
 for(const [i,count,start] of [[0,3,0],[1,3,3],[2,4,6],[3,3,10]]){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,count,gl.FLOAT,false,52,start*4)
 }
 gl.bindVertexArray(null)
 const [sheets,poses,library]=await Promise.all([ready,tracking,texture('surfaces.webp?v=1')])
 const u=Object.fromEntries(['albedo','library','joints','slot','rect'].map(k=>[k,gl.getUniformLocation(shader,k)]))
 const cache=[]
 const count=vertices.length/13
 return s=>{
    const f=s.frame,p=poses[f]
    const matrices=cache[f]??=pose(s,p).matrices
    bind(shader,s)
    gl.uniformMatrix4fv(u.joints,false,matrices)
    const [x,y,w,h]=p.slice(-4)
    gl.uniform4fv(u.rect,p,0,4)
    gl.uniform4f(u.slot,x/w,y/h,p[2]/w,p[3]/h)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D,library)
    gl.uniform1i(u.library,1)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D,sheets[starts.findLastIndex(k=>f>=k)])
    gl.uniform1i(u.albedo,0)
    gl.bindVertexArray(vao)
    gl.drawArrays(gl.TRIANGLES,0,count)
    gl.bindVertexArray(null)
    gl.bindTexture(gl.TEXTURE_2D,null)
 }
}
