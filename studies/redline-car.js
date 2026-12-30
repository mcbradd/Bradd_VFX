// Rosso LOD0, metres, +Z forward. See tools/pack-rosso.py.
const {min,max,abs}=Math, stride=10
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)}
let geometry, pending, rainHits
// Rebuild with tools/compress_rosso.py after packing the original mesh.
const meshDigest='c968dfbc2247aa2c7be1e01cd6138217f83ef4327e6db3197281b9dec3badef6'
async function verifyMesh(buffer){
  if(globalThis.crypto?.subtle){
    const hash=await crypto.subtle.digest('SHA-256',buffer)
    const digest=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')
    if(digest!==meshDigest)throw Error('Rosso mesh mismatch')
  }
  return buffer
}

// Reset the deadline as bytes arrive so a slow connection can still finish.
async function readMesh(path,compressed){
  const controller=new AbortController()
  let timer
  function progress(){
    clearTimeout(timer)
    timer=setTimeout(()=>controller.abort(),15000)
  }
  progress()
  try{
    const response=await fetch(new URL(path,import.meta.url),{signal:controller.signal})
    if(!response.ok)throw Error('Rosso '+response.status)
    if(!response.body||typeof TransformStream==='undefined')return await response.arrayBuffer()
    const stream=response.body.pipeThrough(new TransformStream({
      transform(chunk,out){progress();out.enqueue(chunk)}
    }))
    return await new Response(compressed?stream.pipeThrough(new DecompressionStream('gzip')):stream).arrayBuffer()
  }finally{clearTimeout(timer)}
}

async function loadGeometry(){
  if(typeof DecompressionStream!=='undefined'&&typeof TransformStream!=='undefined'&&globalThis.crypto?.subtle){
    try{
      const bytes=new Uint8Array(await readMesh('./rosso.bfx?v='+meshDigest.slice(0,12),true))
      const [count,n]=new Uint32Array(bytes.buffer,0,2)
      if(bytes.length!==8+n*4+count*14)throw Error('Invalid Rosso stream')
      const buffer=new ArrayBuffer(bytes.length)
      new Uint32Array(buffer,0,2).set([count,n])
      const indices=new Uint32Array(buffer,8,n)
      const base=8+n*4
      const packed=new Int16Array(buffer,base)
      // Reverse byte grouping and accumulate deltas modulo each field width.
      let index=0
      for(let i=0;i<n;i++){
        const j=8+i
        const code=bytes[j]|bytes[j+n]<<8|bytes[j+2*n]<<16|bytes[j+3*n]<<24
        index+=(code>>>1)^-(code&1)
        indices[i]=index
      }
      for(let k=0;k<7;k++){
        let value=0
        for(let i=0,j=base+2*k*count;i<count;i++,j++){
          const code=bytes[j]|bytes[j+count]<<8
          value+=(code>>>1)^-(code&1)
          packed[i*7+k]=value
        }
      }
      return await verifyMesh(buffer)
    }catch(error){
      console.warn('Loading the original Rosso mesh',error)
    }
  }
  return verifyMesh(await readMesh('./rosso.mesh?v=2',false))
}
export function prepareCar(){
  return pending??=loadGeometry()
    .then(buffer=>{
      const [count,n]=new Uint32Array(buffer,0,2)
      if(buffer.byteLength!==8+n*4+count*14)throw Error('Invalid Rosso mesh')
      const indices=new Uint32Array(buffer,8,n)
      const packed=new Int16Array(buffer,8+n*4)
      const vertices=new Float32Array(count*stride)
      for(let i=0,j=0;i<packed.length;i+=7,j+=stride){
        for(let k=0;k<3;k++){
          vertices[j+k]=packed[i+k]/10000
          vertices[j+k+3]=packed[i+k+3]/32767
        }
        // Recess the graphite intake vanes behind the painted nose.
        // Move each end as a unit so both 2 mm bevels keep their normals.
        if(packed[i+6]===3&&packed[i+2]>=19955&&packed[i+2]<=20485){
          const inset=packed[i+2]>20220?650:215
          vertices[j+2]=(packed[i+2]-inset)/10000
        }
        // The outer pair of central grille ribs crosses the same return.
        if(packed[i+6]===2&&abs(packed[i])>=5350&&abs(packed[i])<=5430&&
           packed[i+2]>=20270&&packed[i+2]<=20530&&packed[i+1]>2400)vertices[j+1]-=.065
        vertices[j+6]=packed[i+6]&255
        vertices[j+7]=packed[i+6]>>8
        vertices[j+8]=1
      }
      geometry={vertices,indices}
    }).catch(e=>{pending=null;throw e})
}
function assemble(){
  if(!geometry)throw Error('Rosso not prepared')
  return geometry
}

