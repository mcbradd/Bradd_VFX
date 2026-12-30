// Rosso LOD0, metres, +Z forward. See tools/pack-rosso.py.
const {min,max,abs}=Math, stride=10
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)}
let geometry, pending, rainHits
// Rebuild with tools/compress_rosso.py after packing the original mesh.
const meshDigest='a5a27f52d4d6fbce8c7876d872324479d926eb8600c8a25e5347476e269e4819'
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
  return verifyMesh(await readMesh('./rosso.mesh?v=1',false))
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

import {redlineDynamics} from './redline-motion.js?v=14'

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
const carFragment=`
in vec3 autoWorld,autoNormal,autoRaw,autoEdge;
in vec2 autoMask;
flat in int autoFinish,autoPart;
out vec4 pixel;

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
vec3 rainCoat(vec3 p,vec3 N,bool glass,out float water){
 vec3 normal=N*carBasis();
 float footprint=min(.05,length(fwidth(p)));
 vec3 a=runner(p,normal,runoffA,fract(time),footprint);
 vec3 b=runner(p+vec3(.053,.017,.081),normal,runoffB,fract(time+.5),footprint);
 vec3 drops=a+b;
 // Small pinned beads share the same material coordinates at every angle.
 vec3 grid=p*79.+.26*sin(p.yzx*132.+p.zxy*93.);
 vec3 q=fract(grid)-.5;
 float seed=9000000.+dot(floor(grid),vec3(1.,211.,35027.));
 q+=.57*(vec3(hash(seed),hash(seed+19.),hash(seed+87.))-.5);
 float variance=.038+.09*sq(footprint*79.);
 float bead=.038/variance*exp(-dot(q,q)/variance);
 float wet=amount*(glass?1.2:1.)*(.4+.6*smoothstep(-.28,.36,N.y));
 water=wet*(.77*bead+1.18*drops.x+.69*drops.y);
 vec3 perturb=carBasis()*(q*bead*.98+vec3(0.,drops.z*.48,0.));
 return normalize(N+wet*(perturb-N*dot(perturb,N)));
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
 if(m==1||glass)N=rainCoat(autoRaw,N,glass,water);
 vec3 R=reflect(-V,N);
 vec3 env=panels(autoWorld,R);
 float rim=pow(1.-sat(dot(N,V)),4.);
 float up=sat(N.y*.5+.5);
 float fill=.15+.85*smoothstep(.02,.55,autoWorld.y);
 // Long strips in the ceiling and cool sky between the elevated roads.
 float bandLight=exp(-sq((R.y-.36)*17.))+.52*exp(-sq((R.y-.73)*28.));
 float cyan=smoothstep(-.3,.86,R.x)*smoothstep(-.12,.54,R.y);
 vec3 sky=vec3(.17,.52,.83)*cyan;
 vec3 strips=vec3(1.,.83,.73)*bandLight*(.14+.86*sq(R.z));
 vec3 c;
 if(m==1){
   float diffuse=.018+.18*key+.037*up+.105*smoothstep(.66,.70,up);
   c=vec3(.92,.005,.009)*diffuse+vec3(.36,.002,.007)*rim;
   c+=(.062+.31*rim)*env+(.12+.48*rim)*sky+(.28+.5*rim)*strips;
 }else if(glass){
   c=vec3(.003,.006,.012)+(.041+.21*rim)*env+(.12+.33*rim)*sky+.14*strips;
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
   if(m==13){base=vec3(.97,.105,.012);gloss=.083;}
   c=base*(.19+.55*key+.15*up)+gloss*(env+strips+sky+rim*vec3(.24,.27,.34));
 }
 if(m==1||glass){
   float filmNoise=n(autoRaw*vec3(7.,21.,9.))-.5;
   c*=1.+.16*filmNoise;
   // Cool wet pavement return on the lower flanks.
   c+=vec3(.013,.017,.024)*(1.-up)*ao;
 }
 c*=fill;
 c+=vec3(.51,.84,1.)*water*(.102+.34*water+.12*bandLight);
 if(pass==2&&m!=5&&m!=8)c=.12*c+vec3(.26,.52,1.)*water*2.3;
 pixel=vec4(film(c),1.);
}`

export function carLayer(gl,scene,lighting){
  let geometry,main,wire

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
  }
  return {vertex:scene+carVertex,reflect:true,prepare,fragment:scene+lighting+carFragment,draw}
}
