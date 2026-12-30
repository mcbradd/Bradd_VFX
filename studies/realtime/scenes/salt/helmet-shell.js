// Portrait scan rest coordinates in metres. Positive Z is forward.
export const centerX=.009
export const neckZ=.045
export const neckY=-.054
export const tilt=.19
export const rimY=.133
export const up=.136
export const down=.153
export const width=.169
export const cut=(u,v)=>{
  const lower=Math.max(0,-v)
  return [centerX+width*u,rimY+(v<0?down:up)*v,.268-.074*u*u+.011*v+.016*lower*lower]
}
export function point(angle){
  return cut(Math.cos(angle),Math.sin(angle))
}
export function collar(a,r=.180,depth=0){
  const z=neckZ+r*Math.cos(a)
  return [centerX+r*Math.sin(a),neckY-tilt*(z-neckZ)+depth,z]
}

// The cross sections run from the joining plane to the crown, with a
// deeper front skirt and a slight taper behind the service plates.
const profile=[
  [-.054,.188,.208,.045],[-.037,.194,.210,.046],[-.015,.200,.215,.050],
  [.016,.207,.220,.055],[.048,.212,.221,.058],[.086,.217,.219,.063],
  [.120,.220,.216,.066],[.146,.221,.213,.067],[.170,.220,.212,.068],
  [.207,.214,.207,.069],[.238,.204,.199,.071],[.268,.187,.184,.074],
  [.295,.166,.164,.078],[.321,.141,.142,.081],[.344,.114,.118,.085],
  [.362,.086,.092,.088],[.380,.047,.050,.090],[.386,.013,.013,.091]
]
function shape(y){
  let i=0
  while(i<profile.length-2&&profile[i+1][0]<y)i++
  const a=profile[i],b=profile[i+1],q=(y-a[0])/(b[0]-a[0])
  return [1,2,3].map(k=>{
    const p=profile[Math.max(i-1,0)],r=profile[Math.min(i+2,profile.length-1)]
    const m0=(b[k]-p[k])/(b[0]-p[0])*(b[0]-a[0])
    const m1=(r[k]-a[k])/(r[0]-a[0])*(b[0]-a[0])
    return a[k]*(1-3*q*q+2*q*q*q)+b[k]*(3*q*q-2*q*q*q)+m0*q*(1-q)*(1-q)+m1*q*q*(q-1)
  })
}
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
export function section(y,angle,edge=null){
  const [rx,rz,cz]=shape(y)
  const x=centerX+rx*Math.sin(angle)
  const z=cz+rz*Math.cos(angle)
  const h=smooth((.084-y)/.138)
  const vertical=y-tilt*(z-neckZ)*h
  if(!edge)return [x,vertical,z]
  const [a,open]=edge
  const distance=Math.min(angle-a,Math.PI*2-a-angle)
  const fade=1-smooth(distance/.56)
  const original=cz+rz*Math.cos(a)
  return [x,vertical+(open[1]-vertical)*fade,z+(open[2]-original)*fade]
}

export function skin(T){
  const rows=[]
  // The opening uses angular stations. This puts the trim, gasket and cut
  // on exactly the same ellipse, and leaves the top and bottom closed.
  const span=128
  function ring(y,a=0,open=null){
    const row=[]
    for(let i=0;i<=span;i++){
      const angle=a+(Math.PI*2-2*a)*i/span
      row.push(section(y,angle,open?[a,open]:null))
    }
    rows.push(row)
  }
  for(let i=0;i<7;i++)ring(-.054+i*.034/7)
  for(let j=0;j<=72;j++){
    const t=(j/72-.5)*Math.PI
    const base=cut(Math.cos(t),Math.sin(t))
    const [rx]=shape(base[1])
    const edge=Math.asin(Math.min(.999,(base[0]-centerX)/rx))
    ring(base[1],edge,base)
  }
  for(let j=1;j<=33;j++){
    const t=j/33
    ring(rimY+up+(.386-rimY-up)*Math.sin(t*Math.PI*.5))
  }
  const pos=[],idx=[]
  for(let j=0;j<rows.length;j++){
    const row=rows[j]
    const begin=pos.length/3
    for(const p of row)pos.push(...p)
    if(!j)continue
    for(let i=0;i<span;i++){
      const a=begin-span-1+i,b=a+1,c=begin+i,d=c+1
      idx.push(a,b,c,b,d,c)
    }
  }
  const crown=pos.length/3
  pos.push(centerX,.387,.091)
  for(let i=0;i<span;i++)idx.push(crown-span-1+i,crown-span+i,crown)
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  mesh.setIndex(idx)
  mesh.computeVertexNormals()
  const normal=mesh.getAttribute('normal')
  for(let j=0;j<rows.length;j++){
    const first=j*(span+1),last=first+span
    const a=new T.Vector3().fromBufferAttribute(normal,first)
    const b=new T.Vector3().fromBufferAttribute(normal,last)
    if(rows[j][0][0]===rows[j][span][0]||Math.abs(rows[j][0][0]-rows[j][span][0])<.00001){
      a.add(b).normalize()
      normal.setXYZ(first,a.x,a.y,a.z)
      normal.setXYZ(last,a.x,a.y,a.z)
    }
  }
  return mesh
}

// A thin clear sheet, convex toward the viewer, shares all aperture stations.
export function bubble(T){
  const rows=54,columns=144
  const pos=[centerX,rimY,.357],idx=[]
  for(let j=1;j<=rows;j++){
    const theta=j/rows*Math.PI*.5
    const r=Math.sin(theta)
    for(let i=0;i<columns;i++){
      const a=i*Math.PI*2/columns,u=r*Math.cos(a),v=r*Math.sin(a)
      const p=cut(u,v)
      p[2]+=.089*Math.cos(theta)
      pos.push(...p)
      let b=1+(j-1)*columns+i,c=1+(j-1)*columns+(i+1)%columns
      if(j===1)idx.push(0,b,c)
      else idx.push(b-columns,b,c,b-columns,c,c-columns)
    }
  }
  const mesh=new T.BufferGeometry()
  mesh.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  mesh.setIndex(idx)
  mesh.computeVertexNormals()
  return mesh
}
