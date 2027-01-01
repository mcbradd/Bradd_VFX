// Metres, positive Y down. Both fields are rebuilt from the current exposure.
// No readbacks or simulation history. See docs/ashfall-contact.md.
const banks=`
uniform highp sampler2D relief;
out vec4 result;
float bed(vec2 q){return textureLod(relief,q,0.).r*8.-4.;}
void main(){
 vec2 uv=gl_FragCoord.xy/vec2(textureSize(relief,0));
 vec2 n=normalWind()/14.,side=across(n);
 float y=bed(uv);
 // Horizon slopes looking downwind (back pressure) and upwind
 // (separation). Include the short faces of individual clinker blocks.
 float bank=0.,lee=0.;
 for(int i=1;i<=8;i++){
   float r=float(i)*(.026+float(i)*.015);
   bank=max(bank,(y-bed(uv-n*r))/(.085+.41*r));
   lee=max(lee,(y-bed(uv+n*r))/(.062+.24*r));
 }
 vec2 a=uv-.15*n;
 float crossSlope=(bed(a+side*.13)-bed(a-side*.13))*3.4;
 // Signed pressure and lateral spill. Encode Y in two channels so
 // the LINEAR sampler interpolates the decoded elevation to sub-mm.
 float h=clamp(.5+y*.125,0.,1.)*255.;
 result=vec4(floor(h)/255.,fract(h),.5+.5*(min(1.,bank)-min(1.,lee)),.5+.5*crossSlope);
}
`

// Sweep the animated pressure suit along the wind. Resolve its depth
// interval and transverse normal in a crosswind section. These proxies
// share the actual take's skin matrices, including bent knees and toes.
const suit=`
uniform highp sampler2D sources;
out vec4 result;
vec3 joint(int i){return texelFetch(sources,ivec2(int(frame),i),0).xyz;}
float nearSide=-3.,farSide=3.,closest=1.,lateral=0.;
void limb(vec2 xy,vec2 n,vec3 a,vec3 b,float radius){
 vec3 ab=b-a;
 vec2 axis=vec2(dot(ab.xz,across(n)),ab.y);
 vec2 r=xy-vec2(dot(a.xz,across(n)),a.y);
 float u=clamp(dot(r,axis)/max(.000001,dot(axis,axis)),0.,1.);
 r-=axis*u;
 float d=length(r)-radius;
 float z=dot((a+u*ab).xz,n);
 float span=sqrt(max(0.,radius*radius-dot(r,r)));
 if(d<closest){
   lateral=clamp(r.x/radius,-1.,1.);
   if(closest>0.&&d<=0.){nearSide=-3.;farSide=3.;}
   closest=d;
   if(d>0.){nearSide=z;farSide=z;}
 }
 if(d<=0.){
   nearSide=max(nearSide,z+span);
   farSide=min(farSide,z-span);
 }
}
void main(){
 vec2 xy=gl_FragCoord.xy/vec2(256,144)*vec2(4.,2.25)-vec2(2.,2.25);
 vec2 n=normalWind();
 vec3 pelvis=joint(8),chest=joint(7),pack=joint(6);
 limb(xy,n,joint(9),joint(9),.206);
 limb(xy,n,pelvis,chest,.207);
 limb(xy,n,pack,pack+vec3(0.,.17,0.),.153);
 for(int i=0;i<2;i++){
   vec3 elbow=joint(10+i),foot=joint(1+i),knee=joint(14+i);
   limb(xy,n,joint(12+i),elbow,.114);
   limb(xy,n,elbow,joint(4+i),.099);
   limb(xy,n,joint(16+i),knee,.128);
   limb(xy,n,knee,foot,.105);
   limb(xy,n,foot,joint(18+i),.107);
 }
 result=vec4(.5+nearSide/6.,.5+farSide/6.,.5+closest,.5+.5*lateral);
}
`

export const boundaries=`
uniform highp sampler2D transport,section;
const vec2 rail=vec2(.31,.951),face=vec2(.951,-.31);
vec2 labFrame(vec2 q){
 q+=vec2(1.28,.94);
 return vec2(dot(q,rail),dot(q,face))+vec2(1.116,1.107);
}
const vec2 shell=vec2(1.793,1.182);
bool insideLab(vec3 p){
 vec2 d=abs(labFrame(p.xz))-shell;
 return max(d.x,d.y)<0.&&p.y> -2.536;
}
vec3 surfaceFlow(vec2 q){
 vec4 t=textureLod(transport,q/14.+.5,0.);
 float fade=1.-smoothstep(6.33,7.,max(abs(q.x),abs(q.y)));
 return vec3(dot(t.rg,vec2(8.,8./255.))-4.,t.ba*2.-1.)*fade;
}
float floorY(vec2 q){return surfaceFlow(q).x;}
vec4 intervalAt(vec3 p,vec2 n){
 vec2 uv=vec2(dot(p.xz,vec2(-n.y,n.x))*.25+.5,p.y/2.25+1.);
 vec4 r=textureLod(section,uv,0.)-.5;
 return vec4(r.xy*6.-dot(p.xz,n),r.z,r.w*2.);
}
bool insideSuit(vec3 p,vec2 n){
 if(p.y< -2.22||dot(p.xz,p.xz)>4.)return false;
 vec4 r=intervalAt(p,n);
 return r.z<0.&&r.x>0.&&r.y<0.;
}
`

