// A sealed field laboratory. Model in metres along the instrument wall,
// up from the ground and out towards the operator. The pane is at z=0.
export const habitatSpace=`
vec3 labPoint(vec3 p){
 return anchored(vec3(-1.28+.31*p.x+.951*p.z,-p.y,-.94+.951*p.x-.31*p.z));
}
`

const vertex=habitatSpace+`
layout(location=0) in vec4 part;
layout(location=1) in vec2 bevel;
out vec3 position, point, corners;
out vec2 trim;
flat out int material;
void main(){
 point=part.xyz;
 material=int(part.w);
 trim=bevel;
 corners=vec3(0.);
 corners[gl_VertexID%3]=1.;
 position=labPoint(point);
 gl_Position=project(position);
}
`
export const weathering=`
float hash(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float grain(vec3 p){
 vec3 a=floor(p),b=fract(p);
 b=b*b*(3.-2.*b);
 return mix(mix(mix(hash(a),hash(a+vec3(1,0,0)),b.x),
                mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),b.x),b.y),
            mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),b.x),
                mix(hash(a+vec3(0,1,1)),hash(a+vec3(1)),b.x),b.y),b.z);
}
`
// A fixed bed of ash with loose grains scoured from its exposed edge.
// Coordinates are in metres and follow the receiving surface.
export const powder=`
float drift(vec3 p,float shelter,float footprint,float gust){
 float swell=grain(p*vec3(19.,31.,21.));
 float ripple=grain(p*vec3(74.,103.,91.));
 float fleck=hash(floor(p*430.));
 float fine=1.-smoothstep(.001,.006,footprint);
 float bed=1.19*shelter+.38*(swell-.5)+.22*(ripple-.5)+.18*fine*(fleck-.5);
 bed+=.09*smoothstep(45.,320.,frame);
 float scour=grain(p*vec3(9.,17.,9.)+vec3(.036*frame,0.,.017*frame));
 bed-=gust*(.08*wind+.12*scour+.27*exp(-.15*abs(frame-181.)));
 return smoothstep(.36,.62,bed);
}
`
const fragment=`
in vec3 position, point, corners;
in vec2 trim;
flat in int material;
out vec4 pixel;
`+weathering+powder+`
void main(){
 int mode=view();
 float edge=min(corners.x,min(corners.y,corners.z));
 float wire=1.-smoothstep(0.,max(fwidth(edge)*.83,.0001),edge);
 if(mode==4){
   pixel=vec4(mix(vec3(.03,.044,.055),vec3(.49,.83,.89),wire),1.);
   return;
 }
 vec3 n=normalize(cross(dFdx(position),dFdy(position)));
 vec3 v=normalize(-cameraPoint(position));
 if(dot(turnCamera(n),v)<0.)n=-n;
 vec3 key=normalize(vec3(.86,-.51,.14));
 vec3 fill=normalize(vec3(-.32,-.67,-.52));
 float sun=max(0.,dot(n,key));
 float sky=max(0.,dot(n,fill));
 float ground=max(n.y,0.);
 float grazing=pow(max(0.,1.-dot(turnCamera(n),v)),3.);
 float spec=pow(max(0.,dot(reflect(-turnCamera(key),turnCamera(n)),v)),22.);
 float ledge=trim.x;
 float ao=trim.y*mix(.55,1.,smoothstep(0.,.58,point.y));
 float glint=.5*spec+.18*grazing+.14*ledge;
 // Anodized graphite, steel, porcelain, bronze, rubber, hazard paint,
 // amber indicator, smoked port, chalk, copper, light, intake,
 // blue enamel, bronze port trim and the carbon steel backstop.
 const vec3 paint[15]=vec3[15](
   vec3(.147,.17,.20),vec3(.34,.377,.42),vec3(.61,.56,.47),
   vec3(.49,.26,.115),vec3(.054,.055,.069),vec3(.86,.37,.082),
   vec3(1.,.45,.05),vec3(.047,.073,.10),vec3(.78,.732,.615),
   vec3(.36,.159,.063),vec3(.86,.86,.75),vec3(.038,.047,.058),
   vec3(.014,.042,.114),vec3(.46,.396,.327),vec3(.056,.033,.021));
 vec3 base=paint[material];
 vec3 illum=vec3(.36,.296,.28)+vec3(.76,.485,.29)*sun
   +vec3(.32,.35,.396)*sky+vec3(.43,.093,.026)*ground;
 float molten=.55+.75*energy;
 illum+=molten*vec3(.27,.072,.012)*max(.0,n.x-.35*n.y);
 float footprint=length(fwidth(point));
 float weather=grain(point*vec3(37.,5.,37.));
 float grit=hash(floor(point*680.))-.5;
 float wear=1.+.26*(weather-.5)+.24*grit*(1.-smoothstep(.001,.007,footprint));
 float brushed=sin(1540.*point.y+weather*5.)*(1.-smoothstep(.0008,.004,footprint));
 wear+=.045*brushed;
 // Rub marks, soot and edge wear remain fixed to the sheet metal.
 float stain=grain(point*vec3(73.,2.3,73.)+weather*.12);
 float pits=grain(point*222.);
 float rust=smoothstep(.66,.92,.55*weather+.25*stain+.2*pits);
 if(material==1||material==2||material==3){
   base=mix(base,vec3(.185,.094,.056),.64*rust);
   wear*=mix(.82,1.07,stain);
   wear*=1.-.32*smoothstep(.77,.86,pits)*(1.-smoothstep(.002,.011,footprint));
 }
 float soot=(1.-smoothstep(.0,.64,point.y+.2*weather));
 vec3 c=base*illum*wear*ao+vec3(1.,.66,.389)*glint*ao;
 c=mix(c,c*vec3(.58,.41,.27),soot);
 if(material==4||material==11)c*=.63;
 if(material==7){
   vec3 r=reflect(-v,turnCamera(n));
   float cloud=grain(r*vec3(3.3,8.4,4.2));
   float reflection=pow(1.-abs(r.y),7.)*(.47+.59*cloud);
   c+=vec3(.17,.105,.061)*reflection+.13*grazing;
   c+=vec3(.13,.084,.056)*pow(max(0.,1.-abs(r.y-.46*r.x+.11)),16.);
   c*=.72+.21*sin(point.y*14.);
 }
 // The stiles carry dark blue enamel with narrow polished edges.
 // The bronze channel picks up warm light above the upper seal.
 if(material==12){
   float roll=pow(max(0.,dot(normalize(vec3(.84,-.03,-.54)),n)),28.);
   float ridge=point.x<0.?-.46:.36;
   float line=exp(-abs(point.x-ridge)*159.);
   c=base*(.53+.47*sun+.37*roll)*wear*ao;
   c+=vec3(.039,.046,.061)*line*ao;
   float rim=point.x<0.?-.451:.371;
   c+=vec3(.55,.263,.121)*exp(-abs(point.x-rim)*539.)*ao;
   c+=vec3(.11,.096,.092)*spec+vec3(.37,.214,.119)*ledge*(.14+.89*sun);
   c+=vec3(.055,.064,.085)*grazing;
   // Inner land polished by the sliding carriage. The outside edge
   // is shaded beneath the stop, with a narrow warm reflection.
   if(point.x<0.){
     float land=smoothstep(-.467,-.461,point.x);
     // A shallow turned face catches a streak of amber sky across
     // the outer edge. Roll the highlight about the vertical axis.
     vec3 side=turnCamera(vec3(.31,0.,.951));
     vec3 normal=turnCamera(vec3(.951,0.,-.31));
     float angle=dot(v,side);
     float axial=dot(v,normal);
     float rollCenter=-.503+.033*(angle+.75);
     float rollWidth=.013+.002*weather;
     float streak=1.-smoothstep(.006,rollWidth,abs(point.x-rollCenter));
     float edgeLight=.38+.67*smoothstep(1.27,1.72,point.y);
     float skyBand=exp(-1480.*(axial-.625)*(axial-.625));
     vec3 brass=vec3(.896,.522,.282)*molten*edgeLight*(.935+.139*stain);
     c*=vec3(.88,.78,.64)+vec3(.11,.14,.18)*line;
     c+=vec3(.251,.154,.086)*land*(.86+.24*weather);
     c+=vec3(.044,.027,.017)*exp(-abs(point.x+.519)*181.);
     // At shallow angles the molten sky rolls over the turned outside
     // corner. The bright strip follows the axis of the carriage.
     float reflectionBand=smoothstep(.693,.732,axial/max(.15,length(vec2(angle,axial))));
     float high=smoothstep(1.22,1.86,point.y);
     float rollX=-.467-.019*reflectionBand;
     float shoulder=abs(point.x-rollX);
     float bevel=1.-smoothstep(.008,.013,shoulder);
     float fall=exp(-shoulder*81.);
     vec3 glint=vec3(1.,.655,.326)*molten*(.87+.19*weather+.11*grit);
     c+=glint*(.072+.928*reflectionBand)*(.31+.82*high)*(.76*bevel+.17*fall);
     c+=brass*streak*.94*skyBand;
     c+=brass*exp(-abs(point.x+.466)*194.)*.53*skyBand;
     c+=vec3(.098,.081,.07)*exp(-abs(point.x+.49)*405.)*skyBand;
   }
 }else if(material==13){
   c*=.61+.39*smoothstep(1.1,2.16,point.y);
   if(point.y>2.){
     float lip=1.-smoothstep(-.153,-.026,point.x);
     c*=.41+.59*lip;
     c+=vec3(.17,.146,.096)*lip*ao;
   }
   float glimmer=exp(-abs(point.y-2.156+.07*point.x)*111.);
   c+=vec3(.291,.168,.095)*glimmer;
   float seam=exp(-abs(point.y-2.189+.076*point.x)*124.);
   c+=vec3(.14,.09,.047)*seam*(1.-smoothstep(-.11,.02,point.x));
   c+=vec3(.046,.03,.017)*smoothstep(2.1,2.15,point.y)*(1.-smoothstep(-.14,.04,point.x));
   c+=vec3(.39,.272,.147)*ledge*(.51+.49*sun);
   c+=vec3(.12,.072,.034)*spec;
 }
 // Recess the black roof seal and add the thin exposed copper run
 // across the lower stiffener where the casement bears on the frame.
 if(point.y>2.12&&point.z>-.16&&point.x>-.6){
   if(material==0&&point.z>0.){
     float brass=1.-smoothstep(-.32,-.11,point.x);
     c+=vec3(.46,.289,.115)*brass*ao;
   }
   if(material==1&&point.z<-.08)c*=.4;
 }
 if(material==13&&point.y<1.1&&point.x<.2){
   float nick=exp(-abs(point.y-.996-.068*point.x)*143.);
   c+=vec3(.215,.098,.031)*(.35+.65*nick);
 }
 // The cast shoes sit beneath the flange, shielded from direct sun.
 bool saddle=point.x>.22||point.y>2.16||point.y<1.;
 if(material==1&&saddle&&point.z>0.&&point.y>.82&&point.x>-.59){
   c*=.59+.38*ledge;
   c+=vec3(.43,.238,.099)*smoothstep(.36,.397,point.x)*sun;
   c+=vec3(.29,.154,.072)*exp(-abs(point.x-.338)*131.)*ao;
 }
 // The backstop and its fasteners only receive bounced light.
 if(material==14)
   c=(base+vec3(.029,.027,.021)*(sun+ledge*.66))*wear*ao;
 if(material==6||material==10)c=base*(.75+.49*energy);
 // Deep side of the casting receives little direct skylight.
 if(material==1&&saddle&&point.z>0.)c*=.69;
 if(material==13)c*=.83;
 if(material==0&&point.z>0.)c*=.76;
 // In lab coordinates the prevailing wind runs into the wall and
 // towards the near jamb. A lip casts a short wake over the tread.
 if(mode==0&&material!=6&&material!=10&&material!=14){
   float lee=clamp(.5-.45*n.x-.21*n.z,0.,1.);
   float top=smoothstep(.22,.85,-n.y);
   float pocket=1.-smoothstep(.1,.68,point.z+.14);
   float base=1.-smoothstep(.018,.21,point.y+.085*(weather-.5));
   float wake=top*(.46+.27*lee+.23*pocket+.09*ledge)+base*.62;
   wake+=.16*ledge*max(0.,-n.y);
   float load=drift(point,wake,footprint,1.-.63*pocket);
   vec3 powderColor=vec3(.56,.56,.568)*(.39+.43*sky+.34*sun);
   powderColor+=vec3(.16,.095,.049)*sun;
   c=mix(c,powderColor*(.78+.37*weather+.22*grit),load*.95);
 }
 if(mode==1)c=vec3(.41,.39,.36)*(.52+.65*sun+.33*sky+.16*ledge)*ao;
 if(mode==2)c*=material==6||material==10?.69:.073;
 pixel=vec4(c,1.);
}
`