export function roofContacts(count=512){
  if(count===512&&rainHits)return rainHits
  const {vertices:v,indices:idx}=assemble()
  const grid=32,cells=Array.from({length:grid*grid},()=>[])
  const gx=x=>min(grid-1,max(0,Math.floor((x+1.2)/2.4*grid)))
  const gz=z=>min(grid-1,max(0,Math.floor((z+2.5)/5.2*grid)))
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*stride,b=idx[j+1]*stride,c=idx[j+2]*stride
    if(v[a+7]>=14)continue
    const x1=gx(min(v[a],v[b],v[c])),x2=gx(max(v[a],v[b],v[c]))
    const z1=gz(min(v[a+2],v[b+2],v[c+2])),z2=gz(max(v[a+2],v[b+2],v[c+2]))
    for(let x=x1;x<=x2;x++)for(let z=z1;z<=z2;z++)cells[x+z*grid].push(j)
  }
  const hits=[]
  for(let n=1;hits.length<count&&n<=count*8;n++){
    const x=2.4*((n*.754877666)%1)-1.2,z=5.2*((n*.569840291)%1)-2.5
    let best=-1,normal
    for(const k of cells[gx(x)+gz(z)*grid]){
      const a=idx[k]*stride,b=idx[k+1]*stride,c=idx[k+2]*stride
      const dx=x-v[a],dz=z-v[a+2],bx=v[b]-v[a],bz=v[b+2]-v[a+2],cx=v[c]-v[a],cz=v[c+2]-v[a+2]
      const det=bx*cz-bz*cx
      if(abs(det)<1e-10)continue
      const u=(dx*cz-dz*cx)/det,w=(dz*bx-dx*bz)/det,t=1-u-w
      if(min(u,w,t)<0)continue
      const blend=i=>v[a+i]*t+v[b+i]*u+v[c+i]*w
      const y=blend(1)
      if(y<=best)continue
      best=y
      normal=unit([blend(3),blend(4),blend(5)])
      if(normal[1]<0)normal=normal.map(a=>-a)
    }
    if(best>.25&&normal[1]>.31)hits.push({position:[x,best,z],normal})
  }
  if(count===512)rainHits=hits
  return hits
}

import {redlineDynamics} from './redline-motion.js?v=15'

// Integrate effective horizontal acceleration in body axes at 60 Hz.
// A prefix integral lets each overlapping population replay from birth
// without any frame-to-frame simulation state. z,w encode yaw terms.
const impulse=[[0,0,0,0]]
function integrated(t){
  const f=Math.max(0,t)*60,i=Math.floor(f)
  while(impulse.length<=i+1){
    const previous=impulse.at(-1)
    const {side,forward,rate,alpha,lateral,longitudinal}=redlineDynamics((impulse.length-.5)/60)
    const drag=.065*Math.hypot(side,forward)
    const force=[-lateral-drag*side,-longitudinal-drag*forward,-alpha,rate*rate]
    impulse.push(previous.map((v,j)=>v+force[j]/60))
  }
  return impulse[i].map((v,j)=>v+(impulse[i+1][j]-v)*(f-i))
}

