/* Solid geometry builder. Collects disconnected fittings into one draw per finish. */
export function workshop(T, parent) {
  const bins = new Map()
  const v = p => new T.Vector3(...p)
  function append(g, material, matrix) {
    if(matrix) g.applyMatrix4(matrix)
    const src = g.index ? g.toNonIndexed() : g
    const dst = bins.get(material) || {p:[],n:[]}
    bins.set(material,dst)
    for (const [field, attribute] of [['p','position'],['n','normal']]) {
      const a = src.getAttribute(attribute)
      for (let i=0;i<a.count;i++) dst[field].push(a.getX(i),a.getY(i),a.getZ(i))
    }
    if(src!==g)src.dispose()
    g.dispose()
  }
  function face(points, material, indices) {
    if(!indices) indices=Array.from({length:points.length-2},(_,i)=>[0,i+1,i+2]).flat()
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(indices.flatMap(i=>points[i]),3))
    g.computeVertexNormals()
    append(g,material)
  }
  function slab(poly, thick, material) {
    const a=poly.map(v)
    const norm=a[1].clone().sub(a[0]).cross(a.at(-1).clone().sub(a[0])).normalize()
    const axis=a[1].clone().sub(a[0]).normalize(), other=norm.clone().cross(axis)
    const flat=a.map(p=>new T.Vector2(p.dot(axis),p.dot(other)))
    const faces=T.ShapeUtils.triangulateShape(flat,[]).flat()
    const painted=['enamel','edge','fold','rim'].includes(material.name)
    if(painted&&faces.length){
      const out=v(thick).normalize().negate()
      const g=new T.BufferGeometry(),pv=[],nv=[]
      const bd=(P)=>{
        let min=1e6
        for(let k=0;k<a.length;k++){
          const d=a[(k+1)%a.length].clone().sub(a[k]);const t=Math.max(0,Math.min(1,P.clone().sub(a[k]).dot(d)/Math.max(1e-10,d.lengthSq())))
          min=Math.min(min,P.distanceTo(a[k].clone().addScaledVector(d,t)))
        }
        return min
      }
      const height=P=>.011*(1.-Math.exp(-bd(P)/.037))
      function vertex(P,N){
        const pt=P.clone().addScaledVector(out,height(P))
        const h1=height(P.clone().addScaledVector(axis,.003))-height(P.clone().addScaledVector(axis,-.003))
        const h2=height(P.clone().addScaledVector(other,.003))-height(P.clone().addScaledVector(other,-.003))
        const n=N.clone().addScaledVector(axis,-h1/.006).addScaledVector(other,-h2/.006).normalize()
        pv.push(...pt.toArray());nv.push(...n.toArray())
      }
      for(let k=0;k<faces.length;k+=3){
        let [A,B,C]=faces.slice(k,k+3).map(i=>a[i])
        let n=B.clone().sub(A).cross(C.clone().sub(A)).normalize()
        if(n.dot(out)<0){[B,C]=[C,B];n.negate()}
        const sub=Math.max(2,Math.min(12,Math.ceil(Math.max(A.distanceTo(B),A.distanceTo(C),B.distanceTo(C))/.11)))
        const local=(i,j)=>A.clone().multiplyScalar(1-(i+j)/sub).addScaledVector(B,i/sub).addScaledVector(C,j/sub)
        for(let j=0;j<sub;j++)for(let i=0;i<sub-j;i++){
          vertex(local(i,j),n);vertex(local(i+1,j),n);vertex(local(i,j+1),n)
          if(i+j<sub-1){vertex(local(i+1,j),n);vertex(local(i+1,j+1),n);vertex(local(i,j+1),n)}
        }
      }
      g.setAttribute('position',new T.Float32BufferAttribute(pv,3));g.setAttribute('normal',new T.Float32BufferAttribute(nv,3));append(g,material)
    }else face(poly,material,faces)
    const inner=poly.map(p=>p.map((q,i)=>q+thick[i]))
    face(inner,material,faces.slice().reverse())
    for(let i=0;i<poly.length;i++){const j=(i+1)%poly.length;face([poly[i],poly[j],inner[j],inner[i]],material)}
  }
  function box(c,d,m,angle=[0,0,0]) {
    const mat=new T.Matrix4().compose(v(c),new T.Quaternion().setFromEuler(new T.Euler(...angle)),new T.Vector3(1,1,1))
    append(new T.BoxGeometry(...d),m,mat)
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
  function finish(){
    for(const [mat,chunk] of bins){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(chunk.p,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(chunk.n,3))
      const mesh=new T.Mesh(g,mat);mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=mat.name;parent.add(mesh)
    }
    bins.clear()
  }
  return {append,face,slab,rod,box,lathe,finish}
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
