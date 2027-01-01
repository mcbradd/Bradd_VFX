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

// A traveling shot along a 64 m repeat of the kelp corridor.
// Rebase actor coordinates to the eye. Distant stems remain rooted.
export const travel=track([
  [0,-54],[40,-43.5],[92,-31],[132,-23.3],[154,-19.1],[194,-14.0],
  [220,-10.25],[252,-5.62],[268,-3.51],[288,-.81],[312,2.43],
  [326,4.21],[337,5.38],[341,5.75],[346,6.26],[354,8.27],[360,10]
],360,64)
export const diverDepth=track([
  [0,44.5],[10,39],[24,31],[36,25],[48,21],[60,16.1],[69,12.1],
  [75,10.6],[84,10],[93,9.5],[99,8.2],[108,6.75],[119,5.9],
  [133,5.72],[144,5.85],[156,5.9],[166,6.25],[176,6.53],[186,6.27],
  [204,6.16],[228,6.32],[247,6.54],[268,7],[278,8.1],[288,9.4],
  [295,10],[301,10.7],[306,11.3],[313,12.8],[326,21],[337,28.6],
  [346,36],[355,42.9],[360,44.5]
])
export const periodFrame=t=>((24*t%360)+360)%360
