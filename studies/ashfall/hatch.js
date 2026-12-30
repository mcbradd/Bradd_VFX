import {createHabitat,habitatSpace,weathering} from './habitat.js?v=64283'

// The casing, glazing and every shard share one rigid laboratory mount.
// The stored cross sections use sixteenths of a drafting unit in X/Y
// and millimetres of recess in Z. The pane faces out along lab +Z.
const mount=habitatSpace+`
uniform float since;
vec3 surface(vec2 uv,float depth){
 float q=uv.x-178.;
 float h=1.597-(uv.y-414.-.20*q)*(.00243+.0000034*q);
 return labPoint(vec3(.00385*q-.176,h,.038-depth));
}
`
const inputs=`
in vec3 world, corners;
in vec2 uv;
flat in int part;
flat in float recess;
`
const vertex=mount+`
layout(location=0) in vec4 point;
`+inputs.replaceAll('in ','out ')+`
void main(){
 part=int(point.w);
 uv=point.xy*.0625;
 recess=point.z;
 corners=vec3(0.);
 corners[gl_VertexID%3]=1.;
 world=surface(uv,point.z*.001);
 if(part==2||part==5){
   // Keep the pane seated at the gasket and narrow only the torn lip.
   float inset=smoothstep(0.,7.,min(uv.x-133.,237.-uv.x));
   vec2 cut=uv;
   cut.x-=.070*(uv.x-178.)*inset;
   world=surface(cut,point.z*.001);
 }
 if(part>=9&&part<=12){
   float mountY=.97-(uv.y-648.)*.00064;
   world=labPoint(vec3((uv.x-178.)*.00385-.176,mountY,.038-point.z*.001));
 }
 gl_Position=project(world);
 // Swap only the intact and pierced panes and their edge faces on contact.
 if(((part==1||part==6)&&since>=0.)||((part==2||part==5)&&since<0.))gl_Position=vec4(2.,2.,2.,1.);
}
`
const fragment=inputs+weathering+`
uniform float since;
uniform sampler2D fractureMap;
out vec4 pixel;

// Fine radial fissures, interrupted by short cross fractures in the
// crushed annulus. Keep subpixel coverage as the glass turns edge-on.
float cracks(vec2 offset,float radius,float width){
 float theta=atan(offset.y,offset.x);
 float sector=theta*8.912677+.22*sin(theta*13.);
 float ray=floor(sector+.5);
 float seed=hash(vec3(mod(ray,56.),8.,5.));
 float chip=grain(vec3(offset*.49,8.))-.5;
 float fork=grain(vec3(offset*.108,3.))-.5;
 float spoke=abs((sector-ray+.56*(seed-.5))*radius*.1122+.46*chip+.64*fork);
 float arc=abs(fract((radius+fork*6.+chip*1.8+4.*seed)*.142)*7.042-3.521);
 float branches=(1.-smoothstep(.04,.24+width,arc))*smoothstep(-.1,.24,fork);
 float rays=(1.-smoothstep(.06,.22+width,spoke))*(.18+.82*seed*seed);
 float fan=smoothstep(23.,61.,abs(offset.y))*(1.-smoothstep(10.,44.,abs(offset.x)));
 rays*=1.+.51*fan;
 rays*=.78+.41*chip+.34*fork;
 float fall=1.-smoothstep(59.+39.*seed,98.+65.*seed,radius);
 return (rays*fall+branches*(1.-smoothstep(36.,54.,radius)))*min(1.,.47/width);
}

vec3 glazing(vec3 reflection,float fresnel,float streak,float grit){
 // A smoke-filled horizon reflected in bronze glass. Work in world
 // directions so it moves with the eye while grime stays on the pane.
 float cloud=grain(reflection*vec3(8.,12.,10.));
 float ash=grain(reflection*vec3(26.,33.,22.)+cloud);
 float clinker=grain(reflection*vec3(76.,71.,63.));
 float h=reflection.y+.036+.049*(cloud-.5)+.011*(ash-.5);
 float sky=1.-smoothstep(-.02,.012,h);
 float haze=exp(-18.*abs(h+.009))*(.69+.31*cloud);
 float ridge=.006+.009*ash+.023*cloud;
 haze*=1.-.53*smoothstep(ridge-.003,ridge+.003,reflection.y);
 float bed=reflection.y-.083-.31*(reflection.x-.83)+.004*(clinker-.5);
 bed+=.006*(ash-.5)+.002*sin(149.*reflection.z);
 float vein=exp(-274.*abs(bed))+.92*exp(-339.*abs(bed+.007+.008*(ash-.5)));
 vein+=.48*exp(-275.*abs(bed-.043+.02*cloud));
 // A close reflection of the ash cloud obscures the distant flow
 // where the glass has powdered and settled after the impact.
 vein*=mix(1.,.16,smoothstep(.0,15.,since));
 vec3 color=vec3(.218,.115,.074)+vec3(.036,.025,.021)*sky;
 color+=vec3(.59,.273,.135)*haze*(.48+.46*ash);
 color+=vec3(.92,.37,.091)*vein*(.23+.77*clinker)*(.44+.54*energy);
 color+=vec3(.09,.065,.047)*ash*clinker+vec3(.26,.16,.089)*fresnel;
 // Reflection of the inner reveal is visible behind the soot stains.
 float top=uv.y-212.-.57*(uv.x-133.);
 float bottom=620.-.16*(uv.x-133.)-uv.y;
 float returnEdge=uv.x-198.+.014*(uv.y-412.);
 float inner=min(top-23.,bottom-16.);
 // The image in the back silvering doubles the visible gasket.
 float gasket=abs(max(returnEdge,-inner));
 color*=1.-.44*exp(-gasket*.28);
 color+=vec3(.059,.038,.019)*exp(-abs(gasket-4.)*.48);
 color*=1.-.45*exp(-max(.0,top)*.092);
 float glancing=exp(-abs(uv.x-143.)*.045);
 color+=vec3(.102,.052,.027)*glancing*(.32+streak);
 color*=1.-.19*exp(-abs(returnEdge-6.)*.62);
 color*=1.-.46*smoothstep(2.,38.,returnEdge);
 float edge=min(uv.x-133.,237.-uv.x);
 color*=.64+.36*smoothstep(0.,7.,edge);
 float scratches=grain(vec3(uv*vec2(1.48,.041),.43));
 float dust=smoothstep(.51,.88,.55*scratches+.45*streak);
 color+=vec3(.107,.067,.044)*(.43*grit+.41*streak+.39*dust);
 color+=vec3(.19,.15,.118)*smoothstep(.83,.98,grain(vec3(uv*.74,5.)));
 color+=vec3(.21,.108,.041)*exp(-abs(edge-1.2)*1.7);
 return color;
}

void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 eye=normalize(-cameraPoint(world));
 if(dot(turnCamera(n),eye)<0.)n=-n;
 vec3 v=vec3(dot(eye,turnCamera(vec3(1,0,0))),dot(eye,turnCamera(vec3(0,1,0))),dot(eye,turnCamera(vec3(0,0,1))));
 vec3 r=reflect(-v,n);
 float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
 float sun=max(0.,dot(n,normalize(vec3(.79,-.56,.18))));
 float sky=max(0.,dot(n,normalize(vec3(-.22,-.71,-.54))));
 float shine=pow(max(0.,dot(r,normalize(vec3(.69,-.37,-.56)))),36.);
 float edge=min(min(corners.x,corners.y),corners.z);
 float line=1.-smoothstep(0.,max(fwidth(edge)*.84,.0001),edge);
 float footprint=max(.01,length(fwidth(uv)));
 vec2 offset=(uv-vec2(178.,414.))*vec2(1.,.365);
 float radius=length(offset);
 float glow=exp(-radius*radius/7800.)*exp(-.42*abs(since+.5))*(.32+energy);
 if(since<0.)glow*=.34;
 vec3 flash=glow*vec3(.96,.325,.079);
 int mode=view();
 if(mode==4){
   pixel=vec4(mix(vec3(.03,.044,.055),vec3(.49,.83,.89),line),1.);
   return;
 }
 if(mode==1){
   float ao=part==4?.27:part==3?.74:part==7?.77:part==1||part==2?.86:1.;
   pixel=vec4((vec3(.39,.37,.345)*(.52+.79*sun+.25*sky)+vec3(.045))*ao,1.);
   return;
 }
 vec3 p=vec3(uv,recess);
 float stain=grain(p*vec3(.13,.017,.05));
 float pits=grain(p*.57);
 float grit=(hash(floor(p*2.7))-.5)*(1.-smoothstep(.14,1.3,footprint));
 vec3 rgb;
 float fracture=0.;
 if(part==1||part==2){
   rgb=glazing(r,grazing,stain,grit);
   if(part==1){
     float backing=1.-smoothstep(194.,233.,uv.x);
     rgb*=vec3(.93,.95,.93)*(.93+.07*backing);
   }
   if(part==2){
     fracture=cracks(offset,radius,max(.28,footprint*.38));
     // Distance to the broken edge in the glass, measured on the pane.
     float distanceToLip=24.*texture(fractureMap,(uv-vec2(114.,290.))/vec2(128.,256.)).r;
     float bloom=1.-smoothstep(1.,15.,distanceToLip+3.*(stain-.5));
     float frost=bloom*(.13+.61*pits+.33*grit);
     float crush=1.-smoothstep(.5,5.,distanceToLip+1.7*(pits-.5));
     float shimmer=(1.-smoothstep(2.,11.,since))*smoothstep(-.4,1.,since);
     float flakes=smoothstep(.69,.88,grain(vec3(uv*.94,3.2)));
     float deposits=exp(-abs(uv.y-607.+.16*(uv.x-178.))*.11-abs(uv.x-186.)*.044);
     deposits*=.35+.65*smoothstep(8.,31.,since);
     rgb=rgb*vec3(.84,.88,.89)+vec3(.57,.49,.41)*(fracture+.64*frost+.16*crush);
     rgb+=vec3(.48,.45,.42)*flakes*(.05+.65*bloom+.92*deposits);
     rgb+=vec3(.24,.21,.18)*shimmer*(crush+fracture+.66*bloom);
     rgb+=vec3(.26,.20,.17)*deposits;
     rgb*=1.-.14*exp(-.19*since);
     rgb=max(rgb,vec3(.235,.128,.075));
   }
 }else if(part==4){
   // Twin channels in the inner access cover and its recessed fasteners.
   float x=uv.x-201.;
   float groove=min(abs(x+3.),abs(x-2.));
   float shadow=1.-.85*exp(-groove*.48);
   float screw=length(vec2(uv.x-170.,.55*(mod(uv.y-338.,128.)-64.)));
   float occlusion=1.-.66*exp(-screw*.35);
   float reveal=smoothstep(-4.,15.,x);
   rgb=vec3(.112,.079,.055)*(.84+.22*stain+.67*reveal)*shadow*occlusion;
   rgb+=vec3(.036,.024,.018)*exp(-abs(x+7.)*.84);
 }else if(part==5){
   // Broken cross-section of the seven-millimetre pane.
   rgb=vec3(.82,.76,.68)*(.33+.33*sun+.45*pits+.14*grazing);
   rgb*=1.-.19*exp(-.19*since);
 }else{
   vec3 base=vec3(.123,.128,.149);
   if(part==0){
     base=vec3(.39,.365,.34);
     if(recess>68.)base=vec3(.135,.156,.198);
   }
   if(part==8||part==11)base=vec3(.52,.51,.49);
   if(part==10)base=vec3(.47,.263,.139);
   if(part==12||part==13)base=vec3(.096,.074,.061);
   float brushing=sin(uv.x*2.1+1.8*stain)*(1.-smoothstep(.38,1.7,footprint));
   float scuff=smoothstep(.72,.94,.56*pits+.44*stain);
   base=mix(base,vec3(.188,.089,.041),scuff*.77);
   base*=.81+.28*stain+.22*grit+.075*brushing;
   vec3 light=vec3(.38,.32,.32)+vec3(.73,.49,.31)*sun+vec3(.21,.25,.34)*sky;
   light+=vec3(.34,.113,.036)*(.41+.78*energy)*max(0.,n.x+.75*n.y);
   rgb=base*light+vec3(.82,.568,.36)*(.56*shine+.18*grazing);
   if(part==0){
     // Machined highlights and a recessed copper retaining strip.
     float x=uv.x;
     float y=uv.y;
     float cap=clamp((370.-y)/230.,0.,1.);
     float tooth=smoothstep(.71,.89,pits)*smoothstep(.41,.76,stain);
     float groundLight=.6+.62*energy;
     float sheen=clamp(.66+.27*sun+.43*grazing+.61*shine,.0,1.4);
     vec3 gilt=vec3(1.,.645,.333)*sheen*groundLight;
     vec3 chrome=vec3(.9,.75,.62)*sheen;
     if(recess==2.||recess==10.||recess==54.||recess==4.||recess==92.){
       // Blackened tubular guides. Wide blue sky band and amber
       // furnace line on opposite sides of the polished steel.
       float u=recess==2.?(x-62.)/26.:recess==10.?(x-277.)/17.:
               recess==54.?(x-298.)/16.:recess==4.?(x-27.)/34.:x/100.;
       float reflection=.61+.08*r.x;
       float bank=exp(-abs(u-reflection)*11.);
       float roll=exp(-abs(u-.07)*22.);
       rgb=vec3(.014,.035,.078)+vec3(.032,.068,.126)*bank;
       rgb+=chrome*(.2*roll+.37*exp(-abs(u-.96)*59.));
       rgb+=gilt*(.22+.58*cap)*exp(-abs(u-.91)*31.);
       if(recess==4.||recess==10.)rgb+=vec3(.129,.082,.059)*(.51+stain)+gilt*.22*bank;
       if(recess==4.)rgb*=vec3(.72,.70,.52);
       if(recess==10.)rgb+=gilt*exp(-abs(u-.2)*22.)*.49;
       if(recess==92.)rgb=vec3(.154,.109,.091)*(.65+stain*.55);
     }else if(recess==52.){
       // Recessed steel beside the hinge, shaded by the raised rails.
       float ledge=min(abs(x-115.),abs(y-660.+.225*(x-138.)));
       float recessLight=smoothstep(89.,112.,x);
       rgb=vec3(.435,.292,.217)*(.28+.65*recessLight);
       rgb+=chrome*.18*exp(-ledge*.39);
       rgb+=gilt*.33*exp(-abs(ledge-3.)*1.32);
     }else if(recess==8.){
       float top=y-169.-.6126*(x-138.);
       float bottom=655.-.256*(x-138.)-y;
       float nearEdge=min(x-118.,258.-x);
       float lip=min(nearEdge,min(top,bottom));
       float warm=clamp(.83*cap+.22*exp(-abs(top)*.039),0.,1.);
       rgb=mix(vec3(.847,.438,.249),vec3(1.28,.826,.436),warm)*sheen;
       // The deep rail shades the vertical face of the retaining lip.
       float bevel=mix(.14,.52,smoothstep(123.,134.,x));
       rgb+=chrome*(bevel*exp(-abs(lip-1.25)*.89)+.31*exp(-abs(lip-13.)*.75));
       rgb*=1.-.17*exp(-abs(lip)*1.34);
       rgb+=gilt*.21*exp(-abs(top-7.)*.14);
       rgb*=.84+.16*smoothstep(119.,132.,x);
       if(x>249.){
         float socket=length(vec2(x-255.,mod(y-309.,127.)-63.));
         rgb*=.33+.67*smoothstep(.6,2.5,socket);
       }
     }else if(recess==24.){
       float top=y-184.-.626*(x-138.);
       float bottom=636.-.178*(x-136.)-y;
       float rim=min(252.-x,min(top,bottom));
       float sill=1.-smoothstep(9.,23.,bottom);
       rgb=vec3(.395,.244,.175)*(.88+.16*stain)+sill*vec3(.32,.224,.173);
       rgb+=vec3(.15,.12,.094)*smoothstep(233.,250.,x);
       rgb+=gilt*.23*exp(-abs(x-251.)*.81);
       rgb+=chrome*(.19*exp(-abs(rim-2.)*.83)+.31*exp(-abs(bottom-10.)*.73));
       rgb*=1.-.53*exp(-abs(x-237.)*.39);
       // Chips bank against the lower inside edge of the frame.
       float drift=exp(-abs(bottom-13.)*.21-abs(x-190.)*.041)*smoothstep(8.,33.,since);
       rgb+=vec3(.77,.69,.62)*drift*(.32+smoothstep(.32,.76,pits));
     }else if(recess==-4.){
       float dy=min(min(abs(y-206.),abs(y-295.)),min(abs(y-414.),abs(y-607.)));
       float d=length(vec2(x-125.,dy));
       rgb=vec3(.108,.079,.067)+chrome*.29*exp(-abs(d-5.5)*1.7);
       rgb+=chrome*.23*exp(-abs(x-124.)*.99)*smoothstep(2.1,4.2,dy);
       rgb+=gilt*.47*exp(-abs(d-3.8)*2.6)*smoothstep(125.,129.,x);
     }else if(recess==0.||recess==6.||recess==13.){
       float run=recess==0.?y-54.-.79*(x-89.):y-748.+.60*(x-113.);
       rgb=vec3(.24,.164,.136)+chrome*(.28*exp(-abs(run-4.)*.27)+.36*exp(-abs(run-2.)*.74));
       rgb+=gilt*.38*exp(-abs(run-13.)*.67);
     }else if(recess<0.||recess==26.||recess==19.){
       float u=recess==26.?x-312.:x-87.;
       rgb=vec3(.21,.166,.152)+chrome*(.29+.3*stain)*exp(-abs(u+12.)*.07);
       rgb+=gilt*.95*exp(-abs(u)*.63);
       rgb*=.47+.53*smoothstep(1.2,2.6,length(vec2(u+4.,mod(y,17.)-8.)));
     }else if(recess==73.||recess==75.){
       float run=recess==73.?y-68.-.805*(x-87.):y-679.+.236*(x-82.);
       rgb=gilt*(.29+.67*exp(-abs(run-27.)*.052)+.47*exp(-abs(run-22.)*.49));
     }
     rgb*=.947+.105*stain+.14*grit-.27*tooth;
   }
   if(part==3||part==12)rgb*=vec3(.45,.54,.64);
   if(part==3&&uv.x>249.&&uv.x<287.){
     // Bronze return facing the gap between glass and stanchions.
     float streak=exp(-abs(uv.x-258.)*.095);
     rgb+=vec3(.21,.108,.059)*streak*(.7+.52*stain);
   }
   if(part==3&&uv.x>100.&&uv.x<131.){
     float depth=.038-dot(world-anchor+vec3(1.28,0.,.94),vec3(.951,0.,-.31));
     rgb+=vec3(.385,.246,.174)*(1.-smoothstep(.021,.071,depth));
     rgb+=vec3(.23,.16,.115)*exp(-abs(depth-.009)*511.);
   }
 }
 if(part!=1&&part!=2&&part!=5)rgb*=vec3(.73,.77,.84);
 // Soft contact shadows in the lab frame. Centres follow the palm
 // and rail pad until the separate hands release.
 if(frame<27.){
   vec2 palm=(uv-vec2(201.,372.))/vec2(25.,39.);
   vec2 grip=(uv-vec2(161.,491.))/vec2(32.,54.);
   float shade=exp(-dot(palm,palm)*1.66)*(1.-smoothstep(11.,20.,frame));
   shade+=.59*exp(-dot(grip,grip)*1.9)*(1.-smoothstep(15.,27.,frame));
   rgb*=1.-.76*shade;
 }
 if(mode==2)rgb*=part==2||part==5?.84:.085;
 rgb+=flash*(part==4?.008:mode==2?1.:.09+.16*fracture);
 pixel=vec4(rgb,1.);
}
`

