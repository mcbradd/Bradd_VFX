function driver(T,w,m){
  // The face remains behind the smoked visor. The reel gives only a helmet
  // silhouette and a soft warm reflection through the left-hand glass.
  const x=-.326
  const oval=(p,scale,mat,segments=20)=>{
    const g=new T.SphereGeometry(1,segments,14)
    g.scale(...scale)
    g.translate(...p)
    w.append(g,mat)
  }
  oval([x,1.477,-.198],[.191,.253,.142],m.cabin)
  oval([x,1.621,-.179],[.215,.127,.128],m.seat)
  w.rod([x,1.643,-.192],[x,1.753,-.193],.083,m.frame,24)
  w.rod([x,1.686,-.192],[x,1.719,-.192],.119,m.hub,24)
  const helmet=[x,1.845,-.184]
  oval(helmet,[.152,.169,.171],m.hub,32)
  // Visor follows the contour of the face aperture. The chin bar and pivots
  // enclose the lower edge and give the helmet a recognizable profile.
  const shield=[],rim=[]
  for(let i=0;i<=7;i++){
    const angle=-.51+i*.137
    const row=[]
    for(let j=0;j<=16;j++){
      const sweep=-1.19+j*2.38/16
      const p=[x+.155*Math.sin(sweep)*Math.cos(angle),1.845+.172*Math.sin(angle),-.184+.177*Math.cos(sweep)*Math.cos(angle)]
      row.push(p)
    }
    shield.push(row)
    if(i===0||i===7)rim.push(row)
  }
  w.skin(shield,m.frame)
  for(const row of rim)w.pipe(row,.005,m.steel)
  w.housing([x,1.764,-.057],[.181,.074,.096],.031,m.hub,[-.17,0,0])
  for(const side of [-1,1]){
    const cheek=x+side*.147
    w.rod([cheek,1.845,-.140],[cheek+side*.012,1.845,-.140],.027,m.cabin,20)
    w.rod([cheek+side*.012,1.845,-.140],[cheek+side*.017,1.845,-.140],.012,m.chrome,12)
    w.pipe([[x+side*.08,1.684,-.263],[x+side*.112,1.606,-.074],[x+side*.104,1.497,-.035],[x+side*.091,1.372,-.067]],.020,m.hub)
    w.housing([x+side*.104,1.528,-.055],[.045,.061,.018],.007,m.steel,[-.10,0,0])
    const arm=x+side*.18
    const elbow=[x+side*.226,1.387,.064]
    const grip=[x+side*.140,1.669,.363]
    w.pipe([[arm,1.615,-.174],[arm+side*.036,1.549,-.106],elbow],.073,m.seat)
    w.pipe([elbow,[x+side*.219,1.442,.171],[x+side*.174,1.589,.302],grip],.052,m.cabin)
    w.rod([x+side*.167,1.590,.298],grip,.056,m.frame,16)
    oval(grip,[.052,.066,.043],m.hub,16)
    for(let j=0;j<3;j++)w.rod([grip[0],grip[1]+(j-1)*.025,.393],[grip[0]-side*.038,grip[1]+(j-1)*.025,.409],.013,m.frame,8)
    w.pipe([[x+side*.086,1.344,-.154],[x+side*.098,1.278,.158],[x+side*.096,1.266,.301]],.081,m.cabin)
    w.pipe([[x+side*.096,1.266,.301],[x+side*.087,1.147,.452],[x+side*.080,1.100,.499]],.060,m.frame)
    w.housing([x+side*.080,1.110,.561],[.107,.088,.211],.033,m.hub,[-.22,0,0])
  }
}

export function controls(T,w,m){
  // An enclosed rear bulkhead protects the engine bay. The padded roof and
  // return strips fit behind the transparent glazing and door seals.
  w.housing([0,1.568,-.675],[1.20,1.023,.066],.030,m.cabin)
  w.housing([0,2.128,-.106],[1.035,.055,.957],.026,m.cabin)
  w.housing([0,1.130,-.615],[1.195,.135,.178],.030,m.frame)
  for(const side of [-1,1]){
    const x=side*.539
    w.rod([x,1.075,-.643],[x,2.040,-.632],.025,m.hub)
    w.housing([side*.412,1.107,.638],[.212,.043,.192],.019,m.frame)
    w.housing([side*.563,1.551,.559],[.122,.117,.217],.022,m.hub)
    for(const z of [-.66,.54])w.housing([side*.529,1.153,z],[.096,.132,.125],.020,m.frame)
  }
  // Instrument hood, binnacle, two gauges and center-bank switches.
  w.housing([-.322,1.712,.542],[.341,.129,.176],.028,m.frame,[-.14,0,0])
  for(const x of [-.394,-.251]){
    w.rod([x,1.707,.477],[x,1.707,.451],.059,m.hub,26)
    w.rod([x,1.707,.451],[x,1.707,.447],.051,m.vent,26)
    w.rod([x,1.707,.447],[x,1.707,.443],.012,m.chrome,12)
    w.rod([x,1.707,.442],[x+.026,1.727,.442],.004,m.spring,8)
    for(let i=0;i<8;i++){
      const a=1.15+i*.56
      w.rod([x+.040*Math.cos(a),1.707+.040*Math.sin(a),.445],[x+.047*Math.cos(a),1.707+.047*Math.sin(a),.445],.002,m.chrome,5)
    }
  }
  w.housing([.079,1.616,.496],[.285,.143,.108],.024,m.hub,[-.15,0,0])
  for(let j=-2;j<=2;j++)w.housing([.079+j*.041,1.598,.437],[.025,.041,.021],.006,m.frame,[-.14,0,0])
  w.housing([.073,1.635,.441],[.205,.034,.018],.006,m.vent,[-.14,0,0])
  w.rod([-.01,1.391,.243],[-.037,1.483,.218],.015,m.steel,14)
  w.housing([-.040,1.506,.214],[.063,.084,.068],.025,m.frame)
  for(const x of [-.398,-.275]){
    w.rod([x,1.092,.582],[x,1.188,.667],.013,m.steel,8)
    w.housing([x,1.164,.606],[.081,.106,.032],.013,m.hub,[-.24,0,0])
  }
  // Interior mirror and bracket mount directly to the upper screen rail.
  w.rod([0,2.114,.381],[0,2.030,.402],.013,m.frame)
  w.housing([0,2.023,.401],[.256,.083,.044],.016,m.hub)
  w.housing([0,2.023,.376],[.211,.059,.012],.006,m.steel)
  driver(T,w,m)
}
