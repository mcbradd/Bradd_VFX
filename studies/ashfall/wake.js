// The wake has a swept, closed cross-section. Each ring is expressed in
// the calibrated lens, including the change in depth from the stone back
// to the lip. The far side of the wake is inferred from the local density.
const vs=`
uniform vec4 section[65];
uniform vec2 distanceRange;
uniform vec3 impactShift;
out vec3 uvw;
out vec3 position;
void main(){
 int i=gl_VertexID/24;
 float t=float(i)/64.;
 float a=float(gl_VertexID%24)*.2617993878;
 vec4 p=section[i];
 vec2 radial=vec2(sin(a),-cos(a));
 float swirl=wind-.5;
 float z=mix(distanceRange.x,distanceRange.y,t);
 float radius=length(p.zw)*z/1152.;
 vec2 shift=vec2(swirl*t*118.+(flow-.65)*13.*sin(t*8.+frame*.08),0.);
 position=lift(p.xy+shift+p.zw*radial.x,max(.2,z+radius*radial.y));
 position+=impactShift*pow(1.-t,2.);
 uvw=vec3(radial.x,t,radial.y);
 gl_Position=project(position);
}`
const fs=`
in vec3 uvw;
in vec3 position;
uniform sampler2D density;
uniform sampler3D turbulence;
out vec4 pixel;
void main(){
 if(view()==1||view()==4)discard;
 float t=uvw.y;
 float tilt=smoothstep(.06,.54,length(vec2(2.*sin(yaw*.5),pitch)));
 if(uvw.z>0. && tilt<.02)discard;
 float angle=(frame-111.);
 vec2 cell=vec2(mod(angle,20.),floor(angle/20.));
 vec2 uv=clamp(vec2(.5+.5*uvw.x,t),vec2(.006,.002),vec2(.994,.998));
 vec4 source=texture(density,(uv+cell)/vec2(20.,5.));
 vec3 transport=position*1.4+vec3(t+.05*wind,frame*.008*flow,0.);
 float turb=texture(turbulence,transport).r*.67+texture(turbulence,transport*3.07).g*.33;
 float rim=1.-smoothstep(.64,1.,abs(uvw.x)+.24*(turb-.5));
 float mouthFade=mix(.64,.93,smoothstep(114.,139.,frame));
 float extinction=source.a*rim*(1.-smoothstep(mouthFade,.999,t));
 float coverage=1.-exp(-5.*extinction);
 if(uvw.z>0.)coverage*=tilt;
 float air=smoothstep(181.,195.,frame);
 float direct=clamp((energy+.07)/.72,0.,1.);
 float transmission=mix(1.,.53,tilt);
 vec3 c=source.rgb*mix(.47,1.36,energy);
 c*=1.+(.036+.3*tilt)*(turb-.5);
 if(view()==2)c*=smoothstep(.04,.27,max(c.r,c.g));
 pixel=vec4(c,coverage*direct*transmission*(1.-air));
}`
export async function createWake(api,field){
 const {gl,bind,program,texture}=api
 const pipeline=program(vs,fs)
 const [data,atlas]=await Promise.all([
   fetch(new URL('wake.bin?v=1',import.meta.url)).then(async r=>{
     if(!r.ok)throw Error('Missing wake coordinates')
     return new Int16Array(await r.arrayBuffer())
   }),texture('wake.webp?v=1')])
 if(data.length!==85*65*4)throw Error('Wrong wake calibration')
 const sections=Float32Array.from(data,x=>x/16)
 const u=Object.fromEntries(['density','turbulence','distanceRange','section','impactShift'].map(k=>[k,gl.getUniformLocation(pipeline,k)]))
 const mesh=gl.createVertexArray()
 gl.bindVertexArray(mesh)
 const faces=[]
 for(let i=0;i<64;i++)for(let j=0;j<24;j++){
   const k=i*24+j,next=i*24+(j+1)%24
   faces.push(k,k+24,next,next,k+24,next+24)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW)
 gl.bindVertexArray(null)
 return s=>{
   const f=s.frame
   if(f<111||f>195||s.pass===1||s.pass===4)return
   const phase=Math.min(1,(f-111)/70)
   const z=7.5-4.9*phase**1.7-.16*Math.max(0,Math.min(1,(f-176)/5))
   const offset=(f-111)*260
   bind(pipeline,s)
   gl.uniform4fv(u.section,sections,offset,260)
   gl.uniform2f(u.distanceRange,z+.06,7.57)
   gl.uniform3fv(u.impactShift,s.impactShift)
   gl.uniform1i(u.density,0)
   gl.uniform1i(u.turbulence,1)
   gl.activeTexture(gl.TEXTURE1)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,atlas)
   gl.bindVertexArray(mesh)
   gl.depthMask(false)
   gl.enable(gl.BLEND)
   gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0)
   gl.blendFunc(gl.ONE,gl.ZERO)
   gl.disable(gl.BLEND)
   gl.depthMask(true)
   gl.bindVertexArray(null)
   gl.bindTexture(gl.TEXTURE_2D,null)
 }
}
