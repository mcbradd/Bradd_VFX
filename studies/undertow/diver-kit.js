import * as T from '../realtime/vendor/three.module.js'
import {V,group,rad} from './diver-shape.js?v=4391753383564911'
export function dressHead(g,{grid,section:S,oval:O,tube:P,ring:R}){
 const hood=group(g,'D2.hood')
 S(hood,'D2.hood.cowl',1,[[129,12,15,-7],[126,33,41,-7],[115,58,65,-7],[96,77,87,-6],[71,89,103,-6],[40,95,111,-6],[5,96,109,-7],[-24,93,103,-10],[-53,85,94,-11],[-76,77,89,-6],[-96,70,83,3],[-110,59,67,15],[-121,44,49,19],[-124,18,25,21]],28)
 // The cheek plane sweeps around both sockets. Paired hollows, cheekbones, philtrum and chin.
 const face=S(hood,'D2.face.cheeks',0,[[65,39,24,69],[55,56,30,70],[42,67,35,69],[30,73,37,69],[21,75,40,69],[13,76,40,68],[6,76,40,68],[-3,76,41,68],[-13,75,44,67],[-21,74,45,67],[-32,69,45,66],[-42,65,46,64],[-53,62,46,64],[-62,58,46,64],[-72,54,45,64],[-78,51,44,64],[-85,48,44,63],[-95,41,42,62],[-103,34,37,61],[-109,22,28,60],[-113,13,19,60]],48,.76)
 const a=face.geometry.attributes.position
 for(let i=0;i<a.count;i++){
   const x=Math.abs(a.getX(i))*1000,y=a.getY(i)*1000,z=a.getZ(i)
   if(z<.065)continue
   const bulb=(u,v,w,d)=>Math.exp(-(((x-u)/w)**2+((y-v)/d)**2))
   a.setZ(i,z+.001*(7*bulb(0,39,26,17)+6*bulb(39,23,25,11)-9*bulb(37,5,21,13)+4*bulb(43,-20,21,16)+4*bulb(3,-87,16,9)+5*bulb(1,-19,12,26)-4*bulb(24,-50,8,13)))
 }
 face.geometry.computeVertexNormals()
 S(hood,'D2.face.nose',0,[[15,6,5,105],[5,8,7,107],[-13,9,10,110],[-23,11,13,112],[-31,13,14,115],[-36,16,12,115],[-39,17,9,114],[-43,11,6,112],[-46,6,4,108]],20,.84)
 P(hood,'D2.face.lips',4,[[-.028,-.067,.105],[-.021,-.064,.109],[-.009,-.061,.111],[0,-.063,.113],[.009,-.061,.111],[.021,-.064,.109],[.028,-.067,.105]],[.001,.003,.004,.004,.004,.003,.001],10,3)
 P(hood,'D2.face.lowerLip',4,[[-.026,-.068,.105],[-.015,-.069,.11],[0,-.071,.112],[.015,-.069,.11],[.026,-.068,.105]],[.001,.003,.005,.003,.001],10,3)
 const goggles=group(g,'D2.mask',0,.002,.118)
 S(goggles,'D2.mask.bridge',1,[[20,11,16],[-8,11,19],[-39,23,23],[-51,22,19],[-56,18,16]],14,.64)
 for(const s of [-1,1]){
   const side=s<0?'R':'L',lens=group(goggles,'D2.mask.'+side,s*.043,.001,-.008)
   lens.rotation.y=s*.29
   P(hood,'D2.face.brow'+side,4,[[s*.015,.018,.107],[s*.025,.021,.109],[s*.04,.025,.107],[s*.054,.024,.1],[s*.063,.017,.093]],[.002,.004,.0045,.003,.001],10,3)
   O(hood,'D2.face.sclera'+side,3,s*.037,.003,.099,.0175,.008,.0115)
   O(hood,'D2.face.eye'+side,2,s*.037,.003,.110,.0056,.0058,.0022)
   for(const upper of [-1,1]){
     const lid=[]
     for(let q=-4;q<=4;q++){
       const x=q/4
       lid.push([s*.037+.017*x,.003+upper*.0075*(1-x*x)+s*.001*x,.108-.005*x*x])
     }
     P(hood,'D2.face.lid'+side+upper,0,lid,upper>0?.0036:.0028,8,2)
   }
   // One continuous annular gasket. Its outer and inner walls meet at the lip and face seal.
   // The glass spans the aperture separately so the eyes remain visible through it.
   const profile=[[39,16],[35,31],[23,41],[-5,44],[-27,32],[-32,16],[-25,5],[-10,0],[6,-1],[34,4]]
   const path=new T.CatmullRomCurve3(profile.map(([h,x])=>V(s*(x*1.77-36)*.001,h*.001,0)),true,'catmullrom',.44)
   const outline=Array.from({length:41},(_,j)=>path.getPoint(s>0?1-j/40:j/40))
   function seal(label,tone,rows,ends=false){
     const G=grid(lens,'D2.mask.'+label+side,tone,rows.length,40,false,ends)
     rows.forEach(([r,z],i)=>outline.forEach((u,j)=>G.pos.setXYZ(i*41+j,u.x*r,u.y*r,z*.001)))
     G.finish()
   }
   seal('skirt',2,[[1.08,-37],[1.12,-32],[1.10,3],[1.07,20],[.96,22],[.88,19],[.89,6],[.92,-35],[1.08,-37]])
   seal('rim',3,[[1.035,19],[1.065,21],[1.04,25],[.985,27],[.915,27],[.88,24],[.89,21],[1.035,19]])
   seal('glass',5,[[.935,21],[.935,23],[.86,24]],true)
   O(lens,'D2.mask.hinge'+side,1,s*.042,.006,-.013,.013,.017,.011)
   for(const h of [-1,1])P(g,'D2.mask.strap'+side+h,2,[[s*.083,.009,.084],[s*.095,.014,.046],[s*.098,.023+h*.009,-.007],[s*.084,.026+h*.014,-.062],[s*.044,.03+h*.021,-.107],[0,.031+h*.023,-.115]],.008,8,3)
 }
 const reg=group(g,'D2.regulator',0,-.077,.142)
 O(reg,'D2.regulator.bite',2,0,.003,-.03,.024,.013,.023)
 O(reg,'D2.regulator.demand',2,0,0,0,.048,.041,.027)
 R(reg,'D2.regulator.guard',1,0,0,.021,.031,.0055,1)
 O(reg,'D2.regulator.purge',4,0,0,.021,.026,.026,.007)
 P(reg,'D2.regulator.exhaust',2,[[-.056,-.026,-.018],[-.032,-.036,-.009],[0,-.037,-.002],[.032,-.036,-.009],[.056,-.026,-.018]],.011,10)
 O(reg,'D2.regulator.socket',1,-.047,0,-.005,.019,.014,.015)
}
export function dressBody(g,{grid,section:S,oval:O,tube:P,ring:R}){
 S(g,'D1.body.suit',0,[[128,47,49,11],[103,92,81,5],[80,132,101],[48,183,112],[10,203,124],[-43,196,132,5],[-94,182,132,7],[-150,164,120,5],[-226,146,109,1],[-305,140,108,-3],[-360,150,115,-6],[-428,177,126,-11]],20,1,"top")
 S(g,'D1.suit.collar',1,[[127,83,82,14],[117,99,89,8],[101,118,96,4],[89,125,98,2]],20)
 const b=group(g,'D3.vest')
 S(b,'D3.vest.bladders',1,[[70,113,48,-74],[42,164,66,-89],[-42,192,72,-103],[-167,182,69,-101],[-242,177,76,-95],[-344,192,75,-95],[-408,184,61,-88],[-430,152,45,-79]],20,.67)
 S(b,'D3.vest.wrap',1,[[-216,148,123],[-228,174,135],[-275,186,147],[-360,187,148],[-392,172,133]],24,.77)
 S(b,'D3.harness.waist',2,[[-336,191,154],[-398,188,152]],24,.78)
 O(b,'D3.harness.buckle',4,0,-.365,.153,.055,.036,.014)
 function webbing(name,path,axis,w){
  const spline=new T.CatmullRomCurve3(path.map(v=>V(...v)),false,'catmullrom',.4)
  const n=path.length*5,G=grid(b,name,2,n+1,8)
  const outline=[[-w,.004],[-w-.002,0],[-w,-.004],[-w+.005,-.005],[w,-.004],[w+.002,0],[w,.004],[w-.005,.005],[-w,.004]]
  for(let i=0;i<=n;i++){
    const p=spline.getPoint(i/n),t=spline.getTangent(i/n),h=axis.clone().cross(t).normalize(),u=t.clone().cross(h).normalize()
    outline.slice().reverse().forEach(([a,b],j)=>{
      const q=p.clone().addScaledVector(u,a).addScaledVector(h,b)
      G.pos.setXYZ(i*9+j,q.x,q.y,q.z)
    })
  }
  G.finish()
 }
 webbing('D3.harness.chest',[[-.125,-.128,.121],[0,-.132,.144],[.125,-.128,.121]],V(0,1,0),.017)
 O(b,'D3.harness.latch',3,0,-.132,.146,.023,.018,.009)
 for(const s of [-1,1]){
  const id=s<0?'R':'L'
  webbing('D3.harness.webbing'+id,[[.128*s,-.183,-.135],[.129*s,.028,-.118],[.113*s,.081,-.04],[.114*s,.084,.055],[.126*s,.041,.1],[.123*s,-.122,.122],[.114*s,-.233,.124],[.154*s,-.346,.099]],V(1,0,0),.031)
  O(b,'D3.harness.adjuster'+id,4,s*.122,-.109,.126,.032,.042,.031)
  const pocket=group(b,'D3.vest.panel'+id,s*.171,-.317,.022)
  S(pocket,'D3.vest.pocket'+id,1,[[104,19,55],[95,32,82],[78,39,99],[44,42,103],[-75,38,99],[-94,31,86],[-100,18,72]],20,.61)
  S(pocket,'D3.vest.flap'+id,5,[[87,41,103],[77,46,107],[57,45,108],[46,42,105]],18,.68)
  P(b,'D3.vest.piping'+id,3,[[s*.169,-.22,-.024],[s*.217,-.25,.019],[s*.216,-.316,.042],[s*.208,-.382,.074]],.0038)
  P(b,'D3.harness.saddle'+id,5,[[s*.071,-.003,-.166],[s*.071,-.177,-.166],[s*.071,-.36,-.166]],.025,10)
 }
 S(b,'D3.harness.plate',5,[[49,70,18,-151],[15,106,23,-157],[-364,106,22,-163],[-407,91,19,-160]],16,.4)
 const bottle=group(g,'D3.cylinder',0,.016,-.269)
 S(bottle,'D3.cylinder.shell',3,[[0,23],[-3,41],[-10,60],[-24,77],[-41,90],[-57,96],[-73,98],[-510,98],[-538,97],[-565,86],[-583,56],[-591,19]],32)
 // The rear cam strap clings to the shell and returns to both plate ears.
 const span=36,cols=8,loop=grid(bottle,'D3.harness.loop',2,span+3,cols)
 for(let i=-1;i<=span+1;i++){
  const a=Math.PI*Math.max(0,Math.min(span,i))/span
  // Tangent through the arc is (+sin,0,-cos). Cross-section profile is wound around this tangent.
  const profile=[[0,-.027],[.001,-.029],[.004,-.029],[.005,-.027],[.005,.027],[.004,.029],[.001,.029],[0,.027],[0,-.027]]
  for(let j=0;j<=cols;j++){
    const [r,y]=profile[j],q=.0982+r
    loop.pos.setXYZ((i+1)*(cols+1)+j,-q*Math.cos(a),-.166+y,i<0||i>span?.116:-q*Math.sin(a))
  }
 }
 loop.finish()
 for(const s of [-1,1]){
  const buckle=group(bottle,'D3.bands.webbing'+(s<0?'R':'L'),s*.102,-.166,.071)
  S(buckle,'D3.bands.buckle'+s,1,[[34,6,18],[29,9,22],[-29,9,22],[-34,6,18]],12,.52)
  S(buckle,'D3.bands.slider'+s,2,[[25,10,11],[-25,10,11]],12,.5)
 }
 S(bottle,'D3.bands.heel',2,[[-480,97],[-482,101],[-488,102],[-567,102],[-584,98],[-592,88],[-596,79],[-596,66],[-593,59]],32)
 S(bottle,'D3.valve.stem',4,[[79,19],[69,24],[26,20],[22,28],[5,28],[-3,31]],16)
 P(bottle,'D3.valve.firstStage',2,[[-.061,.058,0],[0,.058,0],[.064,.058,0]],.019,14)
 S(bottle,'D3.valve.wheel',2,[[113,18],[110,28],[82,28],[81,15],[72,11]],12)
 O(bottle,'D3.valve.feedR',4,-.061,.058,0,.014,.014,.015)
 O(bottle,'D3.valve.feedL',4,.061,.058,0,.014,.014,.015)
 O(bottle,'D3.valve.feedConsole',4,-.022,.056,.02,.012,.014,.017)
 P(b,'D3.hoses.inflator',2,[[.061,.074,-.269],[.216,.088,-.23],[.314,.039,-.156],[.326,-.103,-.141],[.269,-.195,-.146],[.186,-.242,-.128]],.012,10,5)
 O(b,'D3.hoses.inlet',5,.186,-.242,-.128,.027,.024,.024)
 P(b,'D3.hoses.console',2,[[-.022,.073,-.249],[-.091,.12,-.178],[-.138,.11,-.046],[-.127,.102,.081],[-.104,.021,.142],[-.084,-.021,.159]],.009,9,4)
 P(b,'D3.hoses.sleeve',4,[[-.084,-.021,.159],[-.089,-.143,.19],[-.119,-.248,.245],[-.134,-.349,.276]],.009,9,4)
 P(b,'D3.instruments.keeper',2,[[-.142,-.265,.12],[-.152,-.265,.237],[-.12,-.265,.26]],.009)
 O(b,'D3.instruments.gauge',2,-.134,-.375,.282,.046,.046,.024)
 O(b,'D3.instruments.dial',4,-.134,-.375,.301,.039,.039,.007)
 P(b,'D3.instruments.clip',2,[[.126,-.375,.115],[.14,-.447,.168],[.142,-.512,.18]],[.008,.021,.019],10)
}
