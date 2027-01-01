import {workshop} from './workshop.js?v=27010101'

// A pivot's two coordinates are in chassis space and in the upright frame.
// Keep the lower end fixed to the upright as steering and heave change.
function strut(T,m,root,links,base,upright,local,radius,finish){
  const group=new T.Group()
  const w=workshop(T,group)
  const axis=new T.Vector3(...base)
  const end=new T.Vector3(...local)
  const length=axis.distanceTo(end.clone().add(upright.position))
  w.rod([0,0,0],[0,length,0],radius,finish,14)
  w.rod([0,.018,0],[0,.055,0],radius+.005,m.hub,16)
  w.rod([0,length-.061,0],[0,length-.019,0],radius+.005,m.hub,16)
  w.finish()
  links.push({group,axis,end,upright,length})
}

export function linkWheel(T,m,root,links,w,steer,side,axle,centerY){
  const x=side*.398, front=axle>0
  const mount=workshop(T,steer)
  const inner=-side*.158
  for(const level of [-1,1]){
    const y=level*.116, baseY=.894+level*.115
    const end=[inner,y,0]
    for(const dz of [-.241,.241]){
      const base=[x,baseY,axle+dz]
      strut(T,m,root,links,base,steer,end,.032,m.steel)
      w.housing([x,baseY,axle+dz],[.108,.103,.102],.021,m.frame)
      w.rod([x-.052,baseY,axle+dz],[x+.052,baseY,axle+dz],.043,m.hub,16)
      w.rod([x-.057,baseY,axle+dz],[x+.057,baseY,axle+dz],.021,m.chrome,8)
    }
    mount.rod([inner-.046,y,0],[inner+.046,y,0],.049,m.hub,18)
    mount.rod([inner-.057,y,0],[inner+.057,y,0],.025,m.steel,8)
    mount.rod([inner,y-.042,0],[inner,y+.045,0],.034,m.frame,12)
  }
  // The tie rod ends at a lug on the upright, offset from the steering axis.
  const z=front?-.137:.139
  const base=[x,.828,axle+z]
  const joint=[inner,-.012,z]
  strut(T,m,root,links,base,steer,joint,.017,m.hub)
  mount.rod([inner,-.012,0],joint,.032,m.frame)
  mount.rod([inner,-.045,z],[inner,.014,z],.029,m.hub,18)
  mount.rod([inner,-.054,z],[inner,.021,z],.014,m.chrome,8)
  w.rod([x,.800,axle+z],[x,.861,axle+z],.032,m.hub,18)
  w.rod([x,.791,axle+z],[x,.870,axle+z],.017,m.chrome,8)
  // Inboard brake carrier and ventilated disc, accessible through the rim.
  mount.housing([inner,0,0],[.082,.310,.133],.033,m.hub)
  mount.rod([-side*.203,0,0],[-side*.096,0,0],.081,m.frame,24)
  mount.rod([-side*.220,0,0],[-side*.195,0,0],.060,m.steel,24)
  mount.housing([-.115*side,.080,-.175],[.111,.119,.077],.025,m.frame,[.41,0,0])
  mount.housing([-.163*side,.080,-.175],[.045,.095,.063],.015,m.hub,[.41,0,0])
  for(const y of [.064,.105])mount.rod([-side*.177,y,-.178],[-side*.191,y,-.178],.014,m.chrome,8)
  mount.pipe([[inner,.084,-.192],[inner,.132,-.177],[inner,.158,-.118],[inner,.147,-.035]],.008,m.rubber)
  mount.rod([inner,.118,-.108],[inner,.118,-.009],.022,m.frame,12)
  mount.finish()
  // Half shafts connect the differential outputs to the inboard CV housings.
  const outer=-side*.206
  strut(T,m,root,links,[side*.160,centerY,axle],steer,[outer,0,0],.035,m.frame)
  for(const [end,direction] of [[.206,1],[Math.abs(steer.position.x)-.210,-1]]){
    const x=side*end
    w.rod([x,centerY,axle],[x+direction*side*.055,centerY,axle],.065,m.hub,20)
    for(let k=0;k<5;k++){
      const a=x+(k*.018+.055)*direction*side
      w.rod([a,centerY,axle],[a+direction*side*.013,centerY,axle],.057-k*.004,m.frame,18)
    }
    w.rod([x+direction*side*.059,centerY,axle],[x+direction*side*.065,centerY,axle],.060,m.chrome,18)
  }
}

