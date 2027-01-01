// Undertow • registered spatial meshes. World metres, 24 exposures per second.
import * as T from '../realtime/vendor/three.module.js'

export const V=T.Vector3, tau=Math.PI*2
export const wrap=f=>f-Math.floor(f/360)*360
export const clamp=t=>Math.min(1,Math.max(0,t))
export function ease(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function seed(s){
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}
}
export function clay(color=0xb7bcbd){
  return new T.MeshStandardMaterial({color,roughness:.62,metalness:0})
}
export function field(root,name,g,capacity,color){
  const m=new T.InstancedMesh(g,clay(color),capacity)
  m.name=name
  m.count=0
  m.frustumCulled=false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const ids=new Int32Array(capacity),a=m.instanceMatrix.array
  root.add(m)
  return {mesh:m,ids,
    reset(){m.count=0},
    set(id,p,x,y,z,rx=0,ry=0,rz=0){
      if(m.count>=capacity)throw Error('FX field overflow '+name)
      const i=m.count++,o=i*16
      ids[i]=id
      // Use Three's XYZ quaternion and compose operation order, writing
      // directly into the upload buffer. The homogeneous row stays [0,0,0,1].
      const c1=Math.cos(rx/2),c2=Math.cos(ry/2),c3=Math.cos(rz/2)
      const s1=Math.sin(rx/2),s2=Math.sin(ry/2),s3=Math.sin(rz/2)
      const qx=s1*c2*c3+c1*s2*s3,qy=c1*s2*c3-s1*c2*s3
      const qz=c1*c2*s3+s1*s2*c3,qw=c1*c2*c3-s1*s2*s3
      const x2=qx+qx,y2=qy+qy,z2=qz+qz
      const xx=qx*x2,xy=qx*y2,xz=qx*z2,yy=qy*y2,yz=qy*z2,zz=qz*z2
      const wx=qw*x2,wy=qw*y2,wz=qw*z2
      a[o]=(1-(yy+zz))*x;a[o+1]=(xy+wz)*x;a[o+2]=(xz-wy)*x
      a[o+4]=(xy-wz)*y;a[o+5]=(1-(xx+zz))*y;a[o+6]=(yz+wx)*y
      a[o+8]=(xz+wy)*z;a[o+9]=(yz-wx)*z;a[o+10]=(1-(xx+yy))*z
      a[o+12]=p.x;a[o+13]=p.y;a[o+14]=p.z
    },
    commit(){
      const b=m.instanceMatrix
      if(m.count){b.clearUpdateRanges();b.addUpdateRange(0,m.count*16);b.needsUpdate=true}
    }}
}
// A closed, asymmetric air bell. The returning lower surface folds under the skirt.
export function bell(kind=0){
  const rings=[[.22,-.22],[.46,-.31],[.67,-.5],[.82,-.56],[.92,-.50],
    [.985,-.34],[1,-.14],[.96,.05],[.88,.235],[.76,.39],[.58,.53],[.38,.61],[.19,.655]]
  const n=42,g=new T.BufferGeometry(),uv=[.5,.5],vertices=[-.022,-.2,0],idx=[]
  const height=[1,.78,1.11][kind]
  for(let j=0;j<rings.length;j++){
    const [radius,y]=rings[j]
    for(let i=0;i<n;i++){
      const angle=i*tau/n
      const skirt=ease(.34,-.48,y)*radius
      const t=angle+kind*1.54
      const fold=Math.sin((3+kind)*t+.8)+.34*Math.cos(7*t-.64)+.28*Math.sin(11*t)
      const r=radius*(1+skirt*(.119*fold+.024*Math.cos(13*t)))
      const x=r*Math.sin(angle),z=r*Math.cos(angle)
      const underside=.14*Math.sin(4*t+.22)+.098*Math.sin(8*t)+.076*Math.cos(3*t-.35)
      const ridge=.035*radius*Math.sin(3*t+y*3)+.02*radius*Math.cos(6*t)
      vertices.push(x*(1+.08*z)+.11*y,
        height*(y+.12*x*z+.09*x*(.7-y)+skirt*underside+ridge),
        z*(.9+.14*x+.095*Math.sin(t*2+kind)))
      uv.push(.5+.42*x,.5+.42*z)
      const a=j*n+1+i,b=j*n+1+(i+1)%n
      if(!j)idx.push(0,b,a)
      else idx.push(a-n,b-n,a,b-n,b,a)
      if(j===rings.length-1)idx.push(a,b,rings.length*n+1)
    }
  }
  vertices.push(.0737,.67*height,0);uv.push(.5,.5)
  g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}
