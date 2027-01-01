import * as T from '../realtime/vendor/three.module.js'

// Indexed clothing, enamel, rubber, glass and skin. Catalog colors are sRGB chips.
// Part, chip, perceptual roughness, metalness, clearcoat, repeats around and along,
// then the surface used from the mill sample. vDP holds the signed local coordinates.
const K=0,G=1,A=2,S=3
const materials={
  suit:    [1,0x1b202b,.68,0,0,17,12,K],
  arm:     [2,0x171c26,.62,0,0,7,11,K],
  leg:     [3,0x191e28,.65,0,0,9,17,K],
  hood:    [4,0x131521,.55,0,0,12,6,K],
  mitten:  [5,0x151925,.51,0,.02,4,3,G],
  cuff:    [6,0x191e2b,.46,0,.04,5,1,K],
  neck:    [0,0x111620,.55,0,0,11,3,K],
  seal:    [0,0x0c1019,.43,0,.02,6,1,G],
  skin:    [7,0x805055,.52,0,0,9,3,G],
  lips:    [0,0x683845,.51,0,.03,1,1,S],
  lid:     [32,0x633c41,.51,0,.02,1,1,S],
  brow:    [0,0x37212c,.64,0,0,1,1,K],
  sclera:  [31,0x846e67,.34,0,.05,1,1,S],
  pupil:   [8,0x473024,.29,0,.17,1,1,S],
  lens:    [9,0x2b475b,.105,0,.94,4,1,S],
  gasket:  [10,0x472235,.31,0,.16,5,1,G],
  hinge:   [30,0x0c1019,.61,0,0,1,1,G],
  guard:   [0,0x202431,.37,.17,.05,4,1,G],
  purge:   [11,0x222535,.36,.12,.04,3,1,G],
  vest:    [12,0x111521,.58,0,0,15,9,K],
  pocket:  [13,0x181d2b,.55,0,0,10,4,K],
  piping:  [0,0x747985,.39,.08,.09,1,4,K],
  web:     [14,0x0e0f18,.78,0,0,3,13,K],
  slider:  [15,0x343542,.33,.57,.11,2,1,A],
  strap:   [14,0x0e111a,.52,0,.03,3,11,K],
  heel:    [16,0x131624,.48,0,.03,13,2,G],
  tank:    [17,0xc5cace,.268,.94,.06,13,12,A],
  valve:   [18,0x747c82,.25,.98,.06,3,2,A],
  valveRubber:[18,0x181b28,.45,.04,.05,3,1,G],
  hose:    [19,0x121522,.39,0,.09,2,14,G],
  bellows: [20,0x171927,.46,0,.08,2,14,G],
  yellow:  [21,0xd4ac36,.39,0,.10,1,8,G],
  gauge:   [22,0x1b1f27,.26,.18,.28,4,2,A],
  boot:    [23,0x151925,.49,0,.03,7,4,G],
  cuffFoot:[6,0x0d1220,.51,0,.01,5,4,K],
  fin:     [24,0x171926,.54,0,.015,9,8,G],
  barrel:  [25,0x161925,.32,.57,.07,3,6,A],
  emitter: [26,0xd4d9cf,.17,.88,.32,2,1,A],
  bezel:   [0,0x50545c,.28,.8,.11,2,1,A],
  lampGlass:[27,0x637b85,.094,0,.87,2,1,S],
  finger:  [28,0x191c26,.46,0,.05,1,2,G],
  tab:     [29,0x222736,.49,.09,.02,4,2,G]
}

