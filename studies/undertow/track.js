// Exposures at 24 Hz. Piecewise cubic Hermite with bounded tangents
// at local extrema, so pauses in a gesture have no overshoot.
export function track(points,period=360,advance=0){
  const n=points.length-1
  const slopes=points.slice(0,-1).map(([t,v],i)=>(points[i+1][1]-v)/(points[i+1][0]-t))
  const tangent=points.map((_,i)=>{
    const a=slopes[(i+n-1)%n],b=slopes[i%n]
    return a*b>0?2*a*b/(a+b):0
  })
  return frame=>{
    const loops=Math.floor(frame/period),f=frame-loops*period
    let i=0,j=n
    while(j-i>1){
      const k=(i+j)>>1
      if(f<points[k][0])j=k
      else i=k
    }
    const [t,v]=points[i], [end,w]=points[j], h=end-t,u=(f-t)/h
    return advance*loops+v+(w-v)*u*u*(3-2*u)+h*u*(1-u)*((1-u)*tangent[i]-u*tangent[j])
  }
}

// C2 periodic curves. Interpolate in metres in the moving water frame.
// The 15-second take crosses one 64 m repeat of the corridor.
export function glide(points,advance=0){
  const n=points.length-1
  const slopes=points.slice(0,n).map(([f,v],i)=>(points[i+1][1]-v)/(points[i+1][0]-f))
  const speed=slopes.map((v,i)=>{
    const h=(i+n-1)%n,w=slopes[h]
    return v*w>0?2*w*v/(w+v):0
  })
  const polys=slopes.map((m,i)=>{
    const a=speed[i],b=speed[(i+1)%n],h=points[i+1][0]-points[i][0]
    const curvature=(j)=>{
      const k=(j+n-1)%n,u=slopes[k],v=slopes[j]
      return (v-u)*2/(points[k+1][0]-points[k][0]+points[j+1][0]-points[j][0])
    }
    const c=curvature(i)*h*.5,d=curvature((i+1)%n)*h*.5
    return [1/h,a,c,10*m-6*a-4*b-3*c+d,-15*m+8*a+7*b+3*c-2*d,6*m-3*a-3*b-c+d]
  })
  return frame=>{
    const cycles=Math.floor(frame/360),f=frame-cycles*360
    let i=0,j=n
    while(i+1<j){const k=(i+j)>>1;if(f<points[k][0])j=k;else i=k}
    const [r,a,b,c,d,e]=polys[i],t=f-points[i][0],u=t*r
    return cycles*advance+points[i][1]+t*(a+u*(b+u*(c+u*(d+u*e))))
  }
}
export const drift=track([[0,0],[42,8.6],[55,11.5],[90,20.2],[119,26.81],[155,34.06],
  [172,36.46],[195,38.71],[265,45.26],[308,47.76],[337,50.76],[360,55.16]],360,55.16)
// Actual dolly move. Air, particulates, animals and kelp all see the same move.
export const dolly=glide([[0,10.7],[22,9.16],[45,5.77],[68,3.19],[92,1.85],
 [126,.12],[159,0],[201,.21],[242,.65],[267,1.36],[290,3.21],[316,6.32],[342,9.96],[360,10.7]])
const rail=glide([[0,.48],[34,1.12],[67,1.50],[91,1.08],[115,.72],[139,.59],
  [158,.71],[181,.86],[204,1.73],[235,3.46],[265,5.03],[287,6.52],
  [314,8.04],[339,8.77],[360,9.32]],8.84)
export const travel=f=>drift(f)+rail(f)-54
// A cycle counts both feet. The same fin velocities drive translation and the
// load on the flexible blade. Speeds are relative to the moving water column.
const turns=glide([[0,.08],[32,1.19],[57,2.16],[85,2.88],[111,4.06],[131,4.70],
 [154,5.81],[178,6.58],[204,7.85],[232,9.14],[253,9.83],[283,11.23],
 [306,11.92],[343,13.48],[360,14.08]],14)
