// Keep both the outgoing and arriving impulse alive when a tap interrupts
// another. A tap copies one cell from the preceding optical solution on GPU.
export const impulse=`
uniform highp sampler2D currentCell,priorCell;
uniform vec3 currentEye,currentRay,priorEye,priorRay;
uniform vec2 age,travel;
struct Gust {
 vec3 point;
 vec3 axis;
 float depth;
 float radius;
 float power;
 float bank;
};
Gust gust(sampler2D grid,vec3 origin,vec3 axis,float clock,float dt){
 Gust g;
 g.power=0.;
 if(clock<0.||clock>=1.5)return g;
 vec4 hit=texelFetch(grid,ivec2(0),0);
 if(hit.b<.012)return g;
 vec2 span=hit.rg*12.;
 float range=.5*(span.x+span.y);
 g.bank=smoothstep(.045,.36,hit.b);
 g.axis=axis;
 // A narrow wisp travels more slowly than the dense leading edge.
 float advance=min(1.,range*.51)*(.49+g.bank*1.32)*dt;
 vec2 shift=normalWind()*(advance+.23*clock);
 g.point=origin+axis*range-vec3(shift.x,.083*clock,shift.y)*min(1.,range*.94);
 g.radius=clamp(.169*range,.114,1.04)*(.51+.63*smoothstep(0.,.44,clock)+.18*clock);
 g.depth=min(1.54,max(g.radius,.57*(span.y-span.x)+.36));
 g.power=smoothstep(0.,.24,clock)*(1.-smoothstep(.43,1.49,clock));
 return g;
}
`

// Advect the surrounding roll as well as the compressed lip. The same
// falloff displaces existing grit. A weak layer cannot supply a dense rim.
export const stirring=`
void stir(Gust g,vec3 p,inout vec3 q,inout float gap,inout float crest){
 if(g.power<=0.)return;
 vec3 d=p-g.point;
 float z=dot(d,g.axis);
 vec3 uv=(d-z*g.axis)/g.radius;
 float r2=dot(uv,uv)+sq(z/g.depth);
 if(r2>5.3)return;
 vec2 n=normalWind();
 float lee=-dot(uv.xz,n);
 float scale=g.radius;
 float fold=cells(uv*.19+vec3(.13,.32,.79));
 float fray=cells(uv.yzx*.45+vec3(fold*.56,.32,.69));
 float r=sqrt(r2)+.79*(fold-.5)+.42*(fray-.5)-.22*lee;
 float edge=exp(-sq((r-1.)/.33))*g.power;
 float turn=g.power*(1.-smoothstep(.3,2.08,r));
 vec3 curl=vec3(uv.y,-uv.x+.37*uv.z,uv.x*.52);
 q+=scale*(vec3(n.x,.29,n.y)*.81-curl*.47)*turn;
 q-=uv*scale*.26*edge;
 gap=max(gap,g.power*(1.-smoothstep(.61,1.08,r)));
 crest+=edge*(.16+.79*smoothstep(-.59,.61,lee))*(.12+.88*g.bank);
}
`

export function picker(gl,layer){
 function cell(){
   const tex=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1,1)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
   gl.bindTexture(gl.TEXTURE_2D,null)
   return {tex,eye:[0,0,0],dir:[0,0,1]}
 }
 let current=cell(),prior=cell(),last
 function prepare(s){
   const tap=s.stroke
   if(!tap){current.tap=prior.tap=null;return}
   if(tap===current.tap||!last)return
   ;[prior,current]=[current,prior]
   current.tap=tap
   current.frame=s.frame
   const {focus,anchor,distance,yaw,pitch,w,h,aspect}=last
   const i=Math.min(w-1,Math.max(0,Math.floor(tap.x*w)))
   const j=Math.min(h-1,Math.max(0,Math.floor(tap.y*h)))
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,layer)
   gl.readBuffer(gl.COLOR_ATTACHMENT1)
   gl.activeTexture(gl.TEXTURE7)
   gl.bindTexture(gl.TEXTURE_2D,current.tex)
   gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,i,j,1,1)
   gl.bindTexture(gl.TEXTURE_2D,null)
   gl.activeTexture(gl.TEXTURE0)
   gl.readBuffer(gl.COLOR_ATTACHMENT0)
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
   function inverse(x,y,z){
     const d=-Math.sin(pitch)*y+Math.cos(pitch)*z
     return [Math.cos(yaw)*x-Math.sin(yaw)*d,Math.cos(pitch)*y+Math.sin(pitch)*z,
       Math.sin(yaw)*x+Math.cos(yaw)*d]
   }
   const u=Math.max(0,Math.min(1,(aspect-.54)/.62))
   const lens=1152/352*Math.min(1,.55*aspect)*(1.48-.48*u*u*(3-2*u))
   const ray=inverse(((2*i+1)/w-1)*aspect/lens,(1-(2*j+1)/h)/lens,1)
   current.dir=ray.map(v=>v/Math.hypot(...ray))
   current.eye=inverse(0,0,-distance).map((v,k)=>v+focus[k]-anchor[k])
 }
 function remember({focus,anchor,distance,yaw,pitch},w,h){
   last={focus,anchor,distance,yaw,pitch,w,h,aspect:gl.drawingBufferWidth/gl.drawingBufferHeight}
 }
 function bind(s,u){
   gl.activeTexture(gl.TEXTURE7)
   gl.bindTexture(gl.TEXTURE_2D,current.tex)
   gl.uniform1i(u.currentCell,7)
   gl.activeTexture(gl.TEXTURE8)
   gl.bindTexture(gl.TEXTURE_2D,prior.tex)
   gl.uniform1i(u.priorCell,8)
   if(current.tap){
     gl.uniform3fv(u.currentEye,current.eye)
     gl.uniform3fv(u.currentRay,current.dir)
     gl.uniform3fv(u.priorEye,prior.eye)
     gl.uniform3fv(u.priorRay,prior.dir)
     const old=prior.tap?(current.tap.began-prior.tap.began)/1000+s.gustClock:-1
     gl.uniform2f(u.age,s.gustClock,old)
     gl.uniform2f(u.travel,(s.frame-current.frame)/24,prior.tap?(s.frame-prior.frame)/24:0)
   }else gl.uniform2f(u.age,-1,-1)
   gl.activeTexture(gl.TEXTURE0)
 }
 return {prepare,remember,bind}
}