const rules=[
  [/body.suit/,'suit'],[/suit.arm/,'arm'],[/suit.leg/,'leg'],[/hood.cowl/,'hood'],
  [/gloves.welt/,'cuff'],[/gloves.palm/,'mitten'],[/gloves/,'finger'],
  [/neck/,'neck'],[/collar/,'seal'],
  [/face.eye/,'pupil'],[/face.sclera/,'sclera'],[/face.brow/,'brow'],[/face.lid/,'lid'],
  [/face.(lips|lowerLip)/,'lips'],[/face.cheeks/,'skin'],[/face.nose/,'lid'],
  [/mask.glass/,'lens'],[/mask.rim/,'gasket'],[/mask.hinge/,'hinge'],[/mask/,'seal'],
  [/regulator.purge/,'purge'],[/regulator.(guard|socket)/,'guard'],[/regulator/,'seal'],
  [/vest.(pocket|flap)/,'pocket'],[/vest.piping/,'piping'],[/vest/,'vest'],
  [/harness.(webbing|chest)/,'web'],[/harness.(loop|waist)/,'strap'],
  [/harness.(adjuster|buckle|latch)/,'tab'],[/harness/,'guard'],
  [/bands.heel/,'heel'],[/bands/,'slider'],[/cylinder.shell/,'tank'],
  [/valve.(wheel|firstStage)/,'valveRubber'],[/valve/,'valve'],
  [/hoses.inlet/,'guard'],[/hoses.inflator/,'bellows'],[/hoses.sleeve/,'yellow'],
  [/hoses/,'hose'],[/instruments.dial/,'gauge'],[/instruments.clip/,'tab'],[/instruments/,'seal'],
  [/boot.buckle/,'tab'],[/boot.strap/,'guard'],[/boot.sock/,'cuffFoot'],[/boot/,'boot'],[/fins/,'fin'],
  [/torch.housing/,'barrel'],[/torch.reflector/,'emitter'],[/torch.glass/,'lampGlass'],
  [/torch.bezel/,'bezel'],[/torch.rib/,'guard']
]
const vertexHeader='varying vec3 vDP;'
const vertexBody='vDP=position;'
const fragmentHeader=`
varying vec3 vDP;
uniform sampler2D uDGrain;
uniform int uDPart;
uniform vec4 uDBase,uDSurface;
uniform vec4 uDMill;
// Deliberately band-limit the stitches and machined details as their footprint grows.
float dEdge(float dist,float w){
  float aa=max(.00001,.64*fwidth(dist));
  return 1.-smoothstep(w-aa,w+aa,abs(dist));
}
float dCourse(float t){
  float f=fwidth(t);
  return (.5+.5*cos(6.2831853*t))*(1.-smoothstep(.24,.83,f));
}
// Height derivative in metres on the signed, deformed surface.
vec3 dRelief(vec3 n,vec3 p,float h) {
  vec3 P=dFdx(p),Q=dFdy(p);
  vec3 a=cross(Q,n),b=cross(n,P);
  float det=dot(P,a);
  return normalize(n-sign(det)*(a*dFdx(h)+b*dFdy(h))/max(1.e-12,abs(det)));
}
`

