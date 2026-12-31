// Deterministic contact regression, run from the Pages checkout with
// node tools/ashfall/check-flight.mjs. Collision uses the physical radius,
// not the small shader displacement or the luminous ablation cloud.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stageSpace,smooth} from '../../studies/ashfall/stage-space.js'
import {flightPoint,flightRadius,impactPoint,panePoint,radius,gravity,drag} from '../../studies/ashfall/flight-world.js'

import {pieces,orientation,position,seats,strike} from '../../studies/ashfall/spall.js'
import {terrainY} from './apron.mjs'
export {terrainY,landingY,surface} from './apron.mjs'

const pos=f=>flightPoint([0,0,0],f)
const delta=(a,b)=>a.map((v,i)=>v-b[i])
const paneGap=f=>{
  const [x,,z]=delta(pos(f),panePoint)
  return (.951*x-.31*z)/Math.hypot(.951,.31)-flightRadius(f)
}
const report={flightSamples:0,accelError:0,contactGap:paneGap(181),shards:[]}
assert.ok(Math.abs(report.contactGap)<1e-7)
for(let f=111;f<=232;f+=.125){
  if(f<=181)assert.equal(flightRadius(f),radius)
  if(f!==181)assert.ok(paneGap(f)>0,'Early contact or penetration at '+f)
  const p=pos(f)
  const test=delta(flightPoint([2,1,4],f),[2,1,4])
  assert.ok(Math.hypot(...delta(p,test))<1e-12)
  report.flightSamples++
}
// Compare against the equation of motion with independent five-point
// differences. Test every pre-impact exposure and each half exposure.
// Derivatives are in metres per second, independent of shutter width.
assert.equal(drag,.04)
assert.equal(gravity,2.7)
assert.equal(radius,.163)
assert.ok(Math.hypot(...delta(pos(111),[5.9119,-2.9279,10.5634]))<1e-10)
const h=.25,dt=h/24
let previous=Infinity
for(let f=111.5;f<=180.5;f+=.5){
  const [p,q,r,s,t]=[-2,-1,0,1,2].map(i=>pos(f+i*h))
  const v=r.map((_,i)=>(p[i]-8*q[i]+8*s[i]-t[i])/(12*dt))
  const a=r.map((x,i)=>(-p[i]+16*q[i]-30*x+16*s[i]-t[i])/(12*dt*dt))
  const speed=Math.hypot(...v)
  const err=Math.hypot(...a.map((x,i)=>x+drag*speed*v[i]-(i===1?gravity:0)))
  report.accelError=Math.max(report.accelError,err)
  assert.ok(err<1e-6,'Drag solve at '+f+' residual '+err)
  const mechanical=speed*speed/2-gravity*r[1]
  assert.ok(mechanical<previous,'Drag must dissipate energy')
  previous=mechanical
}
// Sample the actual faceted solid, including the centres and edges of
// its faces. Keep only the underside for floor tests after rotation.
const parts=pieces()
assert.equal(parts.length,10)
assert.equal(parts[0].hit,203)
const add=(a,b)=>a.map((v,i)=>v+b[i])
const scale=(a,k)=>a.map(x=>x*k)
const length=a=>Math.hypot(...a)
const normal=[.951,0,-.31].map(v=>v/Math.hypot(.951,.31))
const paneDistance=p=>delta(p,panePoint).reduce((a,v,i)=>a+v*normal[i],0)
const velocities=new Set()
const landings=new Set()
for(const [id,part] of parts.entries()){
  const {hit,center,vx,vz}=part
  const release=id===strike.id?strike.frame:181
  const launch=add(impactPoint,center)
  const start=id===strike.id?strike.center:launch
  const duration=(hit-release)/24
  const vy=(seats[id][0]-start[1])/duration-gravity*duration/2
  const velocity=[vx,vy,vz]
  if(id===strike.id){
    const t=(strike.frame-181)/24
    const incident=scale(delta(start,launch),1/t)
    incident[1]+=.5*gravity*t
    assert.ok(incident[0]>1.8 && incident[1]>1 && incident[2]>1)
    assert.ok(vx<0 && vy<0 && vz<0 && length(velocity)<length(incident),'Expected glancing rebound')
  }else assert.ok(vx*normal[0]+vz*normal[2]>0,'No outward motion for shard '+id)
  velocities.add(JSON.stringify(velocity))
  landings.add(hit)
  // Independent surface samples, including every vertex. The seat
  // builder uses a denser 9 mm grid at the six integer skid frames.
  const samples=new Map()
  for(const {corners:[a,b,c]} of part.tris){
    const ab=delta(b,a),ac=delta(c,a)
    const n=Math.ceil(Math.max(length(ab),length(ac),length(delta(c,b)))/.019)
    for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){
      const point=add(a,scale(add(scale(ab,i),scale(ac,j)),1/n))
      samples.set(point.map(v=>v.toFixed(7)).join(','),point)
    }
  }
  let minGap=Infinity,maxGap=-Infinity,landingGap,lowest=-Infinity,maxRise=0
  for(let f=181;f<=hit+5;f+=.125){
    const p=position(impactPoint,gravity,id,f)
    const elapsed=Math.min(f-release,hit-release)/24
    const coast=Math.max(0,f-hit)
    const travel=elapsed+coast*(1-coast/10)/24
    const expected=add(start,scale(velocity,travel))
    const k=Math.min(4,Math.floor(coast))
    expected[1]=f<hit?start[1]+vy*elapsed+gravity*elapsed**2/2:
      seats[id][k]+(coast-k)*(seats[id][k+1]-seats[id][k])
    if(f<release){
      const u=(f-181)/(release-181)
      for(let k=0;k<3;k++)expected[k]=launch[k]*(1-u)+start[k]*u
      expected[1]-=.5*gravity*(release-f)*(f-181)/24**2
    }
    assert.ok(length(delta(expected,p))<1e-10,'Shard trajectory '+id+' at '+f)
    if(!id){
      assert.deepEqual(p,pos(f))
      // Lab Y increases downward. A slide downhill is not a rebound.
      // Check the full uphill excursion from each new low point.
      if(f>=hit){
        lowest=Math.max(lowest,p[1])
        maxRise=Math.max(maxRise,lowest-p[1])
        assert.ok(maxRise<.008,'Hero rebounded at '+f)
        report.skidRiseMm=+(1000*maxRise).toFixed(3)
      }
    }
    const turn=orientation(part,f)
    const basis=[[1,0,0],[0,1,0],[0,0,1]].map(turn)
    for(const [i,a] of basis.entries())for(const [j,b] of basis.entries()){
      const d=a.reduce((sum,v,k)=>sum+v*b[k],0)
      assert.ok(Math.abs(d-(i===j?1:0))<1e-10,'Non-rigid transform '+id+' at '+f)
    }
    if(f===181)assert.deepEqual(basis,[[1,0,0],[0,1,0],[0,0,1]])
    if(f>=hit)assert.deepEqual(basis,[[1,0,0],[0,1,0],[0,0,1]].map(orientation(part,hit)))
    let gap=Infinity
    for(const point of samples.values()){
      const q=add(p,turn(point))
      assert.ok(paneDistance(q)>0,'Shard '+id+' crossed pane at '+f)
      if(q[1]<-.4 || f>=hit&&q[1]<p[1]-.012)continue
      gap=Math.min(gap,1000*(terrainY(q[0],q[2])-q[1]))
    }
    if(f===hit)landingGap=gap
    if(f>=hit){
      maxGap=Math.max(gap,maxGap)
      minGap=Math.min(gap,minGap)
    }
    // Retain the original 4 mm allowance for surface discretisation.
    assert.ok(gap> -4&&(f<hit||gap<4),'Shard '+id+' ground gap '+gap+' mm at '+f)
    if(f<hit&&Number.isInteger(f))assert.ok(gap>0,'Early floor contact '+id+' at '+f)
  }
  assert.deepEqual(position(impactPoint,gravity,id,hit+5),position(impactPoint,gravity,id,360))
  report.shards.push({id,hit,landingGapMm:+landingGap.toFixed(3),minGapMm:+minGap.toFixed(3),maxGapMm:+maxGap.toFixed(3)})
}
assert.equal(velocities.size,parts.length)
assert.equal(landings.size,parts.length)
assert.deepEqual(pos(208),pos(360))
// Project the core plus a 10% safety margin and the leading shard into
// the 1280 x 704 shot. Use capture.py --verify-shell for the thicker
// molten layer, its noisy surface, motion blur and the spreading sheet.
const poses=JSON.parse(readFileSync(new URL('../../studies/ashfall/pose.json',import.meta.url)))
// Follow a fixed point in the set at forearm depth. Isolate the camera
// move from the impulse on the suit and the motion of the flying wedge.
const travel=[]
for(let frame=178;frame<=210;frame++){
  const s=stageSpace({frame,yaw:0,pitch:0,pivot:3.91})
  const [x,y,z]=delta(add(s.anchor,[-.19,-1.57,-.09]),s.focus)
  const depth=z*Math.cos(s.yaw)-x*Math.sin(s.yaw)
  const a=Math.sin(s.pitch),c=Math.cos(s.pitch)
  const pixels=1152/(depth*c+y*a+s.distance)
  travel.push([pixels*(x*Math.cos(s.yaw)+z*Math.sin(s.yaw)),pixels*(y*c-depth*a)])
}
const differences=path=>path.slice(1).map((v,i)=>delta(v,path[i]))
const speed=differences(travel),acceleration=differences(speed)
const peak=path=>Math.max(...path.map(v=>Math.hypot(...v)))
report.lens={speedPx:peak(speed),accelerationPx:peak(acceleration)}
assert.ok(report.lens.speedPx<5 && report.lens.accelerationPx<.3,JSON.stringify(report.lens))
const survey=[-.145,-1.57,-3.98]
for(const view of ['film','tilt']){
  let minimum=Infinity,previousY
  for(let frame=111;frame<=(view==='film'?187:221);frame++){
    const t=Math.min(1,(frame-36)/86)
    const pivot=1.59+2.32*t*t*(3-2*t)
    const pitch=view==='film'?0:.45*smooth(181,201,frame)
    const s=stageSpace({frame,yaw:0,pitch,pivot},poses[frame])
    // Turn both the centre and every rotated corner into the lens
    // basis before applying pitch, exactly as turnCamera does.
    const sin=Math.sin(s.yaw),cos=Math.cos(s.yaw)
    const turnYaw=([x,y,z])=>[cos*x+sin*z,y,cos*z-sin*x]
    // Match runtime.js approachPoint for the core and its physical radius.
    const approach=1-smooth(111,159,frame)
    const factor=1+95*approach**2
    const center=add(survey,scale(delta(pos(frame),survey),factor))
    const [x,y,z]=turnYaw(delta(add(s.anchor,center),s.focus))
    const a=Math.sin(s.pitch),c=Math.cos(s.pitch)
    const d=z*c+y*a+s.distance
    const edge=(pos,w)=>w-(1152*Math.abs(pos)+1.1*radius*factor*Math.hypot(w,1152))/d
    let margin=Math.min(edge(x,640),edge(y*c-z*a,352))
    // Avoid a camera-induced bounce. The leading basalt fragment
    // should keep dropping through the opening volley of splatter.
    if(view==='film'&&frame>=181){
      const screenY=352+1152*(y*c-z*a)/d
      if(frame>181)assert.ok(screenY>previousY,'Lens lifts the shard at '+frame)
      previousY=screenY
    }
    if(frame>181){
      margin=Infinity
      const turn=orientation(parts[0],frame)
      for(const {corners} of parts[0].tris)for(const point of corners){
        const [u,v,w]=turnYaw(turn(point))
        const zView=d+w*c+v*a
        assert.ok(zView>0)
        margin=Math.min(margin,640-1152*Math.abs(x+u)/zView,352-1152*Math.abs((y+v)*c-(z+w)*a)/zView)
      }
    }
    minimum=Math.min(minimum,margin)
    // The tilted view keeps the entire shard visible through the skid.
    // Its final resting position is close to the bottom of the frame.
    const clearance=frame<=parts[0].hit?30:0
    assert.ok(d>radius*factor&&margin>clearance,view+' camera margin '+margin+' px at '+frame)
  }
  report[view==='film'?'frameMarginPx':'tiltMarginPx']=minimum
}
console.log(JSON.stringify(report,null,2))
