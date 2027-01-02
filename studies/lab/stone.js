import {filmNormals} from '../principles/water.mjs?v=14864515584337'
import {T} from './common.js'
import {contactHistory} from './wetness.js?v=158807704124471'

// Warm mineral fraction, diffuse value, porosity, grain frequency.
// Ordered by site in reef.json. The two scan donors each span several beds.
export const stonePalette=[
 [.06,1.22,.67,.96],[.96,1.58,.72,1.19],[.49,1.05,.86,.73],
 [.54,.9,.48,1.23],[.84,1.34,.8,.9],[.07,.83,.38,1.5],
 [.72,1.52,.89,1.34],[.27,1.27,.7,1.14],[.45,.93,.58,1.2],
 [.95,1.49,.83,.92],[.22,.73,.42,1.08]
]

const vertex=`
 varying vec3 rockP,localStone,mineralAxis;
 varying vec4 rockBed;
 #ifdef USE_INSTANCING
  attribute vec4 strata;
 #endif
`
const placement=`
 #include <project_vertex>
 vec4 localPos=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  localPos=instanceMatrix*localPos;
  rockBed=strata;
  localStone=localPos.xyz;
  mineralAxis=inverseTransformDirection(transformedNormal,viewMatrix);
 #else
  // Entry stones rotate through the splash. Keep their grain on the stone.
  float seed=fract(31.4*length(modelMatrix[0].xyz));
  rockBed=vec4(seed,.94+.51*seed,.45+.36*seed,1.34);
  localStone=position*5.;
  mineralAxis=normal;
 #endif
 rockP=(modelMatrix*localPos).xyz;
`
const minerals=`
 uniform sampler2D grit,residue,suds;
 varying vec3 rockP,localStone,mineralAxis;
 varying vec4 rockBed;
 vec3 froth3D(sampler2D tex,vec3 p,vec3 weights){
  return texture2D(tex,p.zy).rgb*weights.x+
         texture2D(tex,p.xz).rgb*weights.y+
         texture2D(tex,p.xy).rgb*weights.z;
 }
 // Project signed slopes as vectors, rather than blending RGB normals in
 // unrelated tangent frames. Split the fine aggregate from the larger veins.
 vec4 stoneDetail(vec3 p,vec3 w){
  vec3 x=texture2D(grit,p.zy).rgb-0.5;
  vec3 y=texture2D(grit,p.xz).rgb-0.5;
  vec3 z=texture2D(grit,p.xy).rgb-0.5;
  // The source's second slope points down the image, opposite texture V.
  vec3 slope=vec3(0.,-x.b,x.g)*w.x+vec3(y.g,0.,-y.b)*w.y+vec3(z.g,-z.b,0.)*w.z;
  return vec4(slope,dot(vec3(x.r,y.r,z.r),w));
 }
`