const carVertex=`
layout(location=0) in vec3 carPoint;
layout(location=1) in vec3 carNormal;
layout(location=2) in vec4 carDetail;
out vec3 autoWorld,autoNormal,autoRaw,autoEdge;
out vec2 autoMask;
flat out int autoFinish,autoPart;
void main(){
 autoFinish=int(carDetail.x);
 autoPart=int(carDetail.y);
 autoMask=carDetail.zw;
 autoRaw=carPoint;
 vec3 p=carPoint,nm=carNormal;
 // Extend the flexible lip to maintain the modeled 8 mm road gap.
 if(autoPart==10&&p.y<.01)p.y+=(.008-carToWorld(p).y)/carBasis()[1].y;
 if(autoPart>=14){
   int axle=(autoPart-14)%4;
   vec3 pivot=wheelHub(axle);
   p-=pivot;
   if(autoFinish==17||autoFinish==18){
     // Close the 2 mm running gaps. Opposed pistons leave the bridge fixed.
     p.x+=sign(pivot.x)*(autoFinish==17?-.002:.002)*smoothstep(0.,.08,padLoad[axle]);
   }
   if(autoPart<18){
     mat2 roll=turn(wheelSpin[axle]);
     p.yz=roll*p.yz;
     nm.yz=roll*nm.yz;
   }
   if(axle<2){
     mat2 pivotYaw=turn(wheelSteer[axle]);
     p.zx=pivotYaw*p.zx;
     nm.zx=pivotYaw*nm.zx;
   }
   p+=pivot;
 }
 int i=gl_VertexID%3;
 autoEdge=vec3(i==0,i==1,i==2);
 autoWorld=autoPart>=14?axleToWorld(p):carToWorld(p);
 autoNormal=(autoPart>=14?axleBasis():carBasis())*nm;
 gl_Position=project(autoWorld);
}`
// Solid-angle averages from Blender 5.2 world/night.exr. Six linear
// RGBA16F levels supplied explicitly, including on WebGL without float FBOs.
function nightMap(gl){
 const values=new Uint16Array(Uint8Array.from(atob('BCtFKx8sADwQK1wrKCwAPCMrXSsxLAA8DismK+ErADwvKzMrCywAPBwrSysNLAA8GStEKwAsADzyKlArBCwAPCErWisULAA8KyteKw4sADwjLDstGi8APDYrdCsuLAA8QStHKw8sADxDK2UrESwAPDcriCtKLAA8+ipPKx4sADzmKjcrBCwAPMgqIysVLAA8AitIKy0sADwKKy8rGiwAPPcqEysYLAA86Cr5Ku0rADzmKhMr5SsAPJwq6irCKwA8uCr8KssrADzJKuUqyysAPMIq6irPKwA8yioSK9grADzmKjArKSwAPMUq5SrFKwA83CoGK/UrADzBKgIrySsAPForlSsnLAA8ZSutK0QsADxtK9QrTywAPJAr6CtBLAA8oSvwK1csADyjK/8rWywAPKIrAyxZLAA8zCv/K1ssADzPK/UrYywAPNorBSyBLAA8qCsKLG0sADybKxQscSwAPAMsLyymLAA8wysHLI4sADx1K/MriiwAPI8r/yuRLAA8aivBK2csADwvK7ArZywAPDArhCtALAA8EytuKzQsADz/Kn0rMiwAPA8rQSslLAA8+ipDKyYsADyzKgMr+SsAPKwq+irSKwA84SrsKs0rADyoKvIqzysAPNgqBSvjKwA87ioxK+grADwUKzgrAiwAPBcraSseLAA8CSuAKxMsADxhLF4sxSwAPIYsgizNLAA8hiyZLOosADyyLLssAy0APKwsqyz2LAA8rSy2LP0sADzELLwsAS0APNwsxCwaLQA85CzmLDktADzELNUsNi0APLUszyxELQA8uyzXLFctADyqLNcsdy0APLos/CzOLQA8gCzOLIAtADxyLLosdC0APFUsoyxZLQA8Oyx9LB4tADwQLGAs9iwAPAcsPCzXLAA8tysVLK4sADx4K9grbCwAPGYriStDLAA8OStyKzgsADw2Kz8r+SsAPEcrXCv9KwA8aStuKw8sADyPK44rESwAPKcrtysjLAA8/SvvKzosADwWLCEsZiwAPDQsOCyQLAA87i2tLd8tADwjLugtEi4APFouHy5jLgA8hy5BLoQuADx0LkkujS4APIkuRi6GLgA8oy5SLoYuADzeLncuni4APNcuei7DLgA8si7ILl4vADxsLlEu8S4APEYuYS4pLwA8Ji50LmQvADw0LnIugi8APEkukC7GLwA8IS5jLn4vADzfLRgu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0x8APOkiiyCLHwA8TSPZIA4gADxgI9kgACAAPPIiuiBCHwA80yK6IGQfADwPI8Agvh8APCsjxyDkHwA8FiPZIKQfADwVJFYh6x8APBskeSGsHwA8vyKpIE4fADwmIk0g/x4APCMiPCCcHwA8FCIKIIwfADx2IuwfdB8APIci1x/YHwA8MyJlH4QfADxIIlwfbB8APJIi6x+iHwA8cSKwH5sfADzXIgQgrB8APOIiQCCUHwA84iIPIMQfADyGItcftx8APHMiECBoHwA8QSKCH3cfADyeIvYf4x8APOciESARIAA8tiK7H+wfADxbIjkfwx8APE0iSR/wHwA8liK8H/UfADy1ItAf1x8APPoiJyAuIAA8myIHIAQgADz9IWYfbB8APBIixh9eHwA81yGBH1UfADxwIgAgfB8APGEiHyBzHwA89SItIPMfADw2I44gBSAAPD8joCDLHwA80SJjIGUfADzAInoglh8APF8iFSCHHwA8dCLgH0IfADwIIlkfBx8APDAigR8pHwA8DSL5HhsfADw7IjEfHx8APMUheB4XHwA8FSL8HvYeADwbIhgf1x4APLwhlR7gHgA8nSGDHo0eADwIIkUf8R4APOgh3x65HgA8zSGhHtMeADz4If0eCB8APLshtR7wHgA87SHEHi0fADy3IX0eEh8APOUhqx4SHwA8HiIEH1wfADzaIfUeVR8APOghHR8lHwA84CEqH/8eADxTIZkeix4APFAhtR6WHgA8syERH7seADyyIdse5x4APNghvx7cHgA8sCL+H0UfADx7IjIg5h4APIciHCDbHgA8RCLmH9ceADyYIh4g+x4APF8iASCRHwA8siIEIKofADxPIvcfeB8APDkiSR9zHwA8mCK1H68fADxnInofjB8APCQi8B5zHwA81CGbHm4fADwXIq0erB8APKshZx5PHwA8TyJHH40fADz+IeMemB8APDMi4B51HwA88yGAHlAfADzGIUkeRR8APIAhCB44HwA8lyEzHlEfADyWIUse+x4APM0hoB4uHwA89iHTHkQfADwHIjsfFh8APLUhpR4CHwA8iiGVHvIeADyIIdseCx8APGMhnR4hHwA8liG2Hv4eADztITYfQB8APGoi4B9DHwA81CENH/seADwGIiofUx8APOwhDx8wHwA8ZiKoH28fADztIREgBR4APOEh0B8QHgA8lCHGH/wdADyOIV4fGB4APHIhZR/6HQA8tCG1H8odADzXIcAfCx4APLUh/B5qHgA8miGbHvYeADwFIf4d9R4APEYhIR73HgA8gSELHiEfADypIRweXB8APJshQh6qHwA8wCE8HlgfADxXITwe+R4APFwhKB6uHgA8liEOHkgfADy+IRcegB8APJghRx5ZHwA8eiEsHgsfADykITkeNh8APIwhah73HgA81iEeH/8eADyOIcMe3R4APHQhnx7WHgA8aiEGH3keADwyISof4R0APPQgCx+lHQA8RCHzHvEdADzdIVwfCB4APA0iDyAnHgA8tiDjHpscADz2IDsfyBwAPAohYx9kHQA89yCnHg8dADzhIKIeJB0APJkgOh7oHAA8/CDvHjIdADz6II0eVx0APHkg6R3SHAA8UCBHHbMcADxaIIQd+BwAPB0gWR3zHAA8ACDpHMkcADweIDMdQx0APA4gjR1BHQA8CCBPHScdADxrIJsdFB0API4gvx31HAA8tiD0HRMdADzdIBYeMB0APIcgah35HAA8ZCC+Hc8cADxAIH0dAB0APDUgZh3MHAA86R9ZHYIcADwSIJYdlxwAPDMg6x29HAA8VyDWHakcADyAICceqRwAPHIgah6WHAA8zSD5HsccADy1IPQevBwAPEorjSsxLAA8ZCu2KzosADyDK8krRiwAPIor1CtELAA8qCvWK1ksADypKyosvSwAPLwr/St3LAA8ZyvVK3csADwvK5UrUCwAPBorais1LAA8AStIKyIsADzRKhorBywAPMUq8irOKwA8wSr8KtcrADz2Kior+ysAPP8qWCsOLAA8XC03LXctADypLYot0S0APLgtmi3fLQA87S2xLewtADzxLeEtRy4APKctsy1OLgA8jC3LLa0uADx4Lb8tty4APB8tWi0+LgA8pyzfLJAtADwsLFIs7CwAPPErASxwLAA8Diz5K0UsADw+LB0sViwAPHssWSyHLAA84yy+LPgsADy8MtwxUTEAPKAz0jJxMgA8nTMAM8AyADyzM8UyejIAPCwzZjIzMgA8WDJIMrMyADydMuEy7TMAPPUyJDM1NAA8bTI8MhAzADwIMcAwJTEAPNwufy74LgA8ry4VLiYuADycL68uXy4APHAwoy8aLwA8qDASMHAvADxbMaEwNTAAPO84LTfMNAA8TD66QMY+ADyYOIU3wDUAPG01UjRXMwA8AETZP3o6ADwqPIM7WjUAPAsyEzKhMgA8uTK2MrkzADyfMeQwIjEAPDAwJC8XLwA8vTFMMEUvADxNMOAupi0APFI0hjLKMAA8fjd1NU8zADyyNDUzezEAPDszlTEuMAA8iy4+LUooADyUJIAjJyAAPBQlbSMDIAA8sST7IhEfADzVJQ8kFR8APO0kUCOIHgA86SN8IUwfADx7IqggqB4APAYiHyDSHgA8CiRJIVMfADzhO6I4UTMAPAYk9SFEHwA8iyW1I0QgADy2JBEjUh8API4l/iN3HgA86ToMPFIxADxsIhUgph8APFQivB+5HwA8xiImINUfADwSI0kgsR8APEcjcSDEHwA8yiI3IIAfADzkIgsgBiAAPKki1x+/HwA8yiIhIPcfADz7ImIg9B8APMEiWyCtHwA8eyJPIHcfADzLInYgoR8APKwj6yDkHwA8uCJ+IFsfADxSIjQgkh8APF4iyR9YHwA8LiJnH0YfADw2IigfUx8APAwi7R4hHwA8wyGLHgsfADwMIhMfJh8APPchwh4fHwA8vyF9HiMfADy2IXAeGx8APPEh4B5LHwA84iEOHw8fADxpIa4evx4APJsh1R7sHgA8OSJxHyUfADxCIssf/x4APFEiwx8VHwA8oiG+H7QdADxsIW4f1R0APF0hRR+rHQA8kyE2H/wdADwUIR8eaB4APBkh7B2FHgA8PSHmHeIeADwrIQgeqh4APDoh/x18HgA8ciEkHtgeADxIIQoekB4APFMhbh50HgA8ISFiHkUeADwLIckezh0APPMg0R5/HQA8pyGLH8EdADwILfgsRS0APEktMi15LQA8SS1VLdYtADwPLUwtHi4APIsswix6LQA80isELIYsADzmK84rMywAPGAsTiyPLAA8kTnQOv04ADy2Ncg0ETQAPNg9AjtvNgA8kTKtMqIzADxIMc8wJjEAPEUwEi+BLgA8JDRcMtIwADzLMnUxbzAAPOQomieHIwA8OyTVIaUfADyGJCkiMB8APAAjkiBmHwA8+iJ/IHsfADxtND4xTCwAPG8kJiLaHwA82jOCNGgqADwUIpgf6B4APPUhGB/dHgA8sSGbHu4eADyvIXQeCR8APLMhgR4PHwA8jiG0Hs0eADyzIf4exh4APAginx+sHgA8VTbiNlw1ADznOIY2EDQAPP4vLy9oLwA88THHMNMvADzWJUIkBSEAPFcjwCA0HwA8xi4HLD8nADwpLsgutyUAPC806TLYMAA8GjDjLp4sADw8Mi0xJy8APA=='),x=>x.charCodeAt(0)).buffer)
 const map=gl.createTexture(),target=gl.TEXTURE_2D
 gl.activeTexture(gl.TEXTURE5)
 gl.bindTexture(target,map)
 for(let level=0,start=0;level<6;level++){
   const w=32>>level,h=Math.max(1,w>>1)
   gl.texImage2D(target,level,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,values,start)
   start+=w*h*4
 }
 gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 gl.activeTexture(gl.TEXTURE1)
 return map
}

