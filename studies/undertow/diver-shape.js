import * as T from '../realtime/vendor/three.module.js'
export const V=(x,y,z)=>new T.Vector3(x,y,z), rad=Math.PI/180
export const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
export function group(parent,name,x=0,y=0,z=0){
 const g=new T.Group();g.name=name;parent.add(g);g.position.set(x,y,z);return g
}
export function kit(){
 const mats=[0xb7bcbd,0x778087,0x424d54,0xd5dadd,0x99a3a5,0x606c72].map(color=>new T.MeshStandardMaterial({color,roughness:.62,metalness:0}))
 function mesh(parent,name,geometry,tone){
   const o=new T.Mesh(geometry,mats[tone||0]);o.name=name;parent.add(o);return o
 }
 const unit=new T.SphereGeometry(1,18,12)
 function oval(parent,name,t,x,y,z,a,b,c){
   const item=mesh(parent,name,unit,t);item.position.set(x,y,z);item.scale.set(a,b,c);return item
 }
 // A section grid with wrapped UV seam and true end faces. Rings run along the tangent.
 function grid(parent,name,t,k,n,dynamic=false,caps=true){
  const g=new T.BufferGeometry(),count=k*(n+1)+(caps?2:0)
  const pos=new T.BufferAttribute(new Float32Array(count*3),3)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2),indices=[]
  for(let i=0;i<k;i++)for(let j=0;j<=n;j++){
   const a=i*(n+1)+j,b=a+n+1
   uv.setXY(a,j/n,i/(k-1))
   if(i<k-1&&j<n)indices.push(a,a+1,b,b,a+1,b+1)
  }
  if(caps)for(let j=0;j<n;j++){
    const b=(k-1)*(n+1)+j
    if(caps!=="bottom")indices.push(count-2,j+1,j)
    if(caps!=="top")indices.push(count-1,b,b+1)
  }
  g.setIndex(indices);g.setAttribute('position',pos);g.setAttribute('uv',uv)
  const obj=mesh(parent,name,g,t),dir=V()
  if(dynamic){pos.setUsage(T.DynamicDrawUsage);obj.frustumCulled=false}
  function finish(){
    if(caps)for(let j=0;j<2;j++){
      const a=j*(k-1)*(n+1);dir.setScalar(0)
      for(let i=a;i<a+n;i++){dir.x+=pos.getX(i);dir.y+=pos.getY(i);dir.z+=pos.getZ(i)}
      dir.multiplyScalar(1/n);pos.setXYZ(count-2+j,dir.x,dir.y,dir.z)
      uv.setXY(count-2+j,.5,j)
    }
    pos.needsUpdate=true;g.computeVertexNormals()
    const norm=g.attributes.normal
    for(let i=0;i<k;i++){
      const a=i*(n+1),b=a+n
      dir.set(norm.getX(a)+norm.getX(b),norm.getY(a)+norm.getY(b),norm.getZ(a)+norm.getZ(b)).normalize()
      norm.setXYZ(a,dir.x,dir.y,dir.z);norm.setXYZ(b,dir.x,dir.y,dir.z)
    }
    if(dynamic)g.computeBoundingSphere()
  }
  return {obj,pos,finish}
 }
 function section(parent,name,t,rows,n=20,power=1,caps=true){
  // top to bottom, in millimetres. [elevation, half width, half depth, forward, lateral]
  const {obj,pos,finish}=grid(parent,name,t,rows.length,n,false,caps)
  for(let i=0;i<rows.length;i++){
    const [y,a,b=a,z=0,x=0]=rows[i]
    for(let j=0;j<=n;j++){
      const p=j*2*Math.PI/n,c=Math.cos(p),s=Math.sin(p)
      pos.setXYZ(i*(n+1)+j,.001*(x+a*Math.sign(c)*Math.pow(Math.abs(c),power)),.001*y,.001*(z+b*Math.sign(s)*Math.pow(Math.abs(s),power)))
    }
  }
  finish();return obj
 }
 function ring(parent,name,t,x,y,z,r,bore,depth,n=24){
   const geom=new T.TorusGeometry(r,bore,8,n)
   if(depth)geom.scale(1,1,depth)
   const o=mesh(parent,name,geom,t);o.position.set(x,y,z);return o
 }
 function tube(parent,name,t,points,r,n=8,sub=2,animated=false){
   const pp=points.map(p=>V(...p)),curve=new T.CatmullRomCurve3(pp,false,'catmullrom',.45)
   const k=(pp.length-1)*sub+1
   const {obj,pos,finish}=grid(parent,name,t,k,n,animated)
   const cen=V(),tan=V(),hor=V(),ver=V(),before=V()
   function draw(){
     for(let i=0;i<k;i++){
      const u=i/(k-1)
      curve.getPoint(u,cen);curve.getPoint(Math.max(0,u-.001),before);curve.getPoint(Math.min(1,u+.001),tan).sub(before).normalize()
      if(!i)hor.copy(Math.abs(tan.x)>.91?Z:X)
      ver.crossVectors(tan,hor).normalize();hor.crossVectors(ver,tan)
      const j0=Math.min(pp.length-2,Math.floor(i/sub)),s=i/sub-j0
      const radius=typeof r==='number'?r:(1-s)*r[j0]+s*r[j0+1]
      for(let j=0;j<=n;j++){
       const ang=j*2*Math.PI/n,c=Math.cos(ang)*radius,d=Math.sin(ang)*radius
       pos.setXYZ(i*(n+1)+j,cen.x+c*hor.x+d*ver.x,cen.y+c*hor.y+d*ver.y,cen.z+c*hor.z+d*ver.z)
      }
     }
     finish()
   }
   draw();return {obj,pp,draw}
 }
 return {grid,section,mesh,oval,ring,tube}
}
export function local(o,p,target){o.updateWorldMatrix(true,false);return target.copy(p).applyMatrix4(o.matrixWorld)}
