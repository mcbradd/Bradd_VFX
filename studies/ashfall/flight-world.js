import {position} from './spall.js?v=64508'
// Lab metres, +Y down. The angle of view never enters this solve.
// One low-gravity field for the incandescent core and loose slag.
export const ventPoint = [5.845,-2.77,10.6];
export const radius = .163, gravity = 2.7;
const origin = [5.9119,-2.9279,10.5634];
// Same UV (178,414) and face depth (.038) as surface() in hatch.js.
export const panePoint = [-1.28-.176*.31,-1.597,-.94-.176*.951];
const normal = [.951,0,-.31].map(v=>v/Math.hypot(.951,.31));
export const impactPoint = panePoint.map((v,i)=>v+normal[i]*radius);
// Effective Cd*rho*area/(2*mass) for the hot, porous incoming clast.
// The 70 frames from the vent to the pane share one launch velocity.
// Bake the free flight once at module load. 6 samples per frame also
// land exactly on the 1/3-frame release times used by the smoke.
export const drag = .04;
const dt = 1/144;
const launch = [-3.31053104246,-3.83504804091,-5.47187239584];
function rate([,,,vx,vy,vz]){
  const k = -drag*Math.hypot(vx,vy,vz);
  return [vx,vy,vz,k*vx,gravity+k*vy,k*vz];
}
function step(state){
  const next=(k,t)=>state.map((x,i)=>x+k[i]*t);
  const a=rate(state), b=rate(next(a,dt/2));
  const c=rate(next(b,dt/2)), d=rate(next(c,dt));
  return state.map((x,i)=>x+dt*(a[i]+2*b[i]+2*c[i]+d[i])/6);
}
const path=[[...origin,...launch]];
for(let i=0;i<420;i++)path.push(step(path[i]));
// Continuous positions and velocities for shutter samples and wake births.
function inbound(anchor,frame){
  const t=Math.max(0,Math.min(420,(frame-111)*6));
  const j=Math.min(419,Math.floor(t)), u=t-j, v=1-u;
  const a=path[j], b=path[j+1];
  return anchor.map((x,i)=>x+a[i]+(b[i]-a[i])*u*u*(3-2*u)
    +dt*u*v*(v*a[i+3]-u*b[i+3]));
}
if(Math.hypot(...impactPoint.map((x,i)=>path[420][i]-x))>1e-8)
  throw Error('Re-solve the Ashfall launch for the new contact point');
// After the strike this track follows the largest piece of solid
// basalt. Nothing attached to the pane follows the outgoing trajectory.
export function flightRadius(frame){
  const a=Math.max(0,Math.min(1,(frame-181)/4))
  return radius-.065*a*a*(3-2*a)
}
export function flightPoint(anchor,frame) {
  if(frame<181)return inbound(anchor,frame)
  const piece=position(impactPoint,gravity,0,frame)
  return anchor.map((v,i)=>v+piece[i])
}