const carFragment=`
in vec3 autoWorld,autoNormal,autoRaw,autoEdge;
in vec2 autoMask;
flat in int autoFinish,autoPart;
out vec4 pixel;

uniform highp sampler2D nightProbe,bodyDepth;
// Opposing depth taps cancel the first derivative on a sloped panel.
// Reject discontinuities wider than a wheel recess, including the sky.
float eyeDistance(vec2 p){return .06/(1.000125-textureLod(bodyDepth,clamp(p,vec2(.0001),vec2(.9999)),0.).r);}
float cavity(vec2 uv,vec2 delta,float z){
 float a=z-eyeDistance(uv+delta),b=z-eyeDistance(uv-delta);
 float close=1.-smoothstep(.064,.23,max(abs(a),abs(b)));
 return close*smoothstep(.004,.075,a+b);
}

vec3 night(vec3 ray,float lod){
 vec2 uv=vec2(.5+atan(ray.z,ray.x+.000001)/6.2831853,acos(clamp(ray.y,-1.,1.))/3.141593);
 vec3 radiance=textureLod(nightProbe,uv,lod).rgb;
 return radiance*vec3(.61,.89,1.29)/(1.+.43*radiance);
}
// One diffuse bounce from a wet patch facing the shaded point.
// Evaluate the nearest bay, the headlamp footprint and the brake spill
// on the same moving chassis and stationary apron as the road shader.
vec3 apronBounce(vec3 p,vec3 normal){
 vec3 patchPos=vec3(p.x,0.,p.z)+vec3(normal.x,0.,normal.z)*(.24+.63*p.y);
 vec3 q=worldToCar(patchPos);
 float gap=abs(dot(patchPos,apronNormal)-apronOffset)*.90;
 float bay=bayLight(patchPos.x)*(.35+energy)/(1.+.032*gap*gap);
 float tail=exp(-sq((q.z+2.47)*1.42)-sq((abs(q.x)-.77)*2.));
 float beam=exp(-sq((q.z-2.8)*1.22)-sq((abs(q.x)-.76)*2.));
 vec3 flux=vec3(1.,.028,.045)*(.072*bay+.098*tail*brake)+vec3(.66,.83,1.)*.069*beam*lamp;
 float wet=.52+.48*n(patchPos*vec3(3.,1.,4.));
 return flux*wet*sq(.5-.5*normal.y)/(1.+2.4*p.y*p.y);
}
uniform vec4 runoffA,runoffB;

// Use body-space volumes so no UV seam or change of projection axis
// can redirect water. The normal removes motion through the panel.
vec3 runner(vec3 p,vec3 normal,vec4 drive,float age,float footprint){
 vec2 travel=drive.xy+drive.z*vec2(p.z-.21,-p.x)+drive.w*(p.xz-vec2(0.,.21));
 vec3 impulse=vec3(travel.x,-9.81*age,travel.y)*carBasis();
 vec3 drift=impulse-normal*dot(normal,impulse);
 float run=length(drift);
 vec3 axis=drift/max(.001,run);
 vec3 local=p-.009*drift;
 local+=.0037*sin(local.yzx*73.+local.zxy*51.);
 vec3 grid=local*25.;
 vec3 cell=floor(grid);
 float seed=1200000.+dot(cell,vec3(1.,137.,18359.));
 vec3 q=fract(grid)-.5+.42*(vec3(hash(seed),hash(seed+8.),hash(seed+13.))-.5);
 float r=.077+.074*hash(seed+25.);
 float variance=r*r+.12*sq(footprint*25.);
 float along=dot(q,axis);
 vec3 radial=q-axis*along;
 float trail=smoothstep(.3,3.,run);
 float cap=exp(-dot(q,q)/variance);
 float wake=exp(-(2.6*dot(radial,radial)+.64*sq(along+.125))/variance);
 float gain=smoothstep(0.,.19+.27*hash(seed+71.),age)*(1.-smoothstep(.54+.26*hash(seed+57.),1.,age))*r*r/variance;
 return vec3(cap,wake*trail,q.y*cap/r)*gain;
}
// A Gaussian meniscus has a signed surface gradient. Work in metres
// before projecting to the panel tangent plane so the UV seams stay dry.
vec3 rainCoat(vec3 p,vec3 N,bool glass,out float water,float footprint,bool closeUp){
 vec3 normal=N*carBasis();

 vec3 a=vec3(0.),b=vec3(0.);
 if(closeUp){
 a=runner(p,normal,runoffA,fract(time),footprint);
 b=runner(p+vec3(.053,.017,.081),normal,runoffB,fract(time+.5),footprint);
 }
 vec3 drops=a+b;
 // Small pinned beads share the same material coordinates at every angle.
 vec3 grid=p*79.+.26*sin(p.yzx*132.+p.zxy*93.);
 vec3 q=fract(grid)-.5;
 float seed=9000000.+dot(floor(grid),vec3(1.,211.,35027.));
 q+=.57*(vec3(hash(seed),hash(seed+19.),hash(seed+87.))-.5);
 float variance=.038+.09*sq(footprint*79.);
 float bead=.038/variance*exp(-dot(q,q)/variance);
 float wet=amount*(glass?1.2:1.)*(.4+.6*smoothstep(-.28,.36,N.y));
 float pinned=bead*(.55+.65*hash(seed+16.));
 water=sat(wet*(1.35*pinned+1.48*drops.x+.75*drops.y));
 vec3 slope=q*pinned*3.25;
 if(closeUp){
   // Surface gradient of the moving thickness in the screen tangent basis.
   vec3 dx=dFdx(p),dy=dFdy(p);
   vec3 sx=cross(dy,normal),sy=cross(normal,dx);
   float det=dot(dx,sx);
   float height=.0026*drops.x+.0012*drops.y;
   vec3 grad=dFdx(height)*sx+dFdy(height)*sy;
   slope-=sign(det)*grad/max(abs(det),1.e-8);
 }
 vec3 perturb=carBasis()*slope;
 return normalize(N+wet*(perturb-N*dot(perturb,N)));
}
// Thin laminated canopy. The two glass interfaces are locally parallel,
// so the emerging ray is parallel to the incident ray with a small offset.
// All landmarks below are in Rosso body space and survive orbit and replay.
vec3 cockpit(vec3 p,vec3 ray){
 vec3 c=vec3(.00085,.0015,.0024);
 if(ray.y<-.002){
   float dist=(.615-p.y)/ray.y;
   vec3 q=p+ray*dist;
   if(dist>0.&&q.z>.34&&q.z<1.29){
     float edge=exp(-sq((q.z-.72+.19*q.x*q.x)*39.));
     float binnacle=(1.-smoothstep(.12,.21,abs(q.x)))*exp(-sq((q.z-.65)*11.));
     c+=vec3(.003,.005,.007)+vec3(.009,.015,.019)*edge;
     c+=vec3(.002,.012,.019)*binnacle;
   }
 }
 if(ray.z<-.02){
   float t=(-.07-p.z)/ray.z;
   vec2 q=p.xy+t*ray.xy;
   float hoop=abs(length((q-vec2(0.,.72))*vec2(1.,1.14))-.39);
   if(t>0.)c+=vec3(.012,.018,.024)*exp(-sq(hoop*69.));
 }
 // The curved visor and fireproof shell sit behind the windshield.
 vec3 r=(p-vec3(.0,.893,.205))/vec3(.145,.165,.178);
 vec3 d=ray/vec3(.145,.165,.178);
 float b=dot(r,d),h=b*b-dot(d,d)*(dot(r,r)-1.);
 if(h>0.&&b<0.){
   vec3 nrm=normalize(r+d*((-b-sqrt(h))/dot(d,d)));
   float stripe=smoothstep(.018,.061,abs(nrm.x));
   float visor=smoothstep(-.18,-.12,nrm.y)*(1.-smoothstep(.36,.41,nrm.y))*smoothstep(.05,.28,nrm.z);
   float edge=pow(1.-sat(-dot(normalize(d),nrm)),3.);
   c=mix(vec3(.029,.004,.002),vec3(.027,.032,.036),stripe)*(.23+.77*sat(nrm.y));
   c=mix(c,vec3(.001,.002,.003)+vec3(.038,.041,.045)*exp(-sq((nrm.y-.22)*32.)),visor);
   c+=vec3(.033,.018,.016)*edge;
 }
 return c;
}
// GGX NDF with correlated Smith visibility and Schlick Fresnel.
// The broad service lamps have a finite angular radius.
float softbox(vec3 N,vec3 V,vec3 L,float alpha){
 vec3 H=normalize(V+L);
 float nv=max(dot(N,V),.001),nl=sat(dot(N,L)),nh=sat(dot(N,H));
 float a2=alpha*alpha;
 float d=a2/(3.14159*sq(1.+nh*nh*(a2-1.)));
 float smith=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
 return nl*d*smith*(.04+.96*pow(1.-sat(dot(V,H)),5.));
}
void main(){
 if(pass==5){pixel=vec4(1.,float(autoFinish),float(autoPart),255.)/255.;return;}
 if(pass==6){pixel=vec4(0.,0.,0.,1.);return;}
 vec3 V=normalize(camera()-autoWorld);
 vec3 N=normalize(autoNormal);
 if(dot(N,V)<0.)N=-N;
 float ao=.62+.38*smoothstep(0.,.34,autoWorld.y);
 float key=sat(dot(N,normalize(vec3(.42,.87,.38))));
 if(pass==4){
   vec3 e=smoothstep(vec3(.0),max(vec3(.0001),fwidth(autoEdge))*.69,autoEdge);
   vec3 wire=mix(vec3(.094,.5,.61),vec3(.016,.028,.051)*(.42+key),min(e.x,min(e.y,e.z)));
   pixel=vec4(film(wire),1.);return;
 }
 if(before()){
   float filling=.12+.71*key+.16*sat(N.y)+.067*pow(1.-sat(dot(N,V)),3.);
   pixel=vec4(film(vec3(.39,.423,.443)*filling*(.23+.77*ao)),1.);return;
 }

 int m=autoFinish;
 bool glass=m==4;
 float water=0.;
 float footprint=min(.05,length(fwidth(autoRaw)));
 bool closeUp=resolution.x>=900.&&mirrored==0;
 float resolved=1.-smoothstep(.0018,.008,footprint);
 vec3 enamel=N;
 float flakes=.5;
 if(m==1&&closeUp){
   // Stamped undulation and smaller orange peel, attenuated below a pixel.
   vec3 p=autoRaw;
   vec3 bump=vec3(n(p*39.),n(p.zxy*43.+12.),n(p.yzx*37.+41.))-.5;
   flakes=n(p*243.);
   bump=.014*bump+.011*resolved*(vec3(flakes,n(p.yzx*198.),n(p.zxy*210.))-.5);
   bump=carBasis()*bump;
   enamel=normalize(N+bump-N*dot(N,bump));
 }
 N=enamel;
 if(m==1||glass)N=rainCoat(autoRaw,N,glass,water,footprint,closeUp);
 vec3 R=reflect(-V,N);
 // Dark road spray collects above the rocker and behind each wheel.
 float dirt=n(autoRaw*vec3(9.,28.,8.));
 float spray=(1.-smoothstep(.075,.38,autoRaw.y+.064*dirt))*smoothstep(.66,.99,abs(autoRaw.x));
 float rough=sat(.19+.33*(dirt-.5)+.43*spray-.21*water);
 vec3 env=panels(autoWorld,R);
 vec3 probe=night(R,rough*3.1);
 env=env*(1.-.48*rough)+probe*(.33+.35*sat(R.y));
 float rim=pow(1.-sat(dot(N,V)),4.);
 float up=sat(N.y*.5+.5);
 float fill=.15+.85*smoothstep(.02,.55,autoWorld.y);
 // Long strips in the ceiling and cool sky between the elevated roads.
 float spread=1.+1.8*rough*rough;
 float bandLight=(exp(-sq((R.y-.36)*17./spread))+.52*exp(-sq((R.y-.73)*28./spread)))/spread;
 float cyan=smoothstep(-.3,.86,R.x)*smoothstep(-.12,.54,R.y);
 vec3 sky=vec3(.14,.36,.59)*cyan*(1.-.54*rough);
 vec3 strips=vec3(1.,.83,.73)*bandLight*(.14+.86*sq(R.z));
 vec3 c;
 if(m==1){
   float nv=sat(dot(N,V));
   float fres=.04+.96*pow(1.-nv,5.);
   float baseKey=sat(dot(enamel,normalize(vec3(.45,.79,.41))));
   float diffuse=.009+.128*baseKey+.026*up+.066*smoothstep(.61,.85,up)+.17*night(enamel,2.6).r;
   vec3 base=vec3(.84,.0026,.005)*diffuse*(1.+.29*(flakes-.5)*resolved);
   vec3 coat=env+sky*.92+strips*2.45;
   c=base*(1.-fres)+coat*(.038+.46*fres);
   // Pigmented layer below the colorless dielectric clear coat.
   c+=vec3(.22,.002,.004)*(.61*rim+.48*bandLight+.12*baseKey);
   if(closeUp){
     float spec=softbox(N,V,normalize(vec3(-.63,.53,.56)),.092+.22*rough);
     float edge=softbox(N,V,normalize(vec3(.21,.72,-.66)),.062+.18*rough);
     c+=vec3(.31,.43,.51)*spec+vec3(.61,.42,.37)*edge;
   }
 }else if(glass){
   vec3 cabinRay=refract(-V,N,.667)*carBasis();
   bool windshield=autoRaw.y>.57&&abs(autoRaw.x)<.61;
   float pillar=exp(-sq(18.*(abs(autoRaw.x+.35*cabinRay.x)-.33)));
   float dash=smoothstep(-.64,-.35,cabinRay.y);
   c=vec3(.003,.007,.011)*(.16+.84*dash)*(1.-.85*pillar)
      +(.055+.53*rim)*env+(.068+.24*rim)*sky+.21*strips;
   if(windshield&&mirrored==0){
     vec3 inside=cockpit(autoRaw+.006*cabinRay,-V*carBasis());
     c+=inside*(1.-rim)*(.81-.29*water);
     // A fainter second reflection is displaced by the inner laminate.
     vec3 ghost=normalize(R+carBasis()*vec3(.003,.008,-.006));
     if(closeUp)c+=.018*panels(autoWorld,ghost);
   }
 }else if(m==5){
   c=vec3(.68,.87,1.)*(1.6+lamp*5.);
 }else if(m==8){
   c=vec3(1.,.008,.023)*(.82+4.5*brake);
 }else{
   vec3 base=vec3(.006,.006,.009);
   float gloss=.012;
   if(m==3||m==12){base=vec3(.035,.036,.043);gloss=.07;}
   if(m==7){base*=1.6;gloss=.038;}
   if(m==9){base=vec3(.22,.21,.24);gloss=.32;}
   if(m==10){base=vec3(.014,.015,.021);gloss=.017;}
   if(m==11||m==6){base=vec3(.62,.214,.051);gloss=.25;}
   if(m==14){base=vec3(.55,.59,.64);gloss=.52;}
   if(m==16||m==19){base=vec3(.047,.052,.063);gloss=.13;}
   if(m==13){base=vec3(1.,.64,.002);gloss=.08;}
   if(m==15){base=vec3(.19,.18,.17);gloss=.16;}
   if(m==2&&autoPart>=14){
     // Tooling rings follow the undeformed wheel coordinates.
     vec2 yz=autoRaw.yz-wheelHub((autoPart-14)%4).yz;
     float radial=length(yz);
     float molded=sin(radial*648.)*(1.-smoothstep(.002,.006,footprint));
     float grit=n(autoRaw*131.);
     base*=.78+grit*.44+molded*.094;
     gloss+=.022*rim+.009*grit;
   }
   if(m==3||m==12){
     float weave=sin(580.*autoRaw.x+410.*autoRaw.z)*sin(556.*autoRaw.y-410.*autoRaw.z);
     base*=1.+.27*weave*resolved;
     gloss*=.72+.34*dirt;
   }
   c=base*(.19+.55*key+.15*up)+gloss*(env+strips+sky+rim*vec3(.24,.27,.34));
   if(autoPart>=14&&m>=13){
     int wheel=(autoPart-14)%4;
     vec2 q=autoRaw.yz-wheelHub(wheel).yz;
     float r=length(q);
     float temp=discHeat[wheel];
     if(m==13){
       // Saturated enamel under the overhead strips and a warm reflected edge.
       c+=base*(.49+.45*key+.12*temp)+.08*strips;
       fill=max(fill,.87);
     }
     if(m==14)c+=base*(.065+.11*sat(dot(N,V)))+.16*strips;
     if(m==15){
       // Staggered drill recesses in rotating disc space. Filter them at distance.
       float row=round((r-.156)/.021);
       float a=atan(q.y,q.x)+row*.044;
       float hole=length(vec2(r-(.156+.021*row),r*(mod(a+.1122,.2244)-.1122)));
       float aa=clamp(.35*footprint,.0004,.008);
       float pit=(1.-smoothstep(.004-aa,.004+aa,hole))*step(0.,row)*step(row,4.);
       c*=1.-.91*pit*(1.-smoothstep(.008,.023,footprint));
       c*=1.+resolved*.13*sin(r*1900.);
       float trackBand=smoothstep(.166,.186,r)*(1.-smoothstep(.242,.253,r));
       c+=vec3(.54,.074,.009)*trackBand*temp*(.38+energy);
     }
   }
 }
 if(m==1||glass){
   float filmNoise=n(autoRaw*vec3(7.,21.,9.))-.5;
   c*=1.+.16*filmNoise;
   // Cool wet pavement return on the lower flanks.
   c+=vec3(.007,.009,.014)*(1.-up)*ao;
   c=mix(c,vec3(.041,.032,.027),spray*sq(dirt)*.38);
 }
 if(m!=5&&m!=8)c+=apronBounce(autoWorld,N);
 // Apply before transparent spray, so the depth field cannot draw
 // body details over a dense plume. Skip the virtual mirror camera.
 if(mirrored==0&&pass==0&&m!=5&&m!=8){
   vec2 uv=gl_FragCoord.xy/resolution;
   float z=.06/(1.000125-gl_FragCoord.z);
   vec2 stepUV=clamp(.037*resolution.y*lens()/z,1.6,8.)/resolution;
   vec2 diag=stepUV*.71;
   float occlusion=cavity(uv,vec2(stepUV.x,0.),z)+cavity(uv,vec2(0.,stepUV.y),z)
                  +cavity(uv,diag,z)+cavity(uv,vec2(diag.x,-diag.y),z);
   c*=1.-.075*occlusion;
 }
 c*=fill;
 // Air to water (n=1.333), reflection at the underlying coating,
 // then water to air. Total internal reflection returns no through ray.
 if(m==1||glass){
   float fw=.02037+.97963*pow(1.-sat(dot(V,N)),5.);
   vec3 transmitted=refract(-V,N,.75019);
   vec3 returned=refract(reflect(transmitted,enamel),-N,1.333);
   vec3 under=night(returned,rough*2.+.45);
   if(closeUp&&dot(returned,returned)>.01){
     under+=panels(autoWorld+.002*transmitted,returned);
   }
   vec3 surface=env+strips*2.+sky;
   float hot=pow(sat(dot(R,normalize(vec3(-.45,.74,.5)))),95.);
   vec3 wetColor=c*(.67+.17*sat(dot(enamel,-transmitted)))+
     fw*surface+.14*under*(1.-fw)+vec3(.76,.88,1.)*hot*1.8;
   c=mix(c,wetColor,water);
 }
 if(pass==2&&m!=5&&m!=8)c=.12*c+vec3(.26,.52,1.)*water*2.3;
 if(pass==2&&autoPart>=14){
   int wheel=(autoPart-14)%4;
   if(m==13||m==17||m==18)c+=vec3(1.,.75,.005)*padLoad[wheel]*energy;
   if(m==15)c+=vec3(1.,.12,.01)*discHeat[wheel]*energy;
 }
 pixel=vec4(film(c),1.);
}`

