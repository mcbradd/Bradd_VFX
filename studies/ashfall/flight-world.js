// Stage coordinates in metres, with +Y down. The vent and the sill
// share the same origin even when the tracked camera moves.
export const ventPoint = [6.55,-2.15,10.6];
export const impactPoint = [-1.151,-1.385,-.98];

export function flightPoint(anchor, frame) {
  const t = Math.max(0,Math.min(1,(frame-111)/70));
  const point = ventPoint.map((v,i)=>anchor[i]+v+(impactPoint[i]-v)*t);
  point[1] -= 10.8*t*(1-t);
  return point;
}
