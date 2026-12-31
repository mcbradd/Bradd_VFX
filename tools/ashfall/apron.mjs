import {channelProfile} from '../../studies/ashfall/ground.js'

// Lab space before adding the moving anchor. Y increases downward.
// Valid near the window (radius < 3m, Z < 1.15). Units are metres.
const data=new Uint8Array(64**3)
let seed=5125
for(let i=0;i<data.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  data[i]=seed>>>24
}
const smooth=(a,b,t)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return u*u*(3-2*u)
}
function rock(x,y,z){
  const i=Math.floor(x-.5),j=Math.floor(y-.5),k=Math.floor(z-.5)
  const u=x-.5-i,v=y-.5-j,w=z-.5-k
  let val=0
  for(let di=0;di<2;di++)for(let dj=0;dj<2;dj++)for(let dk=0;dk<2;dk++){
    val+=(di?u:1-u)*(dj?v:1-v)*(dk?w:1-w)*data[((i+di)&63)+64*(((j+dj)&63)+64*((k+dk)&63))]
  }
  return val/255-.5
}
const lab=(x,z)=>[.31*(x+1.28)+.951*(z+.94),.951*(x+1.28)-.31*(z+.94)]
const stream=(x,z)=>Math.abs(Math.hypot(x,z)-4.16-.52*Math.sin(x*1.35+.33*z)-.25*Math.cos(z*2.31)+.78*rock(x*1.55,z*1.55,5))
const boots=[[-.43,.025],[-.03,-.025]]
const stride=(x,z)=>Math.min(...boots.map(([a,b])=>Math.hypot(x-a,z-b)))
function height(x,z){
  const [u,v]=lab(x,z)
  const pad=Math.max(Math.abs(u+1.13)-1.76,Math.abs(v+1.155)-1.105)
  const foot=smooth(.05,.57,Math.min(pad,stride(x,z)-.17))
  const rough=rock(x*2.2,z*2.2,4)+.46*rock(x*6,z*6,3)+.18*rock(x*13,z*13,1)
  const crag=rock(x*.87,z*.87,9)+.51*rock(x*1.65,z*1.65,7)
  return foot*(.18*(rough+crag)+.064*Math.exp(-stream(x,z)*7))
}
const triangles=[]
function add(a,b,c,kind){
  const xs=[a[0],b[0],c[0]],zs=[a[2],b[2],c[2]]
  triangles.push({a,b,c,kind,x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)})
}
const sector=320
function vertex(k,i){
  const r=.005+22*(k/169)**1.74,a=i*Math.PI*2/sector
  const x=Math.fround(r*Math.cos(a)),z=Math.fround(r*Math.sin(a))
  return [x,height(x,z),z]
}
export function ground(x,z){
  const r=Math.hypot(x,z)
  const k=Math.floor(169*(Math.max(0,r-.005)/22)**(1/1.74))
  const i=Math.floor(Math.atan2(z,x)*sector/(2*Math.PI))
  for(const ring of [k,k+1,k-1]){
    if(ring<0)continue
    const a=vertex(ring,i),b=vertex(ring,i+1),c=vertex(ring+1,i),d=vertex(ring+1,i+1)
    const y=project(a,b,c,x,z)??project(b,d,c,x,z)
    if(y!==undefined)return y
  }
  return project([0,height(0,0),0],vertex(0,i),vertex(0,i+1),x,z)
}
function project(a,b,c,x,z){
  const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2]
  const det=dx*ez-dz*ex
  if(!det)return
  const u=((x-a[0])*ez-(z-a[2])*ex)/det,v=((z-a[2])*dx-(x-a[0])*dz)/det
  if(u<-.00001||v<-.00001||u+v>1.00001)return
  return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])
}
function footing(x0,x1,z0,z1,y){
  const point=(u,v)=>[-1.28+.31*u+.951*v,y,-.94+.951*u-.31*v]
  const a=point(x0,z0),b=point(x1,z0),c=point(x1,z1),d=point(x0,z1)
  add(a,b,c,'footing');add(a,c,d,'footing')
}
footing(-2.89,.63,-2.26,-.05,-.075)
footing(-2.84,.58,-2.21,-.1,-.102)
let stoneSeed=537
const random=()=>{
  stoneSeed=(Math.imul(stoneSeed,1664525)+1013904223)>>>0
  return stoneSeed/4294967296
}
const offsets=[.83,1.18,.69,1.05,.88,1.04,.76]
const local=[]
for(let i=0;i<7;i++){
  const a=i*2*Math.PI/7,b=a+.12
  local.push([offsets[i]*Math.cos(a),.08*Math.sin(a*4),offsets[i]*Math.sin(a)])
  local.push([.65*Math.cos(b),-.42+.15*Math.cos(a*3),.78*Math.sin(b)])
}
local.push([.16,-.68,-.11],[0,.52,0])
for(let i=0;i<3100;i++){
  const a=random()*Math.PI*2,d=.54+random()**1.53*12.4
  const x=Math.cos(a)*d,z=Math.sin(a)*d
  const [u,v]=lab(x,z)
  if(u>-3.13&&u<.87&&v>-2.45&&v<.21)continue
  const size=.014+random()**3*(.045+.18*Math.min(1,d/5))
  random()
  const angle=random()*6.28,ys=.42+.75*random(),xs=.79+.89*random()
  if(d>3.3||z>1.15)continue
  const [cx,w1,ox,w2]=channelProfile(z)
  const bend=rock(x*1.3,z*1.3,3)*.12
  const channel=Math.max(0,Math.min(Math.abs(x-cx+bend)-w1,Math.abs(x-ox-bend)-w2)+.16)
  const river=stream(x,z)*(1-smooth(.6,1.93,z))+channel*smooth(.6,1.93,z)
  const r=size*smooth(.23,.43,stride(x,z))*(1-(1-smooth(.28,.53,river))*smooth(1.4,3,d))
  const y=height(x,z)
  const p=local.map(([dx,dy,dz])=>[x+r*xs*(dx*Math.cos(angle)-dz*Math.sin(angle)),y+r*(dy*ys-.11),z+r*(dx*Math.sin(angle)+dz*Math.cos(angle))])
  for(let k=0;k<14;k+=2){
    const j=(k+2)%14
    for(const [a,b,c] of [[k,j,k+1],[k+1,j,j+1],[k+1,j+1,14],[k,j,15]])add(p[a],p[b],p[c],'clinker')
  }
}
export function surface(x,z){
  if(z>1.15||Math.hypot(x,z)>3)throw new RangeError('Outside the measured apron')
  let y=ground(x,z),kind='ground'
  for(const t of triangles){
    if(x<t.x0||x>t.x1||z<t.z0||z>t.z1)continue
    const h=project(t.a,t.b,t.c,x,z)
    if(h<y){y=h;kind=t.kind}
  }
  return {y,kind}
}
export function terrainY(x,z){return surface(x,z).y}
// Sample the underside of a sphere over the surface. Use a fine step
// near small stones. The returned Y is the first contact of its centre.
export function landingY(x,z,r=.163,step=.005){
  let y=Infinity
  const n=Math.ceil(r/step)
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
    const dx=i*step,dz=j*step,h=r*r-dx*dx-dz*dz
    if(h>=0)y=Math.min(y,terrainY(x+dx,z+dz)-Math.sqrt(h))
  }
  return y
}
