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

vec3 canopyRun(vec2 flow){
 float lane=flow.x*36.;
 float id=floor(lane);
 float s=hash(id*11.+49.);
 float t=time*(.124+.37*amount)*(.42+.88*s)+hash(id+23.)*4.;
 float y=fract(flow.y*3.7+t);
 float x=fract(lane)-.5+.28*(hash(id*13.+5.)-.5);
 x+=.094*sin(flow.y*43.+s*16.)+.11*sin(flow.y*17.-s*19.);
 float d=(y-.13)*7.4;
 float edge=exp(-sq(x*6.1)-sq(d*3.9));
 float trail=exp(-sq(x*16.))*smoothstep(.12,.16,y)*(1.-smoothstep(.18,.76,y));
 float gain=amount*smoothstep(.14,.52,s);
 return vec3(x,d,1.)*((edge+.52*trail)*gain);
}
vec3 rainCoat(vec3 p,vec3 N,bool glass,out float water){
 vec2 flow=glass?vec2(p.x,p.y-.14*p.z):vec2(p.x+.42*p.z,p.y-.73*p.z);
 float run=time*(.027+.16*amount);
 vec2 cell=flow*vec2(119.,93.);
 cell+=1.28*vec2(n(p*11.),n(p*16.+.5));
 vec2 seed=floor(cell);
 vec2 q=fract(cell)-.5;
 float grain=n(vec3(seed+.5,11.5));
 q+=.68*(vec2(grain,n(vec3(seed+.5,22.5)))-.5);
 float bead=exp(-dot(q,q)*14.)*smoothstep(.49,.9,grain)*(.21+1.35*n(p*19.));

 // A pinned bead grows while the surrounding film drains. Release it
 // downhill, then leave a short wake. Integrate both footprint axes so
 // subpixel beads lose contrast smoothly at the distant end of a shot.
 vec2 patchUV=flow*vec2(44.,36.);
 vec2 extent=min(vec2(1.5),abs(dFdx(patchUV))+abs(dFdy(patchUV)));
 vec2 lane=floor(patchUV);
 vec2 dt=fract(patchUV)-.5;
 float phase=hash(dot(lane,vec2(11.791,109.435)));
 float size=hash(dot(lane,vec2(97.703,17.353)));
 float age=fract(time*(.128+.174*size)*(.35+amount)+phase);
 float roll=smoothstep(.411,.963,age);
 dt+=vec2(.35*(phase-.5),.428*roll-.207);
 float radius=.058+.066*size+.019*roll;
 vec2 variance=sq(radius)+.121*extent*extent;
 float area=radius*radius*inversesqrt(variance.x*variance.y);
 float shape=exp(-dot(dt/variance,dt));
 float cycle=smoothstep(.012,.219,age)*(1.-smoothstep(.731,.976,age));
 float cap=cycle*area*shape*(.71+.54*size);
 vec2 streak=dt-vec2(0.,.127*roll);
 float wake=cap+.24*cycle*area*roll*exp(-dot(streak/variance,streak*vec2(1.73,.51)));
 float line=sin(flow.x*223.+1.7*n(vec3(flow*vec2(31.,7.),run)));
 float trail=exp(-sq(line*8.))*n(vec3(flow.x*112.,flow.y*10.+run*9.,4.));
 float seal=glass?1.-smoothstep(.017,.082,abs(p.y-.708)):.0;
 water=amount*(bead+.38*trail*(glass?1.:.28)+.085*seal);

 vec3 perturb=carBasis()*vec3(q.x,q.y,-q.y*.57);
 vec3 slope=carBasis()*vec3(dt.x,dt.y,-dt.y*.73);
 float flowMask=amount*(glass?.59:1.)*.91;
 N+=slope*cap*flowMask*1.07;
 water+=wake*flowMask*1.07;

 if(glass&&directed==0){
   vec3 drop=canopyRun(flow);
   water+=drop.z;
   N+=carBasis()*vec3(drop.x,drop.y,-drop.y*.14)*.75;
 }
 return normalize(N+perturb*water*.064);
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
 c*=fill;
 c+=vec3(.51,.84,1.)*water*(.043+.21*water);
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
  function draw(gl,small,pass){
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
