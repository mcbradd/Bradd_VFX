import {createGround} from './ground.js?v=1'

// Each angular strip runs from a measured skyline to the valley floor.
// The camera path changes where the banks and molten channels are visible.
// Reconstruct distance from inverse depth, add sharp clinker ridges, and
// project the resulting triangles for both the shot and an inspection orbit.
const vs=`
layout(location=0) in vec2 grid;
uniform vec2 rim[14];
uniform vec3 blendKey;
uniform sampler2D relief;
uniform bool sky,perimeter;
out vec2 chart;
out vec3 world;
out float heat;
out float extension;
uniform highp sampler3D noiseField;
float rock(vec3 p){return textureLod(noiseField,p/64.,0.).r-.5;}
float crag(vec3 p){return rock(p)+.55*rock(p*2.3)+.29*rock(p*5.2)+.14*rock(p*11.7);}
float skyline(float x){
 float y=rim[0].y;
 for(int i=1;i<14;i++)y=mix(y,rim[i].y,clamp((x-rim[i-1].x)/(rim[i].x-rim[i-1].x),0.,1.));
 return y;
}
vec2 rankAt(float k,vec2 uv){
 return textureLod(relief,vec2((uv.x*255.+.5+floor(k/19.)*256.)/512.,(uv.y*95.+.5+mod(k,19.)*96.)/1824.),0.).rg;
}
void main(){
 float side=perimeter?float(gl_InstanceID+1):0.;
 float x=grid.x,y=grid.y;
 const float arc=.5070985044;
 float turn=(side-1.+x)/6.;
 float phi=side<.5?atan((x-.5)*1280./1152.):arc+turn*(6.283185307-2.*arc);
 vec2 unit=vec2(sin(phi),cos(phi));
 // Use exactly the same radial samples at both joins. The outer banks are
 // continuous in azimuth even when a free camera crosses a sector line.
 float gap=min(turn,1.-turn);
 float margin=min(.22,4.72*gap);
 float q=side<.5?x:turn<.5?1.-margin:margin;
 float h=skyline(q*1280.);
 float w=side<.5?0.:smoothstep(0.,.074,gap);
 if(!sky)w=max(w,(1.-smoothstep(.0,.26,q))*smoothstep(.08,.58,abs(yaw)));
 vec2 coords=vec2(q,clamp(y,0.,1.));
 vec2 rank=mix(rankAt(blendKey.x,coords),rankAt(blendKey.y,coords),blendKey.z);
 heat=rank.y;
 float d=mix(12.5,4.55,sqrt(max(0.,rank.x)));
 float cone=smoothstep(.67,.87,q)*(1.-smoothstep(.06,.85,y));
 d=mix(d,8.86-1.72*y,cone*.84);
 d+=.054*sin(q*197.+sin(y*85.))*cos(y*106.+q*57.)*(1.-heat);
 float radius=d*length(vec2((q-.5)*1280./1152.,1.));
 float up=(mix(h,704.,min(y,1.))-352.)*d/1152.;
 float orbit=inspection();
 up+=.27*orbit*(1.-smoothstep(.0,.19,y))*crag(vec3(unit*90.,3.));
 float apron=smoothstep(1.,1.18,y);
 if(y>1.){
   float inner=clamp((y-1.)/2.16,0.,1.);
   radius*=1.-inner;
   up=mix(up,1.89,apron);
 }
 vec3 p=vec3(unit.x*radius,up,unit.y*radius);
 extension=max(w,apron);
 if(sky){
   // A complete dome covers the steepest raised and lowered cameras.
   float k=mix(0.,h+320.,y);
   coords.y=clamp(k/h,0.,1.);
   float el=atan((k-352.)/1152./length(vec2((q-.5)*1280./1152.,1.)));
   if(y<0.)el=mix(atan(-352./1152./length(vec2((q-.5)*1280./1152.,1.))),-1.5707963,min(1.,-y/2.8));
   if(y>1.)el=mix(el,1.5707963,min(1.,(y-1.)/1.8));
   el=mix(el,mix(-1.5707963,1.5707963,(y+2.88)/5.68),w);
   p=41.*vec3(unit.x*cos(el),sin(el),unit.y*cos(el));
   extension=max(w,max(smoothstep(0.,.40,-y),smoothstep(h-5.,h+70.,k)));
   extension=max(extension,(1.-smoothstep(.06,.26,q))*smoothstep(.03,.37,abs(yaw)));
   float latitude=mix(-1.5707963,1.5707963,(y+2.88)/5.68);
   vec3 spherical=vec3(unit.x*cos(latitude),sin(latitude),unit.y*cos(latitude));
   p=mix(p,anchored(44.*spherical),inspection());
   extension=max(extension,inspection());
 }else if(extension>0.){
   float radial=y<1.?mix(13.6,5.4,y):max(0.,5.4*(1.-(y-1.)/2.16));
   p.xz=mix(p.xz,unit*radial,w);
   float ravine=crag(vec3(p.xz*.68,.53));
   float rough=crag(vec3(p.xz*5.5,12.));
   float elev=1.89-smoothstep(6.2,13.6,radial)*(2.38+crag(vec3(unit*7.,3.))*1.87)
     -smoothstep(1.,7.,radial)*(.83*ravine+.19*rough);
   p.y=mix(p.y,elev,extension);
   if(y>1.)coords.y=1.-min(.2,(y-1.)*.83);
 }
 if(!sky){
   // The source strip becomes the front wall of one continuous basin.
   // Sweep the far wall past the apron without folding the radial rows.
   float radius=mix(18.,8.5,min(y,1.));
   float horizon=(h-352.)/1152.*radius-anchor.y;
   float rough=crag(vec3(unit*8.,1.));
   float ridge=mix(horizon,-3.1+rough*2.3,w);
   ridge=min(ridge,-.57+rough*.18);
   float up=mix(ridge,.42,min(y,1.));
   if(y>1.){radius-=(y-1.)*3.8; up+=(y-1.)*2.;}
   up+=.37*crag(vec3(unit*radius,2.))*sin(3.14159*min(y,1.));
   vec3 basin=anchored(vec3(unit.x*radius,up,unit.y*radius));
   p=mix(p,basin,inspection());
   extension=max(extension,w);
   extension=max(extension,inspection()*(1.-smoothstep(.045,.18,y)));
 }
 world=p;
 chart=coords;
 gl_Position=project(p);
}`
const fs=`
in vec2 chart;
in vec3 world;
in float heat;
in float extension;
uniform highp sampler3D noiseField;
uniform sampler2D paint,farBank,advection;
uniform bool sky;
uniform vec3 blendKey;
uniform vec2 mouth;
out vec4 pixel;
float n(vec3 p){return texture(noiseField,p*.015625).r;}
vec3 brush(vec2 uv,float k){
 if(!sky){
   vec2 p=clamp(uv,vec2(.0005,.0015),vec2(.9995,.9985));
   if(k>=21.)return texture(farBank,(p+vec2(mod(k,3.),floor((k-21.)/3.)))/vec2(3.,6.)).rgb;
   return texture(paint,(p+vec2(mod(k,3.),floor(k/3.)))/vec2(3.,7.)).rgb;
 }
 vec2 size=vec2(4,10);
 return texture(paint,(clamp(uv,vec2(.0016,.004),vec2(.9984,.996))+vec2(mod(k,4.),floor(k/4.)))/size).rgb;
}
vec3 tone(vec2 p){return mix(brush(p,blendKey.x),brush(p,blendKey.y),blendKey.z);}
// Both interpolants are looked up in the same material coordinates, even
// on an orbit. Without advection the bright lava forks would split in two.
vec3 clinker(vec2 p){
 vec2 tile=vec2(mod(frame,19.),floor(frame/19.))*vec2(80.,36.);
 vec2 q=tile+clamp(p*vec2(80.,36.),vec2(.5),vec2(79.5,35.5));
 vec2 size=vec2(1520.,1368.);
 vec2 scale=vec2(2560.,1152.);
 vec2 a=(texture(advection,q/size).rg*255.-128.)/scale;
 vec2 b=(texture(advection,(q+vec2(0.,684.))/size).rg*255.-128.)/scale;
 return mix(brush(p+a,blendKey.x),brush(p+b,blendKey.y),smoothstep(.05,.95,blendKey.z));
}
float billow(vec3 p){
 return n(p)*.53+n(p*2.18)*.27+n(p*4.7)*.13+n(p*9.4)*.07;
}
vec3 clouds(vec3 base){
 // Integrate advected smoke in front of the distant radiance shell.
 // The cone and central valley have independent origins and extinction.
 vec3 ray=normalize(world);
 float t=frame/24.;
 vec3 apex=lift(mouth,12.);
 vec3 core=lift(vec2(mouth.x-356.,mouth.y+111.),14.);
 float a=0.;
 vec3 sum=vec3(0.);
 float pulse=smoothstep(110.,147.,frame);
 float tap=1.-smoothstep(1.,4.,tapAge);
 for(int k=0;k<8;k++){
   vec3 sampleP=ray*(10.4+.91*float(k));
   vec3 p=sampleP-core;
   vec3 v=sampleP-apex;
   p.x+=.17*p.y;
   v.x+=.105*v.y;
   float column=exp(-dot(p.xz,p.xz)/max(.56,1.-.72*p.y));
   float vent=exp(-dot(v.xz,v.xz)/max(.19,.48-.55*v.y))*max(pulse,tap);
   if(max(column,vent)<.01)continue;
   vec3 transport=sampleP*3.45+vec3((.5-wind)*t*2.1,t*1.56,0.);
   float f=billow(transport+1.33*n(transport*.62));
   float amount=smoothstep(.38,.73,f)*(.14*column+.44*vent)*(.42+.88*energy);
   vec3 c=mix(vec3(.076,.042,.031),vec3(.51,.256,.148),smoothstep(.30,.69,f+.09*p.x));
   c+=vec3(.63,.17,.035)*max(pulse,tap)*vent*exp(-abs(v.y)*2.);
   float da=(1.-a)*(1.-exp(-amount));
   sum+=da*c;
   a+=da;
 }
 return base*(1.-a)+sum;
}
void main(){
 int mode=view();
 vec3 N=normalize(cross(dFdx(world),dFdy(world)));
 float normalLight=abs(dot(N,normalize(vec3(.7,-.76,-.1))));
 if(mode==1||mode==4){
   vec3 clay=vec3(.29,.266,.24)*(.52+.52*normalLight);
   if(mode==4){
     vec2 index=chart*vec2(256.,96.);
     vec2 d=abs(fract(index+.5)-.5)/max(fwidth(index),vec2(.00001));
     clay*=.11+1.2*(1.-smoothstep(.15,.67,min(d.x,d.y)));
   }
   pixel=vec4(sky?vec3(.092,.076,.07):clay,1.);
   return;
 }
 float t=frame/24.;
 vec3 c;
 if(sky){
   vec3 h=world*.83+vec3(t*(.5-wind),t*.5,0.);
   vec2 curl=vec2(n(h),n(h.zxy))-.5;
   vec2 uv=chart+curl*.006+vec2((wind-.5)*.04,0.);
   c=clouds(tone(uv));
   // A rear-view cloud, independent of the hero projection, covers the
   // portions of the sky hidden by the hatch in the source camera.
   float fill=max(1.-smoothstep(.085,.27,chart.x),smoothstep(.70,.94,chart.y));
   fill=max(fill,smoothstep(.91,1.,chart.x));
   if(fill>0.){
     vec3 v=world*.32+vec3((wind-.5)*t*.27,t*.14,0.);
     float ash=billow(v+1.48*billow(v*.95));
     c=mix(c,vec3(.1,.062,.037)+vec3(.62,.273,.122)*smoothstep(.17,.78,ash),fill*smoothstep(.02,.34,length(vec2(sin(yaw*.5)*2.,pitch))));
   }
   if(mode==2)c=max(vec3(0.),c*.55-vec3(.07,.049,.035));
 }else{
   // Move entrained hot crust through a stable channel. Wrap the pair of
   // phases separately so one always hides the other's reset.
   float clock=t*(.09+flow*.74);
   vec2 speed=vec2(sin(chart.y*13.+chart.x*9.)*.049,.072);
   vec3 p=world*12.;
   float a=fract(clock),b=fract(clock+.5);
   float crust=mix(billow(p-vec3(speed*27.,-1.)*a),billow(p-vec3(speed*27.,-1.)*b),abs(2.*a-1.));
   c=clinker(chart);
   float hot=smoothstep(.30,.95,c.r)*smoothstep(.16,.51,c.r-c.b);
   vec3 trail=mix(tone(chart-speed*a),tone(chart-speed*b),abs(2.*a-1.));
   c=mix(c,trail,heat*(.008+.063*flow));
   c+=vec3(.17,.16,.05)*hot*(crust-.45);
   c*=mix(1.,.12+energy*1.36,hot);
   float spark=exp(-abs(frame-115.)*.114)+exp(-abs(frame-342.)*.08)+exp(-tapAge*2.);
   c+=vec3(.29,.105,.032)*spark*exp(-length(world-lift(mouth,8.6))*2.5)*normalLight;
   if(mode==2)c*=min(1.,hot*1.35+.045);
 }
 if(extension>0.){
   vec3 p=world;
   vec3 extra;
   if(sky){
     vec3 v=p*.17+vec3((wind-.5)*t*.19,t*.09,.0);
     float rough=billow(v*2.+billow(v)*2.);
     float haze=exp(-abs(p.y+3.7)*.15);
     extra=mix(vec3(.036,.026,.022),vec3(.76,.33,.126),haze*(.08+.89*smoothstep(.24,.72,rough)));
     extra+=vec3(.155,.067,.037)*smoothstep(.31,.82,billow(v));
     if(mode==2)extra*=.29;
   }else{
     p=mix(p,p-anchor,inspection());
     float grain=billow(p*36.);
     float chips=billow(p*9.+grain*.7);
     float fissure=abs(billow(vec3(p.xz*1.2,3.))-.5);
     float red=smoothstep(.35,.86,chips+.23*grain)*exp(-fissure*44.);
     float river=abs(length(p.xz-vec2(1.,-.43))-5.7-.52*sin(p.z*1.9)-.41*chips);
     float hot=exp(-river*5.)*smoothstep(.18,.82,grain+.68*billow(p*4.+vec3(t*flow,0.,0.)))+red*.28;
     float ember=hot*(.39+energy);
     extra=vec3(.125,.08,.059)*(.22+.98*normalLight)*(.26+chips)*(.44+grain);
     extra+=vec3(1.31,.28,.045)*ember+vec3(.27,.35,.065)*ember*ember;
     extra+=vec3(.135,.061,.033)*smoothstep(8.,16.,length(p.xz));
     if(mode==2)extra*=hot;
   }
   c=mix(c,extra,extension);
 }
 pixel=vec4(c,1.);
}`
export async function createValley(api,field){
 const {gl,program,bind,texture}=api
 const pipeline=program(vs,fs)
 const [rock,farBank,air,path,depth,drift]=await Promise.all([
   texture('basalt-near.webp?v=2'),texture('basalt-far.webp?v=2'),texture('atmosphere.webp?v=1'),
   fetch(new URL('dolly.json?v=1',import.meta.url)).then(r=>r.json()),
   texture('relief.png?v=1'),texture('advection.png?v=2')
 ])
 function grid(cols,rows,lo,hi){
   const vao=gl.createVertexArray()
   gl.bindVertexArray(vao)
   const v=[],indices=[]
   for(let y=lo;y<=hi;y++)for(let x=0;x<=cols;x++){
     const k=v.length/2
     v.push(x/cols,y<0?y*.18:y>rows?1+(y-rows)*.18:y/rows)
     if(y<hi&&x<cols)indices.push(k,k+1,k+cols+1,k+1,k+cols+1,k+cols+2)
   }
   gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW)
   gl.enableVertexAttribArray(0)
   gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
   gl.bindVertexArray(null)
   return {vao,count:indices.length}
 }
 const ground=createGround(api,field,rock)
 const land=grid(256,96,0,109),dome=grid(128,42,-16,52)
 const banks=grid(48,96,0,109),outer=grid(32,42,-16,52)
 const u=Object.fromEntries(['perimeter','farBank','rim','sky','blendKey','paint','relief','mouth','noiseField','advection'].map(k=>[k,gl.getUniformLocation(pipeline,k)]))
 const rows=path.marks.map(r=>new Float32Array(path.axis.flatMap((x,i)=>[x,r[i+2]])))
 return s=>{
   const f=s.frame,m=path.marks[f]
   s.vent=[m[0],m[1]]
   const a=Math.min(path.keys.length-2,path.keys.findLastIndex(k=>f>=k)),b=a+1
   bind(pipeline,s)
   gl.uniform2f(u.mouth,...s.vent)
   gl.uniform2fv(u.rim,rows[f])
   gl.uniform3f(u.blendKey,a,b,(f-path.keys[a])/(path.keys[b]-path.keys[a]))
   gl.uniform1i(u.paint,0)
   gl.uniform1i(u.relief,1)
   gl.uniform1i(u.noiseField,2)
   gl.uniform1i(u.farBank,4)
   gl.activeTexture(gl.TEXTURE4)
   gl.bindTexture(gl.TEXTURE_2D,farBank)
   gl.uniform1i(u.advection,3)
   gl.activeTexture(gl.TEXTURE3)
   gl.bindTexture(gl.TEXTURE_2D,drift)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.activeTexture(gl.TEXTURE1)
   gl.bindTexture(gl.TEXTURE_2D,depth)
   gl.activeTexture(gl.TEXTURE0)
   for(const [mesh,tex,sky,border] of [[land,rock,0,banks],[dome,air,1,outer]]){
     gl.bindTexture(gl.TEXTURE_2D,tex)
     gl.uniform1i(u.sky,sky)
     gl.bindVertexArray(mesh.vao)
     const outside=s.yaw||s.pitch||gl.drawingBufferWidth/gl.drawingBufferHeight>1.82
     gl.uniform1i(u.perimeter,0)
     gl.drawElements(gl.TRIANGLES,!sky&&!outside?256*96*6:mesh.count,gl.UNSIGNED_SHORT,0)
     if(outside){
       gl.uniform1i(u.perimeter,1)
       gl.bindVertexArray(border.vao)
       gl.drawElementsInstanced(gl.TRIANGLES,border.count,gl.UNSIGNED_SHORT,0,6)
     }
   }
   if(s.inspect>0||s.yaw||s.pitch||gl.drawingBufferWidth/gl.drawingBufferHeight>1.82)ground(s)
   gl.bindVertexArray(null)
   gl.bindTexture(gl.TEXTURE_2D,null)
 }
}
