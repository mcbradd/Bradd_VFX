import {skin,bubble,point,collar,section,centerX,rimY,baseY,neckZ,cut,up,aperture} from './helmet-shell.js?v=5'
import {enamel,metal,visorMaterial} from './helmet-finish.js?v=27010101'

const {sin,cos,PI}=Math
const loop=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*2*PI/n,i))

// Preserve indexed rings, including the closing span. The fittings are
// batched per finish, independently of the shell and transparent sheet.
function assembly(T,parent){
  const bins=new Map()
  function append(g,m,matrix){
    if(matrix)g.applyMatrix4(matrix)
    if(!g.attributes.normal)g.computeVertexNormals()
    const bin=bins.get(m)||{pos:[],norm:[],index:[]}
    const base=bin.pos.length/3
    bins.set(m,bin)
    for(const v of g.attributes.position.array)bin.pos.push(v)
    for(const v of g.attributes.normal.array)bin.norm.push(v)
    for(const i of g.index.array)bin.index.push(i+base)
    g.dispose()
  }
  function strip(rows,m,closed=true){
    const n=rows[0].length,idx=[]
    for(let j=1;j<rows.length;j++){
      for(let i=0;i<(closed?n:n-1);i++){
        const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n
        idx.push(a,b,a+n,b,b+n,a+n)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
    g.setIndex(idx)
    append(g,m)
  }
  function stud(a,axis,r,depth,m,n=10){
    const mat=new T.Matrix4().makeRotationFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis))
    const p=new T.Vector3(...a).addScaledVector(axis,depth*.5)
    append(new T.CylinderGeometry(r*.87,r,depth,n),m,mat.setPosition(p))
  }
  function finish(){
    for(const [m,bin] of bins){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(bin.pos,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(bin.norm,3))
      g.setIndex(bin.index)
      const mesh=new T.Mesh(g,m)
      mesh.name=m.name;parent.add(mesh)
    }
    bins.clear()
  }
  return {append,strip,stud,finish}
}

function trim(T,w,m){
  const rim=(dr,dz)=>loop(128,a=>{
    const [x,y,z]=point(a)
    // Maintain depth at the brow, with a recessed chin pad below the lip.
    const bottom=T.MathUtils.smoothstep(-sin(a),.18,.95)
    const depth=T.MathUtils.smoothstep(-dz,.009,.04)*cos(a)**6
    return [x+dr*cos(a)*.78,y+dr*sin(a)*(dr<0?1-.65*bottom:1),z+dz-.017*depth]
  })
  function sweep(mat,...rings){w.strip(rings.map(([r,z])=>rim(r,z)),mat)}
  sweep(m.rubber,[.011,-.011],[.014,-.007],[.014,-.004],[.012,-.003])
  sweep(m.rim,[.012,-.011],[.013,-.005],[.011,.003],[.007,.007])
  sweep(m.steel,[.007,.007],[.004,.0085],[-.004,.0085],[-.007,.006])
  sweep(m.alloy,[-.007,.006],[-.009,.004],[-.009,.001])
  sweep(m.rubber,[-.009,.001],[-.010,-.008],[-.013,-.014])
  sweep(m.gasket,[-.013,-.014],[-.019,-.016],[-.024,-.022],[-.024,-.030],[-.017,-.036])
  sweep(m.coif,[-.017,-.036],[-.014,-.048],[-.006,-.064],[.008,-.096])
  const forward=new T.Vector3(0,0,1)
  for(const p of loop(20,a=>rimPoint(a,.001,.008))){
    w.stud(p,forward,.0027,.0022,m.alloy)
    w.stud([p[0],p[1],p[2]+.00219],forward,.00096,.00025,m.graphite,6)
  }
  function rimPoint(a,dr,dz){
    const [x,y,z]=point(a)
    return [x+dr*cos(a),y+dr*sin(a),z+dz]
  }
  // The bellows change from the raked mounting plane to a horizontal
  // lower ring. The small overlap at each end keeps the seal light-tight.
  const band=(r,h)=>loop(120,a=>collar(a,r,h))
  const foot=loop(120,a=>section(baseY,a))
  w.strip([foot,band(.187,.006),band(.190,.005),band(.191,.003)],m.rim)
  w.strip([band(.191,.003),band(.192,.001),band(.192,-.005),band(.190,-.007)],m.steel)
  w.strip([band(.190,-.007),band(.187,-.010),band(.152,-.011),band(.144,-.008)],m.rubber)
  w.strip([band(.144,-.008),band(.144,.016),band(.159,.03)],m.coif)
  const folds=Array.from({length:37},(_,i)=>{
    const f=i/36
    return loop(88,a=>{
      const [x,y,z]=collar(a,.15,.002)
      const r=.15-.009*sin(PI*f)+.0042*cos(PI*12*f)
      const end=[centerX+.144*sin(a),-.145,neckZ+.144*cos(a)]
      return [x+(r-.15)*sin(a)+f*(end[0]-x),
        y+f*(end[1]-y),z+(r-.15)*cos(a)+f*(end[2]-z)]
    })
  })
  w.strip(folds,m.rubber)
  w.strip([folds.at(-1),loop(88,a=>[centerX+.09*sin(a),-.144,neckZ+.09*cos(a)])],m.coif)
  // Soft contact across the forehead, clear of the eyebrows.
  const pad=new T.SphereGeometry(1,32,14)
  pad.scale(.130,.034,.066);pad.translate(centerX,.218,.162)
  w.append(pad,m.coif)
  for(const side of [-1,1]){
    const pad=new T.SphereGeometry(1,24,14)
    pad.scale(.022,.07,.07);pad.translate(centerX+side*.164,.141,.077)
    w.append(pad,m.rubber)
  }
}

