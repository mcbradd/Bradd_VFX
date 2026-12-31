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
  [[0,0,0],.0068,203,.76,-.60, 4.4],
  [[-.104,.017,-.092],0,198,.31,-.79,-6.3],
  [[.077,-.082,-.072],0,211,1.24,-.46,8.3],
  [[.093,.069,.066],0,196,1.5474,-.1767,4.1],
  [[-.059,-.111,.037],0,207,.455,-.1715,-7.2],
  [[-.044,.092,.099],0,201,.33,.29,4.5],
  [[.013,.084,-.089],0,194,.93,-1.56,-5.2],
  [[.038,-.028,.134],0,215,.8734,.2287,8.8],
  [[-.127,.041,.014],0,205,.115,-.58,6.8],
  [[.129,.018,-.028],0,208,1.5077,-1.088,-7.7]
]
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
  // The last six percent of radius is the liquid coat. Scale
  // every boundary from the same centre to keep the cuts paired.
  poly=poly.map(face=>({...face,loop:face.loop.map(p=>scale(p,.94))}))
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
  return {center,hit,vx,vz,twist,axis,rotation,tris}
}
let cached
export function pieces(){
  return cached??=split.map(partition.bind(null,shell()))
}
export function orientation(piece,frame){
  const {axis,rotation,twist,hit}=piece
  const u=sat((frame-181)/(hit-181))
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
  [-0.173676,-0.169278,-0.164429,-0.164694,-0.166889,-0.167344],
  [-0.092163,-0.086345,-0.082222,-0.079083,-0.077309,-0.076356],
  [-0.081516,-0.086466,-0.089086,-0.085869,-0.08582,-0.085436],
  [-0.048163,-0.051952,-0.054954,-0.052184,-0.048392,-0.047355],
  [-0.061125,-0.059664,-0.058419,-0.057499,-0.055654,-0.054998],
  [-0.021693,-0.022447,-0.022901,-0.02289,-0.022643,-0.022771],
  [-0.062198,-0.067463,-0.072766,-0.077743,-0.080443,-0.081443],
  [-0.044554,-0.047111,-0.046594,-0.04554,-0.045002,-0.04444],
  [-0.07481,-0.07783,-0.079438,-0.081235,-0.08123,-0.080755],
  [-0.037045,-0.040725,-0.039303,-0.038213,-0.040642,-0.041758]
]
export function position(start,g,id,f){
  const {center,hit,vx,vz}=pieces()[id]
  const duration=(hit-181)/24
  const s=min(duration,max(0,(f-181)/24))
  const coast=min(5,max(0,f-hit))
  const run=s+coast*(1-coast*.1)/24
  const y0=start[1]+center[1]
  const strip=seats[id],k=min(4,Math.floor(coast))
  const y=f>=hit?strip[k]+(strip[k+1]-strip[k])*(coast-k):
    y0+s*((strip[0]-y0)/duration+.5*g*(s-duration))
  return [start[0]+center[0]+vx*run,y,start[2]+center[2]+vz*run]
}
