import {nightDelta,nightCheck} from './redline-night-delta.js?v=1'

// Recover the original half-float bits without a floating-point conversion.
// The six planes hold the low bytes of RGB followed by the high bytes.
export function decodeNight(encoded,check){
 const data=atob(encoded)
 const pixels=64*224
 if(data.length!==pixels*6)throw Error('Invalid night atlas length')
 const values=new Uint16Array(pixels*4)
 let hash=2166136261
 for(let p=0;p<pixels;p++){
   const x=p%64,y=Math.floor(p/64)%32
   for(let c=0;c<3;c++){
     const i=p*4+c
     const left=x?values[i-4]:0
     const above=y?values[i-256]:0
     const corner=x&&y?values[i-260]:0
     const code=data.charCodeAt(c*pixels+p)|(data.charCodeAt((c+3)*pixels+p)<<8)
     const delta=(code>>>1)^-(code&1)
     values[i]=left+above-corner+delta
     hash=Math.imul(hash^values[i],16777619)
   }
   values[p*4+3]=0x3c00
 }
 if((hash>>>0)!==check)throw Error('Invalid night atlas checksum')
 return values
}

// Six GGX roughness slices and a cosine convolution, packed into one half-float
// texture. Clamp inside each latitude strip, wrap across the longitude seam.
export function nightMap(gl){
 const values=decodeNight(nightDelta,nightCheck)
 const map=gl.createTexture(),target=gl.TEXTURE_2D
 gl.activeTexture(gl.TEXTURE5)
 gl.bindTexture(target,map)
 gl.texImage2D(target,0,gl.RGBA16F,64,224,0,gl.RGBA,gl.HALF_FLOAT,values)
 gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 gl.activeTexture(gl.TEXTURE1)
 return map
}

export const nightGLSL=`
uniform highp sampler2D nightProbe;
vec2 nightUV(vec3 ray){
 return vec2(.5+atan(ray.z,ray.x+.000001)/6.2831853,
             clamp(acos(clamp(ray.y,-1.,1.))/3.141593,.015625,.984375));
}
vec3 radianceAt(vec2 uv,float layer){
 // Camera white balance and exposure. Tone mapping happens after lighting.
 return textureLod(nightProbe,vec2(uv.x,(uv.y+layer)/7.),0.).rgb*vec3(.39,.57,.82);
}
vec3 skyIrradiance(vec3 N){
 return radianceAt(nightUV(N),6.); // cosine integral divided by pi
}
vec3 skyRadiance(vec3 R,float rough){
 vec2 uv=nightUV(R);
 float k=clamp((rough-.12)/.16,0.,5.);
 return mix(radianceAt(uv,floor(k)),radianceAt(uv,ceil(k)),fract(k));
}
// Analytic split-sum approximation for the GGX environment BRDF.
vec3 envBRDF(vec3 f0,float rough,float nv){
 vec4 v=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
 float a=min(v.x*v.x,exp2(-9.28*nv))*v.x+v.y;
 vec2 ab=vec2(-1.04,1.04)*a+v.zw;
 return max(vec3(0.),f0*ab.x+ab.y);
}
vec3 skySurface(vec3 albedo,vec3 f0,float rough,vec3 N,vec3 V){
 // Exposed location geometry shares the rain control with the hero
 // materials. At distance resolve the film as a filtered GGX lobe.
 float wet=sat(amount)*(.49+.51*sat(N.y));
 float grain=mix(rough,min(.23,rough),.83*wet);
 vec3 surface=mix(f0,vec3(.02037),wet*.49);
 vec3 f=envBRDF(surface,grain,sat(dot(N,V)));
 return (1.-f)*albedo*(1.-.26*wet)*skyIrradiance(N)+f*skyRadiance(reflect(-V,N),grain);
}
// A finite service lamp. GGX normal distribution, height-correlated Smith
// masking, Schlick reflectance and energy-conserving Lambertian substrate.
vec3 serviceLight(vec3 albedo,vec3 f0,float rough,vec3 N,vec3 V,vec3 L){
 vec3 H=normalize(V+L);
 float nv=max(.001,dot(N,V)),nl=sat(dot(N,L)),nh=sat(dot(N,H));
 float a2=min(1.,sq(sq(rough))+.015);
 float d=a2/(3.141593*sq(1.+nh*nh*(a2-1.)));
 float vis=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
 vec3 f=f0+(1.-f0)*pow(1.-sat(dot(V,H)),5.);
 return nl*((1.-f)*albedo/3.141593+f*d*vis);
}
`
