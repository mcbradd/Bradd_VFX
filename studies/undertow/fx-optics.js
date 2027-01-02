// The camera ray is transformed to the local frame of each moving crest.
// Only that segment of the ellipsoid in front of the surface contributes.
export const pressureVertex=`
varying vec3 beamCenter,beamPosition;
varying mat3 toCell;
void main(){
  mat4 basis=modelMatrix*instanceMatrix;
  vec3 right=basis[0].xyz,up=basis[1].xyz,forward=basis[2].xyz;
  vec3 inv=1./max(vec3(1e-9),vec3(dot(right,right),dot(up,up),dot(forward,forward)));
  #ifdef EXHALE
    // A ragged column of entrained air follows the rising bell.
    float size=length(right);
    float turb=.5+.5*right.z/max(size,.0001);
    vec3 trail=vec3(.12*forward.z,-size*(1.02+.64*turb),-.16*right.z);
    basis[3].xyz+=trail;
    vec3 breadth=vec3(1.36+.64*turb,2.62+1.56*turb,1.63);
    breadth*=1.+.86*smoothstep(19.,42.,-basis[3].z);
  #elif defined(SILT)
    vec3 breadth=vec3(2.25,1.95,1.63);
  #else
    // Broader, diffuse optical support interlocks neighbouring cells.
    float left=1.-smoothstep(-10.,-.7,basis[3].x);
    vec3 breadth=vec3(2.94+left*.89,3.42,2.76);
  #endif
  toCell=transpose(mat3(right*inv.x/breadth.x,up*inv.y/breadth.y,forward*inv.z/breadth.z));
  beamCenter=basis[3].xyz;
  beamPosition=(basis*vec4(position*1.61*breadth,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(beamPosition,1.);
}
`
export const pressureFragment=`
varying vec3 beamCenter,beamPosition;
varying mat3 toCell;
uniform float fxFrame;
float swirl(vec3 p){return textureLod(uSeaFlow,p,0.).r-.5;}
void main(){
  vec3 D=normalize(beamPosition-uEye);
  float t=dot(beamCenter-uEye,D);
  vec3 dir=toCell*D;
  vec3 O=toCell*(uEye+t*D-beamCenter);
  float speed=max(length(dir),1.e-5);
  dir/=speed;
  float through=-dot(O,dir);
  vec3 mid=O+dir*through;
  float d2=dot(mid,mid);
  if(d2>1.91)discard;
  float halfChord=sqrt(1.91-d2);
  vec2 uv=gl_FragCoord.xy/uSize;
  float depth=length(fxPoint(uv,textureLod(uDepth,uv,0.).r)-uEye);
  float center=t+through/speed;
  float first=max(-halfChord,-center*speed);
  float last=min(halfChord,(depth-center)*speed);
  float range=last-first;
  if(range<=0.)discard;
  // Shear carries the grain with the moving cell. Denser turbulent folds
  // scatter more light toward the crown, with a thin veil between fronts.
  float dt=fxFrame/24.;
  float burst=smoothstep(44.,56.,fxFrame)*(1.-smoothstep(87.,123.,fxFrame));
  #ifdef EXHALE
    float scale=clamp(1./length(toCell[0]),.02,.47);
  #endif
  vec3 q=beamCenter+vec3(uSeaState.x,0.,uSeaState.y);
  vec3 bias=q*.024;
  #ifdef EXHALE
    // Wrapped advection closes at the 15 s seam.
    bias=beamCenter*.024+vec3(-2.,-1.,-5.)*(fxFrame/360.);
  #else
    bias+=vec3(-.074,-.061,-.12)*dt;
  #endif
  vec3 omega=mat3(toCell)*uSeaSun;
  omega=normalize(omega);
  float amount=0.,sun=0.;
  const int steps=6;
  for(int i=0;i<steps;i++){
    vec3 s=mid+dir*(first+(float(i)+.5)*range/float(steps));
    vec3 r=s*.191+bias;
    vec3 w=vec3(swirl(r),swirl(r.yzx+.46),swirl(r.zxy-.23));
    vec3 curled=s+w*.79;
    float d=dot(curled,curled);
    float body=1.-smoothstep(.01,1.66,d);
    vec3 micro=curled*.34+r;
    float m=swirl(micro)+.64*swirl(micro.zxy*2.31)+.37*swirl(micro.yzx*4.87);
    float fine=.12+.88*smoothstep(-.10,.25,m+w.y*.68+.16*(.72-d));
    float rho=body*fine*(1.-smoothstep(.98,1.91,dot(s,s)));
    amount+=rho;
    sun+=rho*clamp(.45+.51*dot(s,omega)+m,.04,1.);
  }
  float lengthScale=clamp(1./speed,.0,1.4);
  float optical=amount*range/float(steps)*lengthScale*(.31+.36*burst);
  #ifndef EXHALE
    vec3 flow=q*.051+vec3(.14,-.062,-.13)*dt;
    float variation=swirl(flow)+.59*swirl(flow.yzx*1.62);
    float left=1.-smoothstep(-9.,-2.,beamCenter.x);
    float early=(1.-smoothstep(57.,70.,fxFrame));
    float width=mix(.144,.31,early)+left*(.23+.27*early);
    width*=.91+.24*(1.-smoothstep(-3.7,.6,beamCenter.y));
    optical*=width*clamp(1.+1.74*variation,.36,1.48);
  #endif
  #ifdef SILT
    optical=amount*range/float(steps)*lengthScale*fxSilt.w*.32;
  #elif defined(RETURN_EDDY)
    optical*=.54;
  #elif defined(PRESSURE)
    optical*=.85;
  #elif defined(EXHALE)
    float ringing=.91+1.36*swirl(beamCenter*.43+vec3(.21));
    float trailingAir=.062+.083*burst+.071*smoothstep(26.,44.,-beamCenter.z);
    float shear=.19+1.78*smoothstep(-.24,.24,swirl(mid.yxz*.158+bias));
    shear*=smoothstep(.015,.052,scale);
    optical=amount*range/float(steps)*trailingAir*(.92+1.54*scale)*ringing*shear;
  #endif
  #ifndef EXHALE
    // The central front scatters into the side banks. As those layers
    // overlap, briefly reduce their broad fill and preserve individual flecks.
    float overlap=smoothstep(56.,69.,fxFrame)*(1.-smoothstep(79.,90.,fxFrame));
    optical*=1.-.27*overlap;
  #endif
  float opacity=1.-exp(-optical*1.76*fxGain());
  if(opacity<.001)discard;
  vec3 hit=uEye+D*center;
  float lit=sun/max(amount,.001);
  float key=.3+.7*shadowSun(hit,uSeaSun);
  float flash=spotAt(hit)*uBeam;
  float aperture=clamp(.32+.54*seaClearing(hit)+.17*hit.y,.15,1.);
  float day=.36+.87*key*lit*(.74+.26*seaCaustic(hit));
  vec3 surface=mix(vec3(.14,.25,.268),vec3(.77,.94,.94),lit)*day;
  #ifdef EXHALE
    surface=mix(vec3(.56,.72,.74),vec3(1.34,1.51,1.53),lit);
  #endif
  #ifdef SILT
    // Thin, cool silt catches the window on the way past the shoulder.
    surface*=.72+.28*shoulderScatter(hit);
  #endif
  surface*=.73+.27*aperture;
  surface+=vec3(.94,1.,.96)*flash*.62;
  vec3 T=seaTransmission(center);
  vec3 rgb=surface*T+(1.-T)*vec3(.033,.103,.119);
  #ifdef EXHALE
    rgb+=vec3(.16,.17,.17)*lit;
  #endif
  gl_FragColor=vec4(rgb*opacity,opacity);
}
`
export const detailVertex=`
uniform float fxCloud;
varying vec3 P,N;
varying float radius,roll; varying vec3 local;
#ifdef SHARD
attribute vec3 fxAlbedo,fxFinish;
varying vec3 pigment,finish; varying float belt;
#endif
void main(){
  mat4 m=modelMatrix*instanceMatrix;
  vec3 a=m[0].xyz,b=m[1].xyz,c=m[2].xyz;
  vec3 sq=max(vec3(1e-12),vec3(dot(a,a),dot(b,b),dot(c,c)));
  N=normalize(mat3(m)*(normal/sq));
  local=position;
  vec3 support=position;
  #if defined(SNOW) || defined(DRIFT)
    // The camera resolves a bright fleck as a small blur disc at close range.
    float blur=1.+fxCloud*(.26+.16*(1.-smoothstep(4.,18.,-m[3].z)));
    support*=vec3(1.04*blur,1.17*blur,1.33*blur);
  #endif
  P=(m*vec4(support,1.)).xyz;
  radius=sqrt(sq.x); roll=a.z/radius;
  #ifdef SHARD
    pigment=fxAlbedo;finish=fxFinish;belt=length(position.xy);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`
