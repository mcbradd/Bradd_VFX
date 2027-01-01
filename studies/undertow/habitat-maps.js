import * as T from '../realtime/vendor/three.module.js'

// Register a stable local pigment coordinate on the signed form. Geometry
// is shared by corridor copies, so bind data only once per master buffer.
function register(mesh) {
  const geometry = mesh.geometry
  if (geometry.hasAttribute('habitatPigment')) return
  const p = geometry.attributes.position
  const uv = geometry.attributes.uv
  const data = new T.BufferAttribute(new Float32Array(p.count * 4),4)
  const blades = mesh.name === 'H1.blades'
  const stem = mesh.name === 'H1.stipe'
  let height = 0
  let phase = 0
  for (let i = 0; i < p.count; i++) {
    if (blades && uv.getX(i) === 0 && uv.getY(i) === 0) {
      height = -p.getY(i)
      phase = Math.sin(4.61 * height + 7.2 * p.getZ(i))
    }
    if (blades) data.setXYZW(i,height,phase,p.getX(i),p.getZ(i))
    else if (stem) data.setXYZW(i,-p.getY(i),0,p.getX(i),p.getZ(i))
    else data.setXYZW(i,p.getX(i),p.getY(i),p.getZ(i),0)
  }
  geometry.setAttribute('habitatPigment',data)
}