// Thin, cupped solids with different planforms, beveled rims and two faces.
export function sliver(family){
  const outlines=[
    [[-1,.15],[-.53,-.6],[-.15,-.48],[.24,-.9],[.8,-.37],[1,.24],[.25,.71],[-.3,.88]],
    [[-1,-.38],[-.34,-.83],[.05,-.69],[.91,-.68],[.83,.14],[1,.37],[.2,.93],[-.8,.47]],
    [[-1,.62],[-.68,-.08],[-.29,-.27],[.05,-.85],[.65,-.76],[.88,-.14],[.3,.29],[-.17,.38]]
  ]
  const outline=outlines[family],shape=[],vs=[],uv=[],idx=[],albedo=[],finish=[]
  const rng=seed(92503+313*family),rough=[.71,.39,.47][family]
  const base=new T.Color([0x191f21,0xb2b7b6,0xbf5817][family])
  const scuff=new T.Color([0x636653,0xe8e2d6,0xf4ac59][family])
  // Keep the key silhouette landmarks. Between them, chipped shoulders
  // round into a much thinner lip. The two faces have a common neutral axis.
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length]
    for(let j=0;j<4;j++){
      const s=(j+(j?(.24*rng()-.12):0))/4
      const notch=j?(.023-.09*rng()**2-(rng()<.12?.077:0)):0
      const x=a[0]+s*(b[0]-a[0]),y=a[1]+s*(b[1]-a[1])
      shape.push([x*(1+notch),y*(1+notch),.65+.44*rng(),rng()])
    }
  }
  const n=shape.length
  const loops=[[.47,.115],[.84,.105],[.956,.077],[1,.021],[.978,-.052],[.902,-.094],[.55,-.106]]
  function insert(x,y,z,edge,weather,back){
    const ridge=.66*Math.sin(11*x+4*y+family)+.32*Math.cos(20*y+8*x)+.31*Math.sin(x*43-y*16)
    const warp=.13*x*y+.22*x*x-.15*y+.022*ridge+.034*Math.sin(3*x+2*y)
    const bend=family===2?.095*Math.sin(5*x+1.5*y):.04*Math.cos(3*y-2.4*x)
    vs.push(x,y,z+warp+bend)
    uv.push(.5+x*.5,.5+y*.5)
    const wear=clamp(edge*(.24+.73*weather)+.08*ridge)
    const color=base.clone().multiplyScalar(Math.max(.35,.96+.16*ridge+.21*weather-.16*back))
    color.lerp(scuff,wear*(family===0?.53:.84))
    albedo.push(color.r,color.g,color.b)
    finish.push(clamp(rough+.12*ridge+.13*wear),wear,1-edge*.74)
  }
  for(const [r,t] of loops){
    for(const [u,v,s,w] of shape){
      insert(u*r,v*r,t*(1+(s-1)*r),ease(.7,1,r),w,+(t<0))
    }
  }
  insert(0,0,.122,0,.32,0)
  insert(0,0,-.114,0,.61,1)
  const end=loops.length*n
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    idx.push(end,i,j,end+1,end-n+j,end-n+i)
    for(let r=0;r<loops.length-1;r++){
      const a=i+n*r,b=j+n*r
      idx.push(a,a+n,b,b,a+n,b+n)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position',new T.Float32BufferAttribute(vs,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('fxAlbedo',new T.Float32BufferAttribute(albedo,3))
  // Linear roughness, exposed edge, relative section depth.
  g.setAttribute('fxFinish',new T.Float32BufferAttribute(finish,3))
  g.computeVertexNormals()
  return g
}