const work=glide([[0,.68],[12,.51],[26,.83],[41,.63],[54,.31],[60,0],[84,0],
 [97,.66],[106,.96],[117,.52],[126,.21],[133,.75],[145,1.06],[154,.91],
 [164,.53],[174,.70],[188,1.04],[208,1.02],[221,.91],[234,.69],[241,.32],
 [247,.38],[261,.98],[277,.85],[286,.58],[299,.31],[307,.64],[323,.95],
 [332,.89],[347,.98],[360,.68]])
const steer=glide([[0,.15],[18,.3],[37,.05],[57,0],[84,0],[96,-.84],[105,-.49],
 [119,-.08],[134,.04],[146,.46],[159,.95],[171,1],[184,.84],[200,.12],
 [214,-.13],[252,-.25],[282,-.28],[300,.23],[326,.51],[348,.32],[360,.15]])
const k=Math.PI/180
function strokeSample(f,s){
 const phase=2*Math.PI*turns(f)+(s>0?Math.PI-.08:0)
 const w=work(f),rudder=steer(f)
 const load=w*(1-.21*s*rudder)
 const upper=-8+19.8*load*Math.cos(phase)-2.7*s*rudder
 // The thigh comes forward while the calf is still recovering. The knee
 // straightens into the power stroke and softens again before the return.
 const flex=16+load*(5.5+12.8*Math.cos(phase-.85))+7*Math.max(0,s*rudder)
 const shin=upper+flex
 const foot=-3+load*(24*Math.cos(phase-.87))+4*s*rudder
 const spread=4.1+2.3*load*(1+Math.sin(phase-.46))+Math.abs(rudder)*(5.6+4.2*s*Math.sign(rudder))
 return [upper,flex,foot,spread,-.432*Math.sin(upper*k)-.406*Math.sin(shin*k)-.28*Math.sin(foot*k)]
}
const N=1440
function curve(values){
 return f=>{
   const t=f*4,j=Math.floor(t),u=t-j,i=((j%N)+N)%N
   const a=values[(i+N-1)%N],b=values[i],c=values[(i+1)%N],d=values[(i+2)%N]
   return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))
 }
}
function motor(side){
 const table=Array.from({length:N},(_,i)=>strokeSample(i/4,side))
 const [hip,knee,sole,flaring,sweep]=[0,1,2,3,4].map(j=>curve(table.map(row=>row[j])))
 const velocity=f=>(sweep(f+.5)-sweep(f-.5))*24
 return {hip,knee,sole,flaring,velocity,drag:f=>-Math.tanh(velocity(f)*.46)}
}
export const flutter=[motor(-1),motor(1)]
export const rudder=f=>steer(f)
export const effort=f=>work(f)
// Accumulate momentum in quarter exposures. Low drag on recovery and a
// broadside blade on the downstroke produce unequal impulses. Keep the
// current separate so a drifting body does not kick to keep up with it.
function swimClock(){
 const speed=new Float64Array(N)
 let v=0
 for(let i=0;i<N*3;i++){
   const f=(i%N)/4
   let push=0
   for(const leg of flutter){
     const cross=leg.velocity(f-.85)
     push+=cross*cross*(cross>0?1:.48)
   }
   v+=(.77*push-1.02*v*Math.abs(v))/96
   speed[i%N]=v
 }
 // Time the intended route by the distance covered under that effort.
 // Use broad overlapping windows at the brake and at the end of each run.
 const remap=new Float64Array(N)
 const marks=[98,126,169,198,241,301,351,393,415]
 for(let j=1;j<marks.length;j++){
   const a=4*marks[j-1],b=4*marks[j]
   let total=0,d=0
   for(let i=a;i<b;i++)total+=speed[i%N]
   for(let i=a;i<b;i++){
     remap[i%N]=((b-a)*d/total-(i-a))*.25
     d+=speed[i%N]
   }
 }
 // Blend the segment boundaries, then recover the high frequency pulses
 // at the fin catches. The unpowered surge retains its own motion.
 const smooth=new Float64Array(N)
 for(let i=0;i<N;i++){
   let sum=0,weight=0
   for(let j=-40;j<=40;j++){
     const g=Math.exp(-j*j/300)
     sum+=g*remap[(i+j+N)%N];weight+=g
   }
   smooth[i]=.44*sum/weight+.56*remap[i]
 }
 const delta=curve(Array.from(smooth,(v,i)=>(smooth[(i+N-2)%N]+4*smooth[(i+N-1)%N]+6*v+4*smooth[(i+1)%N]+smooth[(i+2)%N])/16))
 return f=>f+delta(f)
}
export const swimTime=swimClock()


