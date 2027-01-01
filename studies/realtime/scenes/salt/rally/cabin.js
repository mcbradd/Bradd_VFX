import {workshop} from './workshop.js?v=27010101'
import {controls} from './cockpit.js?v=1'

// Each row runs from the rear door jamb to its front hinge. Both the fixed
// shell and the hinged panel use these datums, including the lower crease.
export const doorLine=[
  [[.816,1.714,-.476],[.807,1.701,.915]],
  [[.831,1.697,-.469],[.824,1.688,.913]],
  [[.854,1.606,-.443],[.851,1.564,.902]],
  [[.854,1.588,-.438],[.851,1.548,.895]],
  [[.846,1.300,-.407],[.840,1.285,.840]],
  [[.822,1.106,-.389],[.822,1.057,.728]],
  [[.816,1.095,-.390],[.815,1.044,.707]],
  [[.796,1.060,-.397],[.801,1.013,.679]],
  [[.789,1.021,-.401],[.791,.986,.647]]
]
export const topRim=[.559,2.172,.423]
export const windFoot=[.656,1.714,.928]
export const rearRim=[.602,2.136,-.690]
export const lowerSill=[[.696,.838,-.417],[.696,.838,.495]]
export const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
export const reflect=(p,side)=>[p[0]*side,p[1],p[2]]
const inset=(p,d)=>[p[0]-d,p[1],p[2]]


// An inset surrounds each pane. The gasket, trim and glazing meet on shared
// rings, so the dark opening is the actual window through the skin.
function glassPanel(w,m,outer,side,wind=false){
  const centroid=outer.reduce((a,b)=>a.map((v,i)=>v+b[i]/outer.length),[0,0,0])
  const ring=(amount,depth)=>outer.map(p=>{
    const q=mix(p,centroid,amount)
    return reflect(wind?[q[0],q[1],q[2]-depth]:inset(q,depth),side)
  })
  const loops=[ring(0,0),ring(.025,.002),ring(.053,.011),ring(.077,.017)]
  const edge=(a,b,mat)=>{
    const closed=row=>[...row,row[0]]
    w.skin([closed(a),closed(b)],mat)
  }
  edge(loops[0],loops[1],m.edge)
  edge(loops[1],loops[2],m.frame)
  edge(loops[2],loops[3],m.vent)
  const inner=loops[3]
  if(wind){
    const [a,b,c,d]=inner
    const rows=Array.from({length:7},(_,j)=>Array.from({length:13},(_,i)=>{
      const v=j/6,u=i/12
      const p=mix(mix(a,b,u),mix(d,c,u),v)
      p[2]+=.010*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)
      return p
    }))
    w.skin(rows,m.windshield)
  }else{
    const [a,b,c,d,e,f]=inner
    const top=[b,c,d,e]
    const base=[a,mix(a,f,.18),mix(a,f,.82),f]
    w.skin([top,top.map((p,j)=>mix(p,base[j],.5)),base],m.glass)
  }
}

function cabinInterior(T,w,m){
  w.housing([0,1.055,-.04],[1.25,.11,1.48],.025,m.cabin)
  w.housing([0,1.592,.711],[1.27,.18,.41],.044,m.cabin,[-.12,0,0])
  w.housing([0,1.665,.625],[1.22,.048,.36],.021,m.frame,[-.11,0,0])
  w.housing([0,1.204,.015],[.178,.24,1.13],.035,m.hub)
  w.housing([0,1.348,.02],[.14,.054,.85],.014,m.vent)
  // The seat frames, rails and four-point belts fit below the rollover hoop.
  for(const side of [-1,1]){
    const x=side*.326
    for(const dx of [-.132,.132])w.housing([x+dx,1.123,-.188],[.049,.067,.65],.01,m.steel)
    w.housing([x,1.198,-.16],[.45,.13,.54],.055,m.seat)
    w.housing([x,1.529,-.416],[.399,.588,.135],.055,m.seat,[-.14,0,0])
    w.housing([x,1.875,-.476],[.267,.211,.129],.055,m.frame,[-.10,0,0])
    for(const dx of [-.16,.16]){
      w.housing([x+dx,1.554,-.324],[.064,.523,.119],.03,m.cabin,[-.14,0,0])
      const top=[x+dx*.57,1.791,-.345],base=[x+dx*.72,1.345,-.285]
      w.rod(top,base,.020,m.frame,8)
      w.housing([x+dx*.57,1.784,-.344],[.065,.038,.024],.007,m.hub)
    }
    w.pipe([[side*.554,1.195,-.557],[side*.535,1.742,-.553],[side*.49,2.02,-.505],[side*.47,2.072,-.425],[side*.46,2.052,.265],[side*.48,1.961,.50],[side*.56,1.704,.787]],.026,m.frame)
    w.rod([side*.52,1.869,-.525],[-side*.52,1.228,-.553],.023,m.hub)
    w.rod([side*.535,1.851,-.553],[side*.50,1.763,.522],.020,m.steel)
  }
  w.rod([-.46,2.064,-.428],[.46,2.064,-.428],.028,m.frame)
  w.rod([-.46,2.053,.265],[.46,2.053,.265],.026,m.frame)

  const wheel=new T.TorusGeometry(.148,.016,12,48)
  wheel.rotateX(-.40)
  wheel.translate(-.326,1.662,.378)
  w.append(wheel,m.frame)
  w.rod([-.326,1.663,.378],[-.326,1.603,.681],.034,m.hub)
  w.rod([-.466,1.662,.378],[-.186,1.662,.378],.013,m.steel)
  w.rod([-.326,1.662,.378],[-.326,1.523,.436],.013,m.steel)
  controls(T,w,m)
}

