import {workshop} from './rally/workshop.js?v=3'
import {skin,bubble,point,collar,section,centerX,rimY} from './helmet-shell.js?v=3'
import {enamel,metal,visorMaterial} from './helmet-finish.js?v=3'

function fittings(T,w,m){
  const arc=(dr=0,dz=0,steps=144)=>{
    const points=[]
    for(let i=0;i<=steps;i++){
      const a=i*Math.PI*2/steps
      const p=point(a)
      points.push([p[0]+dr*Math.cos(a),p[1]+dr*Math.sin(a)*(Math.sin(a)<0&&dr<0?.13:1),p[2]+dz])
    }
    return points
  }
  const strip=(rows,mat)=>w.skin(rows,mat)
  // A rolled flange bridges the painted shell and the translucent sheet.
  // Three metal lips, the graphite seat, and the padded return share the cut.
  strip([arc(.009,-.018),arc(.012,-.012),arc(.012,-.004),arc(.009,.003),arc(.006,.006)],m.rim)
  strip([arc(.006,.006),arc(.001,.008),arc(-.005,.007),arc(-.008,.004)],m.steel)
  strip([arc(-.008,.004),arc(-.009,-.005),arc(-.012,-.011)],m.rubber)
  strip([arc(-.012,-.011),arc(-.016,-.019),arc(-.022,-.031)],m.rim)
  const inner=arc(-.025,-.033)
  const innerLip=inner.map(([x,y,z])=>[centerX+(x-centerX)*.96,rimY+(y-rimY)*(y<rimY?1.075:.935),z-.012])
  strip([arc(-.022,-.031),inner,innerLip],m.gasket)
  w.pipe(arc(-.014,-.013,64).slice(0,-1),.0055,m.gasket,true,10)
  w.pipe(arc(.009,-.005,64).slice(0,-1),.0021,m.steel,true,8)
  // A fabric liner runs inboard from the ring to the coif at the temples.
  const support=innerLip.map(([x,y,z])=>[centerX+(x-centerX)*.85,rimY+(y-rimY)*(y<rimY?1.08:.88),z-.053])
  const coif=support.map(([x,y,z])=>[centerX+(x-centerX)*.94,rimY+(y-rimY)*.97,z-.028])
  strip([innerLip,support,coif],m.coif)
  // The inner return extends back along the skull, with a padded brow and ear pockets.
  const insert=coif.map(([x,y,z])=>[centerX+(x-centerX)*1.06,rimY+(y-rimY)*1.13,z-.039])
  const skirt=insert.map(([x,y,z])=>[centerX+(x-centerX)*1.17,rimY+(y-rimY)*1.22,z-.021])
  strip([coif,insert,skirt],m.coif)
  const hem=arc(-.016,-.023,64).slice(0,-1)
  w.pipe(hem,.0029,m.rubber,true,8)
  const cable=arc(-.022,-.030,64).slice(0,-1)
  w.pipe(cable,.0027,m.gasket,true,8)
  const roll=arc(-.033,.004,96).slice(0,-1).map(([x,y,z])=>[x,y,z-.025*T.MathUtils.smoothstep(rimY-y,0,.108)])
  w.pipe(arc(-.025,.005,96).slice(0,-1),.005,m.rubber,true,10)
  w.pipe(roll,.0095,m.gasket,true,12)
  w.pipe(arc(.010,-.009,96).slice(0,-1),.0046,m.rubber,true,10)
  w.pipe(arc(-.015,.002,96).slice(0,-1),.007,m.rubber,true,12)
  w.pipe(arc(.003,.006,96).slice(0,-1),.0027,m.alloy,true,10)
  const bolts=arc(.003,.006,20)
  for(let i=0;i<20;i++){
    const [x,y,z]=bolts[i]
    const a=i*Math.PI*.1,dx=.001*Math.cos(a),dy=.001*Math.sin(a)
    w.rod([x-dx,y-dy,z-.002],[x+dx,y+dy,z+.004],.0024,m.alloy,12)
    w.rod([x+dx,y+dy,z+.004],[x+dx*1.12,y+dy*1.12,z+.0047],.0014,m.graphite,8)
  }
  // Stepped pressure seal around the tilted 180 mm coupling.
  const band=(r,h)=>Array.from({length:145},(_,i)=>collar(i*Math.PI/72,r,h))
  strip([band(.151,-.006),band(.165,-.010),band(.182,-.011),band(.191,-.008)],m.rubber)
  strip([band(.191,-.008),band(.196,-.006),band(.198,-.002),band(.198,.002),band(.195,.006)],m.steel)
  strip([band(.195,.006),band(.192,.011),band(.186,.013)],m.rim)
  const lip=Array.from({length:145},(_,i)=>section(-.054,i*Math.PI/72))
  strip([band(.186,.013),lip],m.rim)
  const seam=lip.map(([x,y,z])=>[x+(x-centerX)*.022,y-.007,z+(z-.045)*.021])
  strip([lip,seam],m.steel)
  strip([seam,seam.map(([x,y,z])=>[x+(centerX-x)*.045,y-.004,z+(.045-z)*.043])],m.rim)
  w.pipe(seam.filter((_,i)=>i%2===0).slice(0,-1),.0065,m.steel,true,12)
  w.pipe(band(.196,-.001).filter((_,i)=>i%2===0).slice(0,-1),.0031,m.rim,true,10)
  w.pipe(band(.188,.009).filter((_,i)=>i%2===0).slice(0,-1),.0019,m.alloy,true,8)
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9
    w.rod(collar(a,.188,.009),collar(a,.191,.014),.0034,m.alloy,8)
    w.rod(collar(a,.191,.014),collar(a,.192,.015),.0018,m.graphite,6)
  }
  // A compressible ribbed seal bridges the angled shell to the suit collar.
  const folds=Array.from({length:49},(_,j)=>{
    const t=j/48,r=.142-.017*Math.sin(t*Math.PI)+.0029*Math.cos(t*16*Math.PI)
    return Array.from({length:113},(_,i)=>{
      const a=i*Math.PI/56
      const [x,y,z]=collar(a,r)
      return [x,T.MathUtils.lerp(y+.009,-.146,t),z-.018*t]
    })
  })
  strip(folds,m.rubber)
  // Inner pressure skirt runs into the neck opening. The shell remains hollow.
  strip([band(.151,-.006),band(.152,.008),band(.149,.022),band(.142,.032)],m.coif)
  for(const side of [-1,1]){
    const p=[centerX+side*.151,.151,.109]
    const pad=new T.SphereGeometry(1,24,16)
    pad.scale(.019,.061,.061)
    pad.translate(...p)
    w.append(pad,m.coif)
    const liner=new T.SphereGeometry(1,24,16)
    liner.scale(.019,.052,.052)
    liner.translate(p[0]+side*.025,p[1],p[2])
    w.append(liner,m.rubber)
    w.rod([p[0]+side*.033,p[1],p[2]],[p[0]+side*.057,p[1],p[2]],.035,m.graphite,28)
  }
}