// Walk a parcel back 18 film ticks from the grazing layer. Remove the
// inward velocity at each contact, carry a fraction round the flank and
// lose speed on the climb. Sample each shoe at the time of the crossing.
const trace=`
uniform highp sampler2D sources;
out vec4 result;
vec2 bootAt(int k,int i){return texelFetch(sources,ivec2(k,i),0).xz;}
void main(){
 vec2 p=(gl_FragCoord.xy/GRID-.5)*9.;
 vec2 n=normalWind(),tangent=across(n);
 float stepLength=(2.04+.59*(wind-.5))/24.;
 vec2 q=p;
 float bank=0.,wake=0.;
 for(int i=0;i<18;i++){
   float memory=1.-float(i)/18.;
   vec3 bed=surfaceFlow(q);
   vec2 v=n-.57*bed.z*tangent;
   v*=1.-.44*abs(bed.y);
   vec2 lab=labFrame(q),d=abs(lab)-shell;
   float gap=max(d.x,d.y);
   if(gap<.56){
     vec2 outDir=normalize(rail*sign(lab.x)*max(.001,d.x)+face*sign(lab.y)*max(.001,d.y));
     float weight=1.-smoothstep(.0,.56,gap);
     float incoming=dot(n,outDir);
     bank=max(bank,weight*max(0.,incoming)*memory);
     wake=max(wake,weight*max(0.,-incoming)*memory);
     v-=outDir*weight*dot(v,outDir);
     if(incoming<0.)v*=1.-weight*.85;
   }
   if(dot(q,q)<4.){
     int k=max(0,int(frame)-i);
     for(int j=0;j<2;j++){
       vec2 r=q-bootAt(k,1+j),arm=bootAt(k,18+j)-bootAt(k,1+j);
       r-=arm*clamp(dot(r,arm)/max(.0001,dot(arm,arm)),0.,1.);
       float radius=max(.001,length(r));
       vec2 outward=r/radius;
       float w=1.-smoothstep(.10,.43,radius);
       float facing=dot(n,outward);
       bank=max(bank,w*max(0.,facing)*memory);
       wake=max(wake,w*max(0.,-facing)*memory);
       vec2 turn=across(outward);
       v-=outward*dot(v,outward)*w;
       v+=turn*dot(n,turn)*w*.69;
       v*=1.-w*max(0.,-facing)*.74;
       q+=max(0.,.102-radius)*outward;
     }
   }
   q+=v*stepLength;
   vec2 next=labFrame(q),dist=abs(next)-shell;
   if(max(dist.x,dist.y)<0.){
     q-=dist.x>dist.y?rail*sign(next.x)*dist.x:face*sign(next.y)*dist.y;
   }
 }
 vec2 delta=q-p-18.*stepLength*n;
 result=vec4(.5+delta*.25,bank,wake);
}
`

export function contactFields(api,texture2D,fullscreen,basis,compact){
 const {gl,program,bind}=api
 const size=compact?320:512
 const steps=compact?160:256
 const advect=program(fullscreen,basis+boundaries+trace.replace('GRID',steps+'.'))
 const terrain=program(fullscreen,basis+banks),body=program(fullscreen,basis+suit)
 function target(w,h,depth=false){
   const map=texture2D(gl,depth?gl.NEAREST:gl.LINEAR)
   gl.texStorage2D(gl.TEXTURE_2D,1,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,w,h)
   const fb=gl.createFramebuffer()
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
   gl.framebufferTexture2D(gl.FRAMEBUFFER,depth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,map,0)
   if(depth){gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Ash contact buffer unavailable')
   gl.bindTexture(gl.TEXTURE_2D,null)
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   return {map,fb,w,h}
 }
 // Checking a framebuffer too early blocks the remaining shader links
 // and the start of the volume downloads on cold contexts.
 let heights,ground,profile,paths,u,v,bed
 api.afterLinks(()=>{
   heights=target(size,size,true)
   ground=target(size,size)
   profile=target(256,144)
   paths=target(steps,steps)
   bed=gl.getUniformLocation(advect,'transport')
   u=gl.getUniformLocation(terrain,'relief')
   v=gl.getUniformLocation(body,'sources')
 })
 function project(s,target,shader,uniform,map){
   gl.bindFramebuffer(gl.FRAMEBUFFER,target.fb)
   gl.viewport(0,0,target.w,target.h)
   bind(shader,s)
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,map)
   gl.uniform1i(uniform,0)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.bindTexture(gl.TEXTURE_2D,null)
 }
 return (s,survey,sources)=>{
   api.begin({surface:heights.fb})
   gl.viewport(0,0,size,size)
   survey(s)
   gl.disable(gl.DEPTH_TEST)
   project(s,ground,terrain,u,heights.map)
   project(s,profile,body,v,sources)
   gl.activeTexture(gl.TEXTURE1)
   gl.bindTexture(gl.TEXTURE_2D,ground.map)
   gl.useProgram(advect)
   gl.uniform1i(bed,1)
   project(s,paths,advect,null,sources)
   gl.activeTexture(gl.TEXTURE1)
   gl.bindTexture(gl.TEXTURE_2D,null)
   gl.activeTexture(gl.TEXTURE0)
   s.paths=paths.map
   gl.bindFramebuffer(gl.FRAMEBUFFER,null)
   s.transport=ground.map
   s.section=profile.map
 }
}
