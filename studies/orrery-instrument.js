import {lightSpace,lighting} from './orrery-glass.js?v=176414137911705'
import {optics} from './orrery-optics.js?v=13000632475179'

// Closed, turned profiles in the local XY plane. Each corner is a real
// change in slope so the narrow bevels catch light independently.
const tau = 2*Math.PI
const origin = [0,0,0]
const zAxis = [0,0,1]
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a]
const unit = v => v.map(x=>x/Math.hypot(...v))
const add = (a,b,t=1) => a.map((x,i)=>x+t*b[i])
const radial = angle => [Math.cos(angle),Math.sin(angle),0]
const bezel = 0, meridian = 1, ecliptic = 2, rail = 3, carriage = 4, solar = 5, lunar = 6, support = 7, atlas = 8
const brass = 0, gold = 1, bronze = 2, enamel = 3, ruby = 4, dial = 5, scale = 6, steel = 7

function makeInstrument(){
  // Reserve the current instrument's size, with room to grow for new profiles.
  let data = new Float32Array(218000*8)
  let indices = new Uint32Array(638000)
  let vertexCount=0,indexCount=0
  function reserveVertices(count){
    const needed=(vertexCount+count)*8
    if(needed<=data.length)return
    const larger=new Float32Array(Math.max(needed,data.length*2))
    larger.set(data)
    data=larger
  }
  function pointIndex(v){
    reserveVertices(1)
    data.set(v,vertexCount*8)
    return vertexCount++
  }
  function triangle(a,b,c){
    if(indexCount+3>indices.length){
      const larger=new Uint32Array(indices.length*2)
      larger.set(indices)
      indices=larger
    }
    indices[indexCount++]=a
    indices[indexCount++]=b
    indices[indexCount++]=c
  }
  function turnProfile(part,material,profile,steps=192,center=origin,axis=zAxis,start=0,sweep=tau,closed=true){
    const u = unit(cross(Math.abs(axis[1])>.9?zAxis:[0,1,0],axis))
    const v = cross(axis,u)
    const directions = Array.from({length:steps+1},(_,i)=>{
      const angle = start+sweep*i/steps
      return add(u.map(x=>x*Math.cos(angle)),v,Math.sin(angle))
    })
    for(let j=0;j<profile.length-(closed?0:1);j++){
      const [r,h] = profile[j]
      const [s,k] = profile[(j+1)%profile.length]
      const normal = unit([k-h,r-s])
      reserveVertices(2*(steps+1))
      function point(dir,radius,height){
        const base=vertexCount*8
        for(let axisIndex=0;axisIndex<3;axisIndex++){
          data[base+axisIndex]=center[axisIndex]+axis[axisIndex]*height+dir[axisIndex]*radius
          data[base+3+axisIndex]=dir[axisIndex]*normal[0]+axis[axisIndex]*normal[1]
        }
        data[base+6]=part
        data[base+7]=material
        return vertexCount++
      }
      // Share only within a smooth strip. Each bevel and the final seam
      // keep their own normals, material, joint and endpoint coordinates.
      let a=point(directions[0],r,h),d=point(directions[0],s,k)
      for(let i=0;i<steps;i++){
        const b = point(directions[i+1],r,h)
        const c = point(directions[i+1],s,k)
        if(r) triangle(a,b,c)
        if(s) triangle(a,c,d)
        a=b
        d=c
      }
    }
  }
  function rim(part,material,inner,outer,front,back,bevel=.003,steps=192){
    turnProfile(part,material,[
      [inner,back+bevel],[inner+bevel,back],[outer-bevel,back],[outer,back+bevel],
      [outer,front-bevel],[outer-bevel,front],[inner+bevel,front],[inner,front-bevel]
    ],steps)
  }
  function shaft(part,material,center,axis,r,a,b,steps=14){
    const bevel = Math.min(r*.18,(b-a)*.2)
    turnProfile(part,material,[[0,a],[r-bevel,a],[r,a+bevel],[r,b-bevel],[r-bevel,b],[0,b]],steps,center,axis,0,tau,false)
  }
  function bearing(part,center,axis,r){
    const collar = [[0,-.4],[1,-.4],[1.1,-.26],[1.1,.12],[.96,.24],[.92,.42],[.76,.56],[0,.56]]
    turnProfile(part,bronze,collar.map(([x,y])=>[x*r,y*r]),16,center,axis,0,tau,false)
    shaft(part,gold,center,axis,.94*r,.12*r,.37*r)
    shaft(part,enamel,center,axis,.77*r,.37*r,.63*r)
    turnProfile(part,ruby,[[.57,.62],[.52,.77],[.35,.91],[0,.98]].map(([x,y])=>[x*r,y*r]),12,center,axis,0,tau,false)
  }
  function teeth(part,r,count,width,thickness){
    for(let i=0;i<count;i++){
      const a = i*tau/count
      const span = tau/count*.55
      turnProfile(part,bronze,[[r-.002,-thickness],[r+width,-thickness],[r+width,thickness],[r-.002,thickness]],1,origin,zAxis,a,span)
      for(const side of [0,1]){
        const dir = radial(a+side*span)
        const normal = cross(zAxis,dir).map(x=>x*(side?1:-1))
        const corners = [[r,-thickness],[r+width,-thickness],[r+width,thickness],[r,thickness]].map(([s,h])=>
          pointIndex([...add(add(origin,dir,s),zAxis,h),...normal,part,bronze]))
        triangle(corners[0],corners[side?2:1],corners[side?1:2])
        triangle(corners[0],corners[side?3:2],corners[side?2:3])
      }
    }
  }
  rim(bezel,bronze,.855,1,.044,-.05,.008,256)
  rim(bezel,dial,.87,.983,.054,.04,.003,256)
  rim(bezel,gold,.855,.868,.058,.036,.003,256)
  rim(bezel,gold,.985,1,.057,.034,.004,256)
  rim(bezel,bronze,.975,.983,.055,.052,.001,256)
  rim(bezel,gold,.855,.863,-.037,-.056,.002,256)
  for(let i=0;i<24;i++){
    const d = radial(i*tau/24)
    if(i%3){
      const c = add(origin,d,.926)
      shaft(bezel,bronze,c,zAxis,.012,.052,.058)
      shaft(bezel,gold,c,zAxis,.008,.057,.061)
      shaft(bezel,enamel,c,zAxis,.003,.060,.062)
    }else if(i%6===0){
      shaft(bezel,bronze,origin,d,.019,.821,1.048)
      shaft(bezel,gold,origin,d,.041,.992,1.027)
      shaft(bezel,bronze,origin,d,.033,1.025,1.038)
      shaft(bezel,gold,origin,d,.021,1.037,1.064)
      bearing(bezel,add(origin,d,.844),d.map(x=>-x),.021)
    }
  }
  // The meridian pivots sit on the stationary dial at 34 degrees from vertical.
  for(const sign of [-1,1]){
    const axis = radial(2.165+(sign<0?Math.PI:0))
    shaft(bezel,steel,origin,axis,.014,.801,.938)
    bearing(bezel,add(add(origin,axis,.909),zAxis,.06),zAxis,.036)
    shaft(meridian,bronze,origin,[sign,0,0],.028,.799,.855)
    shaft(meridian,gold,origin,[sign,0,0],.031,.832,.843)
  }
  rim(meridian,scale,.8,.839,.025,-.025,.004)
  rim(meridian,gold,.8,.807,.028,.021,.002)
  rim(meridian,gold,.8,.807,-.021,-.028,.002)
  rim(meridian,bronze,.834,.84,.026,-.026,.002)
  rim(ecliptic,scale,.73,.772,.019,-.019,.004)
  rim(ecliptic,gold,.73,.737,.022,-.022,.002)
  teeth(ecliptic,.772,192,.011,.013)
  for(const sign of [-1,1]){
    const axis = [sign,0,0]
    shaft(ecliptic,steel,origin,axis,.012,.745,.812)
    shaft(ecliptic,gold,origin,axis,.019,.773,.791)
    bearing(ecliptic,add(origin,axis,.793),axis,.024)
    shaft(support,steel,origin,axis,.009,.672,.742)
    shaft(support,gold,origin,axis,.015,.691,.715)
    bearing(support,add(origin,axis,.716),axis,.017)
  }
  rim(rail,bronze,.646,.666,.009,-.009,.002)
  rim(rail,gold,.656,.667,.011,.007,.001)
  rim(rail,gold,.656,.667,-.007,-.011,.001)
  shaft(carriage,bronze,[.56,0,0],unit([.064,0,.126]),.008,.05,.142)
  shaft(carriage,gold,[.56,0,0],unit([.064,0,.126]),.013,.095,.108)
  shaft(carriage,steel,[.624,0,.126],[1,0,0],.007,.008,.024)
  bearing(carriage,[.624,0,.132],zAxis,.018)
  bearing(carriage,[.624,0,.115],[0,0,-1],.018)
  // Fine tension wires run along chords, outside the stellar surface.
  for(const side of [-1,1]){
    shaft(meridian,gold,[0,side*.795,0],[1,0,0],.002,-.167,.167,10)
    for(const x of [-.167,.167]) bearing(meridian,[x,side*.795,.023],zAxis,.009)
  }
  const cradle = [[.988,-.049],[1.05,-.049],[1.061,-.041],[1.061,.041],[1.05,.049],[.988,.049]]
  turnProfile(bezel,bronze,cradle,96,origin,zAxis,-2.12,1.1)
  turnProfile(bezel,gold,[[1.048,.048],[1.06,.041],[1.063,.046],[1.052,.054]],96,origin,zAxis,-2.12,1.1)
  const vertical = [0,1,0]
  const base = [
    [0,-1.42],[.625,-1.42],[.625,-1.39],[.61,-1.38],[.57,-1.375],[.57,-1.35],
    [.515,-1.345],[.495,-1.324],[.46,-1.304],[.41,-1.295],[.31,-1.287],
    [.245,-1.27],[.194,-1.246],[.153,-1.215],[.127,-1.18],[.114,-1.14],
    [.116,-1.125],[.128,-1.119],[.128,-1.095],[.12,-1.09],[.072,-1.086],
    [.069,-1.054],[.088,-1.048],[.088,-1.008],[0,-1.008]
  ]
  turnProfile(bezel,brass,base,144,origin,vertical,0,tau,false)
  for(const [r,y,h] of [[.128,-1.12,.02],[.078,-1.083,.015],[.515,-1.346,.011],[.611,-1.39,.008]]){
    shaft(bezel,gold,origin,vertical,r,y,y+h,r>.3?144:56)
  }
  // Pierced metalwork. Sweep a lenticular section along a curved spine.
  // Paired leaves meet at the tip but have daylight between their roots.
  function leaf(part,mat,angle,path,steps=12,flats=6){
    const dx=Math.cos(angle),dy=Math.sin(angle)
    let last
    reserveVertices((steps+1)*flats)
    for(let i=0;i<=steps;i++){
      const t=i/steps
      const [r,u,h,w,d]=path(t)
      const [r0,u0,h0]=path(t-.0002),[r1,u1,h1]=path(t+.0002)
      const len=Math.hypot(r1-r0,u1-u0)||1
      const x=(u0-u1)/len,y=(r1-r0)/len
      // The sweep follows the depth of the dome. Remove its longitudinal
      // component from the section normal so reflected strips bend with it.
      const slope=(h1-h0)/len
      const start=vertexCount
      for(let j=0;j<flats;j++){
        const a=tau*j/flats
        const cs=Math.cos(a),sn=Math.sin(a)
        const radius=r+w*x*cs,side=u+w*y*cs
        const nx=x*d*cs-y*slope*w*sn,ny=y*d*cs+x*slope*w*sn
        const inv=1/Math.hypot(nx,ny,w*sn)
        let k=8*vertexCount++
        data[k++]=dx*radius-dy*side
        data[k++]=dy*radius+dx*side
        data[k++]=h+d*sn
        data[k++]=(dx*nx-dy*ny)*inv
        data[k++]=(dy*nx+dx*ny)*inv
        data[k++]=w*sn*inv
        data[k++]=part
        data[k]=mat
        if(i){
          const next=(j+1)%flats
          triangle(last+j,last+next,start+j)
          triangle(start+j,last+next,start+next)
        }
      }
      last=start
    }
  }
  const bow=t=>4*t*(1-t)
  const verdigris=8,cabochon=9,walnut=10
  rim(bezel,gold,1.067,1.077,.012,-.012,.003,256)
  rim(bezel,verdigris,.876,.946,-.048,-.056,.003,224)
  rim(bezel,gold,.949,.96,-.049,-.061,.003,224)
  rim(bezel,steel,.991,1.006,.019,-.023,.003)
  rim(bezel,gold,1.003,1.009,.006,-.006,.002)
  rim(bezel,gold,.876,.88,.059,.052,.001)
  rim(bezel,gold,.96,.964,.059,.052,.001)
  for(let i=0;i<24;i++){
    const a=tau*i/24
    const major=i%3===0,cardinal=i%6===0
    const height=i===18?.081:cardinal?.32:major?.212:.116
    for(const side of [-1,1]){
      // An outer trefoil and a split, gilded vein on each side of the dial.
      leaf(bezel,gold,a,t=>[.995+height*t,side*(.116*(1-t)**2+.023*bow(t)),.018+.024*bow(t),.004+.009*bow(t),.009],12)
      leaf(bezel,brass,a,t=>[.993+.092*t,side*(.123*t-.043*bow(t)),-.019+.008*t,.005+.004*bow(t),.008],9)
      if(major){
        leaf(bezel,gold,a,t=>[.968+height*.84*t,side*(.046*bow(t)+.006*(1-t)),.05+.013*bow(t),.004+.005*bow(t),.007])
        leaf(bezel,gold,a,t=>[.926+.048*bow(t),side*.124*t,.06-.006*t,.002+.003*bow(t),.004],9)
        leaf(bezel,gold,a,t=>[.925-.04*bow(t),side*.124*t,.06-.006*t,.002+.003*bow(t),.004],9)
      }
    }
    const center=add([0,0,.067],radial(a),.921)
    if(major){
      const size=cardinal?.052:.037
      bearing(bezel,center,zAxis,size)
      bearing(bezel,[center[0],center[1],-.063],[0,0,-1],size*.83)
      leaf(bezel,verdigris,a,t=>[.95+(height+.036)*t,0,.041,.002+.031*bow(t),.004+.009*bow(t)],10,8)
      leaf(bezel,gold,a,t=>[.95+(height+.036)*t,0,.056,.001+.005*bow(t),.005],8)
      shaft(bezel,gold,origin,radial(a),.009,.99,1+height*.94,10)
    }else{
      shaft(bezel,gold,origin,radial(a),.007,.993,1.111,10)
    }
    const apex=add([0,0,.022],radial(a),1+height)
    const size=major?.021:.011
    shaft(bezel,gold,apex,zAxis,size,-.027,.018,12)
    turnProfile(bezel,cabochon,[[size*.81,.017],[size*.69,.025],[0,.034]],10,apex,zAxis,0,tau,false)
  }

  // Black enamel recessed between gold rails and tiny pinned bosses.
  rim(meridian,verdigris,.811,.833,-.024,-.026,.0006)
  rim(meridian,gold,.83,.835,-.023,-.029,.001)
  rim(ecliptic,gold,.73,.737,-.017,-.022,.001)
  rim(ecliptic,steel,.762,.77,-.018,-.022,.001)
  rim(rail,verdigris,.646,.652,.011,-.011,.001,176)
  for(let i=0;i<36;i++){
    const a=tau*i/36
    const dir=radial(a)
    for(const [part,r,z] of [[meridian,.818,.026],[ecliptic,.751,.02]]){
      const center=add([0,0,z],dir,r)
      const s=i%3?.004:.009
      turnProfile(part,gold,[[s,-.002],[s,.002],[.6*s,.005],[0,.005]],8,center,zAxis,0,tau,false)
    }
  }
  // Twin curved feet join the yoke to a turned, French-polished wood base.
  turnProfile(bezel,walnut,[[.57,-1.381],[.594,-1.373],[.594,-1.352],[.58,-1.336],
    [.55,-1.31],[.484,-1.296],[.446,-1.272],[.382,-1.26],[.31,-1.278],[.29,-1.308]],160,origin,vertical)
  for(const [r,y] of [[.583,-1.342],[.541,-1.314],[.44,-1.275],[.381,-1.263]]){
    shaft(bezel,gold,origin,vertical,r,y-.006,y,128)
  }
  for(const s of [-1,1]){
    for(const side of [-1,1]){
      leaf(bezel,brass,-tau/4,t=>[1.303-.513*t,s*(.24+.43*t-.09*bow(t)),side*(.17-.15*t),.016+.021*(1-t),.026],22,8)
      leaf(bezel,gold,-tau/4,t=>[1.295-.486*t,s*(.208+.452*t-.16*bow(t)),side*(.144-.122*t),.006+.008*bow(t),.011],20)
      leaf(bezel,gold,-tau/4,t=>[1.295-.4*t,s*(.30+.256*t+.048*bow(t)),side*(.168-.14*t),.006+.008*bow(t),.009],20)
    }
  }
  for(let i=0;i<24;i++){
    const a=tau*i/24
    const dir=[Math.cos(a),0,Math.sin(a)]
    const center=add([0,-1.285,0],dir,.416)
    shaft(bezel,gold,center,vertical,.017,-.005,.025,12)
    shaft(bezel,cabochon,center,vertical,.011,.024,.032,8)
  }
  // A silver-gilt survey cage rides with the blue orb. The compass medallion
  // faces away from the sun, so it is revealed at the instant of alignment.
  for(const dir of [[0,1,0],[1,0,0],unit([.64,.76,0]),unit([.64,-.76,0])]){
    turnProfile(atlas,gold,[[.069,-.00115],[.071,-.00115],[.0719,0],[.071,.00115],[.069,.00115]],72,origin,dir)
  }
  for(const sign of [-1,1]){
    const dir=[0,0,sign]
    const center=[0,0,sign*.068]
    bearing(atlas,center,dir,.009)
    for(const r of [.022,.044,.06]){
      const z=Math.sqrt(.07**2-r*r)
      turnProfile(atlas,gold,[[r-.0012,z-.001],[r+.0011,z-.001],[r+.00125,z+.0011],[r-.00092,z+.0018]],80,origin,dir)
    }
    // Curved cusps echo the leaded rose instead of drawing a flat reticle.
    for(let i=0;i<8;i++){
      const angle=i*tau/8
      for(const side of [-1,1]){
        leaf(atlas,gold,angle+tau/16,t=>{
          const r=.018+.037*t,u=side*.009*bow(t)
          return [r,u,sign*(Math.sqrt(.07**2-r*r-u*u)+.00155),.00074+.00042*bow(t),.00071]
        },14,6)
      }
      const length=i%2?.026:.045
      leaf(atlas,gold,i*tau/8,t=>{
        const r=.007+length*t
        return [r,0,sign*(Math.sqrt(.07**2-r*r)+.0013),.00059+.0026*(1-t)**2,.001]
      },14,6)
    }
  }
  for(let i=0;i<12;i++){
    const a=tau*i/12
    const dir=radial(a)
    shaft(atlas,gold,origin,dir,.0021,.069,.075,8)
  }

  // Smooth globes share latitude vertices. Hard rims retain their creases.
  for(const [part,r,slices] of [[solar,.285,72],[lunar,.07,40]]){
    const ring=slices*2
    reserveVertices(ring*(slices+1))
    const base=vertexCount
    for(let j=0;j<=slices;j++){
      const h=-Math.cos(j*Math.PI/slices),radius=Math.sin(j*Math.PI/slices)
      for(let i=0;i<ring;i++){
        const x=radius*Math.cos(tau*i/ring),y=radius*Math.sin(tau*i/ring)
        let k=vertexCount++*8
        data[k++]=r*x;data[k++]=r*y;data[k++]=r*h
        data[k++]=x;data[k++]=y;data[k++]=h
        data[k++]=part;data[k]=enamel
        if(j){
          const a=base+(j-1)*ring+i,b=base+(j-1)*ring+(i+1)%ring
          if(j>1)triangle(a,b,b+ring)
          if(j<slices)triangle(a,b+ring,a+ring)
        }
      }
    }
  }
  return {vertices:data.subarray(0,vertexCount*8),indices:indices.subarray(0,indexCount)}
}
const vertex = optics + `
layout(location=0) in vec3 localPoint;
layout(location=1) in vec3 localNormal;
layout(location=2) in vec2 partMaterial;
out vec3 world, normal, local, bary;
out float face;
flat out int part, material;
flat out vec3 gimbalAxis,gearAxis;
mat3 axisFrame(vec3 axis, vec3 perpendicular){
  vec3 forward=normalize(cross(axis,perpendicular));
  return mat3(axis,cross(forward,axis),forward);
}
mat3 spin(float angle){
  return mat3(1.,0.,0.,0.,cos(angle),sin(angle),0.,-sin(angle),cos(angle));
}
void main(){
  part=int(partMaterial.x);
  material=int(partMaterial.y);
  local=localPoint;
  mat3 frame=mat3(1.);
  vec3 offset=vec3(0.);
  {
    vec3 axis=vec3(cos(2.165),sin(2.165),0.);
    float travel=amount/.65;
    mat3 first=axisFrame(axis,vec3(-.19,-.128,.97));
    // Keep the travel control responsive at the resting pose.
    float bias=.45*(amount-.65);
    mat3 meridian=first*spin(travel*(.52*sin(phase())+.34*pushIn())+bias);
    vec3 secondNormal=normalize(vec3(-.46,.8,.46));
    vec3 pivot=normalize(cross(first[2],secondNormal));
    mat3 initial=axisFrame(pivot,cross(secondNormal,pivot));
    mat3 second=meridian*transpose(first)*initial*spin(travel*(.46*sin(phase())+.96*pushIn()));
    gimbalAxis=meridian[2];
    gearAxis=second[2];
    if(part==1)frame=meridian;
    if(part==2)frame=second;
    if(part==7){
      vec3 plane=normalize(cross(moonStart(),moonTangent()));
      // Intersect the offset orbit rail with the moving ecliptic plane.
      vec3 tangent=normalize(cross(plane,second[2]));
      vec3 radial=cross(second[2],tangent);
      float rise=.126/dot(radial,plane);
      float side=localPoint.x<0.?-1.:1.;
      vec3 joint=normalize(radial*rise+tangent*side*sqrt(.656*.656+.126*.126-rise*rise));
      frame=axisFrame(joint*side,cross(plane,joint*side));
    }
  }
  if(part==3){
    frame=axisFrame(normalize(moonStart()),moonTangent());
    offset=frame[2]*.126;
  }
  if(part==4) frame=axisFrame(normalize(moonCenter()),cross(cross(moonStart(),moonTangent()),moonCenter()));
  if(part==6||part==8){
    offset=moonCenter();
    vec3 z=normalize(offset);
    vec3 y=normalize(cross(moonStart(),moonTangent()));
    frame=mat3(cross(y,z),y,z);
  }
  normal=frame*localNormal;
  face=abs(localNormal.z);
  world=frame*localPoint+offset;
  int index=gl_VertexID%3;
  bary=vec3(index==0,index==1,index==2);
  gl_Position=project(world);
}
`

