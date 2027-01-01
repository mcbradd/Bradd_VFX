import {workshop} from './workshop.js?v=27010101'

// The flare profiles are measured in vehicle space. Each station records
// longitudinal position, body edge, flange height, outboard edge and drop.
// The bends are pressed into the same continuous sheet as the top rail.
const front=[
  [.705,.760,1.003,.775,.049],
  [.803,.770,1.095,.794,.060],
  [.876,.782,1.180,.815,.076],
  [.928,.782,1.274,.840,.080],
  [.977,.783,1.367,.857,.079],
  [1.055,.778,1.470,.871,.070],
  [1.145,.772,1.552,.878,.066],
  [1.242,.768,1.587,.880,.062],
  [1.345,.764,1.601,.873,.061],
  [1.490,.760,1.608,.860,.058],
  [1.650,.755,1.592,.846,.056],
  [1.803,.745,1.571,.826,.056],
  [1.954,.729,1.551,.800,.055],
  [2.080,.706,1.520,.755,.054],
  [2.151,.652,1.486,.701,.047]
]
const rear=[
  [-.875,.741,1.667,.808,.071],
  [-.986,.755,1.668,.842,.070],
  [-1.097,.761,1.678,.887,.073],
  [-1.217,.774,1.699,.931,.066],
  [-1.338,.776,1.703,.959,.071],
  [-1.486,.785,1.697,.956,.061],
  [-1.774,.784,1.692,.956,.063],
  [-2.084,.770,1.687,.950,.061],
  [-2.402,.751,1.677,.934,.060],
  [-2.491,.730,1.665,.911,.056],
  [-2.564,.706,1.656,.891,.050],
  [-2.626,.684,1.643,.865,.046]
]

function pressedPanel(w,m,side,profile,isRear){
  const rows=profile.map(([z,x,y,width,drop])=>{
    const offset=width-x
    const point=(a,b)=>[side*a,b,z]
    const mount=point(x-.033,y-.018)
    return [
      mount,point(x-.006,y-.003),
      point(x+.006,y+.004),point(x+offset*.56,y+.006),
      point(width-Math.min(.014,.20*offset),y-.001),point(width-Math.min(.005,.08*offset),y-.009),
      point(width,y-.018),point(width,y-drop+.011),
      point(width-Math.min(.006,.10*offset),y-drop+.004),point(width-Math.min(.019,.33*offset),y-drop),
      point(width-Math.min(.036,.50*offset),y-drop+.004),point(x+Math.min(.008,.27*offset),y-drop+.011),
      point(x-.023,y-drop+.018)
    ]
  })
  const reverse=side*(isRear?-1:1)<0
  const band=(a,b,material)=>w.skin(rows.map(r=>r.slice(a,b+1)),material,reverse)
  band(0,3,m.enamel)
  band(3,6,isRear?m.edge:m.enamel)
  band(6,9,isRear?m.fold:m.underside)
  band(9,12,m.arch)
  for(const r of [rows[0],rows.at(-1)]){
    const lip=[r[0],r[2],r[4],r[6],r[8],r[10],r[12]]
    w.face(lip,m.fold)
  }
  // A dark return follows the lip, with a thin rolled edge against the paint.
  const seam=rows.map(r=>r[9])
  w.pipe(seam,.004,m.underside,false,8)
  const inner=rows.map(r=>r[12])
  const backing=inner.map(([x,y,z])=>[x-side*.12,y-.016,z])
  w.skin([inner,backing],m.arch,reverse)
  // Pressed return suppresses the light leak between the forward jamb,
  // the folded sheet and the wheel housing.
  if(!isRear){
    const rib=rows.map(r=>r[0])
    const rail=profile.map(([z,x,y],i)=>[side*(x-.025),y+(i<4?.013:.031),z])
    w.skin([rib,rail],m.fold,reverse)
    const jamb=rows.slice(0,6).map(r=>r[12])
    const sideWall=jamb.map(([x,y,z])=>[x-side*.085,y-.07,z-.004])
    w.skin([jamb,sideWall],m.arch,reverse)
    const shoulder=rows.slice(3,15).map(r=>r[12])
    const close=shoulder.map(([x,y,z])=>[x-side*.144,y-.043,z])
    w.skin([shoulder,close],m.arch,reverse)
  }else{
    const seam=rows.map(r=>r[0])
    const lip=seam.map(([x,y,z])=>[x-side*.033,y+.018,z])
    w.skin([seam,lip],m.fold,reverse)
    // A sloping return bridges the cab's quarter panel and the raised
    // wheel crown. The central edge terminates against the chassis rocker.
    const cut=[
      [.797,1.622,-.922],[.822,1.583,-.935],[.829,1.473,-.882],
      [.833,1.352,-.819],[.828,1.195,-.734],[.800,1.057,-.660],
      [.752,.928,-.573],[.688,.871,-.527]
    ]
    const folded=[
      [.858,1.631,-1.075],[.873,1.572,-1.047],[.862,1.461,-.963],
      [.855,1.342,-.887],[.846,1.193,-.794],[.822,1.051,-.705],
      [.775,.928,-.600],[.719,.871,-.543]
    ]
    const q=pts=>pts.map(([x,y,z])=>[x*side,y,z])
    w.skin([q(cut),q(folded)],m.fold,reverse)
    const inside=folded.map(([x,y,z])=>[x-.071,y-.019,z-.019])
    w.skin([q(folded),q(inside)],m.arch,reverse)
    w.skin([q([cut[0],folded[0]]),[rows[0][11],rows[2][9]]],m.fold,reverse)
  }
  for(const i of isRear?[2,5,8,10]:[3,6,9,13]){
    const [z,x,y,width,drop]=profile[i]
    const bolt=[side*(width-.017),y-drop+.020,z]
    w.rod(bolt,[side*(width+.004),bolt[1],z],.008,m.hub,10)
    w.rod([side*(width+.004),bolt[1],z],[side*(width+.006),bolt[1],z],.004,m.steel,8)
    const support=[side*(x-.076),y-drop-.053,z]
    const foot=[side*(width-.046),y-drop+.004,z]
    w.rod(support,foot,.011,m.frame,10)
    w.housing(support,[.036,.038,.06],.008,m.frame)
  }
}

export function fenders(T,body,m){
  const group=new T.Group()
  group.name='Formed wheel guards'
  body.add(group)
  const w=workshop(T,group)
  for(const side of [-1,1]){
    pressedPanel(w,m,side,front,false)
    pressedPanel(w,m,side,rear,true)
  }
  w.finish()
}