function door(T,m,group,side){
  const pivot=new T.Group(),leaf=new T.Group()
  const hinge=[.841*side,1.40,.904]
  pivot.name=side<0?'Driver door':'Passenger door'
  pivot.position.set(...hinge)
  pivot.userData.side=-side
  leaf.position.copy(pivot.position).negate()
  pivot.add(leaf)
  group.add(pivot)
  const w=workshop(T,leaf)
  const faceRows=doorLine.map(([rear,front])=>{
    const a=mix(rear,front,.005),b=mix(rear,front,.995)
    return Array.from({length:13},(_,i)=>{
      const p=mix(a,b,i/12)
      p[0]+=.006*Math.sin(i*Math.PI/12)
      return reflect(p,side)
    })
  })
  // The rounded top, shoulder and folded lower return each occupy their own
  // strip. The jamb face joins the inside panel around the full perimeter.
  w.skin(faceRows.slice(0,3),m.edge)
  w.skin(faceRows.slice(2,7),m.enamel)
  w.skin(faceRows.slice(6),m.fold)
  const inside=faceRows.map(row=>row.map(([x,y,z])=>[x-.065*side,y,z]))
  w.skin(inside,m.cabin)
  for(const i of [0,12])w.skin([faceRows.map(r=>r[i]),inside.map(r=>r[i])],m.frame)
  for(const i of [0,faceRows.length-1])w.skin([faceRows[i],inside[i]],m.frame)
  const a=doorLine[0][0],b=doorLine[0][1]
  const aperture=[[.795,1.743,-.412],[.704,2.034,-.353],[.678,2.066,-.305],[.667,2.063,.285],[.676,2.036,.356],[.783,1.745,.814]]
  const upper=[a,[.719,2.061,-.429],[.670,2.107,-.369],[.649,2.109,.301],[.664,2.069,.389],b]
  const outside=upper.map(q=>reflect(q,side))
  const pane=aperture.map(q=>reflect(q,side))
  w.skin([outside,pane],m.enamel)
  w.skin([[outside[0],outside[5]],[pane[0],pane[5]]],m.edge)
  const inner=upper.map(q=>reflect(inset(q,.055),side))
  w.skin([outside,inner],m.frame)
  w.skin([inner,aperture.map(q=>reflect(inset(q,.035),side))],m.cabin)
  glassPanel(w,m,aperture,side)
  // Door lock and pull handle sit in the fitted recess at the rear of the leaf.
  w.housing([side*.864,1.507,-.293],[.027,.056,.132],.012,m.frame)
  w.housing([side*.879,1.513,-.293],[.027,.023,.103],.011,m.hub)
  w.rod([side*.866,1.515,-.341],[side*.882,1.515,-.341],.013,m.chrome,12)
  w.housing([side*.761,1.483,.086],[.058,.076,.48],.023,m.hub)
  w.housing([side*.722,1.510,.082],[.046,.041,.33],.014,m.frame)
  for(const y of [1.208,1.560]){
    w.rod([side*.847,y,.870],[side*.847,y+.069,.870],.025,m.hub,16)
    w.rod([side*.847,y+.067,.870],[side*.847,y+.078,.870],.021,m.chrome,16)
  }
  // The mirror has a curved stalk, gasket, formed cap and recessed reflective face.
  w.pipe([[side*.816,1.674,.732],[side*.877,1.687,.709],[side*.943,1.785,.687],[side*.995,1.805,.666]],.020,m.frame)
  w.housing([side*.992,1.816,.650],[.211,.112,.101],.035,m.frame,[0,side*.13,0])
  w.housing([side*.993,1.817,.596],[.175,.086,.015],.007,m.steel,[0,side*.13,0])
  w.finish()
  return pivot
}

