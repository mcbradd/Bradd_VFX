// A broken basalt core in lab metres. Cut a convex, faceted envelope
// into weighted Voronoi cells once. Opposite sides of a fresh break have
// the same boundary. The hot outer layer is handled by melt.js.
const {sqrt,sin,cos,hypot,min,max}=Math
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const norm=v=>hypot(...v)
const scale=(a,k)=>a.map(x=>x*k)
const unit=a=>scale(a,1/norm(a))
const plus=(a,b)=>a.map((x,i)=>x+b[i])
const minus=(a,b)=>a.map((x,i)=>x-b[i])
const sat=x=>min(1,max(0,x))

// Position inside the rind, cell weight, landing frame, outward and
// along-camera speeds, axial twist. Gravity and the actual support
// height fix the vertical launch speed for each piece.
const split=[
  [[0,0,0],.0017,203,.76,-.60, 4.4],
  [[-.104,.017,-.092],0,198,.59,-.79,-6.3],
  [[.077,-.082,-.072],0,211,1.24,-.46,8.3],
  [[.093,.069,.066],0,196,1.5474,-.1767,4.1],
  [[-.059,-.111,.037],0,207,.455,-.1715,-7.2],
  [[-.044,.092,.099],0,201,.33,.29,4.5],
  [[.013,.084,-.089],0,194,.93,-1.56,-5.2],
  [[.038,-.028,.134],0,215,.8734,.2287,8.8],
  [[-.127,.041,.014],0,205,.115,-.58,6.8],
  [[.129,.018,-.028],0,219,-.58,-1.36,-7.7]
]
// The outer wedge clips the raised left vambrace en route to the apron.
// Centre of mass and the point on the rigid cuff are distinct lab points.
export const strike={id:9,frame:193,center:[-.09,-1.313,-.46],contact:[-.107,-1.27,-.395]}
function cut(poly,n,h){
  const faces=[],seam=[]
  for(const face of poly){
    const loop=face.loop,out=[]
    for(let i=0;i<loop.length;i++){
      const a=loop[i],b=loop[(i+1)%loop.length],da=dot(a,n)-h,db=dot(b,n)-h
      if(da<=0)out.push(a)
      if((da<=0)!==(db<=0)){
        const p=plus(a,scale(minus(b,a),da/(da-db)))
        out.push(p)
        if(!seam.some(v=>norm(minus(v,p))<1e-7))seam.push(p)
      }
    }
    if(out.length>=3)faces.push({...face,loop:out})
  }
  if(seam.length>=3){
    const c=scale(seam.reduce(plus),1/seam.length)
    const x=unit(minus(seam[0],c)),y=cross(unit(n),x)
    const theta=v=>Math.atan2(dot(minus(v,c),y),dot(minus(v,c),x))
    seam.sort((a,b)=>theta(a)-theta(b))
    faces.push({loop:seam,n:unit(n),fresh:true})
  }
  return faces
}
function shell(){
  const quads=[]
  for(let k=0;k<3;k++)for(const dir of [-1,1]){
    const loop=[]
    const n=[0,0,0];n[k]=dir
    for(let i=0;i<4;i++){
      const v=scale(n,.16)
      v[(k+1)%3]=i===1||i===2?.16:-.16
      v[(k+2)%3]=i>=2?.16:-.16
      loop.push(v)
    }
    quads.push({loop,n})
  }
  let faces=quads
  for(let i=0;i<34;i++){
    const a=2.39996*i,y=(i+.5)/17-1,r=sqrt(1-y*y)
    faces=cut(faces,[cos(a)*r,y,sin(a)*r],.133+.014*sin(1.69*i))
  }
  return faces.map(face=>({...face,fresh:false}))
}
// Distort both halves of a break by the same amount at a given
// position. Split the longer ridges to interrupt straight silhouettes.
function cleave([x,y,z]){
  return [x+.009*sin(67*y+38*z)*cos(43*x+15*z),
          y+.008*cos(59*z-22*x)*sin(40*y+37*x),
          z+.009*sin(57*x+34*y)*cos(37*z-13*y)]
}
function partition(whole,[seed,weight,hit,vx,vz,twist],id){
  let poly=whole
  for(const [p,w] of split)if(p!==seed){
    poly=cut(poly,minus(p,seed),.5*(dot(p,p)-dot(seed,seed)+weight-w))
  }
  // A thick rind shears into the pane. The brittle interior is a
  // flattened lens with an oblique grain. Deform the shared boundaries
  // together, transforming the face normals by the inverse transpose.
  const sx=.54,sy=.86,sz=.87,lean=.19
  poly=poly.map(({loop,n,fresh})=>({
    loop:loop.map(([x,y,z])=>[sx*x+lean*y,sy*y,sz*z]),
    n:unit([n[0]/sx,(n[1]-lean*n[0]/sx)/sy,n[2]/sz]),fresh
  }))
  const vertices=poly.flatMap(face=>face.loop)
  const center=id?scale(vertices.reduce(plus),1/vertices.length):[0,0,0]
  let largest=0,axis,rotation
  const tris=[]
  for(const {loop,n,fresh} of poly){
    const c=scale(loop.reduce(plus),1/loop.length)
    let area=0
    for(let i=0;i<loop.length;i++){
      const a=loop[i],b=loop[(i+1)%loop.length]
      area+=norm(cross(minus(a,c),minus(b,c)))
      const local=p=>minus(cleave(p),center)
      if(norm(minus(a,b))>.042){
        const mid=scale(plus(a,b),.5)
        tris.push({corners:[c,a,mid].map(local),fresh},{corners:[c,mid,b].map(local),fresh})
      }else tris.push({corners:[c,a,b].map(local),fresh})
    }
    // A broad, freshly split face beds into the ash on landing.
    if(area>largest){
      const down=[0,1,0]
      largest=area
      axis=unit(cross(n,down))
      rotation=Math.acos(dot(n,down))
    }
  }
  return {id,center,hit,vx,vz,twist,axis,rotation,tris}
}
let cached
export function pieces(){
  return cached??=split.map(partition.bind(null,shell()))
}
export function orientation(piece,frame){
  const {axis,rotation,twist,hit}=piece
  // The chipped edge catches on the cuff and takes spin off the wedge.
  const u=piece.id===strike.id ?
    (4/9)*sat((frame-181)/(strike.frame-181))+(5/9)*sat((frame-strike.frame)/(hit-strike.frame)):
    sat((frame-181)/(hit-181))
  const a=u*rotation,c=cos(a),s=sin(a)
  const t=u*twist,ct=cos(t),st=sin(t)
  return p=>{
    const [x,y,z]=plus(plus(scale(p,c),scale(cross(axis,p),s)),scale(axis,dot(axis,p)*(1-c)))
    return [ct*x-st*z,y,st*x+ct*z]
  }
}
// Centre heights in the landing pose, sampled along the skid path.
// Rebuild against the actual apron with tools/ashfall/seat-spall.mjs.
export const seats=[
  [-0.143238,-0.142996,-0.140706,-0.135812,-0.133298,-0.133225],
  [-0.0645,-0.069778,-0.08138,-0.088693,-0.090468,-0.090347],
  [-0.06736,-0.078886,-0.087439,-0.089703,-0.086756,-0.08575],
  [-0.045358,-0.046697,-0.052637,-0.05715,-0.057281,-0.056411],
  [-0.068912,-0.067142,-0.064013,-0.060116,-0.056217,-0.054844],
  [-0.027216,-0.019827,-0.0188,-0.018468,-0.017752,-0.018205],
  [-0.065772,-0.077972,-0.084357,-0.091454,-0.095424,-0.096265],
  [-0.039099,-0.043459,-0.046035,-0.047758,-0.04886,-0.049187],
  [-0.079377,-0.082383,-0.083207,-0.083484,-0.083363,-0.082891],
  [-0.099639,-0.091359,-0.084,-0.077813,-0.07375,-0.072686]
]
// First contact between each shard and the terrain, in lab metres.
export const contacts=[
  [-0.579346,-0.086022,-1.694278],
  [-0.751676,-0.039082,-1.778739],
  [0.390713,-0.046194,-1.720584],
  [-0.218091,-0.022268,-1.192735],
  [-0.794084,-0.041802,-1.383604],
  [-0.988309,0.002018,-0.870065],
  [-0.681897,-0.036509,-2.08951],
  [0.101973,-0.016582,-0.702683],
  [-1.118835,-0.064117,-1.775897],
  [-0.796376,-0.078812,-1.936579]
]
export function position(start,g,id,f){
  const {center,hit,vx,vz}=pieces()[id]
  let origin=plus(start,center),release=181
  if(id===strike.id){
    if(f<strike.frame){
      const duration=(strike.frame-release)/24
      const t=max(0,(f-release)/24)
      const p=plus(origin,scale(minus(strike.center,origin),t/duration))
      p[1]+=.5*g*t*(t-duration)
      return p
    }
    origin=strike.center
    release=strike.frame
  }
  const duration=(hit-release)/24
  const s=min(duration,max(0,(f-release)/24))
  const coast=min(5,max(0,f-hit))
  const run=s+coast*(1-coast*.1)/24
  const y0=origin[1]
  const strip=seats[id],k=min(4,Math.floor(coast))
  const y=f>=hit?strip[k]+(strip[k+1]-strip[k])*(coast-k):
    y0+s*((strip[0]-y0)/duration+.5*g*(s-duration))
  return [origin[0]+vx*run,y,origin[2]+vz*run]
}