const fragmentBody=`
{
  int dPart=uDPart;
  albedo=uDBase.rgb;
  roughness=uDBase.w;
  metal=uDSurface.x;
  coat=uDSurface.y;
  // Water / polymer boundary. Wet woven panels scatter at a
  // broader range of angles than the valve and lens surfaces.
  specColor=vec3(.007);
  if(dPart>=1&&dPart<=4)specColor=vec3(.004);
  float s=vUv.x, t=vUv.y, phi=6.2831853*s;
  vec2 metric=vec2(s,t)*uDSurface.zw;
  if(dPart==17||dPart==25||dPart==16||dPart==4||dPart==1||dPart==23) metric.y=-vDP.y/.048;
  vec4 grain=texture2D(uDGrain,metric)-.5;
  float nap=dot(grain,uDMill);
  float wear=texture2D(uDGrain,vec2(s*uDSurface.z,t*uDSurface.w)*vec2(1.,.53)).a-.5;
  float hgt=nap*dot(uDMill,vec4(.000093,.000048,.000015,.000003));
  albedo*=1.+nap*.21+wear*.079;
  roughness+=nap*.101+wear*.046;
  float seam=0.,line=0.,panel=0.,lock=0.;
  if(dPart==2||dPart==3){
    // Gusset, twin rows of blind stitch, stretch bands and joint compression.
    float arm=float(dPart==2);
    float at=mix(.47619,.57895,arm);
    float y=(t-at)*mix(1.,.81,arm);
    float a=sin(phi+.13*sin(5.*t)+arm*.46);
    float outside=cos(phi+.13*sin(5.*t)+arm*.46);
    float bend=exp(-58.*y*y);
    float path=(a-.36+.19*bend-.08*sin(16.*y))*mix(.076,.055,arm);
    float side=abs(path);
    seam=dEdge(side,.0038);
    line=dEdge(side-.0021,.00061);
    panel=smoothstep(-.003,.003,path);
    lock=line*dCourse(t*mix(201.,156.,arm));
    float padZone=length(vec2(y*6.3,(outside-.14)*.78));
    float cap=(1.-smoothstep(.84,.89,padZone))*smoothstep(-.03,.04,a);
    seam=max(seam,dEdge(padZone-.86,.025)*smoothstep(-.03,.04,a));
    float ridges=cap*.6*dCourse(padZone*9.)*smoothstep(.36,.76,padZone);
    float gather=exp(-188.*y*y)*smoothstep(.16,.85,-a);
    float fold=gather*(dCourse(35.*y+.41*sin(phi*2.)+.31*sin(45.*y))-.36);
    hgt+=fold*.0019+ridges*.00038;
    roughness-=cap*.085+fold*.05;
    albedo*=1.-cap*.22+ridges*.22+fold*.21;
    ao*=1.-gather*.19-.26*smoothstep(.87,.99,t);
  }else if(dPart==1||dPart==4){
    float hood=float(dPart==4);
    float meridian=abs(cos(phi))-.58-.092*sin(vDP.y*19.+.2);
    float edge=meridian*mix(.13,.084,hood);
    seam=dEdge(edge,.0036);
    line=dEdge(abs(edge)-.002,.00054);
    lock=line*dCourse(vDP.y*242.);
    panel=smoothstep(-.004,.004,edge);
    if(dPart==4){
      float gasket=length(vec2(vDP.x/.075,(vDP.y+.025)/.09));
      seam=max(seam,dEdge(gasket-1.01,.027)*smoothstep(.052,.08,vDP.z));
      ao*=1.-.36*smoothstep(-.08,.036,-vDP.y)*smoothstep(.055,.09,vDP.z);
    }
  }else if(dPart==5||dPart==6||dPart==28){
    float path=dPart==28?cos(phi+.16*sin(t*8.)):sin(phi+.38);
    seam=dEdge(path-.07,.069);
    line=dEdge(path-.031,.019);
    panel=smoothstep(-.08,.09,path);
    if(dPart==6){
      seam=max(seam,dEdge(t-.23,.048)+dEdge(t-.81,.04));
      line=dEdge(t-.25,.018)+dEdge(t-.8,.018);
      lock=line*dCourse(s*54.);
      hgt+=dCourse(s*84.)*.00016;
    }else{
      float rib=dCourse(t*(dPart==28?27.:39.)+.57*sin(phi));
      float knuckle=smoothstep(.29,.49,t)*(1.-smoothstep(.78,.94,t));
      hgt+=rib*knuckle*.00015;
      roughness+=rib*.06;
      ao*=.81+.19*smoothstep(.03,.29,t);
      panel*=.57;
    }
  }else if(dPart==7){
    vec2 xy=vec2(abs(vDP.x),vDP.y);
    float blush=1.-smoothstep(.009,.04,distance(xy,vec2(.043,-.031)));
    float socket=1.-smoothstep(.008,.028,distance(xy,vec2(.037,.003)));
    float lip=length(vec2(xy.x/.072,(xy.y+.023)/.085));
    float pad=smoothstep(.68,1.04,lip);
    albedo*=mix(vec3(1.),vec3(1.15,.89,.96),blush);
    albedo=mix(albedo,vec3(.014,.009,.018),.87*pad);
    albedo*=1.-.36*socket-.23*smoothstep(-.018,.012,xy.y);
    ao*=1.-.44*pad;
    ao*=1.-.47*socket;

    roughness=.47+.025*nap;
    thin=.035;
  }else if(dPart==8){
    float radius=length(vDP.xy);
    float iris=dCourse(atan(vDP.y,vDP.x)*4.13803);
    albedo*=1.+.28*iris;
    albedo=mix(vec3(.003,.002,.004),albedo,smoothstep(.38,.48,radius)*(1.-smoothstep(.74,.97,radius)));
    albedo*=1.-.58*smoothstep(.48,.88,abs(vDP.y));
    specColor=vec3(.027);
    roughness=.18;
  }else if(dPart==9||dPart==27){
    float lamp=float(dPart==27);
    float grazing=pow(1.-sat(dot(N,V)),3.);
    if(dPart==9){
      float edge=length(vec2(vDP.x/.037,vDP.y/.033));
      albedo=mix(albedo,vec3(.013,.008,.014),smoothstep(.62,.93,edge));
      grazing+=.23*smoothstep(.7,1.04,edge);
    }
    opacity=mix(.235,.075,lamp)+.45*grazing;
    if(dPart==9)opacity=mix(opacity,.83,smoothstep(.022,.034,abs(vDP.x))*(1.-smoothstep(.009,.027,abs(vDP.y))));
    specColor=vec3(.005);
    hgt=0.;
    ao=1.;
  }else if(dPart==10){
    float gasket=smoothstep(.145,.22,t)*(1.-smoothstep(.58,.73,t));
    albedo=mix(vec3(.014,.007,.016),albedo*1.23,gasket);
    albedo+=vec3(.07,.019,.033)*dEdge(t-.38,.033);
    roughness+=.055*(1.-gasket);
  }else if(dPart==11||dPart==22){
    vec2 xy=vDP.xy;
    float r=length(xy);
    float turn=atan(xy.y,xy.x)/6.2831853;
    if(dPart==11){
      float grate=dCourse(22.*turn)*smoothstep(.48,.54,r)*(1.-smoothstep(.81,.88,r));
      albedo*=1.-.84*grate;
      hgt-=grate*.0009;
      albedo+=vec3(.07,.072,.078)*dEdge(r-.43,.021);
      ao*=1.-.61*grate;
    }else{
      float dial=1.-smoothstep(.73,.78,r);
      float hash=pow(dCourse(turn*40.),6.)*smoothstep(.64,.66,r);
      float indexTick=pow(dCourse(turn*8.),28.)*smoothstep(.52,.54,r);
      float marks=max(hash,indexTick)*dial;
      marks+=dEdge(r-.74,.012);
      marks+=dEdge(r-.076,.025);
      float needle=dEdge(xy.x-.46*xy.y,.026)*smoothstep(-.16,-.13,xy.y)*(1.-smoothstep(.56,.63,r));
      albedo=mix(albedo,vec3(.21,.242,.219),dial*(1.-sat(1.37*marks)));
      albedo=mix(albedo,vec3(.262,.05,.016),needle);
      albedo=mix(albedo,vec3(.25,.084,.025),dEdge(r-.695,.022)*smoothstep(.16,.21,turn)*(1.-smoothstep(.30,.34,turn)));
      albedo=mix(albedo,vec3(.011),1.-smoothstep(.042,.071,r));
      albedo+=vec3(.091)*dEdge(r-.86,.03);
      hgt=0.;
    }
  }else if(dPart==12||dPart==13||dPart==14){
    // Ballistic tape, bound return and bartack.
    float course=dCourse(t*312.);
    if(dPart==14){
      float x=abs(fract(s*2.+.28)-.5);
      seam=dEdge(x-.24,.049);
      line=dEdge(x-.202,.018);
      lock=line*dCourse(t*194.);
      hgt+=course*.00023;
      albedo*=.94+.16*course;
    }else{
      float path=min(t,1.-t);
      seam=dEdge(path-.18,.043);
      line=dEdge(path-.208,.012);
      lock=line*dCourse(s*117.);
      panel=smoothstep(.2,.22,path);
      float piping=dEdge(cos(2.*phi)-.22,.048);
      hgt+=.00078*piping;
      ao*=.92-.24*seam;
    }
  }else if(dPart==15||dPart==29){
    float shoulder=dEdge(t-.24,.048)+dEdge(t-.77,.05);
    float bite=dCourse(t*12.)*smoothstep(.28,.34,t)*(1.-smoothstep(.66,.72,t));
    albedo*=1.+shoulder*.37-bite*.43;
    hgt+=shoulder*.0007-bite*.00054;
  }else if(dPart==16){
    float corr=dCourse(64.*s);
    float ends=smoothstep(.66,.76,t);
    hgt+=corr*.00057*(1.-ends);
    albedo*=.81+.19*corr;
  }else if(dPart==17){
    // Brushed satin cylinder, fine axial scuffs and a clean turned shoulder.
    float y=-vDP.y;
    float band=dEdge(y-.166,.035)+dEdge(y-.49,.018);
    float turned=1.-smoothstep(.045,.073,y);
    float nickel=dEdge(y-.072,.0012);
    float scuff=smoothstep(.24,.51,grain.a)*dCourse(y*937.+s*8.);
    albedo*=1.-.16*band-.12*turned+.06*nickel+.07*scuff;
    ao*=1.-.48*band-.12*turned;
    roughness+=.092*wear-.063*nickel+.117*scuff;
    float stroke=dEdge(y-.461,.00065);
    hgt+=.00017*stroke;
  }else if(dPart==18){
    hgt+=dCourse(s*26.)*.00047;
    albedo*=.91+.17*dCourse(s*26.);
  }else if(dPart>=19&&dPart<=21){
    float groove=dCourse(t*(dPart==20?94.:72.));
    float socket=1.-smoothstep(.038,.046,min(t,1.-t));
    if(dPart==21){
      albedo*=.89+.15*dCourse(s*3.);
      albedo=mix(albedo,vec3(.013,.012,.016),socket);
      roughness+=.034;
    }
    if(dPart==20){
      hgt+=.0011*groove;
      ao*=.77+.21*groove;
    }else hgt+=.00009*dCourse(s*14.+t*97.);
    albedo+=vec3(.042)*dEdge(min(t,1.-t)-.03,.0033);
  }else if(dPart==23){
    float welt=dEdge(t-.37,.044)+dEdge(t-.74,.036);
    float track=dCourse(s*24.)*smoothstep(.69,.77,t);
    hgt+=.00053*welt+.00031*track;
    albedo*=.85+.27*track+.39*welt;
    roughness+=.09*track;
  }else if(dPart==24){
    // Reinforced rails, shallow load ribs, matte elastic center panel and tip seal.
    float x=abs(cos(phi)),y=sat(t*1.1666667);
    float rail=smoothstep(.825,.902,x);
    float path=x-.44-.14*cos(y*3.14159);
    float ribs=dEdge(path,.035)+dEdge(x-.823,.018);
    float web=1.-smoothstep(.42,.65,x);
    float blend=smoothstep(.06,.37,y)*(1.-smoothstep(.89,.995,y));
    float apron=1.-smoothstep(.24,.26,y+.15*x);
    hgt+=.00087*ribs*blend+.00021*apron*dCourse((y+.21*x)*51.);
    albedo*=.75+.36*web*blend+.19*ribs-.22*rail+.29*apron;
    roughness+=.055*web-.08*rail-.045*ribs;
    thin=.045*web*blend;
    ao*=1.-.16*apron;
  }else if(dPart==25){
    float y=-vDP.y;
    float knurl=(dCourse(s*48.+y*224.)+dCourse(s*48.-y*224.))*.5;
    float grip=1.-smoothstep(.049,.056,y);
    float taper=dEdge(y-.068,.002)+dEdge(y-.167,.0013)+dEdge(y-.196,.0016);
    hgt+=.00032*knurl*grip+.00014*taper;
    albedo*=1.+.2*knurl+.54*taper;
    roughness+=.13*grip;
    ao*=1.-.32*grip;
  }else if(dPart==26){
    float r=length(vDP.xz);
    float spot=1.-smoothstep(.004,.006,r);
    float reflector=1.-smoothstep(.015,.018,r);
    glow=vec3(.89,.965,1.)*(spot*27.+reflector*2.1);
    hgt=0.;
  }else if(dPart==30){
    // The two hinge backs share the skirt compound and sit in the recess behind its seal.
    ao=.7;
    specColor=vec3(.008);
    hgt=0.;
  }else if(dPart==31){
    float cover=smoothstep(.55,.99,length(vDP.xy));
    albedo*=1.-.70*cover;
    ao*=.65+.32*smoothstep(-1.,.7,-vDP.y);
    specColor=vec3(.013);
    hgt=0.;
  }else if(dPart==32){
    albedo*=.85-.37*smoothstep(.008,.013,vDP.y);
    ao=.75;
    specColor=vec3(.006);
    hgt=0.;
  }
  ao*=1.-.24*seam;
  albedo*=1.-.15*panel-.16*seam+.58*line+.58*lock;
  roughness=clamp(roughness+.059*panel+.064*seam-.055*line,.062,.88);
  hgt+=.00058*seam-.00029*line+.00026*lock;
  N=dRelief(N,vWorld,hgt);
}
`