const stone=`
    #include <roughnessmap_fragment>
    vec3 face=normalize(cross(dFdx(rockP),dFdy(rockP)));
    vec3 up=vec3(0.,1.,0.)-face*face.y;
    float grade=clamp(up.y,0.,1.);
    vec3 orient=normalize(mineralAxis);
    vec3 axis=orient*orient;
    axis*=axis;
    axis/=dot(axis,vec3(1.));
    vec3 q=localStone*rockBed.w+rockBed.zxy*4.73;
    vec4 coarse=stoneDetail(q*.68,axis);
    vec4 fine=stoneDetail(q*2.39+1.37,axis);
    vec3 relief=coarse.xyz*.68+fine.xyz*(.48+.92*rockBed.z);
    #ifndef USE_INSTANCING
     relief=normalize(mat3(modelMatrix)*relief+vec3(.00001))*length(relief);
    #endif
    float value=dot(diffuseColor.rgb,vec3(.23,.64,.13));
    float cavity=1.-texelRoughness.r;
    float fissure=smoothstep(.18,.42,-coarse.a);
    float quartz=smoothstep(.22,.47,coarse.a+.26*fine.a);
    float iron=clamp(rockBed.x+.72*coarse.a+.48*(diffuseColor.r-diffuseColor.b),0.,1.);
    vec3 rockHue=mix(vec3(.59,.87,1.08),vec3(1.58,.99,.57),iron);
    vec3 matrixColor=mix(rockHue*(.056+value*1.18),diffuseColor.rgb,.19);
    matrixColor*=rockBed.y*clamp(1.+1.41*coarse.a+1.26*fine.a,.29,1.84);
    matrixColor=mix(matrixColor,vec3(.36,.338,.285),quartz*(.66-.49*rockBed.x));
    float pore=clamp(rockBed.z+.74*cavity+.31*fissure-.48*quartz-.74*fine.a,.04,1.);
    float dry=clamp(.55+.28*pore+.082*roughnessFactor-.16*coarse.a-.065*quartz,.53,.97);
    vec2 atRock=rockP.xz*.1+.5;
    vec4 shore=texture2D(tideMap,atRock);
    float line=(shore.a*255.-128.)*gain/450.;
    float outer=smoothstep(3.65,4.9,max(abs(rockP.x),abs(rockP.z)));
    float waterY=field(rockP.xz).x*(1.-smoothstep(6.,16.,length(rockP.xz)));
    float above=rockP.y-waterY;
    vec2 water=soak(rockP,above,pore,grade,outer);
    // Water follows open pores farther than the exposed mineral grains.
    float wet=water.x*(1.+(1.-water.x)*(.45+.48*pore));
    float submerged=1.-smoothstep(-.026,.006,above);
    float pool=clamp(.45*cavity+.23*fissure-.46*fine.a-.33*coarse.a,0.,.52);
    float coat=smoothstep(.045,.89,water.y*(1.+pool-.15*pore)+.1*wet)*(1.-submerged);
    diffuseColor.rgb=matrixColor*mix(vec3(1.),vec3(.35,.36,.38)-.15*pore,wet);
    roughnessFactor=dry-.115*wet;
    float sudsMask=0.;
    if(above>-.055 && above<.85 && gain>0.){
     vec4 trail=texture2D(residue,atRock);
     vec3 heights=mix((trail.rgb*255.-128.)*gain/450.,vec3(.055,.036,.018)*gain,outer);
     vec3 rim=contactLace(suds,rockP,clock);
     // Follow the projected gravity vector. Crossfade two offsets to
     // avoid a visible reset, including on the 18-second preview seam.
     float a=fract(clock/1.5),b=fract(a+.5);
     vec3 travel=up*(.155+.14*grade);
     // Deflect draining clumps around the actual mineral relief.
     vec3 wash=rockP+.074*relief+.046*vec3(sin(dot(rockP,vec3(2.1,4.7,-3.2))),
      cos(dot(rockP,vec3(-3.8,1.3,2.7))),sin(dot(rockP,vec3(1.6,-3.5,4.2))));
     vec3 pa=wash+travel*a,pb=wash+travel*b;
     vec3 weights=face*face;
     vec3 drain=mix(froth3D(suds,pa*1.56,weights),froth3D(suds,pb*1.56,weights),abs(2.*a-1.));
     float speed=clamp(grade*.76+.36*drain.g,0.,1.)*2.;
     float falling=mix(mix(heights.r,heights.g,min(speed,1.)),heights.b,max(speed-1.,0.));
     float patchiness=texture2D(suds,mat2(.41,.23,-.23,.41)*wash.xz+vec2(.21,-.18)*wash.y).r;
     // A low-energy wash also leaves clumps where the face has just emerged.
     float drawdown=smoothstep(.0,.065,max(0.,line-waterY));
     float supply=clamp(.48+1.18*max(trail.a,shore.g)+.36*drawdown,0.,1.);
     supply*=.28+.72*smoothstep(.19,.82,patchiness+.18*fissure+.12*cavity);
     float reach=max(waterY,falling)+supply*(.026+.106*rim.r+.135*drain.g);
     float residueEdge=1.-smoothstep(-.062,.014,rockP.y-reach+.025*(.5-drain.b));
     float seam=1.-smoothstep(.0,.052,abs(above));
     float beads=smoothstep(.42,1.04,.52*drain.r+.69*drain.g+.31*rim.g+.22*supply);
     float holes=froth3D(suds,wash.zxy*2.93+rockP*.48,weights.zxy).r;
     beads*=.25+.75*smoothstep(.23,.8,holes);
     sudsMask=smoothstep(-.055,-.008,above)*max(seam*(.023+.48*rim.g)*(.32+.68*patchiness),residueEdge*beads*(.44+.45*supply));
     sudsMask*=max(.84*smoothstep(.0,.47,water.x),1.-smoothstep(.016,.066,above));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.855,.83),sudsMask);
     roughnessFactor=mix(roughnessFactor,.54,sudsMask);
    }
    // Residue scatters the incident light and obscures the water film.
`

// The base is an opaque dielectric with EON rough diffuse and GGX specular.
// The upper GGX lobe exists only where free water meets air. Under that
// film lower the substrate's F0 for the smaller mineral / water IOR jump.
const layers=`
 #include <lights_physical_fragment>
 float cover=coat*(1.-sudsMask);
 float filled=max(max(cover,submerged),wet*.68)*(1.-sudsMask);
 material.diffuseRoughness=mix(mix(.37,.92,pore)*(1.-.34*wet),.79,sudsMask);
 material.specularColor=material.specularColorBlended=mix(vec3(.036),vec3(.004),filled);
 material.clearcoat=cover;
 material.clearcoatF0=vec3(.0204);
 material.clearcoatRoughness=clamp(.09+.139*pore+.067*grade-.18*pool+.134*(1.-coat)+geometryRoughness,.095,.55);
`

export function stoneMaterial(source,field,lace,uniforms){
 const material=new T.MeshPhysicalMaterial({
  map:source.map,normalMap:source.normalMap,normalScale:source.normalScale,
  aoMap:source.aoMap,roughnessMap:source.roughnessMap,roughness:1,
  metalness:0,diffuseRoughness:.78,clearcoat:1,side:T.FrontSide
 })
 material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms)
  s.vertexShader=vertex+s.vertexShader.replace('#include <project_vertex>',placement)
  const space=s.instancing?'#define USE_INSTANCING\n':'uniform mat4 modelMatrix;\n'
  s.fragmentShader=space+field+lace+contactHistory+minerals+s.fragmentShader
   .replace('#include <roughnessmap_fragment>',stone)
   .replace('#include <clearcoat_normal_fragment_maps>',`
    vec3 bump=mat3(viewMatrix)*relief;
    normal=normalize(normal+bump-normal*dot(normal,bump));
    // The free film levels fine grain first. Keep the underlying
    // mineral normal for the rough substrate and the last damp patch.
    float grainRetention=mix(${filmNormals[0].toFixed(3)},mix(${filmNormals[1].toFixed(3)},${filmNormals[2].toFixed(3)},pore),coat);
    clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,grainRetention));
    clearcoatNormal=normalize(mix(clearcoatNormal,nonPerturbedNormal,.24*pool*coat));
   `)
   .replace('#include <lights_physical_fragment>',layers)
 }
 return material
}
