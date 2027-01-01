import {noiseGLSL} from './rally/desert.js?v=6'

// The cut of the jacket is shared by the canvas, webbing, stitching and
// hardware. Coordinates are in the same metres as the neck seal.
export const cx=.009, cz=.045
const {sin,cos,PI,sqrt,abs}=Math

// Retain indexed surfaces, grouping the small fittings by finish. The
// fluttering ends get their own small buffer, separate from the static suit.
export function tailor(stage,bust){
  const {T}=stage
  const vec=p=>new T.Vector3(...p)
  const bins=new Map()
  const material=(name,roughness,metalness=0)=>{
    const mat=new T.MeshStandardMaterial({roughness,metalness,vertexColors:true,side:T.DoubleSide})
    mat.name=name
    return mat
  }
  const fabric=material('Pilot pressure suit',.92)
  const silk=new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,roughness:.65,
    sheen:.68,sheenRoughness:.54,sheenColor:0x9c4133})
  silk.name='Scarf tail'
  const alloy=material('Brushed harness fittings',.34,.92)
  const rubber=material('Pack and pressure circuit',.66,0)
  // The twill follows the local threads. Fade subpixel yarn away on the
  // far shoulder and at grazing angles to avoid crawling on playback.
  const weather=woven=>s=>{
    s.vertexShader='varying vec3 clothP; varying mat3 clothBasis;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n clothP=position; clothBasis=mat3(modelViewMatrix);')
    s.fragmentShader=noiseGLSL+'varying vec3 clothP; varying mat3 clothBasis;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=vec2(clothP.x+.73*clothP.z,clothP.y-.68*clothP.z);
      vec2 crossGrain=vec2(clothP.x-.62*clothP.z,clothP.y+.51*clothP.z);
      float grunge=.52*noise2(p*38.)+.29*noise2(crossGrain*73.)+.19*noise2(p*135.)-.5;
      float grain=noise2(p*640.)-.5;
      ${woven?`
        vec2 w=p*vec2(1750.,1970.);
        float fade=1.-smoothstep(.52,2.15,max(fwidth(w.x),fwidth(w.y)));
        float fiber=sin(w.x+w.y+grunge)*sin(w.y-w.x);
        float crease=sin(112.*p.y+9.*grunge)*sin(173.*p.x+sin(73.*p.y));
        diffuseColor.rgb*=.87+.47*grunge+.19*grain+.058*crease+.135*fiber*fade;
      `:`
        float dust=smoothstep(.15,.45,grunge+.37*grain);
        diffuseColor.rgb=mix(diffuseColor.rgb*(.97+.13*grain+.32*grunge),vec3(.39,.25,.15),.18*dust);
      `}
    `).replace('#include <opaque_fragment>',`
      // Two occluders approximate the shell and neck roll. Trace the
      // moving key in suit space so the soft shadow stays under the pilot.
      vec3 collarP=clothP-vec3(.009,-.061,.06);
      float dist=length(vec3(collarP.x,collarP.y*1.55,collarP.z));
      float contact=1.-smoothstep(.165,.278,dist);
      outgoingLight*=1.-.46*contact;
      #if NUM_DIR_LIGHTS > 0
        vec3 key=normalize(directionalLights[0].direction*clothBasis);
        vec3 ray=clothP-vec3(.009,.142,.074);
        vec3 hit=ray-key*min(0.,dot(key,ray));
        float shell=1.-smoothstep(.193,.231,length(hit*vec3(1.,.94,.93)));
        vec3 lip=collarP-key*min(0.,dot(key,collarP));
        float neck=1.-smoothstep(.144,.179,length(lip));
        outgoingLight*=1.-max(shell,neck)*.51;
      #endif
      #include <opaque_fragment>
    `)
  }
  fabric.onBeforeCompile=silk.onBeforeCompile=weather(true)
  alloy.onBeforeCompile=rubber.onBeforeCompile=weather(false)
  // Shader source closes over 'woven', which Three cannot infer.
  for(const mat of [fabric,silk,alloy,rubber]){
    mat.customProgramCacheKey=()=>mat===fabric||mat===silk?'suit-cloth':'suit-equipment'
  }
  function append(mat,color,geo,shade){
    if(!bins.has(mat))bins.set(mat,{p:[],n:[],c:[],idx:[]})
    const {p,n,c,idx}=bins.get(mat),base=p.length/3
    const {position,normal}=geo.attributes
    const tint=new T.Color(color)
    for(let i=0;i<position.count;i++){
      const k=shade?.[i]??1
      p.push(position.getX(i),position.getY(i),position.getZ(i))
      n.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      c.push(tint.r*k,tint.g*k,tint.b*k)
    }
    for(const j of geo.index.array)idx.push(base+j)
    geo.dispose()
  }
  function grid(mat,color,n,m,fn,closed=false){
    const p=[],idx=[],shade=[]
    const stride=closed?n:n+1
    for(let j=0;j<=m;j++)for(let i=0;i<stride;i++){
      const [x,y,z,k=1]=fn(i/n,j/m,i,j)
      p.push(x,y,z)
      shade.push(k)
      if(j&&i<n){
        const a=(j-1)*stride+i,b=a-i+(i+1)%stride
        idx.push(a,b,a+stride,b,b+stride,a+stride)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setIndex(idx)
    g.computeVertexNormals()
    append(mat,color,g,shade)
  }
  function cord(mat,color,fn,r,steps=30,loop=false,segments=4){
    const path=new T.CatmullRomCurve3(Array.from({length:steps+(loop?0:1)},(_,i)=>vec(fn(i/steps))),loop)
    append(mat,color,new T.TubeGeometry(path,steps,r,segments,loop))
  }
  function rod(mat,color,a,b,r,r2=r,n=16){
    const v=vec(b).sub(vec(a))
    const g=new T.CylinderGeometry(r2,r,v.length(),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()))
    g.translate(...vec(a).lerp(vec(b),.5).toArray())
    append(mat,color,g)
  }
  function finish(){
    let loose
    for(const [mat,{p,n,c,idx}] of bins){
      const g=new T.BufferGeometry()
      for(const [name,data] of [['position',p],['normal',n],['color',c]])
        g.setAttribute(name,new T.Float32BufferAttribute(data,3))
      g.setIndex(idx)
      const piece=new T.Mesh(g,mat)
      piece.name=mat.name
      stage.register(piece,mat)
      bust.add(piece)
      if(mat===silk)loose=g
    }
    bins.clear()
    return loose
  }
  return {T,vec,grid,cord,rod,finish,fabric,silk,alloy,rubber}
}

export function jacket(w){
  const {T,grid,cord,fabric,rubber}=w
  // Each section goes up the spine, over the shoulder, down the chest
  // and back under the waist. Width and depth taper at the belt.
  const profile=[
    [-.94,-.165,.227],[-.51,-.182,.244],[-.32,-.19,.263],
    [-.218,-.175,.274],[-.151,-.143,.291],[-.11,-.088,.298],
    [-.092,0,.304],[-.117,.091,.301],[-.168,.154,.288],
    [-.239,.186,.275],[-.33,.2,.263],[-.51,.194,.246],
    [-.94,.17,.227],[-.955,0,.227]
  ]
  const cut=new T.CatmullRomCurve3(profile.map(w.vec),true,'catmullrom',.46)
  const strapX=t=>.206-.068*T.MathUtils.smoothstep(abs(t-6),.45,5.1)
  function surface(x,t,lift=0){
    const {x:y,y:d,z:width}=cut.getPoint(t/profile.length)
    const u=x/width
    const flap=sqrt(Math.max(0,1-u*u))
    const taut=T.MathUtils.smoothstep(abs(t-6),1,4)
    const fold=(.003*sin(82*x+3*t)+.0021*cos(101*x-2.7*t)+.003*sin(36*x+7*t))*flap
    const arch=Math.max(0,1-abs(t-6)/3)
    return [cx+x,y-.036*arch-.016*Math.max(0,1-abs(t-6)/4)-.051*u*u*(1-.95*taut)+(lift+fold)*arch,
      cz+d*flap+Math.sign(d)*(lift+fold)*(1-arch)]
  }
  const canvas=0xb09270,welt=0x735943
  grid(fabric,canvas,64,56,(u,v)=>{
    const t=v*profile.length,x=(u*2-1)*cut.getPoint(v).z
    const p=surface(x,t)
    const strap=T.MathUtils.smoothstep(abs(abs(x)-strapX(t)),.029,.055)
    const neck=T.MathUtils.smoothstep(Math.hypot(x,p[2]-cz),.15,.207)
    return [...p,(.33+.67*strap)*(.25+.75*neck)]
  })
  for(const side of [-1,1]){
    // Soft shoulder caps roll under the saddle and compress at the arm seam.
    const layers=[[0,-.133],[.042,-.139],[.085,-.17],[.109,-.214],[.12,-.26],
      [.119,-.292],[.118,-.303],[.112,-.31],[.119,-.321],[.118,-.36],
      [.106,-.45],[.107,-.53],[.102,-.588],[.109,-.621],[.096,-.68],
      [.096,-.83],[.088,-.97],[.081,-1.02],[0,-1.03]]
    const cap=new T.CatmullRomCurve3(layers.map(([r,y])=>new T.Vector3(r,y,0)),false,'catmullrom')
    function sleeve(u,v,lift=0){
      const a=u*2*PI,{x:r,y}=cap.getPoint(v)
      const roll=.0034*sin(10*a+v*5)+.0021*cos(6*a-v*9)+.0026*cos(13*a+v*12)
      const radius=r*(1+roll*10)+lift
      const dx=radius*sin(a),dz=radius*cos(a)
      return [cx+side*(.302+.018*sin(4*v)+dx),y-.21*dx-.06*dz+.008*r*sin(5*a+v*11),
        cz+dz*1.16+.026*v]
    }
    grid(fabric,canvas,48,36,(u,v)=>{
      const a=2*PI*u
      return [...sleeve(u,v),(.71+.29*sin(a))*(.92+.08*cos(12*a-6*v))*(.64+.36*T.MathUtils.smoothstep(abs(18*v-7),0,1))]
    },true)
    for(const row of [6,8])cord(fabric,welt,u=>sleeve(u,row/18,.0012),.002,72,true)
    const stripe=(u,v)=>sleeve(u,(8.4+.93*v)/18,.002)
    grid(fabric,0x813725,48,4,stripe,true)
    for(const v of [0,1])cord(fabric,0xcaab79,u=>sleeve(u,(8.4+.93*v)/18,.0028),.0017,72,true)
  }
  // Front closure runs beneath the knot and terminates inside the belt.
  grid(rubber,0x42332a,4,24,(u,v)=>surface((u-.5)*.031,8.35+3.22*v,.004))
  for(const x of [-.01,0,.01])cord(fabric,x===0?0xb19569:welt,v=>surface(x,8.35+3.22*v,.004),x===0?.003:.002)
  grid(rubber,0x282629,64,4,(u,v,i,j)=>{
    const a=2*PI*u
    const edge=j===0||j===4
    return [cx+(edge ? .208 : .26)*sin(a),-.716-.093*v,cz+(edge ? .153 : .205)*cos(a)]
  },true)
  return {surface,strapX}
}