export async function loadDiverGrain(){
 const size=384
 const response=await fetch(new URL('./diver-grain.bin?v=4391753383564911',import.meta.url))
 if(!response.ok)throw new Error('Diver surface data HTTP '+response.status)
 const pixels=new Uint8Array(await response.arrayBuffer())
 if(pixels.length!==size*size*4)throw new Error('Unexpected diver grain field size')
 return pixels
}
export async function mapDiver(actor,loaded){
 const size=384
 const pixels=await (loaded??loadDiverGrain())
 const grain=new T.DataTexture(pixels,size,size,T.RGBAFormat,T.UnsignedByteType)
 grain.name='D1–D5 mill grain'
 grain.magFilter=T.LinearFilter
 grain.minFilter=T.LinearMipmapLinearFilter
 grain.generateMipmaps=true
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.anisotropy=4
 grain.needsUpdate=true
 const byMesh=new Map(),configs={}
 actor.root.traverse(mesh=>{
   if(!mesh.isMesh)return
   const tag=rules.find(([pattern])=>pattern.test(mesh.name))?.[1]
   if(!tag)throw new Error('Missing dive material '+mesh.name)
   if(!configs[tag]){
     const [id,chip,roughness,metal,coat,u,v,mill]=materials[tag]
     const c=new T.Color(chip),field=new T.Vector4(0,0,0,0)
     field.setComponent(mill,1)
     const glass=tag==='lens'||tag==='lampGlass'
     configs[tag]={
       key:'diver.'+tag,side:T.FrontSide,
       uniforms:{
         uDPart:{value:id},
         uDBase:{value:new T.Vector4(c.r,c.g,c.b,roughness)},
         uDSurface:{value:new T.Vector4(metal,coat,u,v)},
         uDMill:{value:field}
       },
       ...(glass?{material:{transparent:true,depthWrite:false,side:T.FrontSide},noShadow:true}:{})
     }
   }
   byMesh.set(mesh,configs[tag])
 })
 return {uniforms:{uDGrain:{value:grain}},vertexHeader,vertexBody,fragmentHeader,fragmentBody,
     configure(mesh){return byMesh.get(mesh)||{}},dispose(){grain.dispose()}}
}
