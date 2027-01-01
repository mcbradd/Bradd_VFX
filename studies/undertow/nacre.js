import * as T from '../realtime/vendor/three.module.js'
import {mapHead} from './nacre-head.js?v=4391753383564911'
import {mapPosterior} from './nacre-mantle.js?v=4391753383564911'
import {mapFins} from './nacre-fins.js?v=4391753383564911'

// Metric data, top left origin. No tiling. Source and calibration under review/nacre.
// pearl & cutis cover 72 x 24 m. lace holds two 72 x 16 m runs. iris covers 6 x 6 m.
export async function loadNacre(only) {
  const maps = {}
  const jobs = [
    ['pearl', new URL('./nacre-pearl.webp?v=4391753383564911',import.meta.url),2304,768,true],
    ['cutis', new URL('./nacre-cutis.webp?v=4391753383564911',import.meta.url),2304,768,false],
    ['lace', new URL('./nacre-lace.webp?v=4391753383564911',import.meta.url),2304,1024,false],
    ['iris', new URL('./nacre-iris.webp?v=4391753383564911',import.meta.url),576,576,true],
  ]
  function dispose(){
    for(const t of Object.values(maps)){t.dispose();t.image.close()}
  }
  const results = await Promise.allSettled(jobs.filter(([key])=>!only||only.includes(key)).map(async ([key,url,w,h,color])=>{
    const r = await fetch(url)
    if(!r.ok)throw new Error('Nacre '+key+' HTTP '+r.status)
    const image = await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
    if(image.width!==w || image.height!==h){
      image.close()
      throw new Error('Invalid nacre raster '+key)
    }
    const t = maps[key] = new T.Texture(image)
    t.name = 'nacre.'+key
    t.flipY = false
    t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace
    t.anisotropy = 4
    t.needsUpdate = true
  }))
  const fail = results.find(item=>item.status==='rejected')
  if(fail){dispose();throw fail.reason}
  return {maps,dispose}
}

// Register an anterior pigment field on the signed ellipsoid, independent of the
// longitude seam, the lids and the camera. Coordinates refer to the unmoved globe.
function registerIris(mesh,sign) {
  const p=mesh.geometry.attributes.position
  const data=new T.BufferAttribute(new Float32Array(3*p.count),3)
  const axis=(sign>0 ? new T.Vector3(.808,-.029,.588) : new T.Vector3(-.885,-.018,.465)).normalize()
  const across=new T.Vector3(axis.z*sign,0,-axis.x*sign).normalize()
  const up=new T.Vector3().crossVectors(axis,across).normalize().multiplyScalar(sign)
  const point=new T.Vector3()
  const angle=sign>0?.32:-.54,c=Math.cos(angle),s=Math.sin(angle)
  // Measure distance along the ellipsoid's two local tangent directions.
  const dx=across.clone().multiply(mesh.scale).length()/5.42
  const dy=up.clone().multiply(mesh.scale).length()/5.42
  for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i)
    const u=point.dot(across)*dx, v=point.dot(up)*dy
    data.setXYZ(i,.5+c*u+s*v,.5+s*u-c*v,point.dot(axis)/point.length())
  }
  mesh.geometry.setAttribute('nacreIris',data)
}

