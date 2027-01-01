import {fenders} from './fenders.js?v=27010101'
import {cabin,doorLine,lowerSill,mix,reflect,rearRim,windFoot} from './cabin.js?v=27010101'
import {engine} from './engine.js?v=1'

// Half sections follow the original vehicle in metres. The front lip and
// wheel opening use the same longitudinal stations as the bonnet surface.
const bonnet=[
  [.928,.808,1.701,1.251],
  [.977,.809,1.706,1.344],
  [1.055,.804,1.714,1.434],
  [1.145,.798,1.726,1.517],
  [1.242,.794,1.732,1.554],
  [1.345,.790,1.735,1.575],
  [1.490,.786,1.737,1.585],
  [1.650,.781,1.722,1.577],
  [1.803,.771,1.699,1.563],
  [1.954,.755,1.669,1.548],
  [2.080,.732,1.638,1.521],
  [2.151,.678,1.599,1.482],
  [2.204,.620,1.568,1.426],
  [2.258,.498,1.542,1.393],
  [2.307,.405,1.519,1.374],
  [2.331,.341,1.509,1.349]
]

function nose(T,w,m){
  const sections=bonnet.map(([z,width,y,arch])=>[
    [0,y+.028,z],[width*.32,y+.024,z],[width*.59,y+.018,z],
    [width*.77,y+.012,z],[width*.88,y+.004,z],[width-.025,y,z],
    [width-.010,y-.004,z],[width-.003,y-.011,z],[width,y-.020,z],
    [width-.003,y-.037,z],[width-.012,y-.052,z],
    [width-.026,arch+.023,z],[width-.037,arch+.011,z],[width-.051,arch,z],
    [width-.072,arch-.009,z],[width-.094,arch-.011,z],
    [.556,arch-.028,z],[.490,arch-.036,z]
  ])
  // Smooth the hood crown and compound corner separately from the main crease.
  for(const side of [-1,1]){
    const rows=sections.map(row=>row.map(p=>reflect(p,side)))
    const band=(a,b,mat)=>w.skin(rows.map(row=>row.slice(a,b+1)),mat,side<0)
    band(0,5,m.enamel)
    band(5,10,m.edge)
    w.skin(rows.slice(0,12).map(row=>row.slice(10,14)),m.enamel,side<0)
    w.skin(rows.slice(0,12).map(row=>row.slice(13,16)),m.fold,side<0)
    const liner=rows.slice(0,12).map(row=>row.slice(15,18))
    w.skin(liner,m.arch,side<0)
    const joints=liner.map(row=>row.at(-1))
    w.skin([joints,joints.map(([x,y,z])=>[x,.894,z])],m.cabin)
    // Join the fender around the leading jamb and return it to the rocker.
    const first=rows[0]
    const door=doorLine.map(row=>reflect(row[1],side))
    const column=[
      first[8],first[9],first[10],mix(first[10],first[11],.30),
      mix(first[10],first[11],.71),first[11]
    ]
    w.skin([door.slice(0,6),column],m.enamel)
    const corner=column[5]
    const sill=reflect(lowerSill[1],side)
    const shoulder=[door[5],door[6],door[7],door[8]]
    const outer=[corner,reflect([.782,1.180,.876],side),reflect([.770,1.095,.803],side),reflect([.760,1.003,.704],side)]
    w.skin([shoulder,outer],m.fold)
    w.skin([[outer[0],outer[1],outer[2],outer[3]],[
      first[12],reflect([.741,1.151,.894],side),reflect([.721,1.060,.812],side),reflect([.689,1.003,.714],side)
    ]],m.fold)
    w.skin([[door.at(-1),outer.at(-1),reflect([.689,1.003,.714],side)],
      [sill,reflect([.696,.849,.563],side),reflect([.621,.865,.639],side)]],m.fold)

    const slot=first.slice(0,9)
    const front=[0,1.714,.928]
    const bridge=slot.map((q,i)=>i<7?mix(front,reflect(windFoot,side),i/6):mix(reflect(windFoot,side),door[0],(i-6)/2))
    w.skin([slot,bridge],m.enamel)
    // Machined side badges and latch plates on the leading column.
    w.housing([side*.850,1.565,.895],[.029,.051,.079],.012,m.frame)
    w.housing([side*.864,1.565,.895],[.011,.036,.061],.005,m.steel)
    for(const y of [1.506,1.564])w.rod([side*.862,y,.924],[side*.872,y,.924],.009,m.chrome,8)
  }
  // The top grille cap, lamp pockets and lower skid all terminate at one
  // tapered nose. The grille has an open honeycomb inside its surround.
  const noseTop=sections.slice(11).reverse()
  const hoodEnd=sections.at(-1)
  const fascia=[
    [.336,1.254,2.345],[.324,1.206,2.328],[.300,1.094,2.282],
    [.289,.955,2.190],[.274,.805,2.095],[.262,.778,2.056]
  ]
  const hoodLip=[[0,1.471,2.362],[.150,1.468,2.356],[.255,1.465,2.349],[.338,1.456,2.343]]
  for(const side of [-1,1]){
    const q=p=>reflect(p,side)
    const bridge=hoodEnd.slice(0,9).map(q)
    const lip=bridge.map((p,i)=>q(mix(hoodLip[0],hoodLip.at(-1),i/8)))
    w.skin([bridge,lip],m.edge)
    const upper=[
      [.338,1.456,2.343],[.421,1.468,2.301],[.497,1.478,2.257],
      [.580,1.487,2.210],[.651,1.501,2.152]
    ].map(q)
    const lower=[
      fascia[0],[.409,1.266,2.308],[.494,1.283,2.265],
      [.565,1.303,2.217],[.628,1.329,2.185]
    ].map(q)
    const outside=noseTop.map(row=>q(row[9]))
    const rim=noseTop.map(row=>q(row[10]))
    w.skin([outside,rim,upper],m.edge)
    w.skin([upper,lower],m.frame)
    const center=q([.489,1.381,2.276])
    const normal=[side*.50,0,.866]
    const axis=(p,d)=>p.map((a,i)=>a+d*normal[i])
    w.rod(axis(center,-.021),axis(center,.004),.086,m.hub,36)
    w.rod(axis(center,.004),axis(center,.010),.077,m.frame,36)
    w.rod(axis(center,.010),axis(center,.018),.063,m.steel,36)
    w.rod(axis(center,.018),axis(center,.023),.054,m.vent,36)
    const lens=new T.SphereGeometry(1,32,16)
    lens.scale(.041,.041,.014)
    lens.rotateY(side*.525)
    lens.translate(...axis(center,.024))
    w.append(lens,m.lamp)
    const halo=new T.TorusGeometry(.065,.003,8,48)
    halo.rotateY(side*.525)
    halo.translate(...axis(center,.018))
    w.append(halo,m.chrome)
    const line=upper.map(([x,y,z])=>[x,y-.013,z+.007])
    w.pipe(line,.004,m.steel)
    const surround=upper.map((p,i)=>mix(p,lower[i],.10))
    const baseLine=lower.map((p,i)=>mix(p,upper[i],.09))
    const borderPath=[...surround,...baseLine.reverse()].map(p=>axis(p,.006))
    w.pipe(borderPath,.007,m.hub,true)
    // The projector sits in a glazed reflector bucket, with small fixings at the corners.
    for(const p of [upper[1],lower[1],upper[3],lower[3]]){
      const bolt=axis(mix(p,center,.17),.004)
      w.rod(bolt,axis(bolt,.009),.007,m.chrome,8)
    }
    // The painted bumper flows through the same cross sections as the central
    // fascia. Its outer return folds back into the dark inner wheel shroud.
    const lipRows=fascia.map((a,i)=>{
      const last=[
        [.628,1.329,2.185],[.616,1.277,2.186],[.583,1.178,2.153],
        [.498,1.041,2.075],[.398,.863,1.969],[.373,.802,1.918]
      ][i]
      if(i===0)return lower
      return Array.from({length:5},(_,j)=>{
        const s=j/4,p=mix(a,last,s)
        p[1]+=.008*Math.sin(Math.PI*s)
        p[2]+=.018*Math.sin(Math.PI*s)
        return q(p)
      })
    })
    w.skin(lipRows.slice(0,3),m.enamel)
    w.skin(lipRows.slice(2),m.fold)
    const border=lipRows.map(row=>row.at(-1))
    const underside=border.map(([x,y,z])=>[x*.80,y-.016,z-.071])
    w.skin([border,underside],m.underside)
    const base=lipRows.at(-1)
    w.skin([base,base.map(([x,y,z])=>[x*.90,.765,z-.070])],m.underside)
    const fender=sections[11].slice(10,16).map(q)
    const seam=[
      upper.at(-1),mix(upper.at(-1),lower.at(-1),.23),
      mix(upper.at(-1),lower.at(-1),.53),mix(upper.at(-1),lower.at(-1),.76),
      lower.at(-1),border[1]
    ]
    w.skin([fender,seam],m.arch)
    w.skin([[fender.at(-1),seam.at(-1),border[2],border[3],border[4],border[5]],
      [q([.506,1.402,2.076]),q([.486,1.296,2.082]),q([.465,1.186,2.009]),q([.406,1.050,1.959]),q([.375,.886,1.924]),q([.345,.782,1.868])]],m.arch)
  }
  w.housing([0,1.358,2.332],[.668,.216,.06],.024,m.vent)
  for(const y of [1.253,1.460])w.housing([0,y,2.356],[.648,.017,.026],.008,m.hub)
  for(let i=0;i<13;i++){
    const y=1.270+i*.0147
    w.housing([0,y,2.365],[.626,.004,.011],.002,m.frame)
  }
  for(let i=0;i<12;i++)w.housing([(i-5.5)*.051,1.359,2.359],[.006,.181,.011],.002,m.hub)
  for(const x of [-.325,.325])w.housing([x,1.356,2.348],[.021,.209,.026],.010,m.hub)
  w.skin(fascia.map(p=>[reflect(p,-1),p]),m.fold)
  w.housing([0,1.145,2.311],[.335,.046,.017],.007,m.vent,[-.33,0,0])
  for(const side of [-1,1]){
    w.housing([side*.247,1.132,2.303],[.039,.086,.019],.009,m.vent,[-.33,0,0])
    w.rod([side*.247,1.144,2.307],[side*.247,1.144,2.322],.011,m.chrome,12)
    w.housing([side*.215,.917,2.159],[.045,.044,.019],.009,m.frame,[-.59,0,0])
  }
  w.housing([0,1.668,2.083],[.083,.012,.10],.005,m.hub,[.19,0,0])
  w.housing([0,1.676,2.08],[.063,.009,.075],.004,m.steel,[.19,0,0])
}

