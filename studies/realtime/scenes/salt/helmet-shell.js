// One datum for the shell, trim, porthole and independently drawn visor.
// The sketch is a section through the wearer, +Z facing forward, in metres.
export const centerX=.009, neckZ=.045, neckY=-.037, tilt=.228
export const rimY=.139, up=.139, down=.139, width=.154
export const baseY=-.079, topY=.361, equator=.149, rise=.054
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const {sin,cos,PI,sqrt}=Math

// The dome is an ellipsoid, tangent to the barrel at the ear bearings.
// The jaw narrows to a circular seat without pinching the occipital curve.
function profile(y){
  const t=Math.max(0,(y-equator)/(topY-equator))
  const arc=sqrt(Math.max(0,1-t*t)),jaw=smooth((equator-y)/(equator-baseY))
  const lip=smooth((-.016-y)/(-.016-baseY))
  return [(.198-.012*jaw)*arc,(.218+.005*jaw-.022*lip)*arc,(.193-.007*jaw)*arc]
}
export function section(y,a){
  const [rx,front,back]=profile(y),c=cos(a)
  const z=.068+(c>=0?front:back)*c
  const shoulder=smooth((.54-c)/1.07)
  const transition=smooth((y-baseY)/(.069+shoulder*.116))
  const dy=(neckY-tilt*(z-neckZ)-baseY)*(1-transition)
  return [centerX+rx*sin(a),y+dy,z]
}
export function collar(a,r=.186,depth=0){
  const z=.068+(r+.015*Math.max(0,cos(a)))*cos(a)
  return [centerX+r*sin(a),neckY-tilt*(z-neckZ)+depth,z]
}
export function cut(u,v){
  const y=rimY+up*v
  const [rx,front]=profile(y)
  const x=width*u
  return [centerX+x,y,.068+front*sqrt(Math.max(0,1-x*x/(rx*rx)))]
}
export function point(t){return cut(cos(t),sin(t))}
export function visorDepth(u,v){
  return cut(u,v)[2]+rise*sqrt(Math.max(0,1-u*u-v*v))
}
function surface(T,pos,idx){
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  mesh.setIndex(idx)
  mesh.computeVertexNormals()
  return mesh
}
export function skin(T){
  const pos=[],idx=[],span=120
  function ring(y,a=0){
    const first=pos.length/3
    for(let i=0;i<=span;i++){
      const th=a+(2*PI-2*a)*i/span
      pos.push(...section(y,th))
      if(!first||!i)continue
      const c=first+i-1,b=c-span
      idx.push(b-1,b,c,b,c+1,c)
    }
  }
  for(let i=0;i<9;i++)ring(baseY+(rimY-down-baseY)*i/9)
  // Match the seal stations exactly on both edges of the opening.
  for(let j=0;j<=64;j++){
    const t=(j/64-.5)*PI
    const y=rimY+up*sin(t)
    const [rx]=profile(y)
    ring(y,Math.asin(width*cos(t)/rx))
  }
  const a0=Math.asin((rimY+up-equator)/(topY-equator))
  for(let j=1;j<21;j++)ring(equator+(topY-equator)*sin(a0+(PI*.5-a0)*j/21))
  const tip=pos.length/3
  pos.push(centerX,topY,.068)
  for(let i=0;i<span;i++)idx.push(tip-span-1+i,tip-span+i,tip)
  const mesh=surface(T,pos,idx)
  const n=mesh.attributes.normal
  // Smooth across the closed meridian only. Leave two distinct lip normals.
  for(let i=0;i<tip;i+=span+1){
    const b=i+span
    if(Math.abs(pos[3*i]-pos[3*b])>1e-6)continue
    const v=new T.Vector3().fromBufferAttribute(n,i)
    v.add(new T.Vector3().fromBufferAttribute(n,b)).normalize()
    n.setXYZ(i,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z)
  }
  return mesh
}
export function bubble(T){
  const rows=34,cols=128
  const pos=[centerX,rimY,visorDepth(0,0)],idx=[]
  for(let j=1;j<=rows;j++){
    const r=sin(j/rows*PI*.5)
    for(let i=0;i<cols;i++){
      const a=i*PI*2/cols,u=cos(a)*r,v=sin(a)*r
      const [x,y]=cut(u,v)
      pos.push(x,y,visorDepth(u,v))
      const b=1+(j-1)*cols+i,c=1+(j-1)*cols+(i+1)%cols
      if(j===1)idx.push(0,b,c)
      else idx.push(b-cols,b,c,b-cols,c,c-cols)
    }
  }
  return surface(T,pos,idx)
}