// Each plate is a closed extrusion. Short diagonal facets catch highlights
// on corners, including when the camera is almost parallel to the shell.
export function fabrication(){
 const vertices=[]
 let transform
 function point(x,y,z){return transform(x,y,z)}
 function triangle(a,b,c,m,wear=0,shade=1){
   for(const p of [a,b,c])vertices.push(...p,m,wear,shade)
 }
 function quad(a,b,c,d,m,wear=0,shade=1){
   triangle(a,b,c,m,wear,shade)
   triangle(a,c,d,m,wear,shade)
 }
 function casting(path,back,front,m,bevel=0,scale=1){
   const n=path.length
   const center=path.reduce(([u,v],[x,y])=>[u+x/n,v+y/n],[0,0])
   const inner=path.map(([x,y])=>point(x,y,back))
   const rim=path.map(([x,y])=>point(x,y,front-bevel))
   const cap=bevel?path.map(([x,y])=>point(center[0]+(x-center[0])*scale,center[1]+(y-center[1])*scale,front)):rim
   for(let i=0;i<n;i++){
     const j=(i+1)%n
     quad(inner[i],inner[j],rim[j],rim[i],m,0,.67)
     if(bevel)quad(rim[i],rim[j],cap[j],cap[i],m,1)
     if(i>0&&i<n-1){
       triangle(inner[0],inner[j],inner[i],m,0,.65)
       triangle(cap[0],cap[i],cap[j],m)
     }
   }
 }
 function plate(x,y,w,h,back,front,m,cut=0,bevel=0){
   const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2
   const r=Math.min(cut,.49*h,.49*w)
   const ring=r?[[a+r,c],[b-r,c],[b,c+r],[b,d-r],[b-r,d],[a+r,d],[a,d-r],[a,c+r]]:
     [[a,c],[b,c],[b,d],[a,d]]
   casting(ring,back,front,m,bevel,1-Math.min(.22,2*bevel/Math.min(h,w)))
 }
 function round(x,y,r,base,z,m,count=12,bevel=0){
   casting(Array.from({length:count},(_,i)=>{
     const a=(i+.5)*2*Math.PI/count
     return [x+r*Math.cos(a),y+r*Math.sin(a)]
   }),base,z,m,bevel,1-bevel/r)
 }
 function bolt(x,y,z,r=.014){
   round(x,y,r*1.28,z-.003,z+.002,4,8)
   round(x,y,r,z+.001,z+.009,1,6,.002)
   round(x,y,r*.45,z+.008,z+.0097,11,6)
 }
 function fourBolts(x,y,w,h,z){
   for(const i of [-1,1])for(const j of [-1,1])bolt(x+i*w*.5,y+j*h*.5,z)
 }
 function cover(x,y,w,h,z,m=2){
   plate(x,y,w,h,z,z+.013,4,.033)
   plate(x,y,w-.016,h-.016,z+.012,z+.034,m,.031,.004)
   if(w>.18&&h>.16)fourBolts(x,y,w-.09,h-.084,z+.034)
 }
 function louver(x,y,w,h,z,count){
   plate(x,y,w,h,z,z+.02,1,.021,.003)
   plate(x,y,w-.02,h-.021,z+.016,z+.025,11,.017)
   const step=(h-.047)/count
   for(let i=0;i<count;i++){
     const v=y-h*.5+.024+(i+.5)*step
     plate(x,v,w-.052,step*.36,z+.023,z+.045,0,.002)
     plate(x,v+step*.16,w-.055,.003,z+.044,z+.046,1)
   }
 }
 // A sparse industrial stencil. Merged horizontal bars are raised
 // just enough to remain readable at grazing incidence.
 function marking(x,y,z,size,letters){
   const shapes={
     L:[4,4,4,4,4,4,7],A:[2,5,5,7,5,5,5],B:[6,5,5,6,5,5,6],
     '0':[2,5,5,5,5,5,2],'3':[6,1,1,6,1,1,6],' ':[]
   }
   for(const char of letters){
     shapes[char].forEach((row,i)=>{
       for(let b=0;b<3;){
         if(!(row&(4>>b))){b++;continue}
         let end=b+1
         while(end<3&&row&(4>>end))end++
         plate(x+size*(end+b-1)*.5,y-size*i,(end-b)*size,size*.99,z-.001,z+.0007,8)
         b=end
       }
     })
     x+=4*size
   }
 }
 function stripe(x,y,w,h,z){
   plate(x,y,w,h,z,z+.004,4)
   for(let u=x-w*.5+.01;u<x+w*.5-.07;u+=.082){
     const a=y-h*.47,b=y+h*.47
     casting([[u,a],[u+.039,a],[u+.067,b],[u+.028,b]],z+.003,z+.005,5)
   }
 }
 function rail(x,y,w,h,z){
   plate(x,y,w,h,z,z+.029,4,.014)
   plate(x,y,w*.69,h-.02,z+.028,z+.063,1,.012,.008)
   for(const v of [y-.38*h,y,y+.38*h]){
     plate(x,v,w+.014,.068,z+.005,z+.069,3,.011,.003)
     bolt(x,v,z+.069,.012)
   }
 }
 // Body shell and recessed pressure door. The main block also seals the
 // rear of both service ports, leaving no open single-sided surfaces.
 const front=(x,y,z)=>[x,y,z]
 transform=front
 plate(-1.13,1.263,3.4,2.198,-2.20,-.202,0,.101,.027)
 plate(-1.13,.202,3.432,.154,-2.218,-.135,4,.043,.002)
 plate(-1.13,2.318,3.435,.136,-2.226,-.095,0,.032,.003)
 plate(-1.13,2.385,3.402,.045,-2.209,-.096,1,.014)
 plate(-1.13,2.353,3.393,.011,-.118,-.088,3)
 const door=-1.685
 // Layered jamb, copper weather seal, split leaves and a recessed port.
 plate(door,1.239,1.348,2.179,-.222,-.131,1,.137,.011)
 plate(door,1.239,1.268,2.11,-.136,-.102,3,.115,.008)
 plate(door,1.239,1.198,2.055,-.11,-.085,4,.105)
 for(const side of [-1,1]){
   const x=door+side*.28
   plate(x,1.24,.55,1.99,-.092,-.073,2,.073,.004)
   plate(x,1.03,.459,1.172,-.077,-.062,0,.047)
   plate(x,1.03,.428,1.14,-.063,-.043,1,.042,.005)
   plate(x,.515,.40,.098,-.044,-.04,0,.012)
   for(let i=0;i<3;i++)plate(x,.497+i*.018,.32,.006,-.042,-.034,4)
   fourBolts(x,1.044,.343,1.01,-.043)
   plate(x,1.873,.443,.354,-.074,-.053,4,.068,.004)
   plate(x,1.873,.404,.315,-.055,-.049,3,.062)
   plate(x,1.873,.383,.294,-.05,-.042,7,.06,.004)
   for(const y of [.797,1.36]){
     plate(door+side*.097,y,.078,.175,-.047,-.022,4,.014)
     plate(door+side*.097,y,.024,.132,-.026,.017,1,.008,.004)
   }
   stripe(x,.349,.456,.054,-.073)
   // Door stiffeners, guide tracks and latch access.
   for(const i of [-1,1]){
     plate(x+i*.171,1.028,.012,.748,-.044,-.039,0,.003)
     plate(x+i*.171,1.028,.004,.716,-.039,-.038,2)
   }
   const label=x+side*.036
   plate(label,1.434,.213,.088,-.047,-.035,0,.009)
   marking(label-.088,1.46,-.035,.008,side<0?'LAB 03':'   03')
   for(let i=0;i<15;i++){
     const width=i%3===0?.007:.003
     plate(label-.082+i*.011,.692,width,.037,-.044,-.042,0)
   }
 }
 plate(door,2.198,.683,.084,-.069,-.038,0,.018)
 plate(door,2.198,.593,.024,-.039,-.036,10)
 for(let i=0;i<5;i++)plate(door,.225+i*.013,1.03,.007,-.085,.068-i*.019,1)
 for(const x of [-2.52,-.862])rail(x,1.26,.137,2.066,-.204)
 for(const y of [.585,1.186,1.877])cover(-2.692,y,.162,.565,-.204,1)
 // The instrument surround overlaps the surveyed hatch by 6 cm.
 plate(-.087,1.388,1.252,1.825,-.219,-.160,4,.087,.009)
 plate(-.087,1.39,1.196,1.765,-.168,-.135,1,.081,.005)
 plate(-.087,1.39,1.132,1.714,-.14,-.122,0,.066)
 for(const x of [-.703,.498]){
   rail(x,1.395,.079,1.69,-.156)
   for(const y of [.61,2.178])bolt(x,y,-.084)
 }
 for(const y of [.567,2.196])plate(-.098,y,1.148,.041,-.138,-.092,3,.009,.004)
 for(const x of [-.423,.177]){
   cover(x,.389,.571,.228,-.202,0)
   louver(x,.385,.407,.12,-.168,4)
 }
 // The two retractable columns seat into reinforced shoes. These
 // wrap around the columns and extend back to the lower sill.
 for(const x of [-.451,.252]){
   plate(x,.231,.224,.124,-.207,.041,0,.02,.006)
   plate(x,.308,.195,.074,-.178,.033,3,.014,.004)
   plate(x,.322,.191,.013,.033,.035,1)
   bolt(x-.076,.231,.041)
   bolt(x+.076,.231,.041)
   plate(x,.601,.208,.065,-.166,.032,0,.013,.004)
   for(const k of [-1,1])bolt(x+.078*k,.60,.032,.011)
 }
 // A cable chase ties the glazing rails to the main bulkhead.
 plate(-.575,1.404,.217,1.519,-.153,-.01,4,.058,.009)
 for(const h of [.757,1.019,1.794,2.053]){
   plate(-.629,h,.153,.077,-.14,.003,0,.013,.006)
   bolt(-.67,h,.003)
 }
 // Door status plate and latch terminal.
 cover(-.855,1.458,.212,.439,-.149,1)
 plate(-.855,1.522,.156,.147,-.115,-.094,4,.012)
 for(let i=0;i<3;i++)plate(-.86,1.57-i*.036,.11-i*.023,.011,-.095,-.092,i?1:6)
 for(let j=0;j<3;j++)for(let i=0;i<3;i++)
   plate(-.90+.045*i,1.404-.037*j,.033,.024,-.116,-.101,i===2&&j===2?5:0,.004)
 // Continuous upright behind the near window reveal.
 plate(-.482,1.5705,.073,1.287,-.047,.047,12,.005,.002)
 for(const x of [-.522,-.442]){
   plate(x,1.578,.012,1.282,-.044,.043,12,.005,.002)
 }
 // Steel wear strip on the inner cheek of the frame.
 plate(-.436,1.577,.009,1.269,-.013,.041,1,.002,.001)
 for(const y of [.913,2.219]){
   plate(-.482,y,.108,.068,-.046,.065,1,.01,.004)
   plate(-.482,y-.024,.108,.006,.064,.066,0)
   bolt(-.509,y,.065,.008)
 }
 // The outboard guide runs on two saddles, clear of the return
 // flange. A bright inboard rib catches the glow from the valley.
 plate(.344,1.606,.065,1.074,-.093,.034,12,.01,.002)
 plate(.311,1.606,.013,1.015,.025,.038,13,.003,.001)
 for(const y of [1.089,2.09]){
   plate(.323,y,.134,.081,-.071,.055,1,.011,.005)
   plate(.331,y-.029,.116,.009,.053,.056,0)
   bolt(.348,y,.055,.009)
 }
 // Extruded flashings follow the slope of the upper and lower
 // casement. The two short angled faces catch separate reflections.
 function flashing(x,y,u,v,h,z,m){
   casting([[x,y],[u,v],[u,v+h],[x,y+h]],-.067,z,m,.003,.987)
 }
 flashing(-.43,2.168,.139,2.125,.065,.025,13)
 flashing(-.43,2.176,.139,2.133,.008,.027,1)
 flashing(-.43,2.222,.139,2.179,.012,.027,0)
 flashing(-.43,.965,.135,1.006,.046,.022,13)
 flashing(-.43,1.003,.135,1.044,.007,.025,1)
 // A continuous cast sill bears on both column shoes. The polished
 // lip is inset into the sloping face and terminates under the caps.
 casting([[-.508,.79],[.231,.90],[.275,.935],[.275,1.032],
   [-.431,.975],[-.508,.949]],-.131,.011,0,.005,.975)
 flashing(-.481,.824,.247,.932,.041,.021,1)
 flashing(-.479,.859,.244,.966,.006,.023,13)
 for(const [x,y] of [[-.475,.85],[.232,.952]]){
   plate(x,y,.085,.109,-.072,.038,0,.012,.004)
   plate(x,y,.067,.068,.034,.043,1,.009,.003)
   bolt(x,y,.043,.012)
 }
 // Reinforcement and socket heads inside the sealed instrument.
 // They stand proud of the backstop, 65 mm behind the pane.
 for(const x of [-.086,-.067])plate(x,1.59,.009,.621,-.082,-.069,14,.003,.001)
 for(const y of [1.451,1.748]){
   round(-.122,y,.017,-.081,-.069,14,12,.003)
   round(-.122,y,.008,-.07,-.065,14,6)
 }
 // Back wall: insulated pressure panels and external cable trunk.
 transform=(x,y,z)=>[-1.13-x,y,-2.2-z]
 for(const x of [-1.485,-.755,.755,1.485])rail(x,1.223,.102,1.92,-.006)
 for(const x of [-1.12,1.12]){
   cover(x,.762,.59,.928,-.004)
   cover(x,1.74,.59,.974,-.004)
   louver(x,.828,.462,.613,.03,12)
   louver(x,1.607,.462,.276,.03,5)
   stripe(x,2.048,.431,.048,.03)
 }
 for(let i=0;i<3;i++){
   const x=(i-1)*.454
   cover(x,1.318,.452,1.83,-.003,i===1?1:2)
   for(const y of [.538,2.09])plate(x,y,.25,.051,.03,.058,0,.009,.003)
   plate(x,1.389,.293,1.103,.03,.041,4,.052)
   plate(x,1.389,.272,1.082,.04,.057,1,.05,.003)
   for(let j=0;j<6;j++)plate(x,1.016+j*.135,.195,.045,.056,.067,0,.009)
 }
 for(const y of [.356,2.262]){
   plate(0,y,3.063,.057,-.008,.079,0,.016,.003)
   for(let i=0;i<7;i++)bolt(.48*(i-3),y,.079,.012)
 }
 // End bulkheads and cooling packs. The short end facing the ridge
 // carries the large main intake, the other end has two filter stacks.
 for(const sign of [-1,1]){
   transform=(x,y,z)=>[-1.13+sign*(1.70+z),y,-1.184-sign*x]
   for(const side of [-1,1]){
     rail(side*.87,1.275,.134,1.983,-.009)
     for(const v of [.41,1.99])
       plate(side*.87,v,.139,.084,.055,.078,5,.009)
   }
   cover(0,1.46,1.527,1.505,-.004,2)
   cover(0,.49,1.526,.392,-.004,1)
   louver(0,.49,1.18,.26,.03,6)
   if(sign>0){
     for(const [r,z,m] of [[.626,.042,0],[.573,.056,3],[.545,.066,1],[.518,.074,4],[.491,.078,11]])
       round(0,1.468,r,.028,z,m,48,.004)
     for(let i=0;i<22;i++){
       const a=i*Math.PI/11
       bolt(.60*Math.cos(a),1.468+.60*Math.sin(a),.042,.011)
       const y=(i-10.5)*.043
       plate(0,1.468+y,2*Math.sqrt(.48*.48-y*y),.012,.074,.084,0)
     }
     for(let i=0;i<6;i++){
       const a=i*Math.PI/3
       const strip=[[.026,-.016],[.514,-.016],[.514,.016],[.026,.016]]
       casting(strip.map(([x,y])=>[Math.cos(a)*x-Math.sin(a)*y,1.468+Math.sin(a)*x+Math.cos(a)*y]),.08,.092,1)
     }
     round(0,1.468,.139,.071,.099,0,24,.004)
     round(0,1.468,.096,.095,.102,3,18,.002)
     round(0,1.468,.068,.101,.106,4,12)
   }else{
     for(const s of [-1,1]){
       louver(s*.351,1.53,.607,1.045,.03,19)
       stripe(s*.351,.889,.497,.046,.031)
     }
   }
 }
 // Roof seal flanges, service access covers, recessed heat exchanger,
 // lifting pads, and the four jack shoes below the pressure vessel.
 transform=(x,y,z)=>[x,z,y]
 plate(-1.13,-1.16,3.34,2.027,2.392,2.425,4,.05,.006)
 for(const x of [-2.353,-1.542,-.731,.08]){
   cover(x,-1.16,.788,1.95,2.424,1)
   for(const y of [-1.92,-.401])stripe(x,y,.433,.035,2.458)
 }
 for(const x of [-2.35,.078]){
   cover(x,-1.246,.642,1.109,2.457,0)
   louver(x,-1.236,.531,.939,2.49,18)
 }
 for(const x of [-1.541,-.729]){
   for(let i=0;i<4;i++)
     plate(x,-1.741+i*.348,.62,.305,2.457,2.476,0,.031,.004)
   for(let i=0;i<3;i++)
     plate(x-.23+i*.23,-1.211,.042,1.38,2.476,2.493,1,.006)
 }
 for(const x of [-2.586,.325])for(const y of [-1.945,-.381]){
   plate(x,y,.195,.158,2.453,2.502,0,.027,.005)
   fourBolts(x,y,.13,.088,2.502)
   round(x,y,.042,2.498,2.525,3,8,.005)
   round(x,y,.027,2.523,2.526,4,8)
   plate(x,y,.409,.363,-.155,.042,4,.052,.011)
   plate(x,y,.378,.335,.039,.068,1,.05,.005)
   fourBolts(x,y,.251,.213,.068)
   round(x,y,.116,.067,.143,0,12,.004)
   round(x,y,.128,.113,.151,3,12,.004)
   plate(x,y,.296,.254,.149,.24,0,.038,.005)
 }
 return new Float32Array(vertices)
}

export async function createHabitat(api,meshes){
 const {gl,program,bind}=api
 const pipeline=program(vertex,fragment)
 const mesh=await meshes.habitat
 const old=gl.getParameter(gl.VERTEX_ARRAY_BINDING)
 const buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
 const vao=gl.createVertexArray()
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 const drawMesh=meshes.upload(mesh,fabrication,6)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0,4,gl.FLOAT,false,24,0)
 gl.enableVertexAttribArray(1)
 gl.vertexAttribPointer(1,2,gl.FLOAT,false,24,16)
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 gl.bindVertexArray(old)
 return function draw(s){
   bind(pipeline,s)
   gl.bindVertexArray(vao)
   drawMesh()
 }
}
