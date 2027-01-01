// Fixed setups in stage metres and radians. Pivot at the actor's depth.
// Cut on glove release, then once the fragment has landed. Keep the
// flight, broken pane and sleeve strike in the same uninterrupted view.
export function treatment(s){
  const [x,y,z,yaw,pitch]=s.frame<68
    ? [1.11,1.44,2.84,.36,.012]
    : s.frame<213
      ? [.51,2.04,5.80,-.04,-.185]
      : [.49,1.40,3.33,-.042,-.046]
  s.anchor=[x,y,z]
  s.focus=[0,0,z]
  s.distance=z
  // Ring the tripod head about its optical centre. Amplitudes are
  // expressed as offsets in the 1280 x 704 reference frame. No random
  // state, no residual drift, and an exact return to the original plate.
  let dx=0,dy=0
  function kick(frame,length,h,v,rate){
    const t=s.frame-frame
    if(t<0||t>=length)return
    const decay=(1-t/length)**2
    dx+=h*decay*Math.cos(rate*t)
    dy+=v*decay*Math.cos(rate*1.21*t)
  }
  kick(111,11,1.6,4.2,1.04)   // vent
  kick(181,9,-7.6,6.3,1.52)   // glass
  kick(193,5,1.9,-1.3,1.67)   // cuff
  kick(331,8,1.0,2.5,1.04)    // distant repeat
  s.yaw=yaw+dx/1152
  s.pitch=pitch+dy/1152
  if(dx||dy){
    const axis=(a,b)=>[-Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)]
    const before=axis(yaw,pitch),after=axis(s.yaw,s.pitch)
    s.focus=s.focus.map((v,i)=>v+z*(after[i]-before[i]))
  }
}