// A short turned section forms each flange. Radial dimensions are
// measured perpendicular to its own unit axis, keeping bearings round.
function cartridge(T,w,m,origin,axis,kind){
  const n=new T.Vector3(...axis).normalize()
  const u=new T.Vector3(0,1,0).cross(n).normalize(),v=n.clone().cross(u)
  const p=new T.Vector3(...origin),ear=kind==='ear',air=kind==='air'
  const point=(z,r=0,a=0)=>{
    const radius=ear ? r*.94 : r
    return p.clone().addScaledVector(n,z).addScaledVector(u,radius*cos(a)).addScaledVector(v,radius*sin(a)).toArray()
  }
  const ring=(mat,...profile)=>w.strip(profile.map(([r,z])=>loop(ear?60:36,a=>point(z,r,a))),mat)
  const disc=(r,z,mat)=>w.stud(point(z-.002),n,(ear ? .94 : 1)*r/.87,.002,mat,ear?60:36)
  const screws=(count,r,z,radius)=>{
    for(let i=0;i<count;i++){
      const a=i*PI*2/count
      w.stud(point(z-.0003,r,a),n,radius,.00135,m.alloy)
      w.stud(point(z+.001,r,a),n,radius*.45,.00022,m.graphite,6)
    }
  }
  if(ear){
    ring(m.rubber,[.057,-.022],[.058,-.003],[.057,.0004],[.056,.001])
    ring(m.rim,[.056,.001],[.056,.005],[.055,.008],[.052,.009])
    ring(m.rim,[.052,.009],[.046,.009],[.045,.008])
    ring(m.graphite,[.045,.008],[.044,.008],[.043,.009],[.042,.0097],[.035,.0102],[.015,.0108],[.003,.011])
    disc(.003,.011,m.graphite)
    screws(6,.050,.009,.0021)
    screws(2,.008,.011,.00245)
    return
  }
  const r=air ? .025 : .035
  ring(m.rubber,[r+.002,-.015],[r+.002,.002],[r,.005])
  ring(m.steel,[r,.005],[r-.002,.008],[r-.004,.008])
  ring(m.graphite,[r-.004,.008],[r-.004,.013],[r-.005,.015],[r-.008,.015])
  ring(m.alloy,[r-.008,.015],[r-.008,.018],[r-.009,.019])
  ring(m.rim,[r-.009,.019],[r-.009,.026],[r-.010,.028],[r-.012,.028])
  ring(m.rubber,[r-.012,.028],[r-.013,.022],[r-.013,.018])
  disc(r-.013,.018,m.graphite)
  if(air){
    ring(m.graphite,[.014,.023],[.015,.025],[.015,.043],[.014,.045],[.012,.045],[.011,.041])
    disc(.011,.040,m.coif)
    ring(m.alloy,[.016,.028],[.016,.029],[.015,.030])
  }else{
    ring(m.steel,[.015,.018],[.016,.023],[.014,.024],[.012,.023],[.011,.018])
    screws(6,.009,.018,.0022)
    w.stud(point(.018),n,.004,.005,m.rim)
  }
}