export async function mapCreature(actor,loaded) {
  const parts=new Map()
  for(const sign of [1,-1]){
    const mesh=actor.root.getObjectByName('C2.eyeballs.'+(sign>0?'R':'L'))
    if(!mesh)throw new Error('Missing C2 globe')
    registerIris(mesh,sign)
    parts.set(mesh,{key:'C2.eyeballs',defines:{NACRE_IRIS:1},side:T.FrontSide})
  }
  const pending=loaded??loadNacre()
  mapHead(actor.root,parts)
  mapPosterior(actor.root,parts)
  mapFins(actor.root,parts)
  const {maps,dispose}=await pending
  return {
    uniforms:{uNacreIris:{value:maps.iris},uPearl:{value:maps.pearl},uCutis:{value:maps.cutis},uLace:{value:maps.lace}},
    vertexHeader:`
#ifdef NACRE_IRIS
attribute vec3 nacreIris;
varying vec3 vNacreIris;
#endif
#ifdef NACRE_TISSUE
attribute vec4 nacreGrain,nacreSkin,nacreDepth,nacreFlow,nacreBias;
varying vec4 vNGrain,vNSkin,vNDepth,vNFlow,vNBias;
#endif
`,
    vertexBody:`
#ifdef NACRE_IRIS
vNacreIris=nacreIris;
#endif
#ifdef NACRE_TISSUE
vNGrain=nacreGrain; vNSkin=nacreSkin; vNDepth=nacreDepth; vNFlow=nacreFlow;
vNBias=vec4(mat3(modelMatrix)*nacreBias.xyz,nacreBias.w);
#endif
`,
    fragmentHeader:`
#ifdef NACRE_IRIS
varying vec3 vNacreIris;
uniform sampler2D uNacreIris;
#endif
#ifdef NACRE_TISSUE
varying vec4 vNGrain,vNSkin,vNDepth,vNFlow,vNBias;
uniform sampler2D uPearl,uCutis,uLace;
// Differential height in metres. Limit slope at grazing incidence and pole singularities.
vec3 nacreSlope(vec3 n,vec3 p,float h){
  vec3 dx=dFdx(p),dy=dFdy(p),a=cross(dy,n),b=cross(n,dx);
  float det=dot(dx,a);
  vec3 grad=(a*dFdx(h)+b*dFdy(h))*sign(det)/max(abs(det),1.e-7);
  return normalize(n-grad*inversesqrt(1.+dot(grad,grad)*31.));
}
#endif
`,
    fragmentBody:`
#ifdef NACRE_IRIS
vec3 irisPigment=texture2D(uNacreIris, vNacreIris.xy).rgb;
albedo=mix(vec3(.0012,.0037,.0061),irisPigment*vec3(.82,.97,.73),smoothstep(.045,.39,vNacreIris.z));
roughness=.19;
coat=.58;
specColor=vec3(.009);
#endif
#ifdef NACRE_TISSUE
vec3 pearl=mix(texture2D(uPearl,vNGrain.xy).rgb,texture2D(uPearl,vNGrain.zw).rgb,vNDepth.x);
vec3 cutis=mix(texture2D(uCutis,vNGrain.xy).rgb,texture2D(uCutis,vNGrain.zw).rgb,vNDepth.x);
vec3 lace=texture2D(uLace,vNFlow.xy).rgb;
float warm=vNSkin.x, recess=vNSkin.z, relief=vNSkin.w;
float inside=vNDepth.y, capillary=lace.b*vNFlow.z;
float nacreHeight=(cutis.r-.5)*relief;
float opticalDepth=.5+(cutis.b-.5)*relief+.19*capillary;
vec3 polar=vec3(.48,.598,.596);
vec3 pearlTone=polar+(pearl-polar)*relief;
pearlTone*=vec3(1.)+warm*vec3(.305,.028,-.14);
pearlTone*=1.+.22*nacreHeight+.12*capillary;
albedo=mix(pearlTone,vec3(.009,.021,.024),inside)*(1.-.51*recess);
albedo*=1.-.87*inside;
ao=max(.16,1.-recess-.35*inside);
thin=clamp(vNSkin.y*(1.52-opticalDepth),0.,1.);
scatter=vec3(.49,.92,.81)+warm*vec3(.19,-.04,-.11);
roughness=clamp(.38+(cutis.g-.43)*relief-.054*warm-.086*inside+.09*thin,.22,.63);
coat=.088+.098*warm+.19*inside;
specColor=vec3(.005,.006,.007);
vec3 guide=normalize(vNBias.xyz+vec3(0.,.00001,0.));
N=normalize(mix(N,guide,vNBias.w*smoothstep(-.32,.31,dot(guide,N))));
N=nacreSlope(N,vWorld,nacreHeight*.028+capillary*.004);
float organ=vNDepth.w*(1.21-.58*opticalDepth);
vec3 nacreCore=lace.r*organ*vec3(.23,2.32,1.75);
vec3 nacreSpread=lace.g*organ*vec3(.033,.38,.29);
glow=nacreCore+nacreSpread;
tissue=vec3(.32,1.,.84)*vNDepth.z*(1.35-opticalDepth)*ao;
#endif
`,
    configure(mesh){return parts.get(mesh) || {}},
    dispose
  }
}