export function grain(){
  // Compact indexed octahedron with an asymmetric upper point.
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([1,0,0,0,.82,0,-1,0,0,0,-.95,0,.14,.15,.79,-.14,-.05,-.72],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([1,.5,.5,1,0,.5,.5,0,.62,.5,.4,.5],2))
  g.setIndex([0,1,4,1,2,4,2,3,4,3,0,4,1,0,5,2,1,5,3,2,5,0,3,5])
  g.computeVertexNormals()
  return g
}

// Native line-of-sight samples. The front face terminates on each ray's first hit.
// Supplying a sparse, animated receiver hull avoids full-scene traversal.
export function torch(root){
  const n=12
  const pos=new T.BufferAttribute(new Float32Array((n*2+2)*3),3)
  const tex=new T.BufferAttribute(new Float32Array((n*2+2)*2),2)
  const idx=[],axis=new V(),right=new V(),up=new V(),p=new V(),yUp=new V(0,1,0)
  const ray=new T.Raycaster(),hits=[],none=[]
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    idx.push(i,j,i+n,i+n,j,j+n,2*n,j,i,2*n+1,i+n,j+n)
    tex.setXY(i,i/n,0);tex.setXY(i+n,i/n,1)
  }
  tex.setXY(2*n,.5,0);tex.setXY(2*n+1,.5,1)
  const g=new T.BufferGeometry()
  g.setAttribute('position',pos);g.setAttribute('uv',tex);g.setIndex(idx)
  g.addGroup(0,idx.length,0)
  const m=new T.Mesh(g,clay())
  m.name='F1.torchCone'
  m.frustumCulled=false
  root.add(m)
  const target=new T.Mesh(new T.CircleGeometry(1,24),clay(0x687376))
  target.name='F1.torchProjection'
  root.add(target)
  const plane=new V(),zAxis=new V(0,0,1),normalMatrix=new T.Matrix3()
  const data={axis,origin:new V(),distance:0,receiver:null,hit:new V(),rays:new Float32Array(n+1)}
  function pose(src,driver){
    const meshes=driver.receivers||none
    const a=src.torch
    data.origin.copy(a)
    axis.subVectors(src.aim,a).normalize()
    right.crossVectors(yUp,axis).normalize()
    if(right.lengthSq()<.001)right.set(1,0,0)
    up.crossVectors(axis,right)
    const spread=.128, core=.0172, reach=68
    // Only the geometrical support of the volume is shown at this gate.
    ray.near=.001;ray.far=reach
    for(let i=n;i>=0;i--){
      const u=i===n?0:Math.cos(tau*i/n),v=i===n?0:Math.sin(tau*i/n)
      ray.ray.origin.copy(a).addScaledVector(right,u*core).addScaledVector(up,v*core)
      ray.ray.direction.copy(axis).addScaledVector(right,u*spread).addScaledVector(up,v*spread).normalize()
      hits.length=0
      ray.intersectObjects(meshes,false,hits)
      const hit=hits[0],range=hit?hit.distance:reach
      data.rays[i]=range
      const j=i===n?2*n:i
      pos.setXYZ(j,ray.ray.origin.x,ray.ray.origin.y,ray.ray.origin.z)
      ray.ray.at(range,p)
      pos.setXYZ(i===n?j+1:i+n,p.x,p.y,p.z)
      if(i===n){
        data.distance=range;data.receiver=hit?.object?.name||null;data.hit.copy(p)
        target.visible=!!hit
        if(hit){
          normalMatrix.getNormalMatrix(hit.object.matrixWorld)
          plane.copy(hit.normal||hit.face.normal).applyNormalMatrix(normalMatrix)
          if(plane.dot(axis)>0)plane.negate()
          target.position.copy(p).addScaledVector(plane,.008)
          target.quaternion.setFromUnitVectors(zAxis,plane)
          target.scale.setScalar(.012+Math.min(.028,.018*range))
        }
      }
    }
    pos.needsUpdate=true
    g.computeVertexNormals()
    g.computeBoundingSphere()
  }
  return {pose,data,cone:m,projection:target}
}