function service(T,w,m,origin,normal,radius,kind){
  const n=new T.Vector3(...normal).normalize()
  const u=new T.Vector3(0,1,0).cross(n).normalize()
  const v=n.clone().cross(u).normalize()
  if(kind==='ear')u.multiplyScalar(.809)
  const pt=(h,r=0,a=0)=>new T.Vector3(...origin).addScaledVector(n,h).addScaledVector(u,Math.cos(a)*r).addScaledVector(v,Math.sin(a)*r).toArray()
  const ring=(h,r,thickness,mat)=>{
    const g=new T.TorusGeometry(r*radius,thickness,12,72)
    const matrix=new T.Matrix4().makeBasis(u,v,n).setPosition(...pt(h))
    w.append(g,mat,matrix)
  }
  const part=(a,b,r1,r2,mat,steps=64)=>{
    const piece=new T.CylinderGeometry(radius*r2,radius*r1,b-a,steps)
    piece.rotateX(Math.PI/2)
    w.append(piece,mat,new T.Matrix4().makeBasis(u,v,n).setPosition(...pt((a+b)/2)))
  }
  const screw=(h,r,a,size)=>{
    w.rod(pt(h,r,a),pt(h+.0022,r,a),size,m.alloy,10)
    w.rod(pt(h+.0022,r,a),pt(h+.0025,r,a),size*.57,m.graphite,6)
  }
  if(kind==='ear'){
    part(-.033,-.005,1.014,1.017,m.rubber)
    part(-.005,.002,1.018,1.005,m.rim)
    part(.002,.006,1.005,.942,m.steel)
    part(.006,.008,.940,.894,m.graphite)
    ring(.007,.911,.0011,m.rim)
    part(.008,.012,.831,.822,m.graphite)
    ring(.012,.812,.00065,m.rim)
    part(.012,.013,.792,.779,m.graphite)
    for(let i=0;i<8;i++)screw(.008,.900*radius,i*Math.PI/4,.0022)
    for(const a of [0,Math.PI])screw(.013,.147*radius,a,.0027)
  }else{
    part(-.032,-.004,.92,1.05,m.rubber)
    part(-.004,.002,.993,.935,m.steel)
    part(.002,.009,.919,.912,m.graphite)
    ring(.009,.845,.0012,m.alloy)
    part(.009,.014,.777,.694,m.steel)
    part(.014,.031,.741,.706,m.graphite,kind==='chin'?48:12)
    part(.031,.034,.701,.668,m.rim)
    part(.034,.037,.642,.601,m.rubber)
    ring(.036,.574,.0021,m.steel)
    if(kind==='chin'){
      part(.037,.039,.556,.525,m.alloy)
      part(.039,.041,.47,.453,m.graphite)
      for(let j=0;j<8;j++)screw(.039,.372*radius,j*Math.PI/4,.0019)
      part(.041,.043,.178,.17,m.steel)
    }else{
      part(.037,.038,.389,.381,m.rubber)
      ring(.038,.378,.0012,m.graphite)
      part(.038,.039,.348,.34,m.rubber)
    }
    for(let i=0;i<6;i++)screw(.009,.844*radius,i*Math.PI/3,.0018)
  }
}

