import {cx,cz,tailor,jacket} from './suit.js?v=27010101'

const {sin,cos,PI}=Math

export function dress(stage,bust){
  const w=tailor(stage,bust)
  const fit=jacket(w)
  scarf(w)
  pack(w)
  for(const side of [-1,1])harness(w,fit,side)
  const loose=w.finish()
  const pos=loose.attributes.position,rest=pos.array.slice()
  return frame=>{
    for(let i=0;i<pos.count;i++){
      const weight=Math.max(0,(-rest[3*i+1]-.205)/.17)
      const gust=weight*weight*sin((frame-66)*.33-weight*3.6)
      pos.setX(i,rest[3*i]+.006*gust)
      pos.setZ(i,rest[3*i+2]+.011*gust)
    }
    pos.needsUpdate=true
    loose.computeVertexNormals()
  }
}

function scarf(w){
  const {T,grid,cord,fabric,silk}=w
  const wine=0x702117
  // The inside lip sits under the boot. Bias the gathered folds down
  // under the chin and fan them out across the chest.
  const folds=[
    [.106,-.139,.34],[.125,-.084,.52],[.142,-.069,.71],[.155,-.069,.94],
    [.163,-.079,1],[.164,-.086,.66],[.158,-.092,.39],[.167,-.093,.8],
    [.173,-.105,1],[.172,-.112,.72],[.164,-.117,.36],[.172,-.119,.59],
    [.179,-.128,1],[.179,-.136,.76],[.175,-.14,.47],[.17,-.144,.34],
    [.181,-.148,.83],[.184,-.157,1],[.181,-.166,.71],[.158,-.18,.54],
    [.099,-.159,.35],[.106,-.139,.34]
  ]
  const cowl=(u,j)=>{
    const a=2*PI*u,[r,y,k]=folds[j]
    const wave=sin(3*a+j*.16)+.5*sin(5*a-j*.31)+.19*sin(11*a-j*.2)
    const radius=r+.0041*wave+.0018*sin(19*a+j*.46)
    const drop=cos(a)*.022+.019+.007*wave+.015*sin(2*a+.16*j)
    return [cx+radius*sin(a),y-drop+.025,cz+radius*cos(a),k*(.91+.09*cos(16*a-j*.7))]
  }
  grid(fabric,wine,96,folds.length-1,(u,v,i,j)=>cowl(u,j),true)
  cord(fabric,0x6f2218,u=>cowl(u,17),.0019,84,true)
  grid(fabric,0x71251b,28,14,(u,v)=>{
    const a=u*2*PI,r=sin(PI*v),x=r*sin(a),z=r*cos(a)
    const fold=.9+.08*cos(13*x+8*v)+.046*sin(17*v-9*x)
    return [cx+.043*x*fold,-.182+.034*cos(PI*v)-.011*x,.23+.04*z*fold,fold]
  },true)
  for(const side of [-1,1]){
    grid(silk,side<0?0x842c1e:0x64221a,18,20,(u,v)=>{
      const fold=sin(u*13+side*1.7*v)+.4*sin(u*22+side*6*v)
      const width=.044+.039*v
      return [cx+(u-.5)*width+side*(.014+.027*v)+.008*sin(4*v),
        -.175-(side<0 ? .151 : .122)*v-.018*(u-.5)*side*v,
        .232+.036*T.MathUtils.smoothstep(v,0,.57)+.009*fold+side*.009,.84+.16*fold]
    })
  }
}

// Flat panels with a radiused perimeter and a rolled highlight around
// the face. The same section defines the pack, catches and vent frames.
function plate(w,mat,color,origin,width,height,depth,r,frame){
  r=Math.min(r,width*.49,height*.49)
  const b=Math.min(r*.52,depth*.38)
  const section=[[0,depth/2],[r-b,depth/2],[r-.3*b,depth/2-.25*b],[r,depth/2-b]]
  const layers=[...section,...section.slice().reverse().map(([r,z])=>[r,-z])]
  const point=frame||((x,y,z)=>[origin[0]+x,origin[1]+y,origin[2]+z])
  const count=r<.01?2:4
  w.grid(mat,color,4*count,layers.length-1,(u,v,i,j)=>{
    const corner=Math.floor(i/count),a=corner*PI/2+(i%count)*PI/(2*(count-1))
    const [rad,z]=layers[j]
    const x=((corner===0||corner===3)?1:-1)*(width/2-r)+rad*cos(a)
    const y=(corner===0||corner===1?1:-1)*(height/2-r)+rad*sin(a)
    return point(x,y,z)
  },true)
  for(const side of [-1,1])w.grid(mat,color,1,1,(u,v)=>
    point((u-.5)*(width-2*r),(v-.5)*(height-2*r),side*depth*.5))
}

