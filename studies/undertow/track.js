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
// Stroke impulses carry the torso into longer, slowing glides. Net X progress
// through the water is 8.84 m. Tide carries the remaining 55.16 m.
const sweep=glide([[0,0],[19,.76],[37,1.03],[50,1.09],[60,1.11],[70,1.28],
 [79,1.78],[92,2.66],[100,2.79],[114,2.5],[124,2.18],[136,1.94],
 [145,1.45],[159,.26],[171,-.41],[184,-.62],[195,-.45],[208,.22],[217,.95],
 [230,2.04],[239,2.66],[251,3.13],[262,3.63],[279,4.69],[297,5.44],
 [312,5.82],[325,6.45],[341,7.47],[360,8.84]],8.84)
// A single pressure front catches the swimmer ahead of the rim. Let it carry
// the kit first, then bleed the extra lateral and depth speed into the brake.
function carry(f,start,crest,settled){
  const t=f-360*Math.floor(f/360)
  if(t<=start||t>=settled)return 0
  const u=t<crest?(t-start)/(crest-start):(settled-t)/(settled-crest)
  return u*u*u*(10+u*(-15+6*u))
}
export const balanceX=f=>sweep(f)-rail(f)+.32*carry(f,57,78,108)
export const balanceY=glide([[0,-2.77],[23,-2.66],[42,-2.37],[53,-2.11],[58,-1.989],[62,-1.781],[72,-.876],[83,-.353],
 [97,-.189],[112,-.073],[128,.08],[139,.061],[154,.127],[172,.195],[185,.104],
 [198,-.049],[212,-.224],[226,-.32],[243,-.531],[257,-.791],[272,-1.18],
 [290,-1.72],[310,-2.32],[324,-2.65],[342,-2.84],[360,-2.77]])
const depthCourse=glide([[0,10.27],[26,10.49],[48,10.68],[58,10.53],[66,9.56],[78,7.73],[88,6.79],[103,6.34],
 [124,6.51],[142,6.64],[163,6.80],[179,7.07],[197,6.88],[214,6.38],[229,6.49],[244,6.71],
 [254,6.94],[267,7.44],[284,8.21],[303,9.02],[323,9.75],[340,10.08],[360,10.27]])
export const immersion=f=>depthCourse(f)-.46*carry(f,58,80,108)
export const diverDepth=f=>immersion(f)+dolly(f)
export const periodFrame=t=>((24*t%360)+360)%360
