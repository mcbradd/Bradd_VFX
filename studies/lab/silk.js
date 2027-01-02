import {drapePose,shadeDrape,supportLamp} from '../principles/silk.mjs?v=228152951533955'
import {T,V,world,fx,mesh,cyl,tau,mat,scene,put} from './common.js'
import {brass,steel,black,bead} from './workshop.js?v=27010101'
const {sin,cos}=Math

// Keep the weave in the original square's coordinates as the folds move.
function weave(linen){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const ctx=canvas.getContext('2d')
 ctx.fillStyle=linen?'#d0c6b9':'#eee8e5'
 ctx.fillRect(0,0,1024,1024)
 const spacing=linen?6:4
 for(let i=0;i<1024;i+=spacing){
  ctx.fillStyle=linen?'#776c5c':'#b9a9a8'
  ctx.fillRect(i,0,1,1024)
  ctx.fillRect(0,i,1024,1)
  ctx.fillStyle='#fff'
  for(let j=(i/spacing%2)*spacing;j<1024;j+=spacing*2)ctx.fillRect(i+1,j+1,spacing-1,spacing-1)
 }
 ctx.strokeStyle=linen?'#786453':'#845554'
 ctx.lineWidth=7
 ctx.strokeRect(8,8,1008,1008)
 ctx.strokeStyle='#fff6de'
 ctx.lineWidth=3
 ctx.setLineDash([7,4])
 ctx.strokeRect(12,12,1000,1000)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}

// Preserve the indexed triangle order and the Float32 accumulation points
// of r188, including the fan at the crown and the seam between columns.
function foldNormals(geo){
 const P=geo.attributes.position.array,N=geo.attributes.normal.array,I=geo.index.array
 N.fill(0)
 for(let i=0;i<I.length;i+=3){
  const a=3*I[i],b=3*I[i+1],c=3*I[i+2]
  const x=P[c]-P[b],y=P[c+1]-P[b+1],z=P[c+2]-P[b+2]
  const p=P[a]-P[b],q=P[a+1]-P[b+1],r=P[a+2]-P[b+2]
  const X=y*r-z*q,Y=z*p-x*r,Z=x*q-y*p
  N[a]+=X;N[a+1]+=Y;N[a+2]+=Z
  N[b]+=X;N[b+1]+=Y;N[b+2]+=Z
  N[c]+=X;N[c+1]+=Y;N[c+2]+=Z
 }
 for(let i=0;i<N.length;i+=3){
  const x=N[i],y=N[i+1],z=N[i+2],f=1/(Math.sqrt(x*x+y*y+z*z)||1)
  N[i]=x*f;N[i+1]=y*f;N[i+2]=z*f
 }
 geo.attributes.normal.needsUpdate=true
}