// Bake the link templates once. Only these small moving parts need new vertex
// positions each pose. Draw one batch per finish across both axles.
export function movingLinks(T,root,links){
  const batches=new Map()
  const up=new T.Vector3(0,1,0),delta=new T.Vector3()
  const position=new T.Vector3(),normal=new T.Vector3(),normalMatrix=new T.Matrix3()
  for(const link of links){
    link.parts=[]
    for(const part of link.group.children){
      const material=part.material
      const batch=batches.get(material)||{count:0,indices:[]}
      batches.set(material,batch)
      const points=part.geometry.getAttribute('position')
      const normals=part.geometry.getAttribute('normal')
      link.parts.push({batch,offset:batch.count,points,normals})
      for(const vertex of part.geometry.index.array)batch.indices.push(batch.count+vertex)
      batch.count+=points.count
      part.geometry.dispose()
    }
    link.group.clear()
  }
  for(const [material,batch] of batches){
    const g=new T.BufferGeometry()
    g.setIndex(batch.indices)
    delete batch.indices
    batch.position=new T.BufferAttribute(new Float32Array(3*batch.count),3)
    batch.normal=new T.BufferAttribute(new Float32Array(3*batch.count),3)
    batch.position.setUsage(T.DynamicDrawUsage)
    batch.normal.setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',batch.position)
    g.setAttribute('normal',batch.normal)
    const mesh=new T.Mesh(g,material)
    mesh.name='Articulated suspension '+material.name
    mesh.frustumCulled=false
    root.add(mesh)
  }
  return function update(bounce){
    for(const {axis,end,upright,group,length,parts} of links){
      group.position.copy(axis)
      group.position.y+=bounce
      delta.copy(end).applyQuaternion(upright.quaternion).add(upright.position).sub(group.position)
      group.scale.y=delta.length()/length
      group.quaternion.setFromUnitVectors(up,delta.normalize())
      group.updateMatrix()
      normalMatrix.getNormalMatrix(group.matrix)
      for(const {batch,offset,points,normals} of parts){
        for(let i=0;i<points.count;i++){
          position.fromBufferAttribute(points,i).applyMatrix4(group.matrix)
          normal.fromBufferAttribute(normals,i).applyNormalMatrix(normalMatrix)
          batch.position.setXYZ(offset+i,position.x,position.y,position.z)
          batch.normal.setXYZ(offset+i,normal.x,normal.y,normal.z)
        }
      }
    }
    for(const batch of batches.values()){
      batch.position.needsUpdate=true
      batch.normal.needsUpdate=true
    }
  }
}

export function chassisHardware(w,m,L){
  // A transverse steering rack has a pinion, inner boots and a steering shaft
  // returning from the driver-side toe box. The rear uses a fixed toe link.
  const z=L-.137
  w.rod([-.438,.828,z],[.438,.828,z],.043,m.frame,20)
  w.rod([-.166,.828,z],[-.044,.828,z],.058,m.hub,20)
  w.rod([-.12,.845,z],[-.225,.974,z-.146],.034,m.steel,16)
  w.rod([-.225,.974,z-.146],[-.313,1.212,.877],.024,m.frame,16)
  for(const side of [-1,1]){
    w.housing([side*.226,.853,z],[.088,.089,.096],.017,m.hub)
    for(let i=0;i<4;i++){
      const x=side*(.310+i*.023)
      w.rod([x,.828,z],[x+side*.015,.828,z],.044-i*.003,m.frame,16)
    }
  }
  // The center tunnel contains the transfer case and the longitudinal shaft.
  w.housing([0,.799,-.098],[.346,.234,.531],.053,m.frame)
  for(const x of [-.139,.139]){
    w.rod([x,.773,-.359],[x,.773,.166],.025,m.steel,12)
    w.rod([x,.785,-.384],[x,.785,-.341],.032,m.hub,16)
  }
  for(const z of [-1.214,1.214]){
    w.rod([0,.822,z],[0,.813,Math.sign(z)*.168],.051,m.hub,16)
    for(const x of [-.331,.331]){
      w.rod([x,.800,z],[x,.963,z],.026,m.steel,12)
      w.housing([x,.894,z],[.117,.152,.128],.021,m.frame)
    }
  }
}