export function cabin(T,m,group,w){
  const doors=[]
  for(const side of [-1,1]){
    const q=p=>reflect(p,side)
    const sill=lowerSill.map(q)
    const stop=doorLine.at(-1).map(q)
    // Fixed cill and jamb surfaces close the opening below each independent door.
    w.skin([stop,[[.779,1.005,-.400],[.777,.969,.631]].map(q),sill],m.fold)
    w.skin([sill,sill.map(([x,y,z])=>[x-.095*side,y-.032,z])],m.underside)
    const jamb=doorLine.map(row=>q(row[0])),front=doorLine.map(row=>q(row[1]))
    for(const edge of [jamb,front]){
      w.skin([edge,edge.map(([x,y,z])=>[x-.08*side,y,z])],m.frame)
      w.skin([edge.map(([x,y,z])=>[x-.08*side,y,z]),edge.map(([x,y,z])=>[x-.09*side,y,z])],m.cabin)
    }
    // A-pillar is a formed bridge from the door shoulder to the screen seal.
    const pillar=[
      [windFoot,[.724,1.701,.932],doorLine[0][1]],
      [[.611,1.912,.696],[.678,1.917,.706],[.743,1.920,.616]],
      [topRim,[.607,2.136,.414],[.664,2.069,.389]]
    ].map(row=>row.map(q))
    w.skin(pillar,m.enamel)
    const rail=[[.719,2.061,-.429],[.670,2.107,-.369],[.649,2.109,.301],[.664,2.069,.389]]
    const lip=[rearRim,[.576,2.172,-.398],[.556,2.181,.292],topRim]
    w.skin([rail.map(q),lip.map(q)],m.edge)
    const gutter=rail.map(([x,y,z])=>q([x-.035,y-.025,z]))
    w.skin([rail.map(q),gutter],m.frame)
    w.skin([gutter,gutter.map(([x,y,z])=>[x-.045*side,y-.013,z])],m.cabin)
    // The roof receives this exact lip, with no second surface beneath it.
    // Reinforced B-pillar and rearward glass stop.
    const rearPost=[[[.816,1.714,-.476],[.719,2.061,-.429]],[[.761,1.733,-.590],[.678,2.094,-.552]],[[.677,1.756,-.800],rearRim]].map(row=>row.map(q))
    w.skin(rearPost,m.enamel)
    for(const j of [0,1]){
      const edge=rearPost.map(row=>row[j])
      w.skin([edge,edge.map(([x,y,z])=>[x-side*.045,y-.026,z])],m.frame)
    }
    doors.push(door(T,m,group,side))
  }
  const roof=[
    [[-.602,2.136,-.690],[-.547,2.170,-.679],[0,2.196,-.679],[.547,2.170,-.679],rearRim],
    [[-.576,2.172,-.398],[-.518,2.190,-.398],[0,2.211,-.398],[.518,2.190,-.398],[.576,2.172,-.398]],
    [[-.556,2.181,.292],[-.507,2.197,.292],[0,2.215,.292],[.507,2.197,.292],[.556,2.181,.292]],
    [[-.559,2.172,.423],[-.502,2.193,.423],[0,2.206,.423],[.502,2.193,.423],topRim]
  ]
  w.skin(roof,m.enamel)
  const screen=[reflect(topRim,-1),topRim,windFoot,reflect(windFoot,-1)]
  glassPanel(w,m,screen,1,true)
  const cap=roof.at(-1)
  const inner=cap.map(([x])=>[x,topRim[1],topRim[2]])
  w.skin([cap.slice(1,4),inner.slice(1,4)],m.edge)
  w.face([cap[0],cap[1],inner[1]],m.edge)
  w.face([cap[3],cap[4],inner[3]],m.edge)
  // A shallow scoop follows the roof crown, with a chamfered lip and divided throat.
  w.housing([0,2.218,-.327],[.78,.079,.667],.033,m.hub)
  w.housing([0,2.262,-.325],[.737,.137,.642],.038,m.frame)
  w.housing([0,2.259,.002],[.654,.091,.030],.012,m.vent)
  for(let j=-4;j<=4;j++)w.housing([j*.067,2.26,.017],[.009,.069,.021],.004,m.steel)
  w.housing([0,2.334,-.343],[.612,.018,.482],.008,m.hub)
  for(const side of [-1,1]){
    const foot=[side*.423,1.744,.913]
    const mid=[side*.247,1.796,.858]
    const tip=[side*.043,1.830,.823]
    w.rod([foot[0],foot[1]-.036,foot[2]],foot,.021,m.hub,16)
    w.rod(foot,mid,.010,m.frame,12)
    w.rod(mid,tip,.012,m.frame,12)
    w.rod([side*.238,1.802,.858],[side*.017,1.842,.814],.006,m.vent,10)
    w.rod([side*.238,1.797,.856],[side*.017,1.837,.812],.005,m.frame,10)
  }
  cabinInterior(T,w,m)
  return doors
}
