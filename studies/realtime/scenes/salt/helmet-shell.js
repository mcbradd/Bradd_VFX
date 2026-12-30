// One datum for the shell, trim, porthole and independently drawn visor.
// The sketch is a section through the wearer, +Z facing forward, in metres.
export const centerX=.009, neckZ=.045, neckY=-.018, tilt=.27
export const rimY=.134, up=.124, down=.124, width=.160
export const baseY=-.080, topY=.379, equator=.149, rise=.042
const centreZ=.051
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const {sin,cos,PI,sqrt}=Math

// The sagittal curve is broad through the back of the head, then
// rolls in to meet a sloping neck seat. Keep its transverse sections round.
function profile(y){
  const t=Math.max(0,(y-equator)/(topY-equator))
  const arc=sqrt(Math.max(0,1-t*t))
  const jaw=smooth((equator-y)/(equator-baseY))
  const chin=smooth((.052-y)/(.052-baseY))
  // Extend the brow and lower reveal into the shield. The perimeter
  // curls back at the temples, leaving space for the side bearings.
  const peak=.021*smooth((y-.148)/.112)*smooth((topY-y)/.105)
  const crest=.011*smooth((y-.251)/.073)*smooth((topY-y)/.059)
  const lip=.009*smooth((.10-y)/.095)*smooth((y-baseY)/.071)
  return [(.201-.018*jaw)*arc,(.236-.031*chin)*arc+peak+crest+lip,(.217-.024*jaw)*arc]
}
// The seat clears the jaw, then curls down to wrap the nape.
function seat(a,z){
  return neckY-tilt*(z-neckZ)+.011*sin(a)**2-.014*smooth(-cos(a))
}
export function section(y,a){
  const [rx,front,back]=profile(y),c=cos(a)
  const z=centreZ+(c>=0?front:back)*c
  // Raise the rear in a smooth sweep. The full aperture stays above
  // the transition on the front, where it shares stations with the lens.
  const footZ=centreZ+(c>=0?.205:.193)*c
  const lift=seat(a,footZ)-baseY
  const run=.087+.139*smooth((.622-c)/.765)
  const t=Math.max(0,1-(y-baseY)/run)
  const dy=lift*t**1.42
  return [centerX+rx*sin(a),y+dy,z]
}
export function collar(a,r=.186,depth=0){
  const z=centreZ+r*(cos(a)>=0?1.12:1.055)*cos(a)
  return [centerX+r*sin(a),seat(a,z)+depth,z]
}
export const aperture=v=>width*(1+.172*v*v)
export function cut(u,v){
  const y=rimY+up*v
  const [rx,front]=profile(y)
  const x=aperture(v)*u
  return [centerX+x,y,centreZ+front*sqrt(Math.max(0,1-x*x/(rx*rx)))]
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
    ring(y,Math.asin(aperture(sin(t))*cos(t)/rx))
  }
  const a0=Math.asin((rimY+up-equator)/(topY-equator))
  for(let j=1;j<21;j++)ring(equator+(topY-equator)*sin(a0+(PI*.5-a0)*j/21))
  const tip=pos.length/3
  pos.push(centerX,topY,centreZ)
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