// A fixed seed makes the debris fully scrubbable. Each glass chip is a
// spinning tetrahedron emitted from the torn circumference, in metres.
const chipVertex=mount+`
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
   start+=vec3(.951,0.,-.31)*(.021+.044*e);
 }
 float size=dust?.0025+.0058*r:.009+.026*r*r;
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
   velocity=vec3(.13+.53*e+.16*dir.x,.19+.46*r,-.16-.26*spin);
   center=surface(vec2(180.+dir.x*38.,481.+dir.y*43.),.008)
     +flight*velocity+vec3(.18*(wind-.5),.41,0.)*age*age;
   size*=1.33;
   life+=.55;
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
 alpha=(dust?.20:.47)*(.55+.45*e)*(1.-smoothstep(.61*life,life,t));
 alpha*=dust?.48:.89;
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
// Bake a narrow band of unsigned distances from the actual cut faces.
// The only horizontal edges of these triangles lie on the pane surfaces.
function fractureDistances(buffer){
 const points=new Int16Array(buffer)
 const pixels=new Uint8Array(128*256).fill(255)
 for(let i=0;i<points.length;i+=12){
   if(points[i+3]!==5)continue
   for(let j=0;j<3;j++){
     const a=i+4*j,b=i+4*((j+1)%3)
     if(points[a+2]!==38||points[b+2]!==38)continue
     const x=points[a]/16-114,y=points[a+1]/16-290
     const dx=(points[b]-points[a])/16,dy=(points[b+1]-points[a+1])/16
     const length=dx*dx+dy*dy
     if(!length||x<=19||x>=123)continue
     const left=Math.max(0,Math.floor(Math.min(x,x+dx)-24))
     const right=Math.min(128,Math.ceil(Math.max(x,x+dx)+24))
     const top=Math.max(0,Math.floor(Math.min(y,y+dy)-24))
     const bottom=Math.min(256,Math.ceil(Math.max(y,y+dy)+24))
     for(let row=top;row<bottom;row++){
       for(let col=left;col<right;col++){
         const u=col+.5-x,v=row+.5-y
         const t=Math.max(0,Math.min(1,(u*dx+v*dy)/length))
         const distance=Math.sqrt((u-t*dx)**2+(v-t*dy)**2)
         const index=row*128+col
         pixels[index]=Math.min(pixels[index],Math.round(distance*255/24))
       }
     }
   }
 }
 return pixels
}

export async function createHatch(api,meshes){
 const {gl,program,bind}=api
 const habitatReady=createHabitat(api,meshes)
 const casing=program(vertex,fragment), debris=program(chipVertex,chipFragment)
 const hatchReady=fetch(new URL('./hatch.bin?v=1',import.meta.url)).then(r=>{
     if(!r.ok)throw Error('Ashfall hatch mesh failed to load')
     return r.arrayBuffer()
   }).then(async buffer=>({buffer,mesh:await meshes.request('hatch',buffer)}))
 const [geometry,habitat]=await Promise.all([hatchReady,habitatReady])
 const fractureMap=gl.createTexture()
 const previousMap=gl.getParameter(gl.TEXTURE_BINDING_2D)
 gl.bindTexture(gl.TEXTURE_2D,fractureMap)
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,128,256,0,gl.RED,gl.UNSIGNED_BYTE,fractureDistances(geometry.buffer))
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 gl.bindTexture(gl.TEXTURE_2D,previousMap)
 const vao=gl.createVertexArray()
 const array=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
 const previous=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 const drawMesh=meshes.upload(geometry.mesh,()=>geometry.buffer,2)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,4,gl.SHORT,false,0,0)
 gl.bindVertexArray(array)
 gl.bindBuffer(gl.ARRAY_BUFFER,previous)
 const casingAge=gl.getUniformLocation(casing,'since')
 const debrisAge=gl.getUniformLocation(debris,'since')
 function draw(s,deferSpray=false){
   const age=s.tapAge<4.3?24*s.tapAge-70:s.frame-181
   const old=gl.getParameter(gl.CURRENT_PROGRAM), oldVAO=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
   habitat(s)
   bind(casing,s)
   gl.uniform1f(casingAge,age)
   const previousMap=gl.getParameter(gl.TEXTURE_BINDING_2D)
   gl.bindTexture(gl.TEXTURE_2D,fractureMap)
   gl.bindVertexArray(vao)
   drawMesh()
   gl.bindTexture(gl.TEXTURE_2D,previousMap)
   gl.bindVertexArray(oldVAO)
   gl.useProgram(old)
   if(!deferSpray)spray()
   function spray(){
     if(age<0||age>=39)return
     const before=gl.getParameter(gl.CURRENT_PROGRAM),vao=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
     const opaque=!gl.isEnabled(gl.BLEND),write=gl.getParameter(gl.DEPTH_WRITEMASK)
     const prev=[gl.BLEND_SRC_RGB,gl.BLEND_DST_RGB,gl.BLEND_SRC_ALPHA,gl.BLEND_DST_ALPHA].map(k=>gl.getParameter(k))
     bind(debris,s)
     gl.uniform1f(debrisAge,age)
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
