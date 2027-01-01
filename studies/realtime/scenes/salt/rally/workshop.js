/* Solid geometry builder. Collects disconnected fittings into one draw per finish. */
export function workshop(T, parent) {
  const bins = new Map()
  const v = p => new T.Vector3(...p)
  function append(g, material, matrix) {
    if(matrix) g.applyMatrix4(matrix)
    // All workshop primitives supply tightly packed Float32 xyz triples.
    // Keep the author's splits and winding. Do not weld across fittings.
    const {position,normal}=g.attributes
    const index=g.index?.array
    const dst=bins.get(material)||{parts:[],vertices:0,corners:0}
    bins.set(material,dst)
    dst.parts.push({position:position.array,normal:normal.array,index})
    dst.vertices+=position.count
    dst.corners+=index?.length??position.count
    g.dispose()
  }
  function face(points, material, indices) {
    if(!indices) indices=Array.from({length:points.length-2},(_,i)=>[0,i+1,i+2]).flat()
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(indices.flatMap(i=>points[i]),3))
    g.computeVertexNormals()
    append(g,material)
  }
  function rod(a,b,r,m,segments=12,r2=r) {
    const dir=v(b).sub(v(a))
    if(dir.lengthSq()<1e-10)return
    const mat=new T.Matrix4().compose(v(a).lerp(v(b),.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize()),new T.Vector3(1,1,1))
    append(new T.CylinderGeometry(r2,r,dir.length(),segments),m,mat)
  }
  function lathe(profile,m,count=72) {
    const g=new T.LatheGeometry(profile.map(([x,r])=>new T.Vector2(r,x)),count)
    g.rotateZ(-Math.PI/2)
    append(g,m)
  }
  // Rows share their vertices. Adjacent strips deliberately split only at a
  // formed crease or a material boundary. No coincident backing faces.
  function skin(rows, material, reverse=false) {
    const cols=rows[0].length
    const indices=[]
    for(let j=1;j<rows.length;j++){
      for(let i=1;i<cols;i++){
        const a=(j-1)*cols+i-1, b=a+1, c=a+cols, d=c+1
        indices.push(...(reverse?[a,c,b,b,c,d]:[a,b,c,b,d,c]))
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
    g.setIndex(indices)
    g.computeVertexNormals()
    append(g,material)
  }

  // A rounded fastener or housing is the Minkowski sum of a box and a sphere.
  // The middle of each face stays flat and the edge normals remain continuous.
  function housing(center, size, radius, material, angles=[0,0,0]) {
    const half=size.map(s=>s*.5)
    const r=Math.min(radius,...half)
    const inner=half.map(s=>s-r)
    const steps=r<.016?2:3
    const samples=half.map((s,k)=>{
      const h=inner[k], values=[]
      for(let i=0;i<=steps;i++)values.push(-s+i*r/steps)
      if(h>0)for(let i=0;i<=steps;i++)values.push(h+i*r/steps)
      else for(let i=1;i<=steps;i++)values.push(i*r/steps)
      return values
    })
    const transform=new T.Matrix4().compose(v(center),
      new T.Quaternion().setFromEuler(new T.Euler(...angles)),new T.Vector3(1,1,1))
    const position=[],normal=[],indices=[]
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const x=(axis+1)%3, y=(axis+2)%3, base=position.length/3
      const sx=samples[x],sy=samples[y]
      for(const py of sy)for(const px of sx){
        const point=[0,0,0]
        point[axis]=sign*half[axis]
        point[x]=px
        point[y]=py
        const core=point.map((a,i)=>T.MathUtils.clamp(a,-inner[i],inner[i]))
        const n=v(point).sub(v(core)).normalize()
        position.push(...v(core).addScaledVector(n,r).toArray())
        normal.push(...n.toArray())
      }
      for(let j=1;j<sy.length;j++)for(let i=1;i<sx.length;i++){
        const a=base+(j-1)*sx.length+i-1,b=a+1,c=a+sx.length,d=c+1
        indices.push(...(sign>0?[a,b,c,b,d,c]:[a,c,b,b,c,d]))
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
    g.setIndex(indices)
    append(g,material,transform)
  }

  function pipe(points, radius, material, closed=false, segments=10) {
    const path=new T.CatmullRomCurve3(points.map(v),closed,'centripetal')
    append(new T.TubeGeometry(path,Math.max(12,points.length*4),radius,segments,closed),material)
  }

  function finish(){
    for(const [mat,{parts,vertices,corners}] of bins){
      const g=new T.BufferGeometry()
      const positions=new Float32Array(3*vertices),normals=new Float32Array(3*vertices)
      const indices=vertices<=65535?new Uint16Array(corners):new Uint32Array(corners)
      let base=0,offset=0
      for(const {position,normal,index} of parts){
        positions.set(position,3*base)
        normals.set(normal,3*base)
        const count=position.length/3
        if(index)for(let i=0;i<index.length;i++)indices[offset++]=base+index[i]
        else for(let i=0;i<count;i++)indices[offset++]=base+i
        base+=count
      }
      g.setAttribute('position',new T.BufferAttribute(positions,3))
      g.setAttribute('normal',new T.BufferAttribute(normals,3))
      g.setIndex(new T.BufferAttribute(indices,1))
      const mesh=new T.Mesh(g,mat);mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=mat.name;parent.add(mesh)
    }
    bins.clear()
  }
  return {append,face,rod,lathe,skin,housing,pipe,finish}
}

export function finishes(T) {
  const palette={
    enamel:[0xf36b1c,.36,.11],fold:[0xe36123,.44,.10],edge:[0xf98131,.38,.08],
    underside:[0x3b1e14,.75,.04],arch:[0x171312,.85,.01],rubber:[0x303132,.89,.01],
    tread:[0x3a3938,.80,.01],sidewall:[0x383d40,.64,.02],bead:[0xe4e1d8,.34,.45],
    rim:[0xee641a,.41,.18],steel:[0x828688,.47,.60],hub:[0x393839,.47,.52],
    frame:[0x222323,.48,.32],vent:[0x1c1c1b,.69,.12],cabin:[0x181d1d,.89,.02],
    glass:[0x354149,.15,.25],windshield:[0x29333a,.21,.19],lamp:[0xb6c6c9,.17,.32],
    chrome:[0xd3d6d3,.26,.71],spring:[0xb25c30,.38,.45],seat:[0x35383a,.88,.01]
  }
  const mats={}
  for(const [name,[color,roughness,metalness]] of Object.entries(palette)){
    const paint=['enamel','fold','edge','rim'].includes(name)
    const glas=['glass','windshield'].includes(name)
    const m=new T.MeshPhysicalMaterial({color,roughness,metalness,side:T.DoubleSide,
      clearcoat:paint?.14:glas?.70:0,clearcoatRoughness:paint?.34:.19,
      transparent:glas,opacity:glas?(name==='glass'?.64:.49):1,depthWrite:!glas})
    if(glas)m.forceSinglePass=true
    m.name=name;mats[name]=m
  }
  return mats
}
