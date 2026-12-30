// One flight in lab metres, Y down. The clast emerges through the throat.
// These world-space keys fit the measured silhouettes under the moving boom.
// Impact is a velocity discontinuity. Smoke keeps its release position.
export const ventPoint = [5.845,-2.77,10.6];
const path = [
  [111,5.9119,-2.9279,10.5634],
  [115,5.2300,-3.3329,9.2856],
  [121,4.1805,-3.9727,7.4609],
  [127,3.3311,-4.3778,5.8433],
  [133,2.6403,-4.5350,4.5114],
  [140,2.0094,-4.6002,3.2231],
  [146,1.4898,-4.4850,2.3297],
  [152,0.9773,-4.2571,1.5521],
  [159,0.4152,-3.8309,0.7079],
  [164,0.0081,-3.4245,0.1228],
  [168,-0.3115,-3.0664,-0.3367],
  [171,-0.5397,-2.7631,-0.6573],
  [174,-0.7565,-2.3808,-0.9198],
  [177,-0.9567,-1.9530,-1.1119],
  [179,-1.0841,-1.6682,-1.1958],
  [181,-1.1691,-1.4684,-1.2470],
  [184,-1.1622,-1.5069,-1.3206],
  [189,-1.1458,-1.5179,-1.4065],
  [194,-1.0892,-1.4852,-1.4390],
  [199,-1.0107,-1.4132,-1.4384],
  [204,-0.9290,-1.2663,-1.4253],
  [209,-0.8463,-1.0567,-1.4091],
  [214,-0.7562,-0.8046,-1.3935],
  [219,-.642,-.47,-1.371],
  [224,-.569,-.165,-1.355],
  [228,-.532,-.231,-1.35],
  [232,-.502,-.165,-1.346],
  [237,-.478,-.165,-1.345],
  [248,-.46,-.165,-1.345],
  [260,-.46,-.165,-1.345],
];
const impact = path.findIndex(p => p[0]===181);
export const impactPoint = path[impact].slice(1);
const slopes = path.map((p,i)=>{
  const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
  return p.map((v,j)=>(b[j]-a[j])/(b[0]-a[0]));
});

export function flightPoint(anchor,frame) {
  const f=Math.max(111,Math.min(248,frame));
  let i=1;
  while(path[i][0]<f)i++;
  const a=path[i-1],b=path[i],span=b[0]-a[0],u=(f-a[0])/span;
  const h=u*u*(3-2*u);
  const pos=[0,0,0];
  for(let j=1;j<=3;j++){
    const secant=(b[j]-a[j])/span;
    const m0=i===impact+1?secant:slopes[i-1][j];
    const m1=i===impact?secant:slopes[i][j];
    // Short ballistic bounce, then roll to rest on the scree.
    const ground=j===2 && a[0]>=224;
    const v0=!ground?m0:a[0]===224?-.033:0;
    const v1=!ground?m1:b[0]===232?.033:0;
    pos[j-1]=anchor[j-1]+a[j]+h*(b[j]-a[j])+span*u*(1-u)*((1-u)*v0-u*v1);
  }
  return pos;
}
