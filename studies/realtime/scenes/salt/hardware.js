import {workshop} from './rally/workshop.js?v=27010101'

// The upper flange follows the brow, then drops below the chin and
// returns to the regulator. Share the flange curve with the glass edge.
export function windowPoint(x,y,z=0){
  const chin=Math.max(0,-y)**2
  const front=269-72*x*x+10*y+11*chin-9*x+54*z
  return [11+174*x,151+137*y-28*chin-6*Math.max(0,y)**2,front]
}

// Millimetres in the portrait scan. Each socket advances along its own
// surface normal so a cut rim, recess and end cap stay concentric in orbit.
export function helmetHardware(stage,bust){
  const {T}=stage,group=new T.Group()
  const w=workshop(T,group)
  function metal(name,color,metalness,roughness){
    const m=new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:.78})
    m.name='Helmet '+name
    return m
  }
  const alloy=metal('brushed collars',0x8b8170,.81,.31)
  const black=metal('seal',0x151314,.08,.67)
  const graphite=metal('service covers',0x443a34,.61,.47)
  const insert=metal('titanium sockets',0x928981,.89,.23)
  const bolt=metal('fasteners',0xd8cfb6,.83,.26)
  function socket(center,normal,r,ear){
    const n=new T.Vector3(...normal).normalize(),u=new T.Vector3(0,1,0).cross(n).normalize(),v=n.clone().cross(u)
    const point=(z,a=0,d=0)=>new T.Vector3(...center).addScaledVector(n,z)
      .addScaledVector(u,d*Math.cos(a)).addScaledVector(v,d*Math.sin(a)).toArray()
    const cyl=(a,b,r1,r2,mat)=>w.rod(point(a),point(b),r*r1,mat,64,r*r2)
    function torus(depth,radius,section,mat){
      const g=new T.TorusGeometry(r*radius,section,10,72)
      w.append(g,mat,new T.Matrix4().makeBasis(u,v,n).setPosition(...point(depth)))
    }
    cyl(-26,-6,1.04,1.01,black)
    cyl(-6,0,1.01,.963,alloy)
    cyl(0,2.4,.96,.93,graphite)
    torus(2,.9,1.4,black)
    cyl(2.4,4,.87,.84,ear?graphite:black)
    if(ear){
      torus(4,.78,.68,insert)
      cyl(4,5,.128,.11,black)
      cyl(5,6,.07,.056,bolt)
    }else{
      cyl(4,13,.62,.56,graphite)
      torus(8,.59,1.9,insert)
      cyl(13,15,.57,.54,alloy)
      cyl(15,16,.45,.44,black)
      torus(16,.43,1.05,graphite)
    }
    for(let k=0;k<8;k++){
      const a=(k+.5)*Math.PI/4,d=.826*r
      w.rod(point(2.4,a,d),point(4.6,a,d),ear?2.1:1.55,bolt,8)
      w.rod(point(4.6,a,d),point(4.85,a,d),ear?1.04:.74,black,6)
    }
  }
  for(const s of [-1,1]){
    socket([s>0?229:-221,162,s>0?74:87],[s,.02,.05],76,true)
    socket([s>0?181:-166,30,s>0?165:180],[s,-.12,.43],28,false)
  }
  socket([8,-35,298],[0,-.1,1],34,false)
  function oval(dx,dy,dz){
    return Array.from({length:64},(_,i)=>{
      const a=i*Math.PI/32,x=Math.cos(a),y=Math.sin(a)
      const [X,Y,Z]=windowPoint(x,y)
      return [X+dx*x,Y+dy*y,Z+dz]
    })
  }
  w.pipe(oval(0,0,-4),10.4,black,true)
  w.pipe(oval(3,4,3),5.4,alloy,true)
  w.pipe(oval(-3,-3,5),1.35,insert,true)
  // Bridge the lip to the cast shell with an inward return.
  const rows=[oval(5,5,-4),oval(6,7,-17),oval(6,9,-37)]
  for(const row of rows)row.push(row[0])
  w.skin(rows,graphite,true)
  // Close the chin guard against the pressure regulator below the lip.
  const guard=[0,.25,.55,.82,1].map(t=>Array.from({length:49},(_,i)=>{
    const a=Math.PI*(1.08+.84*i/48),x=Math.cos(a),y=Math.sin(a)
    const [X,Y,Z]=windowPoint(x,y)
    return [X*(1-.044*t),Y-4-32*t,Z-3-46*t*t]
  }))
  w.skin(guard,graphite)
  graphite.side=T.DoubleSide
  w.finish()
  for(const part of [...group.children]){
    stage.register(part,part.material)
    part.scale.copy(bust.scale).multiplyScalar(.001)
    part.position.copy(bust.position)
  }
}