// Recessed filter and inspection cover on the occipital curve.
// Each surround follows the shell, including the lower shoulder fillet.
function filter(T,w,m){
  function seat(x,y,d){
    y+=.014
    let lo=baseY,hi=.19,z
    for(let i=0;i<15;i++){
      const t=(hi+lo)*.5,rx=section(t,PI*.5)[0]-centerX
      const p=section(t,PI-Math.asin(x/rx))
      if(p[1]<y)lo=t
      else hi=t
      z=p[2]
    }
    return [centerX+x,y,z-d]
  }
  // The long edges need intermediate stations to match the curvature.
  const rail=(h,b,r,z,y=.089)=>{
    const row=[]
    const dx=h-r,dy=b-r
    for(let k=0;k<4;k++){
      const a=(k+.5)*PI*.5
      const u=dx*Math.sign(cos(a)),v=dy*Math.sign(sin(a))
      for(let j=0;j<=4;j++){
        const phi=(k+j/4)*PI*.5
        row.push(seat(u+r*cos(phi),y+v+r*sin(phi),z))
      }
      const count=k%2?3:12
      for(let j=1;j<count;j++){
        const t=1-2*j/count
        row.push(seat(k%2?Math.sign(u)*h:u*t,y+(k%2?v*t:Math.sign(v)*b),z))
      }
    }
    return row
  }
  const bezel=(mat,...rows)=>w.strip(rows.map(args=>rail(...args)),mat)
  const fill=(y,h,b,d,mat)=>{
    const rows=Array.from({length:7},(_,j)=>Array.from({length:25},(_,i)=>
      seat(h*(i/12-1),y+b*(j/3-1),d)))
    w.strip(rows,mat,false)
  }
  bezel(m.rubber,[.086,.043,.014,-.004],[.086,.043,.014,.003],[.083,.04,.012,.005],[.08,.037,.011,.005])
  bezel(m.steel,[.081,.038,.011,.004],[.081,.038,.011,.007],[.078,.035,.009,.01],[.076,.033,.008,.01])
  bezel(m.graphite,[.076,.033,.008,.01],[.073,.03,.007,.011],[.058,.028,.005,.011],[.055,.025,.004,.011])
  bezel(m.rim,[.055,.025,.004,.011],[.052,.022,.003,.008],[.051,.021,.002,.006])
  fill(.089,.052,.022,.006,m.coif)
  for(let i=-1;i<=1;i++){
    const y=.089+.014*i
    const blade=(dy,z)=>Array.from({length:25},(_,j)=>seat(.053*(j/12-1),y+dy,z))
    w.strip([blade(.004,.005),blade(.004,.009),blade(.002,.013),blade(0,.014),blade(-.002,.014)],m.rim,false)
    w.strip([blade(-.002,.014),blade(-.003,.013),blade(-.003,.006)],m.steel,false)
  }
  for(const side of [-1,1]){
    const n=new T.Vector3(.34*side,-.04,-1).normalize()
    for(const y of [.070,.108]){
      const p=seat(side*.065,y,.0104)
      w.stud(p,n,.0038,.002,m.alloy,16)
      w.stud(new T.Vector3(...p).addScaledVector(n,.00195).toArray(),n,.0016,.00022,m.graphite,6)
    }
    const p=seat(side*.065,.089,.0108)
    w.stud(p,n,.0054,.0018,m.rim,16)
    w.stud(new T.Vector3(...p).addScaledVector(n,.0017).toArray(),n,.0037,.001,m.steel,16)
  }
}

