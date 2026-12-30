// The recessed rear powertrain sits inside the side rails, clear of the
// wheel sweep. Exhaust and coolant plumbing meet the carrier at each end.
export function engine(T,w,m){
  w.housing([0,1.130,-1.44],[.854,.350,.954],.058,m.hub)
  w.housing([0,1.353,-1.447],[.796,.178,.815],.046,m.frame)
  w.housing([0,1.491,-1.421],[.655,.140,.830],.029,m.cabin)
  w.housing([0,1.060,-1.737],[.459,.325,.548],.045,m.hub)
  w.housing([0,.927,-1.431],[.550,.112,.795],.025,m.underside)
  const ducts=[-.346,.346]
  for(const x of ducts){
    const side=Math.sign(x)
    // Ribbed valve covers and fuel rails remain visible through the open sides.
    w.housing([x,1.409,-1.432],[.128,.150,.769],.036,m.hub)
    for(let i=0;i<6;i++){
      const z=-1.093-i*.132
      w.housing([x+side*.070,1.421,z],[.026,.112,.025],.010,m.steel)
      w.rod([x+side*.073,1.413,z],[x+side*.087,1.413,z],.012,m.chrome,8)
    }
    w.rod([x+side*.065,1.490,-1.084],[x+side*.065,1.490,-1.768],.026,m.frame,16)
    for(const z of [-1.161,-1.431,-1.709]){
      w.rod([x+side*.075,1.500,z],[x+side*.075,1.523,z],.027,m.steel,16)
      w.rod([x+side*.075,1.523,z],[x+side*.075,1.535,z],.018,m.hub,8)
    }
    // Individual header runners collect into the visible exhaust outlets.
    for(let i=0;i<3;i++){
      const z=-1.128-i*.182
      w.pipe([[x+side*.042,1.325,z],[x+side*.134,1.309,z-.045],[x+side*.166,1.246,z-.131],[x+side*.122,1.228,-1.899],[side*.389,1.273,-2.078]],.025,m.steel)
    }
    w.rod([side*.389,1.273,-2.030],[side*.389,1.290,-2.123],.064,m.hub,18)
    w.pipe([[side*.233,1.522,-1.228],[side*.274,1.580,-1.345],[side*.402,1.580,-1.573],[side*.441,1.554,-1.971],[side*.363,1.541,-2.222]],.033,m.frame)
    for(const z of [-1.566,-1.974])w.rod([side*.433,1.571,z],[side*.435,1.566,z-.036],.037,m.steel,16)
    w.housing([side*.485,1.117,-1.753],[.159,.246,.239],.035,m.hub)
    w.rod([side*.492,1.034,-1.799],[side*.468,.852,-1.722],.023,m.steel,12)
    // A small remote damper reservoir, clamped to the shock tower.
    w.rod([side*.507,1.143,-1.337],[side*.583,1.394,-1.408],.047,m.hub,18)
    for(const h of [.2,.76]){
      const point=[side*(.507+.076*h),1.143+.251*h,-1.337-.071*h]
      w.rod(point,[point[0]+side*.008,point[1]+.028,point[2]-.008],.051,m.chrome,18)
    }
    w.pipe([[side*.581,1.385,-1.408],[side*.600,1.442,-1.480],[side*.574,1.466,-1.605]],.011,m.frame)
  }
  // Bolt-on carrier plates bridge the radiator and transmission to the frame.
  for(const z of [-1.190,-1.784]){
    w.housing([0,.972,z],[.940,.071,.111],.019,m.frame)
    w.housing([0,1.516,z],[.907,.062,.090],.012,m.hub)
    for(const x of [-.438,.438]){
      w.rod([x,.979,z],[x,1.511,z],.026,m.frame,12)
      w.rod([x,1.535,z],[x,1.567,z],.017,m.chrome,8)
    }
  }
  // Radiator behind the deck slots, with two ducted fans and an access cover.
  w.housing([0,1.673,-1.827],[.915,.098,.962],.043,m.frame)
  for(const side of [-1,1]){
    const x=side*.229
    w.rod([x,1.714,-1.832],[x,1.750,-1.832],.191,m.hub,32)
    w.rod([x,1.750,-1.832],[x,1.755,-1.832],.175,m.vent,32)
    w.rod([x,1.754,-1.832],[x,1.767,-1.832],.037,m.hub,24)
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7
      const h=[x+.094*Math.cos(a),1.760,-1.832+.094*Math.sin(a)]
      w.housing(h,[.137,.010,.038],.004,m.steel,[0,-a+.46,0])
    }
    const rim=new T.TorusGeometry(.179,.009,8,40)
    rim.rotateX(Math.PI/2)
    rim.translate(x,1.762,-1.832)
    w.append(rim,m.hub)
  }
  w.housing([0,1.690,-1.398],[.772,.061,.117],.021,m.hub)
  for(let i=0;i<8;i++)w.housing([-.314+i*.09,1.736,-1.451],[.059,.014,.065],.005,m.frame)
  for(const side of [-1,1]){
    const x=side*.447
    w.housing([x,1.721,-1.784],[.075,.078,.795],.014,m.frame)
    for(const z of [-1.476,-2.118])w.rod([x,1.754,z],[x,1.774,z],.016,m.chrome,8)
  }
}