const dark=0x222326,navy=0x354040,steel=0x918875,gold=0xb89862,rust=0x9b4121
function pack(w){
  const {alloy,rubber,rod}=w
  // Inset service panel and a vented, armoured heat exchanger.
  const box=(color,y,z,sx,sy,sz,r,mat=rubber)=>plate(w,mat,color,[cx,y,z],sx,sy,sz,r)
  box(dark,-.388,-.144,.37,.494,.17,.041)
  box(0x545149,-.385,-.223,.349,.469,.056,.028,alloy)
  box(0x373c39,-.384,-.255,.334,.442,.047,.022)
  box(0x181c1d,-.247,-.282,.237,.117,.018,.016)
  box(steel,-.246,-.291,.218,.096,.01,.012,alloy)
  box(0x151719,-.246,-.297,.211,.09,.008,.009)
  for(let i=0;i<7;i++)box(0x605f56,-.21-i*.012,-.302,.198,.006,.008,.0028,alloy)
  box(rust,-.341,-.283,.258,.037,.012,.007)
  box(0x242727,-.482,-.284,.256,.21,.022,.027)
  box(0x57544c,-.482,-.3,.237,.189,.028,.023,alloy)
  for(const side of [-1,1]){
    plate(w,rubber,rust,[cx+side*.143,-.379,-.278],.017,.316,.016,.007)
    for(const y of [-.211,-.303,-.543]){
      const x=cx+side*.143
      rod(alloy,gold,[x,y,-.273],[x,y,-.29],.0065)
      rod(rubber,dark,[x,y,-.29],[x,y,-.291],.003,.003,6)
    }
    for(let i=0;i<3;i++)plate(w,alloy,steel,[cx+side*(.092-.024*i),-.341,-.289],.013,.021,.005,.002)
  }
  // Shoulder lines lock into recessed hex nuts in the pack lid.
  for(const side of [-1,1]){
    const x=cx+side*.143
    rod(rubber,dark,[x,-.157,-.183],[x,-.137,-.183],.035,.033,24)
    rod(alloy,steel,[x,-.137,-.183],[x,-.131,-.183],.031,.029,8)
    rod(rubber,dark,[x,-.131,-.183],[x,-.128,-.183],.024,.023,24)
  }
  // Recessed side catches and service rails continue around the pack.
  for(const side of [-1,1]){
    const sidePanel=(y,z,u,v,height,d,color,mat)=>plate(w,mat,color,null,u,v,height,.006,
      (a,b,c)=>[cx+side*(.185+d+c),y+b,z+a])
    sidePanel(-.354,-.162,.075,.338,.007,0,0x151719,rubber)
    sidePanel(-.354,-.162,.06,.32,.008,.004,0x504f4b,alloy)
    for(let j=0;j<5;j++)sidePanel(-.222-j*.018,-.162,.043,.009,.004,.009,dark,rubber)
    for(const y of [-.325,-.479]){
      sidePanel(y,-.166,.09,.036,.014,.009,dark,rubber)
      sidePanel(y,-.166,.062,.026,.008,.016,steel,alloy)
      sidePanel(y,-.166,.038,.012,.006,.02,rust,rubber)
    }
  }
  rod(rubber,dark,[cx,-.477,-.308],[cx,-.477,-.334],.073,.07,48)
  rod(alloy,steel,[cx,-.477,-.33],[cx,-.477,-.339],.063,.058,48)
  rod(rubber,0x222729,[cx,-.477,-.339],[cx,-.477,-.34],.051,.051,48)
  for(let i=0;i<8;i++){
    const a=i*PI/4,x=cx+.062*sin(a),y=-.477+.062*cos(a)
    rod(alloy,gold,[x,y,-.334],[x,y,-.339],.0034,.0034,8)
  }
}