const fragment = optics + lighting + `
in vec3 world, normal, local, bary;
in float face;
flat in int part, material;
flat in vec3 gimbalAxis,gearAxis;
out vec4 color;

vec3 sunSurface(vec3 N,vec3 V){
  float t=phase();
  // The field rotates with the loop footpoints. Advect the fine texture
  // faster than the large cells and shear successive latitudes separately.
  vec3 p=N;
  p.xz=turn(-t+.27*sq(p.y)*sin(t))*p.xz;
  vec3 drift=vec3(cos(t),sin(t),sin(2.*t));
  vec3 cell=p*3.1+.38*drift;
  vec3 warp=vec3(cloud(cell),cloud(cell.yzx+19.),cloud(cell.zxy+42.))-.5;
  vec3 q=6.2*p+warp*4.;
  float fieldA=cloud(q+.73*drift);
  float fieldB=cloud(q.zxy*1.93+warp*4.-drift.yzx);
  float heat=.66*fieldA+.34*fieldB;
  float plage=smoothstep(.49,.69,heat);
  float edge=1.-smoothstep(.005,.07,abs(fieldB-.49));
  float mu=sat(dot(N,V));
  // Filter subpixel granulation in the wide shot and on the receding limb.
  float footprint=focalPixels()*.285*mu/length(eye()-world);
  float granules=n(92.*p+warp*11.+drift*2.)-.5;
  float mottling=cloud(q*4.1+drift*1.6+fieldB*1.9)-.5;
  float grain=mottling+.57*granules*smoothstep(55.,210.,footprint);
  float activeBand=plage*(.32+.68*edge);
  float flare=burst();
  float temp=sat(.10+.64*smoothstep(.33,.69,heat)+.26*activeBand+.55*grain);
  vec3 plasma=mix(vec3(.37,.029,.002),vec3(1.96,.385,.026),temp);
  plasma+=vec3(2.,1.12,.41)*sq(temp)*(.44+activeBand);
  plasma+=vec3(1.2,.55,.19)*activeBand*(1.+flare);
  // A broad optical limb falloff with a thin emission layer at the edge.
  float umbra=1.-smoothstep(.255,.344,heat+.23*grain);
  plasma*=(.42+.58*mu)*(1.-.67*sq(umbra));
  plasma+=vec3(1.56,.68,.13)*exp(-7.*mu)*(.63+.75*fieldB);
  return plasma*(.59+.76*energy+.31*flare);
}

// The three raised parallels and the paired rose cusps cast short shadows
// on the enamel. Fold the point into a single sector of the actual leaf path.
float cageShadow(vec2 xy){
  float r=length(xy);
  float d=min(abs(r-.022),min(abs(r-.044),abs(r-.060)));
  d=min(d,min(abs(xy.x),abs(xy.y)));
  d=min(d,abs(.64414*abs(xy.x)-.76491*abs(xy.y)));
  float angle=mod(atan(xy.y,xy.x)+TAU,TAU/8.)-TAU/16.;
  vec2 q=r*vec2(cos(angle),abs(sin(angle)));
  float t=clamp((q.x-.018)/.037,0.,1.);
  float petal=length(q-vec2(.018+.037*t,.036*t*(1.-t)));
  float penumbra=.0022+min(.002,length(fwidth(xy)));
  return exp(-sq(min(d,petal)/penumbra));
}

vec3 moonSurface(vec3 N,vec3 V){
  // A dark mineral core under clear enamel. Keep the inclusions fixed
  // relative to the filigree and displace them by refraction at the edge.
  vec3 p=local/.07;
  float mu=sat(dot(N,V));
  vec3 core=p*(.76+.24*mu);
  float layer=cloud(core*3.6+12.);
  float leaf=cloud(core*8.7+layer*2.7);
  float depth=cloud(core*15.+layer*3.1+leaf);
  float opal=smoothstep(.47,.73,layer*.64+leaf*.36);
  float vein=exp(-sq((leaf-.57)*32.))*smoothstep(.45,.65,depth);
  float lit=dot(N,-normalize(moonCenter()));
  float key=sat(dot(N,normalize(vec3(-.55,.73,.4))));
  float rim=pow(1.-mu,4.);
  vec3 stone=mix(vec3(.003,.012,.054),vec3(.009,.115,.24),opal);
  stone+=vec3(.009,.09,.13)*vein+vec3(.01,.016,.056)*depth;
  stone*=.39+.81*key+.5*sat(lit);
  vec3 R=reflect(-V,N);
  float window=sat(dot(R,normalize(vec3(-.64,.81,.46))));
  stone+=vec3(.46,.78,1.)*(.39*pow(window,116.)+.08*pow(window,15.));
  stone+=vec3(.04,.17,.33)*rim;
  stone*=1.-.66*cageShadow(local.xy+vec2(-.0011,.0014))*smoothstep(0.,.3,mu);
  // Sunlight passing through the bevel emerges amber on the silhouette.
  float glint=pow(1.-mu,8.)*smoothstep(-.57,.04,lit);
  return stone+vec3(1.,.38,.105)*(.24*sq(sat(lit))*(.41+depth)+1.7*glint)*(.67+.65*energy);
}

// The dial has two registers. A dark painted recess carries the constellation
// marks. Scribed brass leaves bright shoulders on each side of the outer cuts.
vec2 engraving(){
  float r=length(local.xy);
  float angle=atan(local.y,local.x)/TAU;
  float aa=max(.0004,length(fwidth(local)));
  float arc=abs(fract(angle*24.+.5)-.5);
  float tick=abs(fract(angle*288.+.5)-.5);
  float longTick=1.-smoothstep(.03,.05,abs(fract(angle*96.+.5)-.5));
  float cut=1.-smoothstep(.055,.055+min(.32,aa*33.),tick);
  cut*=smoothstep(.951-.012*longTick,.957-.012*longTick,r)*(1.-smoothstep(.974,.978,r));
  vec2 q=vec2((arc-.25)*.25,r-.914);
  float d=length(q);
  float line=abs(d-.022);
  float glyph=abs(abs(q.x)+abs(q.y)*.66-.013);
  float star=abs(q.x*q.y)/max(d,.001)+max(d-.03,0.);
  float ring=min(min(glyph,star),line);
  ring=min(ring,abs(abs(r-.913)-.0295));
  float inlay=1.-smoothstep(.001,.0019+.52*aa,ring);
  return vec2(cut,inlay)*smoothstep(.8,.96,face);
}
float sheen(vec3 R,vec3 L,float width){
  float a=1.-sat(dot(R,L));
  return sq(width/(width+a));
}
// Trace a reflection to the same four walls and lancet cuts as the hall.
// The footprint grows with path length and the angular spread of the finish.
vec3 workshop(vec3 R,float rough){
  vec2 d=(vec2(5.25)-sign(R.xz)*world.xz)/max(abs(R.xz),vec2(.0001));
  float path=min(d.x,d.y);
  vec3 q=world+path*R;
  if(d.x<d.y)q.xz=q.zx;
  vec2 p=vec2(abs(q.x)-3.06,q.y);
  vec2 uv=paneUV(p);
  float spread=.016+min(1.2,path*rough*rough);
  float arch=max(length(vec2(abs(p.x)+.818,max(0.,p.y-1.58)))-1.938,-p.y-1.);
  float glassMask=1.-smoothstep(-spread,spread,arch);
  vec3 pane=textureLod(glass,uv,clamp(log2(spread*175.),.5,8.)).rgb;
  float key=q.z<0.&&q.x<0.?1.:.42;
  float rose=exp(-dot(p-vec2(.22,1.28),p-vec2(.22,1.28))*2.);
  float lip=exp(-sq((arch-.145)/(.021+spread)))*.035/(.021+spread);
  vec3 light=pane*key*(2.2+17.*rose)*glassMask;
  light+=vec3(1.,.76,.39)*lip;
  // Broad light from overhead and the two banks of candles on the presses.
  vec3 cool=vec3(.57,.84,1.);
  vec3 amber=vec3(1.,.43,.12);
  light+=cool*(.019+.082*sat(R.y)+.76*sheen(R,normalize(vec3(-.52,.88,.21)),.06+rough*.11));
  vec3 candle=normalize(vec3(sign(R.x)*3.34,-.42,-4.31)-world);
  light+=amber*sheen(R,candle,.0016+.13*rough*rough)*2.4;
  // A polished walnut floor. Confine the bounce to rays that hit it.
  float drop=max(.0001,world.y+1.42);
  float foot=length(world.xz+R.xz*drop/max(.00001,-R.y));
  float inlay=exp(-sq((foot-1.64)/(.036+rough)));
  vec3 floorLight=vec3(1.,.54,.21)*(.049+.26/(.71+foot*foot)+.23*inlay);
  return mix(light,floorLight,smoothstep(-spread,spread,-drop-path*R.y));
}

// Intersect a reflected ray with the annulus in its own moving frame.
// Integrate over its finite section so a rough finish gets a softer,
// dimmer band. The same coordinates give contact occlusion at the pivots.
vec3 ringBounce(vec3 R,vec3 axis,float size,vec2 section,float rough){
  float height=dot(axis,world);
  float distanceToRim=length(world-height*axis)-size;
  float gap=length(max(abs(vec2(distanceToRim,height))-section,vec2(0.)));
  float facing=dot(axis,R);
  // Evaluate in projected units so an almost parallel ray cannot stretch a
  // thin band across the entire view. Retain the sign for the lit inner rim.
  float cosine=abs(facing);
  float t=-height*sign(facing)/max(.001,cosine);
  vec3 hit=cosine*world-height*sign(facing)*R;
  float radial=length(hit);
  float incidence=dot(R,hit)/max(.0001,radial);
  float width=section.x*cosine+section.y*abs(incidence);
  float foot=.004*max(.01,cosine)+max(0.,t)*rough*rough;
  float cover=1.-smoothstep(max(0.,width-foot),width+foot,abs(radial-size*cosine));
  cover*=smoothstep(0.,.022,t)*smoothstep(.006,.07,cosine)*min(1.,width/foot);
  return vec3(cover,cover*(.05+.67*sat(-incidence)),.44*exp(-gap*23.));
}

// Rays entering the crown split across pavilion facets. The return path
// passes twice through coloured crystal before the clear surface reflection.
vec3 jewel(vec3 N,vec3 G,vec3 V,vec3 light,float nv){
  bool ruby=material==4;
  float eta=ruby?.568:.625;
  vec3 inside=refract(-V,N,eta);
  vec3 pavilion=normalize(G+3.8*(G-N));
  vec3 ray=reflect(inside,pavilion);
  float thickness=1.47-.79*sat(dot(ray,G))+.68*(1.-nv);
  vec3 tint=ruby?vec3(.8,.011,.026):vec3(.003,.53,.68);
  vec3 body=pow(tint,vec3(thickness));
  vec3 upper=normalize(vec3(-.52,.79,.34));
  float flash=sheen(ray,upper,.055)*5.5+sheen(ray,normalize(-world),.046)*flare()*2.3;
  float fresnel=(ruby?.076:.053)+.924*pow(1.-nv,5.);
  return body*(.034+.45*sq(sat(ray.y+.17))+.24*sheen(ray,normalize(vec3(.47,-.18,.84)),.03)+flash)*(1.-fresnel)
        +light*fresnel+vec3(.93,.96,1.)*sheen(reflect(-V,N),upper,.004)*2.8;
}

uniform float wearProfile[32];
float polishedTrack(float radius){
  float t=clamp((radius-.85)*31./.16,0.,31.);
  int i=min(int(t),30);
  return mix(wearProfile[i],wearProfile[i+1],t-float(i));
}
vec3 metalSurface(vec3 N,vec3 V){
  float radius=length(world);
  float radial=length(local.xy);
  float patina=cloud(local*13.+4.);
  float grain=n(local*151.);
  float aa=max(.00001,length(fwidth(local)));
  float fine=1.-smoothstep(.001,.005,aa);
  float scars=mix(.5,n(local*463.),fine);
  float oxidation=smoothstep(.642,.815,patina+.089*(grain-.5));
  float turned=sin(radial*2020.+1.4*grain+patina)*fine;
  float r=part==0?radial:radial+(part==1?.104:.173);
  float track=min(abs(r-.879),abs(r-.959));
  float wet=1.-smoothstep(.004,.055,track);
  float paint=0.,oil=0.,rough=.215;
  float polish=part==0 ? polishedTrack(radial)*face : 0.;
  float wear=patina+.17*scars+.18*wet+polish;
  vec3 brass=vec3(.78,.472,.163);
  vec3 gilt=vec3(1.,.693,.304);
  vec3 base=brass;
  float metal=1.;
  vec2 cut=vec2(0.);
  if(material==1){base=gilt;rough=.116;oxidation*=.06;}
  if(material==2||material==7){
    oil=smoothstep(.34,.77,patina+.12*grain);
    rough=.256-.125*oil;
    base=material==2?vec3(.436,.191,.064):vec3(.31,.364,.41);
    if(material==2&&part==1)base=vec3(.57,.382,.219);
    base*=1.-oil*.33;
  }
  if(material==5)cut=engraving();
  if(material==5||material==6||material==8||material==3){
    float mask=1.;
    if(material==5)mask=smoothstep(.878,.884,r)*(1.-smoothstep(.944,.953,r));
    if(material==6){
      float f=abs(r-.923);
      mask=smoothstep(.003,.006,.016-f);
      float a=atan(local.y,local.x)/TAU;
      float band=abs(fract(a*72.)-.5);
      float d=abs(f-.019*band);
      cut.y=(1.-smoothstep(.0004,.0011+aa,d))*mask*face;
    }
    paint=mask*(1.-smoothstep(.836,1.04,wear));
    base=mix(brass,vec3(.004,.046,.068)*(.73+.57*patina),paint);
    rough=mix(.225,.105,paint);
    metal=1.-paint;
    oxidation*=metal;
  }
  if(material==10){
    float angle=atan(local.x,local.z);
    float fibres=n(vec3(13.*angle,420.*local.y+3.*patina,1.));
    float curl=sin(4.*patina+812.*local.y+1.4*fibres+sin(9.*angle));
    base=vec3(.14,.038,.012)*(.61+fibres*.59+curl*.34);
    metal=0.;rough=.122+.083*fibres;oxidation=0.;
  }
  float ornaments=cut.y;
  base=mix(base,gilt,ornaments);
  metal=mix(metal,1.,ornaments);
  vec3 oxide=vec3(.014,.061,.052);
  base=mix(base,oxide,oxidation);
  base*=.93+.082*grain+.068*turned+.057*scars;
  metal*=1.-oxidation;
  rough=clamp(rough+.067*(grain-.46)+oxidation*.36+.022*turned,.065,.63);
  // Fine hammer marks and concentric turning, fixed to the moving parts.
  rough=max(.065,rough-polish*(.42+.58*metal));
  float filigree=1.-smoothstep(.012,.056,abs(radial-.94));
  if(part==8)rough=max(rough,.32);
  else if(material==1)rough+=.066*(1.-filigree);
  vec3 G=N;
  vec3 bump=vec3(grain-.5,scars-.5,patina-.5);
  vec3 T=world/max(radius,.001);
  if(part==1)T-=dot(T,gimbalAxis)*gimbalAxis;
  if(part==2)T-=dot(T,gearAxis)*gearAxis;
  N=normalize(N+bump*(rough*.065+.011)+T*turned*.012);
  bool gem=material==4||material==9;
  if(gem){N=normalize(cross(dFdx(world),dFdy(world)));rough=.046;}
  float nv=sat(dot(N,V));
  vec3 R=reflect(-V,N);
  vec3 L=normalize(vec3(-slope(),-1.));
  vec3 sun=-world/radius;
  float eclipse=smoothstep(.048,.19,length(cross(world,normalize(moonCenter()))));
  float occult=mix(.22,1.,max(eclipse,step(dot(world,moonCenter()),.31)));
  vec3 sunColor=vec3(1.,.386,.083)*flare()*occult;
  vec3 heat=sunColor/(.17+radius*radius);
  vec3 key=vec3(.50,.79,1.);
  vec3 pane=sunlight(world,3.5)*transmission(world,.0013);
  vec3 daylight=key*.11+pane*3.8;
  float width=rough*rough;
  vec3 env=workshop(R,rough);
  // Reflected softbox strips: a vertical key and a narrow warm rim.
  float edge=exp(-sq((R.x+.29)/(.037+.56*width)));
  float bank=exp(-sq((R.x-.71)/(.034+.48*width)));
  float fill=(.38+.62*smoothstep(-.4,.8,R.z))*(1.-smoothstep(.15,.71,abs(R.y-.22)));
  env+=fill*(key*(1.95*edge+.15)+vec3(1.,.77,.46)*2.1*bank);
  float top=exp(-sq((R.y-.57)/(.084+.69*width)));
  env+=key*(.62*top+1.22*sheen(R,normalize(vec3(.1,.32,.98)),.011+.21*width));
  env+=key*sheen(R,normalize(vec3(-.48,.75,.46)),.009+width*.26)*3.;
  env+=pane*(7.*sheen(R,L,.004+.38*width)+.84*pow(1.-nv,3.));
  // A spherical emitter has a sharp limb on polished gold and spreads to
  // an amber streak on worn bronze. Integrate the projected disk footprint.
  float size=.285/radius;
  float off=length(cross(R,sun));
  float spread=.024+1.12*width;
  float disk=1.-smoothstep(max(0.,size-spread),size+spread,off);
  disk*=sat(dot(R,sun)*2.)*size/(size+spread);
  env+=heat*(.024+.097*sat(dot(sun,N))+.59*sheen(R,sun,.073+.41*width))+sunColor*disk*(1.4+.69*sat(1.-off/size));
  vec3 bands=vec3(0.);
  if(part!=0)bands+=ringBounce(R,vec3(0.,0.,1.),.927,vec2(.072,.054),rough);
  if(part!=1)bands+=ringBounce(R,gimbalAxis,.82,vec2(.02,.025),rough);
  if(part!=2)bands+=ringBounce(R,gearAxis,.751,vec2(.022,.019),rough);
  env=env*(1.-.86*sat(bands.x))+gilt*bands.y;
  if(gem)return jewel(N,G,V,env,nv);
  vec3 f0=mix(vec3(.04),base,metal);
  vec3 F=f0+(1.-f0)*pow(1.-nv,5.);
  vec3 diffuse=base*(1.-metal)*(.24*key+daylight*sat(dot(L,N))+heat*sat(dot(sun,N)));
  vec3 result=diffuse*(1.-F)+F*env*(1.-.62*rough);
  // A dark lubricating film has a neutral grazing reflection over the alloy.
  vec3 oilColor=.67+.33*cos(vec3(0.,2.,4.)+9.*patina+4.*nv);
  result+=oil*env*oilColor*(.06+.14*pow(1.-nv,3.));
  float ao=1.-min(.68,bands.z);
  if(part==0&&radial>.85&&radial<1.01&&abs(local.z)<.06){
    ao*=.54+.46*smoothstep(.0,.018,min(abs(radial-.87),abs(radial-.982)));
    float rivet=abs(fract(atan(local.y,local.x)*24./TAU+.5)-.5);
    ao*=.34+.66*smoothstep(.012,.049,length(vec2(rivet*.24,radial-.922)));
  }
  if(part==0&&world.y< -1.06){
    float foot=length(world.xz);
    float socket=length(vec2(abs(world.x)-.24,abs(world.z)-.17));
    float carved=smoothstep(.019,.118,socket)+smoothstep(-1.31,-1.21,world.y);
    ao*=.08+.92*smoothstep(-1.428,-1.372,world.y);
    ao*=.24+.76*sat(carved);
    float collar=smoothstep(.0,.045,min(abs(foot-.128),abs(foot-.114)));
    ao*=.52+.48*max(collar,smoothstep(-1.10,-1.06,world.y));
  }
  if(part==8&&material==1){
    // At transit a brief corona crawls out from the spindle, igniting the
    // raised parallels in succession. It follows the same event as a tap.
    // Satin gilding on the hairline wires resolves between adjacent facets.
    vec3 vermeil=vec3(1.,.53,.135);
    float crown=sat(dot(G,normalize(vec3(-.51,.69,.49))));
    result=.54*result*vec3(1.,.77,.41)/(1.+.85*result)+vermeil*(.083+.19*crown);
    // The narrow reflection of the high lancet runs across the round wire.
    float strip=exp(-sq((R.x+.46)/.115))*smoothstep(-.18,.62,R.y);
    float glint=pow(sat(dot(R,normalize(vec3(-.46,.68,.58)))),26.);
    result+=vec3(1.,.83,.55)*(.56*strip+1.04*glint);
    // Travel is monotone through contact. The light cools in place.
    float contact=sceneTime()-7.5;
    float wave=smoothstep(-.73,.09,contact);
    float tapWave=smoothstep(0.,.44,strike.z);
    float front=exp(-sq((radial-.069*wave)/.013))*exp(-sq(contact/.62));
    front=max(front,exp(-sq((radial-.069*tapWave)/.013))*exp(-sq((strike.z-.34)/.45))*smoothstep(0.,.08,strike.z));
    result+=vec3(.91,.48,.126)*(.52*front+.012*burst())*(.34+.66*nv);
  }
  vec3 giltLight=vec3(1.,.53,.166)*(.067+.93*burst()+.053*sq(sin(phase()+local.x*7.)));
  result+=giltLight*ornaments;
  return result*ao*(1.-.88*cut.x);
}

void main(){
  vec3 V=normalize(eye()-world);
  vec3 N=normalize(normal);
  if(part==5||part==6)N=normalize(world-(part==6?moonCenter():vec3(0.)));
  if(pass==4){
    vec3 edges=smoothstep(vec3(0.),max(vec3(.0001),fwidth(bary))*.72,bary);
    float d=min(edges.x,min(edges.y,edges.z));
    vec3 ink=vec3(.05,.54,.79);
    color=vec4(film(mix(ink,vec3(.006,.024,.033)*(.6+sat(dot(N,V))),d)),1.);
    return;
  }
  vec3 linear;
  if(before()){
    vec3 key=normalize(vec3(-.45,.7,.63));
    float light=.17+.56*sat(dot(N,key))+.21*sat(dot(N,V));
    linear=vec3(.56,.545,.51)*light;
  }else if(part==5){
    linear=sunSurface(N,V);
  }else if(pass==2){
    linear=vec3(0.);
  }else if(part==6){
    linear=moonSurface(N,V);
  }else{
    linear=metalSurface(N,V);
  }
  color=vec4(film(linear),1.);
}
`

