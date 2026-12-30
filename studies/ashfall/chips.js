// Coarse glass glints and powder maxima measured against the local smoke.
// Their long axes follow the shutter streaks. Depth and spin are estimates.
// The continuous ballistic shower is simulated separately in hatch.js.
const vertex=`
layout(location=0) in vec4 major;
layout(location=1) in vec3 minor;
uniform vec3 impactShift;
out vec3 normal;
out vec3 radiance;
out float opacity;
void main(){
 int v=gl_VertexID%3;
 int face=gl_VertexID/3;
 float age=(frame-181.)/24.;
 float a=major.z/8192.;
 vec2 center=major.xy/16.;
 float spin=.24*sin(1.4*age+4.*a);
 vec2 shift=vec2(age*(wind-.5)*116.,0.);
 float extent=length(center-vec2(208.,429.));
 float depth=2.435-.0014*extent-.35*age+.083*sin(.022*center.x+.7*age);
 vec3 shape=vec3(major.w,minor.x,minor.x*.74)/128.;
 vec3 p=vec3(0.);
 p[v]=((face>>v)&1)==0?-1.:1.;
 normal=p;
 vec3 q=p*shape;
 q.yz=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*q.yz;
 q.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xy;
 vec3 pos=lift(center+shift,depth)+q*depth/1152.;
 pos+=impactShift;
 gl_Position=project(pos);
 opacity=minor.z/1024.;
 radiance=vec3(1.28,1.,.84)*minor.y/255.*(.55+.7*energy);
}`
const fragment=`
in vec3 normal;
in vec3 radiance;
in float opacity;
out vec4 pixel;
void main(){
 float coverage=1.-smoothstep(.08,1.,length(normal.xy));
 vec3 c=radiance;
 if(view()==1)c=vec3(.53);
 if(view()==4)c=vec3(.49,.83,.89);
 pixel=vec4(c,opacity*coverage);
}`
export async function createChips(api){
 const {gl,bind,program}=api
 const pipeline=program(vertex,fragment)
 const r=await fetch(new URL('chips.bin?v=2',import.meta.url))
 if(!r.ok)throw Error('Missing shard measurements')
 const bytes=await r.arrayBuffer()
 const cuts=new Uint32Array(bytes,0,34)
 if(bytes.byteLength!==136+cuts[33]*14)throw Error('Incomplete shard measurements')
 const shift=gl.getUniformLocation(pipeline,'impactShift')
 const mesh=gl.createVertexArray()
 gl.bindVertexArray(mesh)
 const shards=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,shards)
 gl.bufferData(gl.ARRAY_BUFFER,new Int16Array(bytes,136),gl.STATIC_DRAW)
 for(let a=0;a<2;a++){
   gl.enableVertexAttribArray(a)
   gl.vertexAttribDivisor(a,1)
 }
 gl.bindVertexArray(null)
 return s=>{
   const f=s.frame-181
   if(f<0||f>=33)return
   bind(pipeline,s)
   gl.uniform3fv(shift,s.impactShift)
   gl.bindVertexArray(mesh)
   gl.bindBuffer(gl.ARRAY_BUFFER,shards)
   gl.vertexAttribPointer(0,4,gl.SHORT,false,14,14*cuts[f])
   gl.vertexAttribPointer(1,3,gl.SHORT,false,14,14*cuts[f]+8)
   gl.depthMask(false)
   gl.enable(gl.BLEND)
   gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
   gl.drawArraysInstanced(gl.TRIANGLES,0,24,cuts[f+1]-cuts[f])
   gl.blendFunc(gl.ONE,gl.ZERO)
   gl.disable(gl.BLEND)
   gl.depthMask(true)
   gl.bindVertexArray(null)
 }
}