function tail(w,m){
  // The rear cowl transitions from the cab into a separate ventilated deck.
  const deck=[
    [.677,1.756,-.800],[.734,1.759,-1.043],[.773,1.743,-1.233],
    [.788,1.727,-1.439],[.790,1.717,-1.744],[.773,1.707,-2.084],
    [.755,1.692,-2.421],[.733,1.670,-2.495],[.718,1.648,-2.520]
  ]
  for(const side of [-1,1]){
    const q=p=>reflect(p,side)
    const rear=doorLine.map(row=>q(row[0]))
    const quarter=[
      [.677,1.756,-.800],[.718,1.733,-.871],[.763,1.663,-.965],
      [.787,1.627,-1.010],[.804,1.392,-.963],[.799,1.133,-.872],
      [.792,1.107,-.849],[.777,1.050,-.822],[.761,1.016,-.789]
    ].map(q)
    w.skin([rear,quarter],m.enamel)
    w.skin([[quarter.at(-1),rear.at(-1)],[q([.669,.857,-.637]),q(lowerSill[0])]],m.fold)
    // The roof, rear quarter and deck now meet on two shared longitudinal edges.
    const shoulder=[
      rearRim,[.651,2.082,-.804],[.678,2.017,-.928],[.713,1.940,-1.035],
      [.754,1.831,-1.156],deck[2]
    ]
    const cap=[.547,2.170,-.679]
    const buttress=[
      [shoulder[0],cap,[0,2.196,-.679]],
      [shoulder[1],[.561,2.109,-.819],[0,2.130,-.819]],
      [shoulder[2],[.582,2.042,-.940],[0,2.063,-.940]],
      [shoulder[3],[.608,1.956,-1.043],[0,1.981,-1.043]],
      [shoulder[4],[.631,1.848,-1.160],[0,1.867,-1.160]],
      [shoulder[5],[.647,1.756,-1.233],[0,1.770,-1.233]]
    ].map(row=>row.map(q))
    w.skin(buttress,m.enamel)
    const lower=[
      deck[0],[.703,1.755,-.883],[.723,1.753,-.971],deck[1],[.752,1.748,-1.152],deck[2]
    ]
    const surround=[lower.slice(0,5),shoulder.slice(0,5)].map(row=>row.map(q))
    w.skin(surround,m.enamel)
    w.face([q(lower[4]),q(shoulder[4]),q(shoulder[5])],m.enamel)
    const skirt=lower.map(([x,y,z])=>q([x+.009,y-.119,z]))
    w.skin([lower.map(q),skirt],m.fold)
    const quarterStop=[quarter[0],quarter[1],quarter[2],quarter[3]]
    const join=[skirt[0],skirt[1],skirt[2],skirt[3]]
    w.skin([quarterStop,join],m.enamel)
    const trailing=quarter.slice(2)
    const trim=trailing.map(([x,y,z])=>[x-side*.055,y-.006,z-.021])
    w.skin([trailing,trim],m.fold)
    w.skin([trim,trim.map(([x,y,z])=>[x-side*.11,y-.01,z-.016])],m.arch)
    // Intake louvers are recessed in the buttress and bounded by a folded surround.
    const vent=[side*.680,1.897,-.871]
    w.housing(vent,[.051,.159,.246],.022,m.frame,[.10,-side*.20,side*.21])
    for(let i=-3;i<=3;i++)w.housing([side*(.708-i*.004),1.898+i*.018,-.867],[.012,.008,.211],.003,m.steel,[.10,-side*.18,side*.21])
    const deckStations=[deck[2],[.783,1.734,-1.357],[.787,1.728,-1.411],
      ...deck.slice(3,6),[.765,1.700,-2.235],[.760,1.696,-2.314],...deck.slice(6)]
    const deckRows=deckStations.map(([x,y,z])=>[
      [0,y+.027,z],[.485,y+.018,z],[x*.84,y+.009,z],[x-.021,y+.003,z],
      [x-.009,y-.003,z],[x,y-.016,z],[x-.004,y-.032,z],[x-.025,y-.052,z],
      [x-.066,y-.058,z],[x-.137,y-.060,z],[.54,y-.073,z]
    ].map(q))
    // The radiator throat is a true opening in the deck, not a second mesh
    // over the painted skin. Four returns frame the slotted upper grille.
    w.skin(deckRows.map(row=>row.slice(1,5)),m.enamel)
    w.skin(deckRows.slice(0,3).map(row=>row.slice(0,2)),m.enamel)
    w.skin(deckRows.slice(6).map(row=>row.slice(0,2)),m.enamel)
    const rim=deckRows.slice(2,7).map(row=>row[1])
    w.skin([rim,rim.map(([x,y,z])=>[x*.985,y-.047,z])],m.frame)
    for(const edge of [deckRows[2],deckRows[6]]){
      const seam=edge.slice(0,2)
      w.skin([seam,seam.map(([x,y,z])=>[x,y-.048,z])],m.frame)
    }
    w.skin(deckRows.map(row=>row.slice(4,8)),m.edge)
    w.skin(deckRows.map(row=>row.slice(7)),m.fold)
    const underside=deckRows.map(row=>row.at(-1))
    const lip=underside.map(([x,y,z])=>[x*.96,y-.063,z])
    w.skin([underside,lip],m.arch)
    // Upper rear arch and inner mudguard close the view into the tray.
    const flange=deckRows.map(row=>row[7])
    const outer=flange.map(([x,y,z],i)=>[x-side*.028,y-.020-.019*Math.sin(i*.78),z])
    const inner=outer.map(([x,y,z])=>[x*.82,y-.033,z])
    w.skin([flange,outer],m.fold)
    w.skin([outer,inner],m.underside)
    w.skin([inner,lip],m.arch)
    const guard=lip.map(([x,y,z])=>[x*.978,y-.088,z])
    w.skin([lip,guard],m.cabin)
    const edge=guard.slice(0,7)
    w.skin([edge,edge.map(([x,y,z],i)=>[x*.944,1.453-.015*i,z])],m.arch)
    w.rod(q([.602,1.535,-1.269]),q([.610,1.556,-2.423]),.029,m.frame,16)
    for(const z of [-1.366,-1.943,-2.303])w.rod([side*.575,1.550,z],[side*.690,1.600,z],.023,m.hub,12)
    const rearEdge=deckRows.at(-1)
    w.skin([rearEdge,rearEdge.map(([x,y,z])=>[x,y-.093,z+.012])],m.fold)

    // Cage rails and the wing support form a tied triangle above the motor cover.
    const rail=[[.512,1.704,-1.211],[.544,1.878,-1.394],[.569,1.947,-1.535],[.583,1.934,-1.672],[.589,1.742,-1.938]].map(q)
    w.pipe(rail,.035,m.frame)
    w.rod(q([.517,1.721,-1.554]),q([.567,1.945,-1.541]),.023,m.hub)
    w.rod(q([.568,1.937,-1.603]),q([.520,1.716,-2.071]),.030,m.frame)
    for(const z of [-1.85,-2.118]){
      w.housing([side*.542,1.814,z],[.073,.209,.067],.014,m.frame,[.05,0,0])
      w.housing([side*.542,1.742,z],[.119,.027,.118],.013,m.hub)
      w.rod([side*.577,1.751,z],[side*.577,1.777,z],.014,m.steel,8)
    }
    w.housing([side*.685,1.966,-1.954],[.039,.141,.546],.016,m.hub,[.016,0,0])
    for(const z of [-1.766,-2.127])w.rod([side*.702,1.975,z],[side*.715,1.975,z],.013,m.chrome,8)
    // Two high-mounted tail lamps, segmented into individual optical cells.
    const lamp=[side*.399,1.522,-2.491]
    w.housing(lamp,[.468,.125,.098],.024,m.frame)
    w.housing([lamp[0],lamp[1],-2.541],[.422,.090,.026],.012,m.vent)
    w.housing([lamp[0],lamp[1],-2.554],[.395,.067,.016],.008,m.tailLamp||m.fold)
    for(let j=-3;j<=3;j++)w.housing([lamp[0]+j*.052,lamp[1],-2.564],[.006,.063,.006],.002,m.hub)
    w.housing([side*.647,1.521,-2.514],[.047,.085,.039],.012,m.tailLamp||m.fold)
    // Folded rear diffuser vanes surround the two exhaust outlets.
    w.rod([side*.39,1.291,-2.080],[side*.39,1.315,-2.447],.077,m.hub,28)
    w.rod([side*.39,1.315,-2.446],[side*.39,1.318,-2.484],.079,m.steel,28)
    w.rod([side*.39,1.319,-2.485],[side*.39,1.320,-2.490],.064,m.vent,28)
    for(const x of [.18,.49,.58])w.housing([side*x,1.169,-2.164],[.030,.165,.427],.014,m.frame,[-.35,0,0])
    w.rod([side*.524,1.484,-2.409],[side*.401,.885,-1.736],.047,m.frame)
    w.rod([side*.39,.894,-1.723],[side*.580,1.511,-2.298],.026,m.steel)
  }
  w.housing([0,1.525,-2.431],[1.347,.182,.136],.034,m.hub)
  w.housing([0,1.400,-2.397],[1.278,.107,.14],.027,m.cabin)
  w.housing([0,1.539,-2.514],[.265,.093,.046],.008,m.vent)
  w.housing([0,1.535,-2.538],[.199,.050,.010],.004,m.steel)
  w.housing([0,1.268,-2.081],[1.116,.214,.607],.064,m.cabin,[-.25,0,0])
  // A recovery shackle replaces the unused central exhaust opening.
  w.housing([0,1.231,-2.342],[.242,.121,.095],.022,m.hub)
  w.rod([-.087,1.257,-2.405],[.087,1.257,-2.405],.019,m.chrome,16)
  w.pipe([[-.072,1.257,-2.405],[-.076,1.202,-2.444],[-.055,1.158,-2.466],[0,1.147,-2.469],[.055,1.158,-2.466],[.076,1.202,-2.444],[.072,1.257,-2.405]],.017,m.spring)
  // Louvre rails protect the radiator while leaving the fans visible from above.
  for(let i=0;i<8;i++)w.housing([0,1.784,-1.455-i*.105],[.965,.024,.035],.01,m.hub,[.18,0,0])
  // Aerofoil section has a blunt leading edge, a shallow camber and a crisp trailing lip.
  const foil=[
    [1.928,-1.674],[1.952,-1.656],[1.980,-1.661],[1.995,-1.694],
    [2.007,-1.811],[2.008,-1.950],[2.005,-2.108],[1.994,-2.216],
    [1.973,-2.226],[1.945,-2.035],[1.926,-1.844],[1.928,-1.674]
  ]
  const wing=foil.map(([y,z])=>[[-.669,y,z],[-.4,y+.004,z],[0,y+.007,z],[.4,y+.004,z],[.669,y,z]])
  w.skin(wing,m.hub)
  for(const side of [-1,1])w.face(foil.slice(0,-1).map(([y,z])=>[side*.669,y,z]),m.hub)
  w.rod([-.563,1.914,-1.542],[.563,1.914,-1.542],.034,m.frame)
  w.housing([0,1.741,-1.299],[.725,.052,.085],.019,m.hub)
}

