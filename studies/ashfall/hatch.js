import {createHabitat,habitatSpace} from './habitat.js?v=1'
import {mapping} from './hatch-uv.js?v=1'
import {track} from './hatch-track.js?v=1'

// The same latch coordinates drive the cast housing, glazing and the
// point of origin for the spray. All measurements use top-left image Y.
const calibration=habitatSpace+`
uniform vec4 columns, latches, ends;
uniform float since, slope, nearZ;
vec3 capturePoint(vec2 uv,float depth){
 float q=uv.x,y=uv.y;
 float leftY=latches.z+(y-414.)*(y<414.?(latches.z-latches.y)/119.:(latches.w-latches.z)/193.);
 float rightY=mix(ends.x,ends.y,(y-267.)/337.);
 float postY=mix(ends.z,ends.w,(y-245.)/373.);
 float v=q<237.?mix(leftY,rightY,(q-125.)/112.):mix(rightY,postY,(q-237.)/77.);
 float width=30.+13.*clamp((columns.y-columns.x-30.)/49.,0.,1.);
 float u=q<133.?columns.y+(columns.y-columns.x)*(q-133.)/width:
   q<237.?mix(columns.y,columns.z,(q-133.)/104.):mix(columns.z,columns.w,(q-237.)/77.);
 float weight=clamp((latches.z-latches.y-125.)/139.,0.,1.);
 u+=weight*(q<260.?10.*clamp((q-237.)/23.,0.,1.):q<277.?10.+5.*(q-260.)/17.:15.*max(0.,314.-q)/37.);
 u+=(v-latches.z)*latches.x*.001*(1.-.42*clamp((q-133.)/181.,0.,1.));
 // The two stanchions converge toward the far end of the shot. Their
 // front rims meet in projection while the two physical tubes stay apart.
 float travel=smoothstep(69.,116.,frame);
 float tube=clamp((q-260.)/17.,0.,1.)*clamp((314.-q)/16.,0.,1.);
 u-=travel*(q>294.?9.:6.)*tube;
 float along=q-133.;
 // The near close-up has a stronger perspective gradient at the latch
 // than at the far stanchion. Keep the rail within the housing length.
 float z=nearZ/(1.-slope*along+max(along-56.,0.)*max(slope-.0021,0.)*.88);
 // Seat the face at the depth of the fingertips, including the close
 // foreshortened casing at the left edge of the opening.
 z+=.183*(1.-smoothstep(22.,56.,frame));
 return lift(vec2(u,v),z+depth-.038);
}
// Undo the dolly foreshortening for the rigid inspection mount. All
// points then share the laboratory's axes, including the impact source.
vec3 mountPoint(vec2 uv,float depth){
 float q=uv.x-178.;
 float h=1.43-(uv.y-414.-.20*q)*(.00230+.0000034*q);
 return labPoint(vec3(.00355*q,h,.038-depth));
}
vec3 surface(vec2 uv,float depth){
 return mix(capturePoint(uv,depth),mountPoint(uv,depth),inspection());
}
`
const inputs=`
in vec3 world, registered, corners;
in vec2 uv;
flat in int part;
`
const vertex=calibration+`
layout(location=0) in vec4 point;
`+inputs.replaceAll('in ','out ')+`
void main(){
 part=int(point.w);
 uv=point.xy*.0625;
 corners=vec3(0.);
 corners[gl_VertexID%3]=1.;
 registered=capturePoint(uv,point.z*.001);
 world=mix(registered,mountPoint(uv,point.z*.001),inspection());
 if(part>=9&&part<=12){
   // Two telescoping uprights and their tie bars share the sill anchors.
   float top=mix(715.,661.,clamp((uv.x-54.)/207.,0.,1.));
   registered=capturePoint(vec2(uv.x,top),point.z*.001);
   registered.y+=.00225*(uv.y-661.);
   float mountY=.97-(uv.y-648.)*.00064;
   vec3 strut=labPoint(vec3((uv.x-178.)*.00355,mountY,.038-point.z*.001));
   // Capture geometry reaches out of frame under the sill. Seat the
   // bottom of each upright in its socket before the floor enters view.
   float shoe=smoothstep(760.,1440.,uv.y);
   float lock=mix(inspection(),smoothstep(0.,.52,inspection()),shoe);
   world=mix(registered,strut,lock);
 }
 gl_Position=project(world);
 if((part==1||part==6)&&since>=0. || (part==2||part==5)&&since<0.)gl_Position=vec4(2.,2.,2.,1.);
}
`
const fragment=inputs+`
uniform sampler2D atlas, registration;
uniform vec3 tile, mapU, mapV, altTile, altU, altV;
uniform vec2 station;
vec4 projectFinish(){
 // Invert the calibrated capture lens on this particular point in world
 // space. The user's orbit changes the visible faces, never the UVs.
 vec2 measured=vec2(639.5,351.5)+1152.*registered.xy/registered.z;
 vec2 g=clamp(measured*vec2(40./576.,44./704.),vec2(0),vec2(40,44));
 vec2 cell=(station*vec2(41.,45.)+g+.5)/vec2(779.,1305.);
 vec2 d=(textureLod(registration,cell,0.).rg*255.-128.)*.20;
 vec3 p=vec3(measured,1.);
 vec2 samplePixel=vec2(dot(mapU,p),dot(mapV,p))+d+.5;
 vec2 bounds=min(samplePixel,vec2(tile.z,704.)-samplePixel);
 float margin=min(bounds.x,bounds.y);
 vec2 safe=clamp(samplePixel,vec2(.5),vec2(tile.z,704.)-.5);
 vec4 c=texture(atlas,(tile.xy+safe)/vec2(2192.,2160.),-.62);
 c.a*=smoothstep(-.5,1.5,margin);
 if(frame<181.&&margin<13.){
   // When the lens tilts past a crop edge, keep the exposed rail in
   // register using the same surface seen from the adjacent angle.
   vec2 d2=(textureLod(registration,cell+vec2(0.,19./29.),0.).rg*255.-128.)*.20;
   vec2 at=vec2(dot(altU,p),dot(altV,p))+d2+.5;
   vec2 limits=min(at,vec2(altTile.z,704.)-at);
   vec4 next=textureLod(atlas,(altTile.xy+clamp(at,vec2(.5),vec2(altTile.z,704.)-.5))/vec2(2192.,2160.),0.);
   float w=next.a*smoothstep(-.5,1.5,min(limits.x,limits.y))*(1.-smoothstep(.5,13.,margin));
   c=mix(c,vec4(next.rgb,1.),w);
 }
 return c;
}
uniform float since;
out vec4 pixel;
vec3 sampleAt(vec2 origin, float scale){
 vec2 p=uv;
 if(part==1&&frame<130.){
   // The river's reflection rises as the lens tilts. Register the bright
   // vein between material samples so a crossfade never doubles it.
   float lineA=447.+(uv.x-173.)*.32;
   float lineB=505.+(uv.x-173.)*.08;
   float lineC=547.-(uv.x-173.)*.04;
   float lineD=583.-(uv.x-173.)*.09;
   float src=origin.x==0.?lineA:origin.x==720.?lineB:origin.x==1440.?lineC:lineD;
   float dst=frame<85.?mix(lineA,lineB,clamp((frame-39.)/46.,0.,1.)):
      frame<110.?mix(lineB,lineC,(frame-85.)/25.):mix(lineC,lineD,(frame-110.)/20.);
   float sill=618.-(uv.x-133.)*.15;
   float influence=uv.y<dst?smoothstep(242.,dst,uv.y):max(0.,(sill-uv.y)/(sill-dst));
   p.y+=(src-dst)*influence;
 }
 vec2 slot=(origin+(p+vec2(32.,55.))*scale)/vec2(1800.,1620.);
 return texture(atlas,(vec2(1700.,1448.)+slot*480.)/vec2(2192.,2160.)).rgb;
}
vec3 metal(vec3 base){
 vec2 p=uv;
 float grit=fract(sin(dot(floor(p*1.9),vec2(27.192,41.137)))*4733.7);
 float line=fract(p.x*1.43);
 float bevel=(1.-smoothstep(.08,.6,line))*.12;
 vec3 enamel=base*(.77+.26*grit+bevel);
 float rim=pow(1.-abs(sin(p.x*.135+.14)),4.);
 return enamel+vec3(.19,.092,.035)*rim;
}
vec3 finish(){
 if(part==13)return metal(vec3(.059,.037,.027));
 if(part==9)return metal(vec3(.085,.091,.111));
 if(part==10)return metal(vec3(.27,.18,.125));
 if(part==11)return metal(vec3(.36,.31,.25));
 if(part==12)return metal(vec3(.085,.055,.043));
 if(part==3||part==6)return metal(vec3(.113,.093,.083));
 if(part==7){
   float seam=abs(uv.x-173.);
   vec3 steel=metal(vec3(.107,.096,.092))*(.95+.10*cos(.69*uv.x));
   if(seam>50.&&seam<54.)steel=vec3(.33,.167,.085);
   return steel;
 }
 if(part==8)return metal(vec3(.4,.35,.32));
 vec3 col;
 if(frame<85.)
   col=mix(sampleAt(vec2(0),2.),sampleAt(vec2(720,0),1.),smoothstep(52.,65.,frame));
 else if(frame<110.)
   col=mix(sampleAt(vec2(720,0),1.),sampleAt(vec2(1440,0),1.),smoothstep(92.,103.,frame));
 else if(frame<130.)
   col=mix(sampleAt(vec2(1440,0),1.),sampleAt(vec2(1080,0),1.),smoothstep(116.,125.,frame));
 else if(frame<145.)
   col=mix(sampleAt(vec2(1080,0),1.),sampleAt(vec2(1440,810),1.),smoothstep(134.,141.,frame));
 else col=mix(sampleAt(vec2(1440,810),1.),sampleAt(vec2(720,810),1.),smoothstep(151.,159.,frame));
 // Keep the intact glazing until contact, independent of the camera.
 if(part==2||part==4||part==5)return sampleAt(vec2(1080,810),1.);
 if(part==0&&frame>165.){
   float blend=since<0.?0.:smoothstep(181.,185.,frame);
   col=mix(col,sampleAt(vec2(1080,810),1.),blend);
 }
 return col;
}
void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 float light=abs(dot(n,normalize(vec3(.78,-.54,-.23))));
 float edge=min(min(corners.x,corners.y),corners.z);
 float line=1.-smoothstep(0.,max(fwidth(edge)*.84,.0001),edge);
 int mode=view();
 vec3 rgb=finish();
 if((part<=2||part==4||part==5||part==13)&&((since>=0.)==(frame>=181.))){
   vec4 coating=projectFinish();
   rgb=mix(rgb,coating.rgb,coating.a);
 }
 float d=length((uv-vec2(178.,414.))/vec2(88.,180.));
 float glow=exp(-d*d)*exp(-.42*abs(since+.5))*(.32+energy);
 vec3 reflection=glow*vec3(.40,.118,.024);
 if(part==4){
   float occlusion=1.-smoothstep(19.,34.,since);
   float shade=max(occlusion,smoothstep(.01,.32,length(vec2(yaw,pitch))));
   rgb=mix(rgb,min(rgb,vec3(.054,.029,.018)),shade);
 }
 if(part==5)rgb=mix(rgb,vec3(.86,.70,.61),.49*light*smoothstep(.02,.30,length(vec2(yaw,pitch))));
 if(part==3||part>=6&&part<=12){
   float edgeGlow=pow(1.-clamp(abs(dot(turnCamera(n),normalize(cameraPoint(world)))),0.,1.),3.);
   rgb=rgb*(.34+light)+vec3(.26,.116,.052)*edgeGlow;
   if(part>=9)rgb*=mix(.17,1.,smoothstep(.025,.29,length(vec2(yaw,pitch))));
 }
 if(part==1||part==2){
   float fres=pow(max(0.,1.-abs(dot(turnCamera(n),normalize(cameraPoint(world))))),3.);
   vec3 r=reflect(normalize(cameraPoint(world)),turnCamera(n));
   float reflectionBand=pow(1.-abs(r.y),6.);
   float streak=pow(max(0.,1.-abs(.35*r.x+r.y-.37)),31.);
   rgb+=inspection()*(vec3(.10,.048,.015)*reflectionBand+vec3(.13,.127,.116)*streak);
   float dust=sin(uv.x*.31+wind)*sin(uv.y*.041);
   vec2 gap=(uv-vec2(171.,328.))/vec2(30.,24.);
   rgb*=1.-.62*(1.-smoothstep(12.,21.,frame))*exp(-dot(gap,gap));
   rgb+=vec3(.085,.034,.012)*fres*(.7+.3*dust)*min(1.,abs(yaw)+abs(pitch));
 }
 rgb+=reflection*(part==4?.005:.17);
 if(mode==1){
   float ao=part==4?.27:part==3?.74:part==7?.77:part==1||part==2?.86:1.;
   rgb=(vec3(.39,.37,.345)*(.5+light)+vec3(.045))*ao;
 }
 if(mode==2)rgb=rgb*(part==2||part==5?.84:.085)+reflection;
 if(mode==4)rgb=mix(vec3(.03,.044,.055),vec3(.49,.83,.89),line);
 pixel=vec4(rgb,1.);
}
`

