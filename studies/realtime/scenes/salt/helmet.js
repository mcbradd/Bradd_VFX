import {skin,bubble,point,collar,section,centerX,rimY,baseY,neckZ,cut,up} from './helmet-shell.js?v=4'
import {enamel,metal,visorMaterial} from './helmet-finish.js?v=4'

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
    return [x+dr*cos(a),y+dr*sin(a)*(dr<0?1-.74*bottom:1),z+dz]
  })
  function sweep(mat,...rings){w.strip(rings.map(([r,z])=>rim(r,z)),mat)}
  sweep(m.rubber,[.013,-.019],[.016,-.012],[.016,-.006],[.012,-.003])
  sweep(m.rim,[.012,-.011],[.013,-.005],[.011,.003],[.007,.007])
  sweep(m.steel,[.007,.007],[.004,.0085],[-.004,.0085],[-.007,.006])
  sweep(m.alloy,[-.007,.006],[-.009,.004],[-.009,.001])
  sweep(m.rubber,[-.009,.001],[-.010,-.008],[-.013,-.014])
  sweep(m.gasket,[-.013,-.014],[-.018,-.016],[-.022,-.022],[-.022,-.030],[-.017,-.036])
  sweep(m.coif,[-.017,-.036],[-.009,-.054],[.001,-.073],[.008,-.096])
  const forward=new T.Vector3(0,0,1)
  for(const p of loop(20,a=>rimPoint(a,.001,.008))){
    w.stud(p,forward,.0023,.0019,m.alloy)
    w.stud([p[0],p[1],p[2]+.00189],forward,.00096,.00025,m.graphite,6)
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
  const pad=new T.SphereGeometry(1,32,14)
  pad.scale(.119,.034,.054);pad.translate(centerX,.241,.173)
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
  const point=(z,r=0,a=0)=>p.clone().addScaledVector(n,z).addScaledVector(u,r*cos(a)).addScaledVector(v,r*sin(a)).toArray()
  const ring=(mat,...profile)=>w.strip(profile.map(([r,z])=>loop(ear?60:36,a=>point(z,r,a))),mat)
  const disc=(r,z,mat)=>w.stud(point(z-.002),n,r/.87,.002,mat,ear?60:36)
  const screws=(count,r,z,radius)=>{
    for(let i=0;i<count;i++){
      const a=i*PI*2/count
      w.stud(point(z-.0003,r,a),n,radius,.00135,m.alloy)
      w.stud(point(z+.001,r,a),n,radius*.45,.00022,m.graphite,6)
    }
  }
  if(ear){
    ring(m.rubber,[.064,-.019],[.065,-.003],[.063,.0004],[.060,.001])
    ring(m.steel,[.060,.001],[.060,.005],[.058,.008],[.054,.009])
    ring(m.rim,[.054,.009],[.049,.009],[.047,.007])
    ring(m.graphite,[.047,.007],[.046,.007],[.045,.010],[.042,.0115],[.014,.0115])
    ring(m.rim,[.014,.0115],[.012,.012],[.011,.011])
    disc(.011,.011,m.graphite)
    screws(8,.052,.009,.00205)
    screws(2,.0072,.011,.00185)
    return
  }
  const r=air?.025:.034
  ring(m.rubber,[r+.002,-.015],[r+.002,.002],[r,.005])
  ring(m.steel,[r,.005],[r-.002,.008],[r-.004,.008])
  ring(m.graphite,[r-.004,.008],[r-.004,.013],[r-.005,.015],[r-.008,.015])
  ring(m.alloy,[r-.008,.015],[r-.008,.018],[r-.009,.019])
  ring(m.rim,[r-.009,.019],[r-.009,.026],[r-.010,.028],[r-.012,.028])
  ring(m.rubber,[r-.012,.028],[r-.013,.022],[r-.013,.018])
  disc(r-.013,.018,m.graphite)
  if(air){
    w.stud(point(.018),n,.006,.003,m.rim)
    screws(6,.009,.018,.00145)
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
    let lo=baseY,hi=.15,z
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
    cartridge(T,w,m,[centerX+side*.197,.145,.084],[side,0,.064],'ear')
    const a=side*1.04
    cartridge(T,w,m,section(.022,a),[side*.855,-.135,.5],'air')
    for(const t of [.35,.74,1.16,1.57,2.01,2.45,2.86]){
      const q=section(baseY+.014,side*t)
      const axis=new T.Vector3(side*sin(t),0,cos(t)).normalize()
      w.stud(q,axis,.0032,.002,m.steel)
    }
  }
  cartridge(T,w,m,section(-.042,0),[0,-.255,1],'chin')
  // Form a short brow rail on the crown. Follow both curvatures so the
  // rail lands on the shell over its full width, including at the ends.
  const row=(t,height,half)=>Array.from({length:17},(_,i)=>{
    const x=(i/8-1)*half,y=.284+.046*t
    const p=cut(x/.154,(y-rimY)/up)
    return [p[0],y+height*.71,p[2]+height*.71]
  })
  const layer=(z,x)=>Array.from({length:10},(_,i)=>row(i/9,z,x))
  const inner=layer(-.002,.036),outer=layer(.008,.031)
  w.strip(outer,m.graphite,false)
  for(const k of [0,16])w.strip([inner.map(r=>r[k]),outer.map(r=>r[k])],m.rim,false)
  for(const k of [0,9])w.strip([inner[k],outer[k]],m.rim,false)
  w.strip([row(.055,.0082,.031),row(.12,.009,.031),row(.28,.0082,.031)],m.steel,false)
  for(const t of [.43,.61,.79])w.strip([row(t,.0083,.023),row(t+.048,.0089,.023)],m.rim,false)
}

export function helmet(stage){
  const {T,groups}=stage
  const shell=new T.Group(),visor=new T.Group()
  shell.name='Independent pressure helmet'
  visor.name='Independent clear visor'
  groups.head.add(shell,visor)
  const mat=(name,color,metallic,roughness)=>metal(T,name,color,metallic,roughness)
  const m={
    rim:mat('Brushed nickel flange',0x575751,.71,.36),
    alloy:mat('Machined alloy',0xc2bfb1,.76,.26),
    graphite:mat('Gunmetal faceplate',0x393c3d,.58,.38),
    steel:mat('Brushed steel',0xa8a495,.69,.31),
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
