// The scan is in metres. Measure the expression in millimetres relative
// to the facial midline and keep the two ocular sockets fixed.
export function expression(T,geometry){
  const {position,normal}=geometry.attributes
  const rest=position.array.slice(),base=normal.array.slice()
  const smooth=T.MathUtils.smoothstep
  const bell=(x,y,w,h)=>Math.exp(-((x/w)**2+(y/h)**2))
  const active=[]
  const moving=new Uint8Array(position.count)
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)*1000-10,y=position.getY(i)*1000,z=position.getZ(i)*1000
    const side=Math.sign(x),u=Math.abs(x)
    if(z<135||u>108||y<0||y>202)continue
    const face=smooth(z,135,209)*(1-smooth(u,83,108))
    const below=1-smooth(y,116,130)
    const lip=bell(u-44,y-54,32,30)*smooth(z,174,207)*below
    const pull=lip*smooth(u,1,43)
    const cheek=bell(u-57,y-96,30,26)*below
    const dimple=bell(u-45,y-56,8,8)
    const arch=bell(u-48,y-168,29,18)*smooth(y,155,164)*(1-smooth(y,183,202))
    const jaw=(1-smooth(y,39,65))*smooth(y,0,12)
    const breath=bell(u,y-59,19,12)*(1-smooth(y,60,65))
    if(face*(lip+cheek+arch+jaw+breath)<.001)continue
    moving[i]=1
    active.push({i,side,dx:face*side*(6.2*pull+1.6*cheek),
      dy:face*(10.6*pull+.34*lip+5.5*cheek-.8*bell(u,y-53,17,10)),
      dz:face*(3.6*cheek-3.8*pull-1.25*dimple),
      brow:face*arch*(2.6+.7*side),jaw:face*jaw,breath:face*breath})
  }
  // Accumulate only the change in area-weighted normals on the affected
  // triangles. This preserves the baked shading outside the moving patch.
  const index=geometry.index.array,triangles=[],touched=new Set()
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2]
    if(!moving[a]&&!moving[b]&&!moving[c])continue
    triangles.push(a*3,b*3,c*3)
    touched.add(a);touched.add(b);touched.add(c)
  }
  const faces=new Uint32Array(triangles),vertices=Uint32Array.from(touched)
  const sums=new Float32Array(rest.length)
  function collect(points){
    sums.fill(0)
    for(let j=0;j<faces.length;j+=3){
      const a=faces[j],b=faces[j+1],c=faces[j+2]
      const ux=points[b]-points[a],uy=points[b+1]-points[a+1],uz=points[b+2]-points[a+2]
      const vx=points[c]-points[a],vy=points[c+1]-points[a+1],vz=points[c+2]-points[a+2]
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
      for(let k=j;k<j+3;k++){
        const i=faces[k]
        sums[i]+=x;sums[i+1]+=y;sums[i+2]+=z
      }
    }
  }
  collect(rest)
  const reference=sums.slice()
  const invArea=new Float32Array(vertices.length)
  for(let k=0;k<vertices.length;k++){
    const j=3*vertices[k]
    invArea[k]=1/Math.max(Math.hypot(reference[j],reference[j+1],reference[j+2]),1e-9)
  }
  let last
  return frame=>{
    if(frame===last)return
    last=frame
    const blink=Math.exp(-(((frame-124)/6)**2))
    const lift=.37+.63*smooth(frame,73,101)-.34*smooth(frame,104,121)+.10*blink-.115*smooth(frame,126,137)
    const inhale=.5+.5*Math.sin((frame-71)*.17)
    const brow=.24+.76*smooth(frame,70,91)-.53*smooth(frame,92,113)-.28*blink
    for(const v of active){
      const j=v.i*3
      const smile=lift*(1+.09*v.side)
      position.setXYZ(v.i,rest[j]+.001*v.dx*smile,
        rest[j+1]+.001*(v.dy*smile+v.brow*brow-inhale*(.76*v.jaw+.61*v.breath)),
        rest[j+2]+.001*(v.dz*smile-inhale*.41*v.jaw))
    }
    collect(position.array)
    for(let k=0;k<vertices.length;k++){
      const i=vertices[k],j=i*3,s=invArea[k]
      const x=base[j]+(sums[j]-reference[j])*s
      const y=base[j+1]+(sums[j+1]-reference[j+1])*s
      const z=base[j+2]+(sums[j+2]-reference[j+2])*s
      const n=1/Math.sqrt(x*x+y*y+z*z+1e-20)
      normal.setXYZ(i,x*n,y*n,z*n)
    }
    position.needsUpdate=true
    normal.needsUpdate=true
  }
}