// A fixed seed makes the debris fully scrubbable. Each glass chip is a
// spinning tetrahedron emitted from the torn circumference, in metres.
const chipVertex=calibration+`
out float brightness, alpha, grit;
out vec3 bary;
float hash(float n){return fract(sin(n*12.781)*4347.568);}
void main(){
 float id=float(gl_InstanceID)+1.;
 float a=6.283185*hash(id);
 float r=hash(id+19.),e=hash(id+38.),spin=hash(id+400.);
 bool dust=id>146.;
 grit=dust?1.:0.;
 float t=(since+.65)/24.-.115*pow(hash(id+46.),2.);
 // The near cone peels off the front of the glass as the clast rebounds.
 bool veil=mod(id,4.)==0.;
 float life=.80+.68*spin;
 vec2 dir=vec2(cos(a),sin(a));
 vec2 impact=vec2(178.,414.)+vec2(34.,96.)*dir*(.55+.49*r);
 vec3 start=surface(impact,.033);
 if(veil){
   // At the sampled exposure some shards have already overtaken the rock.
   start=surface(vec2(178.,436.)+dir*vec2(56.,81.)*(.45+.75*r),.029);
   start*=1.-(.25+.17*e)/start.z;
 }
 float size=dust?.0025+.0058*r:.008+.021*r*r;
 float kick=(dust?1.:.73)*(.58+.66*e)*(.78+.32*energy);
 vec3 velocity=vec3(.31+.57*hash(id+99.)+.19*dir.x,.79*dir.y-.08,(r-.74)*.99)*kick;
 // Pulverized glass dragged down the pane travels more slowly in X.
 if(id>1800.)velocity*=vec3(.57,.67,1.);
 if(veil)velocity=vec3(.49+dir.x*.63,dir.y*.67,-.36-.58*r)*kick;
 float drag=dust?.56:.16;
 float flight=(1.-exp(-drag*t))/drag;
 vec3 center=start+flight*velocity+vec3(.09*(wind-.5),.73,0.)*t*t;
 if(id>1800.)center.y+=.18*t;
 // A narrow curtain of fast, downward fragments shears away from the sill.
 bool fall=dust&&id>2120.&&!veil;
 if(fall){
   float age=max(t,0.);
   velocity=vec3(.13+.53*e+.16*dir.x,.26+.61*r,-.16-.26*spin);
   center=surface(vec2(180.+dir.x*38.,481.+dir.y*43.),.008)
     +flight*velocity+vec3(.18*(wind-.5),.41,0.)*age*age;
   size*=1.18;
 }
 if(veil)life*=.59;
 int v=int[12](0,1,2,2,1,3,3,0,2,3,1,0)[gl_VertexID];
 vec3 local=vec3[4](vec3(-1.,-.28,.0),vec3(.3,.87,-.1),vec3(.6,-.52,.08),vec3(.26,.03,.38))[v];
 float w=a+t*(spin-.5)*17.;
 local.xy=mat2(cos(w),sin(w),-sin(w),cos(w))*local.xy;
 w=1.1*a+t*(e-.5)*13.;
 local.yz=mat2(cos(w),sin(w),-sin(w),cos(w))*local.yz;
 if(dust){
   vec3 motion=normalize(velocity+vec3(.0,t*1.46,.0));
   local+=motion*dot(local,motion)*1.9;
 }
 brightness=.46+.51*pow(abs(cos(w+float(gl_VertexID/3))),3.);
 alpha=(dust?.20:.43)*(.55+.45*e)*(1.-smoothstep(.61*life,life,t));
 float free=smoothstep(.02,.47,length(vec2(yaw,pitch)));
 alpha*=mix(fall?.86:.32,1.37,free);
 bary=vec3(0.);
 bary[gl_VertexID%3]=1.;
 gl_Position=t<0.||t>life?vec4(2.,2.,2.,1.):project(center+local*size);
}
`
const chipFragment=`
in float brightness, alpha, grit;
in vec3 bary;
out vec4 pixel;
void main(){
 int mode=view();
 vec3 c=vec3(1.,.79,.65)*brightness;
 if(mode==1)c=vec3(brightness);
 if(mode==4)c=mix(vec3(.49,.83,.89),vec3(.03,.044,.055),smoothstep(0.,.15,min(min(bary.x,bary.y),bary.z)));
 float cover=smoothstep(0.,.19,min(min(bary.x,bary.y),bary.z));
 pixel=vec4(c,alpha*mix(.32+.68*cover,cover,grit));
}
`
export async function createHatch(api){
 const {gl,program,bind,texture}=api
 const habitat=createHabitat(api)
 const casing=program(vertex,fragment), debris=program(chipVertex,chipFragment)
 const [atlas,registration,buffer]=await Promise.all([texture('hatch-front.webp?v=1'),texture('hatch-uv.png?v=1'),
   fetch(new URL('./hatch.bin?v=1',import.meta.url)).then(r=>{
     if(!r.ok)throw Error('Ashfall hatch mesh failed to load')
     return r.arrayBuffer()
   })])
 const vao=gl.createVertexArray()
 const array=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
 const previous=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,4,gl.SHORT,false,0,0)
 gl.bindVertexArray(array)
 gl.bindBuffer(gl.ARRAY_BUFFER,previous)
 const slots=new Map([casing,debris].map(p=>[p,Object.fromEntries(
   ['columns','latches','ends','since','nearZ','slope','atlas','registration','tile','mapU','mapV','station','altTile','altU','altV'].map(k=>[k,gl.getUniformLocation(p,k)]))]))
 const pose=new Float32Array(12)
 function draw(s,deferSpray=false){
   const f=Math.max(0,Math.min(360,s.frame))
   const i=Math.floor(f),j=Math.min(i+1,360)
   for(let k=0;k<12;k++)pose[k]=track[i][k]+(track[j][k]-track[i][k])*(f-i)
   const age=s.tapAge<4.3?24*s.tapAge-70:f-181
   const dolly=Math.max(0,Math.min(1,(264-(pose[6]-pose[5]))/145))
   function calibrate(p){
     const u=slots.get(p)
     bind(p,s)
     gl.uniform4fv(u.columns,pose,0,4)
     gl.uniform4fv(u.latches,pose,4,4)
     gl.uniform4fv(u.ends,pose,8,4)
     gl.uniform1f(u.since,age)
     gl.uniform1f(u.nearZ,1.38+.98*dolly)
     gl.uniform1f(u.slope,.00445-.00235*dolly)
   }
   const old=gl.getParameter(gl.CURRENT_PROGRAM), oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
   const unit=gl.getParameter(gl.ACTIVE_TEXTURE)
   gl.activeTexture(gl.TEXTURE0)
   const map=gl.getParameter(gl.TEXTURE_BINDING_2D)
   habitat(s,pose[1])
   calibrate(casing)
   gl.bindTexture(gl.TEXTURE_2D,atlas)
   const u=slots.get(casing)
   gl.uniform1i(u.atlas,0)
   gl.activeTexture(gl.TEXTURE1)
   const previousRegistration=gl.getParameter(gl.TEXTURE_BINDING_2D)
   gl.bindTexture(gl.TEXTURE_2D,registration)
   gl.uniform1i(u.registration,1)
   const [tx,ty,width,m0,m1,m2,m3,m4,m5]=mapping[i]
   gl.uniform3f(u.tile,tx,ty,width)
   gl.uniform3f(u.mapU,m0,m1,m2)
   gl.uniform3f(u.mapV,m3,m4,m5)
   if(i<181){
     const a=mapping[i]
     gl.uniform3f(u.altTile,a[9],a[10],a[11])
     gl.uniform3f(u.altU,a[12],a[13],a[14])
     gl.uniform3f(u.altV,a[15],a[16],a[17])
   }
   gl.uniform2f(u.station,i%19,Math.floor(i/19))
   gl.bindVertexArray(vao)
   gl.drawArrays(gl.TRIANGLES,0,buffer.byteLength/8)
   gl.bindTexture(gl.TEXTURE_2D,previousRegistration)
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,map)
   gl.activeTexture(unit)
   gl.bindVertexArray(oldVAO)
   gl.useProgram(old)
   if(!deferSpray)spray()
   function spray(){
     if(age<0||age>=39)return
     const before=gl.getParameter(gl.CURRENT_PROGRAM),vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
     const opaque=!gl.isEnabled(gl.BLEND),write=gl.getParameter(gl.DEPTH_WRITEMASK)
     const prev=[gl.BLEND_SRC_RGB,gl.BLEND_DST_RGB,gl.BLEND_SRC_ALPHA,gl.BLEND_DST_ALPHA].map(k=>gl.getParameter(k))
     calibrate(debris)
     gl.bindVertexArray(null)
     gl.depthMask(false)
     gl.enable(gl.BLEND)
     gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
     gl.drawArraysInstanced(gl.TRIANGLES,0,12,3700)
     gl.blendFuncSeparate(...prev)
     if(opaque)gl.disable(gl.BLEND)
     gl.depthMask(write)
     gl.bindVertexArray(vao)
     gl.useProgram(before)
   }
   draw.spray=spray
 }
 draw.spray=()=>{}
 return draw
}