export function silk(){
 const R=.79,segments=256,rows=84,geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array((1+rows*segments)*3),3)
 const uv=new T.BufferAttribute(new Float32Array(pos.count*2),2)
 const indices=[],columns=[]
 uv.setXY(0,.5,.5)
 for(let i=0;i<segments;i++){
  const a=tau*i/segments,c=cos(a),s=sin(a)
  const radius=1.86/Math.max(Math.abs(c),Math.abs(s))
  // Before the release angle d is zero. This cap follows the orb rigidly.
  // Store unrounded offsets so moving the support never quantizes the cloth.
  const cap=new Float64Array(3*rows)
  columns.push({a,c,s,radius,cap})
  for(let j=1;j<=rows;j++){
   const p=(j-1)*segments+i+1,q=(j-1)*segments+(i+1)%segments+1
   const r=j/rows*radius/3.72
   uv.setXY(p,.5+c*r,.5+s*r)
   const theta=(radius*j/rows)/R,rho=R*sin(theta)
   const X=rho*c,Z=rho*s+0,height=R*cos(theta)
   const factor=Math.max(1,R/Math.hypot(X,Z,height))
   cap[3*j-3]=X*factor;cap[3*j-2]=height*factor;cap[3*j-1]=Z*factor
   if(j===1)indices.push(0,q,p)
   else indices.push(p-segments,q-segments,p,p,q-segments,q)
  }
 }
 geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
 geo.setAttribute('uv',uv)
 geo.setIndex(indices)
 geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(pos.count*3),3).setUsage(T.DynamicDrawUsage))
 const maps=[weave(false),weave(true)]
 const fabric=new T.MeshPhysicalMaterial({side:T.DoubleSide,sheen:1,map:maps[0],bumpMap:maps[0],anisotropy:.5})
 const uniforms={supportCenter:{value:V()},goldBounce:{value:0},threadGlint:{value:0}}
 fabric.onBeforeCompile=shader=>shadeDrape(shader,uniforms)
 const cloth=mesh(geo,fabric,0,0,0,fx)
 cloth.frustumCulled=false
 put(new T.PointLight(0xffefcd,7,5),...supportLamp,scene)
 const orb=bead(.78,brass,0,1,0,world)
 const post=cyl(.085,1,steel,0,.5,0)
 cyl(1.02,.085,black,0,.0425,0)
 cyl(1.025,.016,brass,0,.09,0)
 cyl(.99,.04,mat(0x4a3933,.92,.39),0,.115,0)
 const collar=cyl(.22,.06,brass,0,.165,0)
 const socket=cyl(.15,.08,steel,0,.225,0)
 const looks=[
  [0x650515,0xdc493a,.37,.44],
  [0x0d4569,0x549aff,.49,.42],
  [0xc7ac88,0xf5e7d2,.88,.83],
  [0x59269c,0xb87aff,.43,.38]
 ]
 return {target:V(0,1.42,0),distance:6.3,angle:.55,elev:.29,update(t,g,k){
  const [color,sheen,roughness,softness]=looks[k]
  fabric.color.setHex(color)
  fabric.sheenColor.setHex(sheen)
  fabric.roughness=roughness
  fabric.specularIntensity=k===2?.24:.48
  fabric.sheen=k===2?.27:k===1?.92:.8
  fabric.sheenRoughness=softness
  // Keep the anisotropic program compiled for all four weaves.
  fabric.anisotropy=k===2?.08:k===1?.68:.54
  fabric.anisotropyRotation=k===1?Math.PI/2:0
  fabric.map=fabric.bumpMap=maps[k===2?1:0]
  fabric.bumpScale=k===2?.015:.007
  const {phase,wind,x,y,fill,glint}=drapePose(t,g,k)
  uniforms.supportCenter.value.set(x,y,0)
  uniforms.goldBounce.value=fill
  uniforms.threadGlint.value=glint
  orb.position.set(x,y,0)
  post.position.set(x,y*.5,0)
  post.scale.y=y
  collar.position.x=socket.position.x=x
  pos.setXYZ(0,x,y+R,0)
  for(let i=0;i<segments;i++){
   const {a,radius,cap}=columns[i]
   const release=1.14+.09*sin(a*3+phase*2)+.08*cos(5*a-phase*3)
   const start=release*R
   const flutter=.5+.5*sin(phase*4-2*a)
   const flow=wind*(.11+.11*flutter)
   const wrinkle=13*a+.72*sin(3*a+phase)+.55*cos(5*a-2*phase)
   const swing=flow*(.72+.28*cos(2*a-3*phase))
   const waveSpeed=1.28*sin(phase*3-2*a)
   const spreadBase=cos(release),drop=sin(release),shoulder=R*drop,crown=R*spreadBase
   const swell=sin(4*a-phase*2),drift=.06*sin(3*a-phase*3)
   let j=1
   for(;j<=rows&&radius*j/rows<=start;j++){
    pos.setXYZ((j-1)*segments+i+1,x+cap[3*j-3],y+cap[3*j-2],cap[3*j-1])
   }
   for(;j<=rows;j++){
    const d=radius*j/rows-start
    const fall=d/(.35+d)
    const wave=wrinkle+fall*(waveSpeed+.85*d)
    const waveSine=sin(wave)
    const fold=.24*waveSine+.055*sin(2*wave+.7)+.035*cos(17*a-2*phase-2*d)
    const spread=spreadBase+.065*d+fold*fall
    const rho=shoulder+d*(spread+.09*fall*swell)
    const angle=a+fall*(drift+.025*waveSine)
    const shift=d*fall*(swing+.09*sin(phase*3-d))
    const X=rho*cos(angle)+shift
    const Z=rho*sin(angle)+d*fall*.075*cos(phase*2-d)
    const lift=.085+.10*flutter+.17*fold+shift*.30
    const ripple=.067*sin(phase*5-6*a-2*d)+.04*sin(3*a-4*phase-3*d)
    const height=crown-d*drop+d*fall*(lift+ripple)
    const outside=X*X+Z*Z+height*height>R*R+1e-10?1:Math.max(1,R/Math.hypot(X,Z,height))
    pos.setXYZ((j-1)*segments+i+1,x+X*outside,y+height*outside,Z*outside)
   }
  }
  pos.needsUpdate=true
  foldNormals(geo)
 }}
}