export async function mapHabitat(actor) {
  const parts = new Map()
  actor.root.traverse(mesh => {
    if (!mesh.isMesh) return
    register(mesh)
    const name = mesh.name
    const part = name === 'H1.stipe' ? 1 : name === 'H1.blades' ? 2 :
      name === 'H2.fish' ? 3 : name === 'H2.tail' ? 4 :
      name.startsWith('H2.eye') ? 5 : 6
    const warm = mesh.parent.name === 'H2.B' ? 1 : 0
    const depth = -mesh.parent.position.z
    const remote = depth > 80 ? 1 : depth > 20 ? .57 : depth > 15 ? .27 : 0
    const key = 'habitat.' + part + '.' + warm + '.' + remote
    parts.set(mesh,{key,side:T.FrontSide,uniforms:{
      uPart:{value:part},
      uHabitat:{value:new T.Vector4(warm,remote,0,0)}
    }})
  })
  return {
    uniforms:{},
    vertexHeader:`
attribute vec4 habitatPigment;
varying vec4 vPigment;
`,
    vertexBody:`
vPigment=habitatPigment;
`,
    fragmentHeader:`
varying vec4 vPigment;
uniform int uPart;
uniform vec4 uHabitat;
float hWave(float p) {
  return sin(p)*(1.-smoothstep(.28,3.14,fwidth(p)));
}
vec3 hRelief(vec3 n,vec3 p,float h) {
  vec3 dx=dFdx(p),dy=dFdy(p),a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=(a*dFdx(h)+b*dFdy(h))*sign(det)/max(abs(det),1.e-7);
  return normalize(n-grad*inversesqrt(1.+dot(grad,grad)*55.));
}
`,
    fragmentBody:`
float u=vUv.x, a=vUv.y*6.2831853;
float age=vPigment.x, phase=vPigment.y;
float warm=uHabitat.x, remote=uHabitat.y;
float heightField=0.;
if(uPart==1) {
  float rope=hWave(a*6.+age*1.73+.52*sin(a*3.+age*2.));
  float strand=hWave(a*17.-age*4.3+.62*sin(a*5.-age*1.2));
  float band=.5+.5*hWave(age*7.+sin(a*4.+age));
  float tip=1.-smoothstep(.05,2.2,age);
  float shade=1.-.66*smoothstep(3.,22.,age);
  albedo=mix(vec3(.029,.036,.017),vec3(.175,.14,.031),tip);
  albedo*=shade*(.84+.14*rope+.06*strand+.08*band);
  roughness=.44+.056*band-.045*rope;
  coat=.09;
  ao=.77+.10*band;
  heightField=.0009*rope+.00022*strand;
} else if(uPart==2) {
  float w=cos(a);
  float rim=smoothstep(.72,.965,abs(w));
  float vein=exp(-w*w*74.);
  float fold=sin(a);
  float streak=hWave(w*29.+u*3.+phase*3.+1.72*sin(u*7.+phase));
  float trace=hWave(w*75.+u*9.+2.5*sin(u*5.+phase));
  float mottled=hWave(w*9.-u*8.+phase*5.)*hWave(u*11.+w*7.);
  float fray=pow(abs(w),9.)*hWave(16.*u+phase*6.);
  float edge=smoothstep(.52,.98,u+.14*phase+.08*mottled);
  float young=1.-smoothstep(.18,2.9,age);
  float amber=sat(.12+.61*edge+.45*young+.12*phase+.16*rim);
  vec3 olive=vec3(.072,.074,.021);
  vec3 bronze=vec3(.295,.167,.028);
  vec3 gold=vec3(.635,.393,.055);
  albedo=mix(olive,bronze,smoothstep(.04,.59,amber));
  albedo=mix(albedo,gold,smoothstep(.5,1.,amber));
  albedo*=.87+.1*fold+.096*streak+.08*mottled+.08*vein+.07*trace+.11*fray;
  ao=.49+.5*smoothstep(0.,.46,u);
  thin=.21+.58*rim+.13*edge;
  scatter=vec3(.83,.54,.105);
  coat=.17+.16*rim;
  roughness=.45-.13*rim-.075*edge+.03*mottled;
  heightField=.00024*streak+.00054*vein+.00022*mottled+.00008*trace+.0002*fray;
} else if(uPart==3) {
  float x=vPigment.x+.5, y=vPigment.y, z=vPigment.z;
  float shoulder=smoothstep(.18,.62,x);
  float belly=smoothstep(.018,.123,-y);
  float dorsal=smoothstep(.017,.124,y);
  float lateral=exp(-pow(abs(y-.018-.017*sin(x*5.4)),2.)*740.);
  vec3 blue=vec3(.091,.19,.224);
  vec3 back=mix(vec3(.177,.28,.319),vec3(.29,.147,.078),warm);
  vec3 pearl=vec3(.51,.62,.57);
  albedo=mix(blue,back,dorsal);
  albedo=mix(albedo,pearl,belly*.86);
  float ripple=hWave(x*62.+y*25.+z*33.);
  float shell=hWave(x*168.+y*107.-abs(z)*67.)*hWave(y*198.+x*79.);
  float scaleWave=hWave(x*172.+.58*sin(y*211.)+sin(x*33.));
  float scales=smoothstep(.45,.96,scaleWave)*hWave(y*219.+.72*sin(x*148.));
  scales*=smoothstep(.2,.32,x)*(1.-smoothstep(.71,.84,x));
  float gill=exp(-pow(abs(x-.794-.035*y-.015*sin(y*26.)),2.)*25500.);
  gill*=.5+.5*smoothstep(.003,.035,abs(z));
  float cheek=exp(-pow(abs(x-.86),2.)*150.-pow(abs(y-.016),2.)*140.);
  float fork=(1.-smoothstep(.14,.27,x))*(.38+.62*smoothstep(-.038,-.006,y));
  albedo=mix(albedo,vec3(.535,.333,.067),fork);
  albedo*=.97+.045*ripple+.02*shell+.075*cheek-.12*gill+.034*scales;
  ao=1.-.18*gill;
  roughness=.34-.092*lateral-.04*cheek+.028*ripple-.021*scales;
  // Layered scale reflections are directional, unlike a solid metal.
  metal=0.;
  coat=.26+.32*lateral+.13*shoulder+.19*cheek;
  specColor=vec3(.022,.041,.039);
  heightField=.000049*shell-.00024*gill+.000061*scales;
} else if(uPart==4) {
  float rib=hWave(7.*a+6.*u);
  float edge=smoothstep(.6,.98,abs(cos(a)));
  albedo=mix(vec3(.62,.395,.088),vec3(.42,.206,.142),smoothstep(.16,.98,u));
  albedo*=.92+.095*rib+.055*edge;
  roughness=.39+.03*rib;
  coat=.09;
  thin=.48+.35*edge;
  scatter=vec3(.81,.6,.27);
  heightField=.00011*rib;
} else if(uPart==5) {
  float iris=length(vPigment.xy);
  float ring=smoothstep(.56,.67,iris)*(1.-smoothstep(.8,.95,iris));
  float fibres=hWave(atan(vPigment.y,vPigment.x)*22.);
  albedo=mix(vec3(.003,.007,.009),vec3(.217,.145,.053),ring*(.89+.1*fibres));
  roughness=.13+.12*ring;
  coat=.82;
  specColor=vec3(.019);
} else {
  float rib=hWave(a*5.+u*9.);
  albedo=mix(vec3(.214,.266,.264),vec3(.426,.326,.228),smoothstep(.14,.8,u));
  albedo*=.94+.08*rib;
  roughness=.36;
  thin=.61;
  scatter=vec3(.73,.75,.57);
  coat=.13;
  heightField=.00008*rib;
}
if(uPart<=2) {
  // Distant stands have less bronze pigment and a duller surface.
  albedo*=mix(vec3(1.),vec3(.35,.48,.58),remote);
  coat*=1.-.48*remote;
  roughness+=.08*remote;
}
N=hRelief(N,vWorld,heightField);
`,
    configure(mesh) { return parts.get(mesh) || {} }
  }
}