export const detailFragment=`
uniform float fxFrame;
varying vec3 P,N;
varying float radius,roll; varying vec3 local;
#ifdef SHARD
varying vec3 pigment,finish; varying float belt;
#endif
float satFX(float x){return clamp(x,0.,1.);}
void main(){
  vec3 V=normalize(uEye-P),n=normalize(N);
  float d=length(P-uEye);
  float gain=fxGain();
  vec3 T=seaTransmission(d),fill=(1.-T)*vec3(.034,.104,.129);
  float shine=spotAt(P)*uBeam;
  vec3 col;
  float alpha;
  #if defined(BELL) || defined(DROP)
    vec3 refl=reflect(-V,n);
    float facing=satFX(dot(n,V)),edge=1.-facing;
    float critical=1.-smoothstep(.49,.77,facing);
    float spec=pow(satFX(dot(refl,uSeaSun)),85.);
    float band=smoothstep(.56,.86,refl.y);
    float sky=pow(satFX(.5+.5*refl.y),5.);
    float bottom=smoothstep(.14,.94,-n.y);
    vec3 air=vec3(.009,.046,.063)+vec3(.52,.71,.76)*sky;
    air+=vec3(.65,.82,.88)*(band*.56+bottom*.35)+vec3(4.2)*spec;
    air+=vec3(.52,.88,.93)*pow(edge,3.5);
    #ifdef BELL
      vec2 uv=gl_FragCoord.xy/uSize;
      vec2 drift=(viewMatrix*vec4(n,0.)).xy*radius/(d+.2)*1.8;
      vec2 q=clamp(uv+drift*(.24+.65*edge),vec2(.002),vec2(.998));
      float distanceToOpaque=length(fxPoint(q,texture2D(uDepth,q).r)-uEye);
      if(distanceToOpaque<d){
        q=uv;
        distanceToOpaque=length(fxPoint(q,textureLod(uDepth,q,0.).r)-uEye);
      }
      vec3 base=texture2D(uOpaque,q).rgb;
      vec3 ray=normalize(fxPoint(q,1.)-uEye);
      vec3 image=base*seaTransmission(min(distanceToOpaque,145.))+seaScatter(uEye,ray,min(distanceToOpaque,140.));
      float caustic=seaCaustic(P);
      air*=.78+.59*caustic;
      // Bright upper reflection with a narrow dark return below.
      // Two shifting reflection streaks in the upper dome. Their widths
      // and angles follow the local ripples, even away from the shot camera.
      vec3 ripple=vec3(local*.094)+P*.046;
      float fold=textureLod(uSeaFlow,ripple,0.).r-.5;
      float hinge=textureLod(uSeaFlow,P*.29,0.).r-.5;
      float oblique=local.y*1.76+local.x*(hinge+.19)-.12*local.z+.37*fold;
      float striation=.16+.84*smoothstep(.12,.81,abs(sin(5.67*oblique)));
      float cap=smoothstep(-.025,.66,n.y+.58*fold+.11*local.x);
      float close=1.-smoothstep(6.,16.,d);
      float crown=cap*mix(striation,1.,.19*close);
      float grazing=mix(.50,.98,smoothstep(-.28,.26,hinge+.63*fold));
      float large=smoothstep(.042,.21,radius);
      air+=(.43+.97*large)*crown*vec3(1.25,1.26,1.18);
      float reflection=clamp(.054+.62*critical+.55*sky+.18*bottom+.46*edge*edge,0.,1.);
      reflection=max(reflection,crown*.93);
      float dark=1.-smoothstep(.018,.14,radius);
      float daughter=.62+.38*(1.-dark);
      col=mix(image*(.46+.25*bottom),air*T+fill,reflection)*daughter;
      col+=vec3(.069,.075,.081)*(.34+.66*crown);
      col+=vec3(.72,.74,.73)*crown*(.34+large*.87);
      col+=vec3(.34,.39,.40)*pow(satFX(n.y+.21),2.)*max(0.,edge-.46);
      float lead=smoothstep(.18,.30,radius);
      // Farther from the sunbreak an occasional tilted crown catches
      // the narrow skylight. Other bell skirts reflect the darker ocean.
      float distant=smoothstep(6.1,11.2,d);
      float catchLight=smoothstep(.60,.89,roll+.76*hinge);
      float falloff=1.-distant*(1.-.65*catchLight)*(1.-lead);
      float fragment=mix(.65,1.,smoothstep(-.06,.36,fold+.17*oblique));
      col*=mix(grazing*.74+.26,1.,lead)*mix(.31,1.,falloff)*mix(fragment,1.,.56*lead);
      col+=lead*vec3(.13,.17,.17)*crown;
      float fade=1.-.33*smoothstep(1.,3.5,P.y)*(1.-close)*(1.-lead);
      fade*=mix(.55,1.,falloff);
      alpha=(.70+.29*critical)*(.74+.26*smoothstep(.015,.11,radius))*fade;
    #else
      col=(air+.24)*T+fill+vec3(.095,.13,.14);
      alpha=.34+.30*critical;
    #endif
    float boil=smoothstep(44.,57.,fxFrame)*(1.-smoothstep(88.,116.,fxFrame));
    col+=vec3(1.,.99,.92)*T*shine*(.24+.38*edge)+boil*T*(.13+.18*edge);
    alpha*=min(1.,gain);
  #elif defined(SHARD)
    float rough=finish.x;
    float lit=satFX(dot(n,uSeaSun));
    float glow=pow(satFX(dot(reflect(-V,n),uSeaSun)),mix(94.,12.,rough));
    float day=shadowSun(P,n)*(.44+.55*seaCaustic(P));
    vec3 sun=pigment*(.27+day*(.3+1.52*lit));
    sun+=day*glow*(.26+.26*finish.y);
    sun*=vec3(.82,.88,.89);
    col=(sun+shine*pigment*.62)*T+fill;
    col+=T*vec3(.23,.29,.31)*(.12+.61*finish.y)*smoothstep(.46,.9,belt);
    float loose=smoothstep(.10,.29,pigment.y)+.53*smoothstep(.062,.21,pigment.x);
    float close=1.-smoothstep(6.,23.,d);
    float disperse=clamp(loose,.0,1.)*(.32+.68*close);
    alpha=(1.-disperse*(.15+.85*smoothstep(.37,.93,belt)))*min(1.,gain)*.94*mix(.39,1.,smoothstep(1.6,7.,d))*(.67+.33*smoothstep(0.,.4,abs(dot(n,V))))*(1.-.22*smoothstep(24.,51.,d));
  #else
    float lit=dot(n,uSeaSun)*.5+.5;
    float facet=pow(lit,5.);
    float size=radius*uSize.y/max(d,.05);
    #if defined(FOAM)
      col=vec3(.75,.89,.92)*(.49+.75*lit+1.25*facet);
      float outside=smoothstep(3.5,12.,abs(P.x));
      float silver=smoothstep(.78,.97,lit)*outside;
      col+=vec3(2.,2.6,2.7)*silver;
      alpha=(.35+.33*lit)*mix(.43+.57*smoothstep(-4.,3.,P.y),1.,outside)+.21*silver;
    #elif defined(CHIP)
      col=vec3(.012,.026,.029)*(.67+lit+1.41*facet);
      alpha=.87;
    #elif defined(FRONT)
      // Local flow crosses the shoulder. Let the warm side face the window.
      float fleck=pow(satFX(dot(reflect(-V,n),uSeaSun)),9.);
      // The same suspended volume that scatters the beam also catches
      // the window light. Evaluate the solar shadow at the moving grain.
      float day=shadowSun(P,n);
      float scatter=shoulderScatter(P)-1.;
      col=mix(vec3(.46,.71,.70),vec3(1.28,1.11,.84),lit*lit);
      col*=.56+.44*day;
      col+=day*(1.42*fleck+scatter*vec3(.68,.91,.85));
      alpha=(.48+.20*lit)*(1.-smoothstep(.47,1.,length(local.xy)));
    #elif defined(SHEAR)
      // Turning sediment scatters obliquely. No air interface or rim.
      col=vec3(.44,.69,.66)*(.61+.71*lit+1.18*facet);
      alpha=(.21+.24*lit)*(1.-smoothstep(.21,.95,length(local.xy)));
    #elif defined(DRIFT)
      col=vec3(.56,.72,.72)*(.54+.82*lit+1.64*facet);
      alpha=(.29+.24*lit)*(1.-smoothstep(.32,1.,length(local.xy)));
    #else
      col=vec3(.73,.87,.84)*(.58+.81*lit+1.56*facet);
      alpha=(.29+.28*lit)*(.43+.57*fxCloud)*(1.-smoothstep(.36,1.,length(local.xy)));
    #endif
    // A passing grain takes a brief glint from the same shadowed light as the receiver.
    float glint=shine*(1.+1.7*smoothstep(.23,.91,lit))/(1.+.18*shine);
    col=(col+vec3(.52,.68,.69)*glint)*T+fill;
    alpha*=gain*smoothstep(0.,.50,size)*(1.-smoothstep(5.,18.,size));
  #endif
  float a=min(.998,alpha);
  gl_FragColor=vec4(col*a,a);
}
`
