// CPU-only camera sweep. Run node tools/ashfall/orbit-clearance.mjs
// A sample inside the padded lab bounds is conservative. Empty corners,
// individual fasteners, loose clinker and the framing of the actor are not
// tested as triangles. Positive clearance is measured outside the proxy.
import {readFileSync} from 'node:fs'
import {stageSpace} from '../../studies/ashfall/stage-space.js'

import {channelProfile,crustBlock,pressureRidges,flowField,side,span,sectors,rings,bearing,radialIndex,cellAt} from '../../studies/ashfall/ground.js'

const poses=JSON.parse(readFileSync(new URL('../../studies/ashfall/pose.json',import.meta.url)))
if(poses.length!==361)throw Error('Expected 361 measured poses')
const {sin,cos,min,max,abs,hypot,PI,floor}=Math
const rad=PI/180
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{
  const t=min(1,max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// Reproduce the repeating 64^3 R8 volume and its texel-centred linear
// sampling in ground.js. Only the mesh vertices need noise evaluations.
const field=new Uint8Array(64**3)
let seed=5125
for(let i=0;i<field.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  field[i]=seed>>>24
}
function noise(x,y,z){
  x-=.5;y-=.5;z-=.5
  const i=floor(x),j=floor(y),k=floor(z)
  const value=(a,b,c)=>field[(a&63)+64*(b&63)+4096*(c&63)]
  const row=(b,c)=>mix(value(i,b,c),value(i+1,b,c),x-i)
  const slice=c=>mix(row(j,c),row(j+1,c),y-j)
  return mix(slice(k),slice(k+1),z-k)/255-.5
}
const relief=flowField()
function thickness(x,z){
  // Reproduce textureLod(...,0) with LINEAR sampling and clamp-to-edge.
  const texel=q=>max(0,min(side-1,(q/span+.5)*side-.5))
  const u=texel(x),v=texel(z)
  const i=min(side-2,floor(u)),j=min(side-2,floor(v))
  function row(k){
    const a=4*(i+k*side)
    return mix(relief[a],relief[a+4],u-i)
  }
  return mix(row(j),row(j+1),v-j)/128
}
function vertex(x,z,r){
  const rock=(scale,w)=>noise(x*scale,z*scale,w)
  const u=.31*(x+1.28)+.951*(z+.94),v=.951*(x+1.28)-.31*(z+.94)
  const pad=max(abs(u+1.13)-1.76,abs(v+1.155)-1.105)
  const channel=r-4.16-.52*sin(x*1.35+.33*z)-.25*cos(z*2.31)
  const stream=abs(channel+rock(1.55,5)*.78)
  const rough=rock(2.2,4)+.46*rock(6,3)+.18*rock(13,1)
  const crag=rock(.87,9)+.51*rock(1.65,7)
  const crest=.42+.66*rock(.35,8)+.62*rock(.78,5)
  const base=smooth(12,18,r)*1.25-smooth(4.7,11,r)*(.42+.59*crag+crest)
  const detail=(rough+crag)*.18+.064*Math.exp(-stream*7)
  // Mirror channelsAt and the bank displacement in ground.js. Only the
  // boot contact weight changes during the shot.
  const [x0,w0,x1,w1]=channelProfile(z)
  const bend=rock(1.3,3)*.12
  const river=mix(stream,max(0,min(abs(x-x0+bend)-w0,abs(x-x1-bend)-w1)+.16),smooth(.6,1.93,z))
  const basin=-.135*z+.29+.23*smooth(6.6,13,z)
  const bed=1-smooth(.21,.82,river)
  const shelf=smooth(.25,1.24,river)
  const cliff=smooth(.1,1.55,river)
  const lip=smooth(.35,.75,river)*(1-smooth(.8,1.85,river))
  const raised=.33*cliff+.12*lip+.23*crag+.226*rough
  const wall=raised*(.30+.67*smooth(1.19,3,x))
    +smooth(1.4,4.6,river)*(.24+.39*crag+.56*rock(.48,1))
    +smooth(1.55,3.3,x)*smooth(4.,7.6,r)*(.062+.16*rough)
    -.21*smooth(1.35,3.15,-x)*smooth(3.6,8.,r)
    -.304*smooth(1.74,3.61,x)*smooth(4.9,7.31,z)
    +smooth(1.48,3.95,x)*smooth(2.94,4.52,z)*(1-smooth(5.43,8,z))
       *(.023+.044*crag+.051*rough+.056*sin(5.7*x+z*1.66))
  const bankWeight=smooth(1.15,2.48,z)*(1-smooth(15,21,r))
  const bankHeight=basin-wall*(1-bed)-.05*shelf
  const layer=thickness(x,z)*smooth(.32,.96,river)*max(smooth(.13,1.55,z),smooth(4.8,6.5,r))
  return {x,z,r,pad,base,detail,bankWeight,bankHeight,layer}
}
const ground=Array.from({length:rings+1},(_,j)=>{
  const r=.005+22*(radialIndex(j)/169)**1.74
  return Array.from({length:sectors},(_,i)=>{
    const a=bearing(i)
    return vertex(r*cos(a),r*sin(a),r)
  })
})
const center=vertex(0,0,0)
function altitude(v,s){
  const b=s.boots
  let contact=v.pad
  if(v.r<2.4){
    contact=min(contact,min(hypot(v.x-b[0],v.z-b[1]),hypot(v.x-b[2],v.z-b[3]))-.17)
  }
  const foot=smooth(.05,.57,contact)
  return mix(v.base+v.detail*foot,v.bankHeight,v.bankWeight*foot)-v.layer*foot
}
function groundY(x,z,s){
  // The radial grid is polygonal. Find the ring using radius normal to
  // the sector chord, then interpolate on the two actual index triangles.
  const {i,k}=cellAt(x,z),j=(i+1)%sectors
  if(k>=rings)throw Error('Lens beyond the terrain mesh')
  function triangle(a,b,c,fallback){
    const det=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z)
    const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/det
    if(u<0&&fallback)return triangle(fallback,b,c)
    const v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/det
    return altitude(a,s)*u+altitude(b,s)*v+altitude(c,s)*(1-u-v)
  }
  return k<0?triangle(center,ground[0][i],ground[0][j]):
    triangle(ground[k][i],ground[k][j],ground[k+1][i],ground[k+1][j])
}

// The outer pressure hull and the footing share the same fixed mount.
function box(u,h,v,x0,x1,y0,y1,z0,z1){
  const dx=max(x0-u,u-x1),dy=max(y0-h,h-y1),dz=max(z0-v,v-z1)
  const greatest=max(dx,dy,dz)
  return greatest<=0?greatest:hypot(max(0,dx),max(0,dy),max(0,dz))
}
function camera(frame,yaw,pitch){
  const pivot=1.59+2.32*smooth(36,122,frame)
  return stageSpace({frame,yaw,pitch:min(1.12,max(-.86,pitch)),pivot},poses[frame])
}
// Ridges sit outside the moving foot masks. Bound each rotated block
// including the full +/- .5 noise excursion and a 5 mm rounding margin.
// Sorting by the nearest Z face lets most samples skip all these tests.
function ridgeBounds(){
  const instances=pressureRidges(),{positions}=crustBlock()
  const bounds=[]
  for(let i=0;i<instances.length;i+=8){
    const [x,z,r,,angle,height,sx,sz]=instances.subarray(i,i+8)
    const v=vertex(x,z,hypot(x,z))
    if(v.bankWeight!==1||v.pad<.57||v.r<2.4)throw Error('Ridge inside variable terrain')
    const y=groundY(x,z,{boots:[0,0,0,0]})
    let dx=0,dy=0,dz=0
    for(let k=0;k<positions.length;k+=3){
      const a=positions[k]*sx,b=positions[k+2]*sz
      const u=cos(angle)*a-sin(angle)*b,w=sin(angle)*a+cos(angle)*b
      dx=max(dx,abs(u)*1.26*r+.005)
      dz=max(dz,abs(w)*1.26*r+.005)
      dy=max(dy,(abs(positions[k+1]*height+.23*u-.14*w+.27)+.18)*r+.005)
    }
    bounds.push([x-dx,x+dx,y-dy,y+dy,z-dz,z+dz])
  }
  return bounds.sort((a,b)=>a[4]-b[4])
}
const ridges=ridgeBounds()
const low={ridges:Infinity,terrain:Infinity,habitat:Infinity,footing:Infinity}
const hits={ridges:0,terrain:0,habitat:0,footing:0},worst={}
const round=v=>+v.toFixed(6)
let samples=0
function check(frame,degrees,pitch){
  const s=camera(frame,degrees*rad,pitch)
  const d=s.distance*cos(s.pitch)
  const x=s.focus[0]-s.anchor[0]+sin(s.yaw)*d
  const z=s.focus[2]-s.anchor[2]-cos(s.yaw)*d
  const h=s.anchor[1]-s.focus[1]+s.distance*sin(s.pitch)
  const u=.31*(x+1.28)+.951*(z+.94),v=.951*(x+1.28)-.31*(z+.94)
  const shift=0
  const terrain=h+groundY(x,z,s)
  const axesSquared=.31*.31+.951*.951
  const habitat=box((u-.31*shift)/axesSquared,h,(v-.951*shift)/axesSquared,-2.95,.69,-.18,2.58,-2.39,.16)
  const footing=min(box(u/axesSquared,h,v/axesSquared,-2.89,.63,-.12,.075,-2.26,-.05),
                    box(u/axesSquared,h,v/axesSquared,-2.84,.58,.065,.102,-2.21,-.1))
  if(!Number.isFinite(terrain+habitat+footing))throw Error('Invalid camera transform')
  function record(name,value){
    if(value<0)hits[name]++
    if(value<low[name]){
      low[name]=value
      worst[name]={metres:round(value),frame,yawDeg:round(degrees),inputPitchRad:pitch,
        outputPitchRad:round(s.pitch),lens:[x,-h,z].map(round),shift:round(shift)}
    }
  }
  record('terrain',terrain)
  record('habitat',habitat)
  record('footing',footing)
  for(const b of ridges){
    if(b[4]-z>max(low.ridges,0))break
    if(b[0]-x>max(low.ridges,0)||x-b[1]>max(low.ridges,0))continue
    record('ridges',box(x,-h,z,...b))
  }
  samples++
  return s.pitch
}

// Separate ordinary high gain from actual discontinuities by bisecting
// the steepest one-degree intervals. A continuous ramp tends to zero.
let wrap={deltaDeg:0}
const slopes=[null,null], jumps=[null,null]
function refine(f,p,lo,hi,a,b){
  for(let i=0;i<13;i++){
    const mid=.5*(lo+hi)
    const m=camera(f,mid*rad,p).pitch
    if(abs(a-m)>abs(m-b)){hi=mid;b=m}
    else {lo=mid;a=m}
  }
  return {frame:f,inputPitchRad:p,yawDeg:round(lo),deltaDeg:round(abs(b-a)/rad),outputDeg:[a/rad,b/rad].map(round)}
}
const pitches=Array.from({length:23},(_,i)=>(i-11)/10).concat(-.225,.024)
for(let f=0;f<361;f++){
  for(const p of pitches){
    const start=check(f,-180,p)
    let last=start
    for(let deg=-179;deg<=180;deg++){
      const next=check(f,deg,p)
      const delta=abs(next-last)/rad,side=deg<=0?0:1
      if(!slopes[side]||delta>slopes[side].deltaDeg)
        slopes[side]={frame:f,inputPitchRad:p,yawFrom:deg-1,deltaDeg:round(delta)}
      if(delta>.10){
        const jump=refine(f,p,deg-1,deg,last,next)
        if(jump.deltaDeg>(jumps[side]?.deltaDeg||0))jumps[side]=jump
      }
      last=next
    }
    const delta=abs(start-last)/rad
    if(delta>wrap.deltaDeg)wrap={deltaDeg:round(delta),frame:f,inputPitchRad:p,outputDeg:[start/rad,last/rad].map(round)}
  }
}
// Revisit narrow minima on a finer arc, on every frame.
const risks=Object.values(worst)
for(const r of risks)for(let f=0;f<361;f++)
  for(let i=-20;i<=20;i++)check(f,r.yawDeg+i*.05,r.inputPitchRad)

const failures=Object.keys(hits).filter(k=>hits[k]>0)
if(wrap.deltaDeg>.001)failures.push('pitch wrap')
if(jumps.some(j=>j?.deltaDeg>.05))failures.push('abrupt pitch step')
console.log(JSON.stringify({
  samples,ridgeCount:ridges.length,frames:361,yawStepDeg:1,inputPitchRad:pitches,
  units:'Local metres. Y down. Negative clearance means camera center inside the sampled proxy.',
  worst,hits,wrap,maxPitchChangePerDegree:slopes,residualAcrossOneOver8192Degree:jumps,
  limitations:'Discrete sweep. Padded lab and pressure ridge boxes plus terrain triangles, excluding loose clinker, individual details and near-plane corners. Pitch changes over 0.1 degrees refined by bisection. Residual above 0.05 degrees or yaw seam above 0.001 degrees flagged.',
  failures
},null,2))
if(failures.length)process.exitCode=1