function chassis(w,m){
  // Structural tub below the cabin and a full-length armored floor.
  w.housing([0,.935,-.03],[1.193,.195,2.476],.046,m.cabin)
  w.housing([0,.795,.018],[1.126,.093,2.675],.032,m.underside)
  w.housing([0,.766,.043],[.899,.050,2.501],.016,m.hub)
  for(const side of [-1,1]){
    w.housing([side*.564,.835,.018],[.121,.121,2.675],.022,m.frame)
    w.pipe([[side*.608,.807,-1.24],[side*.684,.790,-1.106],[side*.739,.777,-.974],[side*.742,.777,.868],[side*.697,.783,1.071],[side*.605,.839,1.207]],.041,m.steel)
    for(const z of [-.854,.82]){
      w.rod([side*.576,.851,z],[side*.734,.782,z],.034,m.hub)
      w.housing([side*.736,.781,z],[.095,.10,.080],.015,m.frame)
    }
    for(const z of [-.91,-.44,.15,.61,1.013]){
      w.rod([side*.442,.743,z],[side*.442,.719,z],.019,m.chrome,8)
    }
  }
  for(const z of [-1.11,-.55,.142,.784,1.115])w.housing([0,.739,z],[.736,.018,.058],.007,m.steel)
}

export function buildBody(T,m,group,w){
  const doors=cabin(T,m,group,w)
  nose(T,w,m)
  tail(w,m)
  fenders(T,group,m)
  engine(T,w,m)
  chassis(w,m)
  return doors
}
