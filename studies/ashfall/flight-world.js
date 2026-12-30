// One flight in lab metres, Y down. The clast emerges through the throat.
// These world-space keys fit the measured silhouettes under the moving boom.
// Impact is a velocity discontinuity. Smoke keeps its release position.
export const ventPoint = [5.845,-2.77,10.6];
const path = [
  [111,5.9089,-2.9410,10.5633],
  [115,5.2283,-3.3469,9.2887],
  [121,4.1818,-3.9816,7.4687],
  [127,3.3342,-4.3887,5.8536],
  [133,2.6422,-4.5778,4.5175],
  [140,2.0090,-4.6983,3.2219],
  [146,1.4886,-4.6203,2.3245],
  [152,0.9765,-4.4023,1.5478],
  [159,0.4141,-3.9736,0.6992],
  [164,0.0071,-3.5628,0.1033],
  [168,-0.3112,-3.1804,-0.3610],
  [171,-0.5381,-2.8433,-0.6792],
  [174,-0.7541,-2.4234,-0.9354],
  [177,-0.9546,-1.9662,-1.1198],
  [179,-1.0681,-1.6945,-1.1981],
  [181,-1.1705,-1.4660,-1.2434],
  [184,-1.1288,-1.4646,-1.2133],
  [189,-1.0556,-1.4521,-1.1593],
  [194,-0.9972,-1.4279,-1.1252],
  [199,-0.9719,-1.3607,-1.1258],
  [204,-0.9125,-1.2256,-1.1395],
  [209,-0.8231,-1.0210,-1.1597],
  [214,-0.7221,-0.7713,-1.1854],
  [219,-.642,-.47,-1.206],
  [224,-.569,-.165,-1.24],
  [228,-.532,-.231,-1.271],
  [232,-.502,-.165,-1.296],
  [237,-.478,-.165,-1.33],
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