function buildInstrument(gl){
  function bind(vertices){
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
    for(const [index,components,offset] of [[0,3,0],[1,3,12],[2,2,24]]){
      gl.enableVertexAttribArray(index)
      gl.vertexAttribPointer(index,components,gl.FLOAT,false,32,offset)
    }
    return vao
  }
  let {vertices,indices}=makeInstrument()
  const count=indices.length
  const solid=bind(vertices)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  let wire
  return pass=>{
    if(pass===4){
      if(!wire){
        // Only Mesh needs gl_VertexID to enumerate individual corners.
        const expanded=new Float32Array(count*8)
        for(let i=0;i<count;i++){
          const start=indices[i]*8
          for(let j=0;j<8;j++)expanded[8*i+j]=vertices[start+j]
        }
        wire=bind(expanded)
        vertices=indices=null
      }
      gl.bindVertexArray(wire)
      gl.drawArrays(gl.TRIANGLES,0,count)
    }else{
      gl.bindVertexArray(solid)
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0)
    }
  }
}

const meshes=new WeakMap()
export function prepare(gl){
  if(!meshes.has(gl)){
    meshes.set(gl,buildInstrument(gl))
    gl.canvas.addEventListener('webglcontextlost',()=>meshes.delete(gl),{once:true})
  }
}
function draw(gl,small,pass){
  prepare(gl)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LESS)
  gl.enable(gl.CULL_FACE)
  meshes.get(gl)(pass)
  gl.disable(gl.CULL_FACE)
  gl.bindVertexArray(null)
}

export const instrument=[{vertex,fragment,draw}]

export const shadow={
  vertex:vertex.replace('void main()',lightSpace+'void main()').replace('project(world)','lightClip(world)'),
  fragment:'void main(){}',
  draw
}