export function carLayer(gl,scene,lighting){
  let geometry,main,wire,probe

  function upload(buffer){
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,buffer,gl.STATIC_DRAW)
    for(const [i,size,start] of [[0,3,0],[1,3,3],[2,4,6]]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,size,gl.FLOAT,false,stride*4,start*4)
    }
    return vao
  }
  function prepare(){
    if(main)return
    geometry=assemble()
    main=upload(geometry.vertices)
    probe=nightMap(gl)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    const {indices,vertices}=geometry
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER,null)
  }
  function draw(gl,small,pass,u,m){
      if(u.runoffA && m){
        const t=m.shotTime,now=integrated(t)
        for(const [location,offset] of [[u.runoffA,0],[u.runoffB,.5]]){
          const start=integrated(Math.floor(t+offset)-offset)
          gl.uniform4fv(location,now.map((v,i)=>m.directed?v-start[i]:0))
        }
      }
      if(!main)prepare()
      if(u.nightProbe){
        gl.activeTexture(gl.TEXTURE5)
        gl.bindTexture(gl.TEXTURE_2D,probe)
        gl.uniform1i(u.nightProbe,5)
        gl.activeTexture(gl.TEXTURE4)
        gl.bindTexture(gl.TEXTURE_2D,m.opaqueDepth||probe)
        gl.uniform1i(u.bodyDepth,4)
        gl.activeTexture(gl.TEXTURE1)
      }
      const {vertices,indices}=geometry
      gl.enable(gl.DEPTH_TEST)
      gl.depthFunc(gl.LESS)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
      if(pass===4){
        // Barycentric edges need three distinct vertices per triangle.
        if(!wire){
          const expanded=new Float32Array(indices.length*stride)
          for(let i=0;i<indices.length;i++)
            for(let k=0;k<stride;k++)expanded[i*stride+k]=vertices[indices[i]*stride+k]
          wire=upload(expanded)
          gl.bindBuffer(gl.ARRAY_BUFFER,null)
        }
        gl.bindVertexArray(wire)
        gl.drawArrays(gl.TRIANGLES,0,indices.length)
      }else{
        gl.bindVertexArray(main)
        const size=indices.BYTES_PER_ELEMENT
        const type=size===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT
        gl.drawElements(gl.TRIANGLES,indices.length,type,0)
      }
      gl.bindVertexArray(null)
      if(u.bodyDepth){
        gl.activeTexture(gl.TEXTURE4)
        gl.bindTexture(gl.TEXTURE_2D,null)
        gl.activeTexture(gl.TEXTURE1)
      }
  }
  return {vertex:scene+carVertex,reflect:true,prepare,fragment:scene+lighting+carFragment,draw}
}
