// Lab metres, +Y down. The angle of view never enters this solve.
// One low-gravity field for the incandescent core and loose slag.
export const ventPoint = [5.845,-2.77,10.6];
export const radius = .163, gravity = 2.7;
const origin = [5.9119,-2.9279,10.5634];
// Same UV (178,414) and face depth (.038) as surface() in hatch.js.
export const panePoint = [-1.28-.176*.31,-1.597,-.94-.176*.951];
const normal = [.951,0,-.31].map(v=>v/Math.hypot(.951,.31));
export const impactPoint = panePoint.map((v,i)=>v+normal[i]*radius);
const duration = (181-111)/24;
const startY = impactPoint[1];
// First-contact centre heights sampled against the actual clinker
// triangles by tools/ashfall/check-flight.mjs. Roll over a shallow lip.
const ground = [-.2064,-.155,-.1531];
const first = 22/24, second = 10/24, stop = .72;
const v0 = (ground[0]-startY)/first-.5*gravity*first;
const v1 = (ground[1]-ground[0])/second-.5*gravity*second;

// The lip catches the leading edge. Rebound retains a little momentum
// along the wall. Lose speed on each contact and roll with friction.
export function flightPoint(anchor,frame) {
  if(frame<181){
    const t=Math.max(0,frame-111)/24;
    const p=origin.map((v,i)=>anchor[i]+v+(impactPoint[i]-v)*t/duration);
    p[1]+=.5*gravity*t*(t-duration);
    return p;
  }
  const t=(frame-181)/24, drop=Math.min(first,t);
  const bounce=Math.max(0,Math.min(second,t-first));
  const roll=Math.max(0,Math.min(stop,t-first-second));
  const run=drop+.8*bounce+.61*roll*(1-.5*roll/stop);
  let y=startY+drop*(v0+.5*gravity*drop);
  if(t>=first)y=ground[0]+bounce*(v1+.5*gravity*bounce);
  if(t>=first+second){
    const u=roll*(2-roll/stop)/stop;
    const lip=1-(1-3/(stop*24))**2;
    y=u<lip ? ground[1]+.0206*u/lip : -.1344+(ground[2]+.1344)*(u-lip)/(1-lip);
  }
  return [anchor[0]+impactPoint[0]+.418*run,anchor[1]+y,anchor[2]+impactPoint[2]-.227*run];
}