export function helmet(stage){
  const {T,groups}=stage
  const shell=new T.Group(),visor=new T.Group()
  shell.name='Independent pressure helmet'
  visor.name='Independent clear visor'
  groups.head.add(shell,visor)
  const mat=(name,color,metallic,roughness)=>metal(T,name,color,metallic,roughness)
  const m={
    rim:mat('Brushed nickel flange',0x474849,.72,.36),
    alloy:mat('Machined alloy',0xb8b9aa,.76,.27),
    graphite:mat('Gunmetal faceplate',0x3f4040,.56,.37),
    steel:mat('Brushed steel',0x85877c,.68,.32),
    rubber:mat('Pressure seal',0x181615,.02,.68),
    gasket:mat('Braided gasket',0x554130,.07,.84),
    coif:mat('Dark padded liner',0x12141a,.02,.91)
  }
  const w=workshop(T,shell)
  const housing=new T.Mesh(skin(T),enamel(T))
  housing.name='Formed enamel shell'
  shell.add(housing)
  fittings(T,w,m)
  for(const side of [-1,1]){
    service(T,w,m,[centerX+side*.211,.128,.135],[side*.946,.005,.52],.053,'ear')
    service(T,w,m,[centerX+side*.166,.007,.172],[side*.86,-.32,-.19],.023,'air')
  }
  service(T,w,m,[centerX,-.057,.276],[.171,-.155,.974],.040,'chin')
  // Flush rivets follow the cheek line into the lower rolled seal.
  for(const side of [-1,1])for(const a of [.38,.80,1.20,1.57,1.9,2.4]){
    const angle=side*a
    const p=section(-.033,angle)
    const fastener=new T.SphereGeometry(.00365,12,8)
    fastener.translate(p[0]+.0018*side,p[1],p[2]+.001)
    w.append(fastener,m.alloy)
  }
  // Reinforcing bridge with a recessed index plate above the brow.
  const bridge=[[.009,.281,.251],[.009,.295,.248],[.009,.316,.211],[.009,.33,.19]]
  const plate=bridge.map(([x,y,z])=>[[-.032,y,z+.019],[x,y+.002,z+.022],[.055,y,z+.019]])
  w.skin(plate,m.graphite)
  const trim=plate.slice(0,2).map(row=>row.map(([x,y,z])=>[x,y,z+.003]))
  w.skin(trim,m.steel)
  const surround=metal(T,'Enamel brow reinforcement',0x8b3614,.14,.47)
  for(const i of [0,2]){
    const edge=plate.map(row=>row[i])
    const bevel=edge.map(([x,y,z])=>[x+(i===0?-.006:.006),y-.001,z-.002])
    const root=edge.map(([x,y,z])=>[x+(i===0?-.012:.012),y-.011,z-.017])
    w.skin([edge,bevel,root],surround)
  }
  const brow=plate.map(row=>row.map(([x,y,z])=>[x,y-.014,z-.012]))
  for(const i of [0,2])w.skin([plate.map(row=>row[i]),brow.map(row=>row[i])],m.rim)
  for(const i of [0,3])w.skin([plate[i],brow[i]],m.rim)
  for(const x of [-.024,.042])w.rod([x,.286,.27],[x,.288,.277],.004,m.alloy,10)
  w.pipe([[-.037,.283,.272],[.009,.286,.275],[.055,.283,.272]],.0050,m.rim)
  const browPad=new T.SphereGeometry(1,40,16)
  browPad.scale(.132,.038,.068)
  browPad.translate(centerX,.213,.182)
  w.append(browPad,m.coif)
  w.finish()
  const glass=visorMaterial(T)
  const lens=new T.Mesh(bubble(T),glass)
  lens.name='Clear pressure visor'
  lens.renderOrder=10
  visor.add(lens)
  for(const group of [shell,visor]){
    for(const mesh of [...group.children]){
      stage.register(mesh,mesh.material,'head',group===visor)
      group.add(mesh)
    }
  }
  const light=new T.Vector3(-.841,.085,.533)
  const axis=new T.Vector3(0,1,0)
  function update(pose){
    glass.uniforms.sun.value.copy(light).applyAxisAngle(axis,pose.light??0).normalize()
    visor.visible=pose.pass==='final'||pose.pass==='effects'||pose.pass===undefined
  }
  return {shell,visor,update}
}