const sweep=glide([[0,0],[17,.71],[28,.94],[42,1.06],[52,1.09],[60,1.11],[70,1.28],
 [79,1.78],[92,2.66],[99,2.76],[114,2.46],[126,2.12],[135,1.86],
 [146,1.16],[157,.5],[166,.05],[174,-.08],[181,.014],[190,.34],[201,.86],[212,1.42],
 [226,2.39],[241,3.12],[251,3.48],[264,4.1],[278,4.92],[293,5.48],
 [305,5.81],[322,6.51],[336,7.4],[350,8.33],[360,8.84]],8.84)
// A single pressure front catches the swimmer ahead of the rim. Let it carry
// the kit first, then bleed the extra lateral and depth speed into the brake.
function carry(f,start,crest,settled){
  const t=f-360*Math.floor(f/360)
  if(t<=start||t>=settled)return 0
  const u=t<crest?(t-start)/(crest-start):(settled-t)/(settled-crest)
  return u*u*u*(10+u*(-15+6*u))
}
const heave=glide([[0,-2.77],[23,-2.66],[42,-2.37],[53,-2.11],[58,-1.989],[62,-1.781],[72,-.876],[83,-.353],
 [97,-.189],[112,-.073],[128,.08],[142,.06],[156,.128],[172,.205],[184,.07],
 [199,-.103],[212,-.26],[226,-.32],[243,-.531],[257,-.791],[272,-1.13],
 [290,-1.66],[310,-2.24],[324,-2.58],[342,-2.82],[360,-2.77]])
const depthCourse=glide([[0,10.27],[21,10.45],[44,10.65],[58,10.53],[66,9.56],[78,7.73],[88,6.79],[103,6.34],
 [124,6.51],[140,6.62],[155,6.81],[166,7.27],[177,7.71],[188,7.84],[200,7.73],[214,7.61],
 [228,7.51],[239,7.54],[251,7.69],[269,8.08],[285,8.59],[303,9.12],[323,9.72],[340,10.07],[360,10.27]])
// Water entrained around the chest keeps the centre travelling after a
// catch. Filter the periodic path in water space, never the camera motion.
// The impulse in front of the mouth has its own ballistic trajectory.
function inertia(route,advance=0){
 const samples=new Float64Array(N)
 for(let i=0;i<N;i++)samples[i]=route(swimTime(i/4))-advance*i/N
 const weights=Array.from({length:97},(_,j)=>Math.exp(-.5*((j-48)/15.4)**2))
 const sum=weights.reduce((a,b)=>a+b,0)
 const response=curve(Array.from(samples,(_,i)=>{
    let x=0
    for(let j=0;j<weights.length;j++)x+=weights[j]*samples[(i+j-48+N)%N]
    return x/sum
 }))
 return f=>{
   const t=f-Math.floor(f/360)*360
   const fade=u=>u*u*u*(10+u*(-15+6*u))
   const blend=t<40||t>109?1:t<55?fade((55-t)/15):t>92?fade((t-92)/17):0
   return (1-blend)*route(f)+blend*(response(f)+advance*f/360)
 }
}
const swimX=inertia(sweep,8.84),swimY=inertia(heave),swimZ=inertia(depthCourse)
export const balanceX=f=>swimX(f)-rail(f)+.32*carry(f,57,78,108)
export const balanceY=swimY
export const immersion=f=>swimZ(f)-.46*carry(f,58,80,108)
export const diverDepth=f=>immersion(f)+dolly(f)
export const periodFrame=t=>((24*t%360)+360)%360