function equipment(T,w,m){
  for(const side of [-1,1]){
    cartridge(T,w,m,[centerX+side*.195,.138,.112],[side,-.04,.185],'ear')
    const a=side*1.064
    cartridge(T,w,m,section(.017,a),[side*.966,-.211,.15],'air')
    for(const t of [1.28,1.73,2.16,2.58,2.94]){
      const q=section(baseY+.014,side*t)
      const axis=new T.Vector3(side*sin(t),0,cos(t)).normalize()
      w.stud(q,axis,.0032,.002,m.steel)
    }
  }
  for(const side of [-1,1])for(const phi of [.36,.66,.95]){
    const q=section(baseY+.021,phi*side)
    const axis=new T.Vector3(side*sin(phi),-.12,cos(phi)).normalize()
    w.stud(q,axis,.0039,.003,m.steel,12)
    w.stud(new T.Vector3(...q).addScaledVector(axis,.00298).toArray(),axis,.00145,.00021,m.graphite,6)
  }
  cartridge(T,w,m,section(-.040,0),[0,-.23,1],'chin')
  // Form a short brow rail on the crown. Follow both curvatures so the
  // rail lands on the shell over its full width, including at the ends.
  const row=(t,height,half)=>Array.from({length:17},(_,i)=>{
    const fade=T.MathUtils.smoothstep(t,.62,1)
    const x=(i/8-1)*half*(1-.13*fade),y=rimY+up+.008+.085*t
    const d=height*(1-.85*fade)*.71
    const v=(y-rimY)/up,p=cut(x/aperture(v),v)
    return [p[0],y+d,p[2]+d]
  })
  const layer=(z,x)=>Array.from({length:10},(_,i)=>row(i/9,z,x))
  const inner=layer(-.003,.041),outer=layer(.012,.038)
  w.strip(outer,m.graphite,false)
  w.strip([row(.0,.013,.038),row(.12,.014,.038),row(.3,.014,.038),row(.35,.013,.038)],m.rim,false)
  for(const side of [-1,1]){
    const edge=[0,1,2,3].map(i=>side>0?16-i:i)
    w.strip(edge.map(i=>outer.map(r=>[r[i][0],r[i][1]+.0005,r[i][2]+.0005])),m.rim,false)
  }
  for(const k of [0,16])w.strip([inner.map(r=>r[k]),outer.map(r=>r[k])],m.rim,false)
  for(const k of [0,9])w.strip([inner[k],outer[k]],m.rim,false)
  w.strip([row(.065,.0145,.037),row(.16,.016,.037),row(.225,.0145,.037)],m.steel,false)
  for(const side of [-1,1]){
    const tip=row(.16,.016,.037)[8+6*side],axis=new T.Vector3(.09*side,.61,.79).normalize()
    w.stud(tip,axis,.004,.0025,m.alloy,12)
  }
  for(const t of [.43,.61,.79])w.strip([row(t,.0124,.023),row(t+.048,.0132,.023)],m.rim,false)
}

export function helmet(stage){
  const {T,groups}=stage
  const shell=new T.Group(),visor=new T.Group()
  shell.name='Independent pressure helmet'
  visor.name='Independent clear visor'
  groups.head.add(shell,visor)
  const mat=(name,color,metallic,roughness)=>metal(T,name,color,metallic,roughness)
  const m={
    rim:mat('Brushed nickel flange',0x665e50,.71,.36),
    alloy:mat('Machined alloy',0xc2bfb1,.76,.26),
    graphite:mat('Gunmetal faceplate',0x353838,.58,.38),
    steel:mat('Brushed steel',0x99987e,.69,.31),
    rubber:mat('Pressure seal',0x201d1a,.02,.68),
    gasket:mat('Braided gasket',0x725341,.07,.78),
    coif:mat('Dark padded liner',0x171417,.02,.91)
  }
  const w=assembly(T,shell)
  const housing=new T.Mesh(skin(T),enamel(T))
  housing.name='Formed enamel shell'
  shell.add(housing)
  trim(T,w,m);equipment(T,w,m);filter(T,w,m);w.finish()
  const glass=visorMaterial(T)
  const lens=new T.Mesh(bubble(T),glass)
  lens.name='Clear pressure visor'
  lens.renderOrder=10
  visor.add(lens)
  for(const group of [shell,visor])for(const mesh of [...group.children]){
    stage.register(mesh,mesh.material,'head',group===visor)
    group.add(mesh)
  }
  const light=new T.Vector3(-.64,.72,.32).normalize()
  const axis=new T.Vector3(0,1,0)
  function update(pose){
    glass.uniforms.sun.value.copy(light).applyAxisAngle(axis,pose.light??0)
    visor.visible=pose.pass==='final'||pose.pass==='effects'||pose.pass===undefined
  }
  return {shell,visor,update}
}