function harness(w,{surface,strapX},side){
  const {fabric,rubber,alloy,grid,cord,rod,T,vec}=w
  const strap=(u,t,h=0)=>surface(side*(strapX(t)+(u-.5)*.068),t,
    h+.011+.0035*sin(PI*u)-.022*T.MathUtils.smoothstep(Math.abs(t-6),5.45,5.58))
  // Fold the selvedges under the webbing so the straps have thickness
  // even in profile. Both ends terminate inside the belt.
  const edge=[[0,-.014],[0,-.002],[.025,0],[.12,0],[.30,0],[.5,0],[.7,0],[.88,0],[.975,0],[1,-.002],[1,-.014]]
  grid(fabric,navy,edge.length-1,76,(u,v,i)=>{
    const [x,h]=edge[i]
    return [...strap(x,.42+v*11.16,h),i===1||i===9 ? .55 : 1]
  })
  for(const u of [.025,.975])cord(fabric,dark,v=>strap(u,.42+11.16*v),.0025,68)
  for(const u of [.107,.893])cord(fabric,0x897656,v=>strap(u,.42+11.16*v,.0011),.00095,84)
  // Wide shoulder keepers with an inset leather tab and brass snap.
  const flap=(u,v,h=0)=>strap(.02+.96*u,4.77+v*2.85,h+.003+.002*sin(PI*v))
  grid(fabric,0x93704b,10,20,(u,v)=>flap(u,v))
  for(const u of [0,.09,.91,1])cord(fabric,u===0||u===1?0x543829:0xddbc7d,
    v=>flap(u,v),u===0||u===1 ? .002 : .00095,24)
  for(const v of [0,1])cord(fabric,0x543829,u=>flap(u,v),.002,10)
  rod(rubber,0x463628,flap(.5,.83,-.004),flap(.5,.83,.004),.013)
  rod(alloy,gold,flap(.5,.83,.003),flap(.5,.83,.008),.011,.009,24)
  rod(alloy,0x756346,flap(.5,.83,.008),flap(.5,.83,.009),.005)
  // Orient the adjuster in the tangent frame of the chest.
  const t=8.21,centre=vec(strap(.5,t))
  const dx=vec(strap(1,t)).sub(vec(strap(0,t))).normalize()
  const down=vec(strap(.5,t+.23)).sub(vec(strap(.5,t-.23))).normalize()
  const out=dx.clone().cross(down).normalize().multiplyScalar(-side)
  const up=out.clone().cross(dx).normalize()
  const local=(x,y,z)=>centre.clone().addScaledVector(dx,x).addScaledVector(up,y).addScaledVector(out,z).toArray()
  for(const sign of [-1,1]){
    rod(alloy,steel,local(sign*.041,-.02,-.002),local(sign*.041,.02,-.002),.005)
    rod(alloy,steel,local(-.041,sign*.02,-.002),local(.041,sign*.02,-.002),.005)
    rod(alloy,gold,local(sign*.036,0,.001),local(sign*.048,0,.001),.006)
  }
  rod(alloy,steel,local(-.041,0,.001),local(.041,0,.001),.0054)
  rod(rubber,dark,local(-.032,0,.001),local(.032,0,.001),.0062)
  // Twin flexible hoses track the saddle and enter identical threaded
  // sockets. Four rings per rib give the highlights a real silhouette.
  const path=new T.CatmullRomCurve3([
    [.143,-.146,-.183],[.157,-.119,-.177],[.202,-.105,-.139],
    [.242,-.115,-.064],[.251,-.108,.011],[.253,-.115,.071],
    [.247,-.14,.126],[.231,-.195,.17],[.217,-.263,.194],
    [.193,-.296,.225],[.152,-.297,.24],[.127,-.304,.242]
  ].map(([x,y,z])=>new T.Vector3(cx+side*x,y,z)))
  const ribs=60,steps=ribs*4,frames=path.computeFrenetFrames(steps,false)
  const points=path.getSpacedPoints(steps)
  grid(rubber,0x625a4a,10,steps,(u,v,i,j)=>{
    const a=2*PI*u,d=cos(j*PI*.5),r=.014+.0018*d
    const p=points[j].clone().addScaledVector(frames.normals[j],r*cos(a))
      .addScaledVector(frames.binormals[j],r*sin(a))
    return [...p.toArray(),.72+.28*d]
  },true)
  // Bond the hose to its shoulder pad with a lined clamp.
  const anchor=path.getPoint(.411),tangent=path.getTangent(.411)
  const along=d=>anchor.clone().addScaledVector(tangent,d).toArray()
  rod(rubber,dark,along(-.014),along(.014),.019,.019,24)
  rod(alloy,steel,along(-.008),along(.008),.020,.020,24)
  rod(rubber,navy,anchor.toArray(),flap(.92,.55,-.012),.013,.015)
  for(const end of [0,1]){
    const port=path.getPoint(end),axis=path.getTangent(end).multiplyScalar(end?-1:1)
    const at=depth=>port.clone().addScaledVector(axis,depth).toArray()
    rod(rubber,dark,at(-.034),at(.027),.023,.019,24)
    rod(alloy,steel,at(-.013),at(.001),.024,.024,8)
    rod(alloy,gold,at(.003),at(.006),.021,.021,24)
    rod(alloy,steel,at(.022),at(.03),.021,.021,24)
  }
  const x=cx+side*.102
  rod(rubber,dark,[x,-.314,.169],[x,-.314,.247],.046,.041,32)
  rod(alloy,steel,[x,-.314,.242],[x,-.314,.263],.039,.037,12)
  rod(rubber,dark,[x,-.314,.263],[x,-.314,.267],.031,.031,24)
  rod(alloy,rust,[x,-.314,.267],[x,-.314,.271],.024,.023,24)
  rod(rubber,dark,[x,-.314,.271],[x,-.314,.274],.017,.017,24)
  rod(alloy,steel,[x,-.314,.274],[x,-.314,.278],.012,.011,8)
  for(let i=0;i<6;i++){
    const a=i*PI/3,dx=x+.028*sin(a),y=-.314+.028*cos(a)
    rod(alloy,gold,[dx,y,.266],[dx,y,.268],.0024,.0024,8)
  }
}
