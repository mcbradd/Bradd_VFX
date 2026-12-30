import {workshop} from './workshop.js?v=3'
import {wheel} from './wheel.js?v=3'
import {buildBody} from './body.js?v=1'

function differential(T,w,m,z,radius){
  // Formed carrier, flange, bolted inspection cover and CV boot.
  const side=Math.sign(z)
  const center=[0,radius,z]
  const housing=new T.SphereGeometry(1,32,24)
  housing.scale(.226,.175,.176)
  housing.translate(...center)
  w.append(housing,m.hub)
  w.rod([0,radius,z+side*.099],[0,radius,z+side*.191],.164,m.frame,32)
  w.rod([0,radius,z+side*.191],[0,radius,z+side*.207],.154,m.steel,32)
  w.rod([0,radius,z+side*.207],[0,radius,z+side*.215],.132,m.hub,32)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5, x=.143*Math.cos(a), y=radius+.143*Math.sin(a)
    w.rod([x,y,z+side*.205],[x,y,z+side*.222],.012,m.chrome,6)
  }
  for(let i=-2;i<=2;i++)w.housing([i*.032,radius,z+side*.225],[.013,.205,.019],.006,m.frame)
  w.rod([0,radius,z-side*.12],[0,.805,z-side*.46],.071,m.steel,24)
  w.rod([0,.805,z-side*.38],[0,.809,z-side*.48],.090,m.hub,24)
  w.rod([0,.805,z-side*.46],[0,.823,z-side*1.16],.047,m.frame,24)
}

function suspension(T,m,root,top,bottom){
  const shock=new T.Group()
  shock.name='Suspension damper'
  root.add(shock)
  const mount=workshop(T,shock)
  const length=top.distanceTo(bottom)
  mount.rod([0,0,0],[0,length,0],.030,m.chrome,18)
  mount.rod([0,length*.33,0],[0,length*.95,0],.049,m.hub,20)
  for(const h of [.28,.91]){
    mount.rod([0,length*h-.015,0],[0,length*h+.015,0],.099,m.steel,24)
    mount.rod([0,length*h-.006,0],[0,length*h+.006,0],.102,m.chrome,24)
  }
  for(const h of [0,1]){
    mount.rod([-.040,length*h,0],[.040,length*h,0],.047,m.frame,24)
    mount.rod([-.047,length*h,0],[.047,length*h,0],.021,m.chrome,12)
  }
  const path=[]
  for(let i=0;i<=160;i++){
    const t=i/160,a=t*Math.PI*2*10
    path.push(new T.Vector3(.078*Math.cos(a),length*(.30+.59*t),.078*Math.sin(a)))
  }
  mount.append(new T.TubeGeometry(new T.CatmullRomCurve3(path),160,.013,9,false),m.spring)
  mount.finish()
  return {bottom,top,shock,length}
}

export function vehicle(T,m,p) {
  const root=new T.Group(),body=new T.Group()
  body.name='Salt Circuit rover'
  root.add(body)
  const wheels=[],links=[]
  const work=workshop(T,body)
  const doors=buildBody(T,m,body,work)
  const L=p[6],W=p[7]-.164
  for(const zSide of [-1,1]){
    const axle=L*zSide, radius=zSide<0?.677:.643
    const centerY=radius+(zSide<0?.025:.013)
    differential(T,work,m,axle,centerY)
    for(const dz of [-.250,.250]){
      const setback=zSide>0&&dz>0?.135:0
      work.housing([0,.908,axle+dz-setback],[.861,.182,.113],.021,m.frame)
    }
    work.housing([0,.847,axle],[.802,.106,.139],.028,m.hub)
    for(const xSide of [-1,1]){
      const steer=new T.Group()
      const tire=wheel(T,m,xSide)
      steer.name=(zSide>0?'Front':'Rear')+(xSide>0?' right':' left')+' wheel'
      steer.position.set(xSide*W,centerY,axle)
      tire.scale.set(1.04,radius/.65,radius/.65)
      steer.add(tire)
      root.add(steer)
      wheels.push({steer,tire,xSide,zSide,radius})
      const x=xSide*.398
      work.housing([x,.956,axle-zSide*.211],[.119,.176,.948],.022,m.frame)
      const tower=[xSide*(zSide>0?.634:.574),1.46,zSide*(zSide>0?1.794:1.605)]
      for(const dz of [-.286,.286]){
        work.rod([x,.985,axle+dz*.85],tower,.051,m.frame)
        work.rod([x,.885,axle+dz*.85],[xSide*.379,.809,axle+dz*.85],.055,m.hub)
      }
      work.rod([x,.97,axle],[xSide*.532,1.404,axle-zSide*.37],.038,m.steel)
      work.rod([xSide*.532,1.404,axle-zSide*.37],tower,.038,m.steel)
      for(const level of [0,1]){
        const y=centerY-.113+level*.235
        for(const dz of [-.24,.24]){
          const baseY=.775+level*.238
          work.rod([x,baseY,axle+dz],[xSide*(W-.144),y,axle],.036,m.steel,16)
          work.rod([x-.037*xSide,baseY,axle+dz],[x+.046*xSide,baseY,axle+dz],.053,m.hub,16)
          work.rod([x+.046*xSide,baseY,axle+dz],[x+.057*xSide,baseY,axle+dz],.030,m.chrome,8)
        }
        work.rod([xSide*(W-.182),y,axle],[xSide*(W-.116),y,axle],.059,m.hub,18)
      }
      work.rod([xSide*.144,centerY,axle],[xSide*(W-.160),centerY,axle],.045,m.frame,20)
      for(const x0 of [.225,W-.311]){
        for(let k=0;k<6;k++){
          const a=xSide*(x0+k*.018), b=xSide*(x0+k*.018+.014)
          work.rod([a,centerY,axle],[b,centerY,axle],.064-k*.003,m.hub,16)
        }
      }
      // An upright carries the wheel hub. Steering and tire roll are separate pivots.
      const hub=workshop(T,steer)
      hub.housing([-xSide*.156,0,0],[.085,.306,.135],.035,m.hub)
      hub.rod([-xSide*.201,0,0],[-xSide*.098,0,0],.088,m.frame,24)
      hub.rod([-xSide*.205,0,0],[-xSide*.177,0,0],.061,m.steel,24)
      hub.finish()
      const lower=[xSide*(W-.245),centerY-.114,axle-zSide*.054]
      work.rod([xSide*(W-.144),centerY-.113,axle],lower,.041,m.hub)
      links.push(suspension(T,m,root,new T.Vector3(...tower),new T.Vector3(...lower)))
    }
  }
  work.finish()
  const up=new T.Vector3(0,1,0)
  const delta=new T.Vector3()
  return {root,body,wheels,links,doors,W,L,update(t,travel,steering,bounce){
    body.position.y=bounce
    for(const {steer,tire,zSide,radius} of wheels){
      steer.rotation.y=zSide>0?steering:0
      tire.rotation.x=travel/radius
    }
    for(const {bottom,top,shock,length} of links){
      delta.subVectors(top,bottom)
      delta.y+=bounce
      shock.position.copy(bottom)
      shock.scale.y=delta.length()/length
      shock.quaternion.setFromUnitVectors(up,delta.normalize())
    }
  }}
}
