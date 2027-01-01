import {lightSpace,lighting} from './orrery-glass.js?v=27010181'
import {optics} from './orrery-optics.js?v=1'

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
      const [r0,u0]=path(t-.0002),[r1,u1]=path(t+.0002)
      const len=Math.hypot(r1-r0,u1-u0)||1
      const x=(u0-u1)/len,y=(r1-r0)/len
      const start=vertexCount
      for(let j=0;j<flats;j++){
        const a=tau*j/flats
        const cs=Math.cos(a),sn=Math.sin(a)
        const radius=r+w*x*cs,side=u+w*y*cs
        const inv=1/Math.hypot(d*cs,w*sn)
        let k=8*vertexCount++
        data[k++]=dx*radius-dy*side
        data[k++]=dy*radius+dx*side
        data[k++]=h+d*sn
        data[k++]=(dx*x-dy*y)*d*cs*inv
        data[k++]=(dy*x+dx*y)*d*cs*inv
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
    turnProfile(atlas,gold,[[.069,-.0008],[.071,-.0008],[.0717,0],[.071,.0008],[.069,.0008]],72,origin,dir)
  }
  for(const sign of [-1,1]){
    const dir=[0,0,sign]
    const center=[0,0,sign*.068]
    bearing(atlas,center,dir,.009)
    for(const r of [.022,.044,.06]){
      const z=Math.sqrt(.07**2-r*r)
      turnProfile(atlas,gold,[[r-.001,z-.001],[r+.0006,z-.001],[r+.0008,z+.0006],[r-.0005,z+.0015]],80,origin,dir)
    }
    // Curved cusps echo the leaded rose instead of drawing a flat reticle.
    for(let i=0;i<8;i++){
      const angle=i*tau/8
      for(const side of [-1,1]){
        leaf(atlas,gold,angle+tau/16,t=>{
          const r=.018+.037*t,u=side*.009*bow(t)
          return [r,u,sign*(Math.sqrt(.07**2-r*r-u*u)+.0012),.00035+.00032*bow(t),.00052]
        },8,4)
      }
      const length=i%2?.026:.045
      leaf(atlas,gold,i*tau/8,t=>{
        const r=.007+length*t
        return [r,0,sign*(Math.sqrt(.07**2-r*r)+.001),.00024+.0026*(1-t)**2,.0009]
      },9,4)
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
  if(part==1 || part==2 || part==7){
    vec3 axis=vec3(cos(2.165),sin(2.165),0.);
    float travel=amount/.65;
    mat3 first=axisFrame(axis,vec3(-.19,-.128,.97));
    // Keep the travel control responsive at the resting pose.
    float bias=.45*(amount-.65);
    mat3 meridian=first*spin(travel*(.52*sin(phase())+.34*pushIn())+bias);
    frame=meridian;
    if(part!=1){
      vec3 secondNormal=normalize(vec3(-.46,.8,.46));
      vec3 pivot=normalize(cross(first[2],secondNormal));
      mat3 initial=axisFrame(pivot,cross(secondNormal,pivot));
      mat3 second=meridian*transpose(first)*initial*spin(travel*(.46*sin(phase())+.96*pushIn()));
      frame=second;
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
out vec4 color;

vec3 sunSurface(vec3 N,vec3 V){
  float t=phase();
  vec3 p=local/.285;
  p.xz=turn(t)*p.xz;
  vec3 motion=vec3(cos(t),sin(t),sin(2.*t));
  vec3 flow=vec3(cloud(p*3.+motion),cloud(p*3.+19.-motion),cloud(p*3.+42.+motion.yzx));
  vec3 q=7.*p+6.*flow;
  float a=cloud(q+2.*motion);
  float b=cloud(q.zxy*1.9+motion.yxz);
  float c=cloud(q*4.5-2.*motion);
  float heat=.56*a+.29*b+.15*c;
  float veins=exp(-abs(heat-.515)*34.);
  float fire=smoothstep(.384,.725,heat);
  float detail=cloud(q*8.+3.*motion);
  float curl=cloud(p*18.+flow*14.+vec3(detail,heat,veins)*.8);
  float intensity=sat(.78*fire+.27*veins+.42*(detail-.5)+.27*(curl-.5));
  float limb=1.-sat(dot(N,V));
  vec3 emission=mix(vec3(.16,.006,.001),vec3(3.2,.46,.019),sq(intensity));
  emission+=vec3(1.4,1.38,.62)*smoothstep(.44,.84,intensity);
  emission*=1.-.83*sq(limb);
  emission+=vec3(1.6,.69,.12)*pow(limb,9.);
  return emission*(.71+.93*energy+.52*burst());
}

vec3 moonSurface(vec3 N,vec3 V){
  vec3 p=local/.07;
  p.xy=turn(phase())*p.xy;
  float terrain=cloud(6.*p+12.);
  float land=cloud(24.*p+terrain*9.);
  float cirrus=smoothstep(.53,.7,cloud(12.*p+7.*land));
  float lit=dot(N,-normalize(moonCenter()));
  float rim=pow(1.-sat(dot(N,V)),4.5);
  vec3 rock=mix(vec3(.006,.035,.16),vec3(.055,.18,.46),smoothstep(.36,.62,terrain));
  rock+=vec3(.13,.26,.52)*cirrus;
  float key=sat(dot(N,normalize(vec3(-.55,.73,.4))));
  float night=smoothstep(-.92,.05,lit);
  vec3 blue=rock*(.072+.24*key+.76*night*key)+vec3(.014,.09,.4)*night*key;
  blue+=vec3(.025,.35,1.3)*rim;
  vec3 flame=vec3(.94,.28,.07)*(.45+.78*cirrus+.61*land);
  // Veins of luminous opal under a clear, polished surface.
  float depth=cloud(p*9.+land*1.1);
  float vein=exp(-abs(depth-.55)*81.);
  blue*=vec3(.55,.71,.73);
  blue+=vec3(.019,.48,.57)*(vein*.38+smoothstep(.58,.76,depth))*(.46+terrain);
  vec3 R=reflect(-V,N);
  blue+=vec3(.62,.93,1.)*(.51*pow(sat(dot(R,normalize(vec3(-.64,.81,.46)))),105.)+.16*rim);
  float edge=smoothstep(.65,.95,rim);
  // Only the sunward hemisphere receives direct amber light.
  return blue+flame*(rock*2.1+vec3(.18,.08,.03))*sat(lit)*(.65+energy*.57)
             +flame*.79*edge*night;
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
  float inlay=1.-smoothstep(.0007,.0014+aa,ring);
  return vec2(cut,inlay)*smoothstep(.8,.96,face);
}
float sheen(vec3 R,vec3 L,float width){
  float a=1.-sat(dot(R,L));
  return sq(width/(width+a));
}
vec3 panes(vec3 R,float rough){
  vec2 d=(vec2(5.25)-sign(R.xz)*world.xz)/max(abs(R.xz),vec2(.0001));
  vec3 q=world+min(d.x,d.y)*R;
  if(d.x<d.y)q.xz=q.zx;
  vec2 uv=paneUV(vec2(abs(q.x)-3.06,q.y));
  float rim=max(abs(uv.x-.5),abs(uv.y-.5));
  vec3 stained=textureLod(glass,uv,3.6+rough*6.).rgb;
  vec3 window=mix(stained,vec3(.26,.46,.61),rough);
  return window*(1.-smoothstep(.35,.53+rough,rim))*(q.z<0.&&q.x<0.?5.:2.4);
}
vec3 metalSurface(vec3 N,vec3 V){
  float radius=length(world);
  float radial=length(local.xy);
  float patina=cloud(local*13.+4.);
  float grain=n(local*151.);
  float scars=n(local*463.);
  float aa=max(.00001,length(fwidth(local)));
  float oxidation=smoothstep(.568,.777,patina+.16*(grain-.5));
  float turned=sin(radial*2120.+4.*grain+3.*patina)*(1.-smoothstep(.001,.006,aa));
  float r=part==0?radial:radial+(part==1?.104:.173);
  float track=min(abs(r-.879),abs(r-.959));
  float wet=1.-smoothstep(.004,.055,track);
  float paint=0.,oil=0.,rough=.215;
  float wear=patina+.24*scars+.23*wet;
  vec3 brass=vec3(.81,.46,.137);
  vec3 gilt=vec3(.99,.691,.284);
  vec3 base=brass;
  float metal=1.;
  vec2 cut=vec2(0.);
  if(material==1){base=gilt;rough=.105;oxidation*=.18;}
  if(material==2||material==7){
    oil=smoothstep(.38,.66,patina+.15*grain);
    rough=.27-.19*oil;
    base=material==2?vec3(.37,.155,.052):vec3(.26,.294,.33);
    base*=1.-oil*.56;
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
    paint=mask*(1.-smoothstep(.82,1.04,wear));
    base=mix(brass,vec3(.004,.036,.045)*(.56+patina),paint);
    rough=mix(.21,.115,paint);
    metal=1.-paint;
    oxidation*=metal;
  }
  if(material==4||material==9){
    base=material==4?vec3(.35,.004,.001):vec3(.001,.26,.34);
    metal=0.;rough=.054;oxidation=0.;
  }
  if(material==10){
    float angle=atan(local.x,local.z);
    float fibres=n(vec3(13.*angle,420.*local.y+3.*patina,1.));
    float curl=sin(4.*patina+812.*local.y+1.4*fibres+sin(9.*angle));
    base=vec3(.187,.049,.012)*(.56+fibres*.59+curl*.43);
    metal=0.;rough=.13+.093*fibres;oxidation=0.;
  }
  float ornaments=cut.y;
  base=mix(base,gilt,ornaments);
  metal=mix(metal,1.,ornaments);
  vec3 oxide=vec3(.014,.061,.052);
  base=mix(base,oxide,oxidation);
  base*=.87+.17*grain+.099*turned+.1*scars;
  metal*=1.-oxidation;
  rough=clamp(rough+.095*(grain-.46)+oxidation*.41+.045*turned,.052,.72);
  // Fine hammer marks and concentric turning, fixed to the moving parts.
  vec3 bump=vec3(grain-.5,scars-.5,patina-.5);
  vec3 T=normalize(vec3(local.xy,.0001));
  N=normalize(N+bump*(rough*.19+.015)+T*turned*.027);
  if(material==4||material==9)N=normalize(cross(dFdx(world),dFdy(world)));
  float nv=sat(dot(N,V));
  vec3 R=reflect(-V,N);
  vec3 L=normalize(vec3(-slope(),-1.));
  vec3 sun=-world/radius;
  float eclipse=smoothstep(.048,.19,length(cross(world,normalize(moonCenter()))));
  float occult=mix(.22,1.,max(eclipse,step(dot(world,moonCenter()),.31)));
  vec3 heat=vec3(1.,.335,.062)*flare()*occult/(.17+radius*radius);
  float halfAngle=.036/(radius*radius);
  vec3 key=vec3(.5,.81,1.);
  vec3 pane=sunlight(world,3.5)*transmission(world,.0013);
  vec3 daylight=key*.078+pane*3.8;
  float width=rough*rough;
  // Window rectangles, narrow mullion glints, a golden bounce off the
  // parquet and the finite angular diameter of the light inside the rings.
  vec3 env=panes(R,rough);
  float high=exp(-sq((R.y-.51)/(.036+rough*.36)));
  float edge=exp(-sq((R.x+.39-.12*sin(phase()))/(.038+.45*rough)));
  float bank=exp(-sq((R.x-.74)/(.039+.19*rough)));
  env+=key*(.009+.023*sat(R.y)+.39*high+1.36*edge+.47*bank);
  env+=vec3(.45,.176,.058)*(.06+.32*sat(-R.y));
  env+=vec3(1.,.83,.5)*sheen(R,normalize(vec3(.23,.22,.97)),.011+width*.24)*2.3;
  env+=key*sheen(R,normalize(vec3(-.48,.75,.46)),.012+width*.26)*3.;
  env+=daylight*sheen(R,L,.004+.38*width)*7.;
  env+=pane*pow(1.-nv,3.)*1.8;
  env+=heat*(.032+.13*sat(dot(sun,N))+2.9*sheen(R,sun,halfAngle+width*.48));
  vec3 f0=mix(vec3(.04),base,metal);
  vec3 F=f0+(1.-f0)*pow(1.-nv,5.);
  vec3 diffuse=base*(1.-metal)*(.16*key+daylight*sat(dot(L,N))+heat*sat(dot(sun,N)));
  vec3 result=diffuse*(1.-F)+F*env*(1.-.62*rough);
  // A dark lubricating film has a neutral grazing reflection over the alloy.
  vec3 oilColor=.67+.33*cos(vec3(0.,2.,4.)+9.*patina+4.*nv);
  result+=oil*env*oilColor*(.075+.19*pow(1.-nv,3.));
  float ao=1.;
  if(part==0&&radial>.85&&radial<1.01&&abs(local.z)<.06){
    ao=.56+.44*smoothstep(.0,.018,min(abs(radial-.87),abs(radial-.982)));
    float rivet=abs(fract(atan(local.y,local.x)*24./TAU+.5)-.5);
    ao*=.34+.66*smoothstep(.012,.049,length(vec2(rivet*.24,radial-.922)));
  }
  if(material==4||material==9){
    // A second set of facets, seen through the girdle.
    vec3 bent=refract(-V,N,.61);
    float caustic=pow(sat(dot(bent,normalize(vec3(.17,-.23,-1.)))),27.);
    float glint=pow(sat(dot(R,normalize(vec3(-.6,.51,.66)))),32.);
    float facet=.15+.85*sq(sin(31.*N.x+13.*N.y+5.*V.z));
    result=env*.086+base*(.075+facet*(.65+5.*caustic)+2.*sq(1.-nv))*flare()+2.2*glint;
  }
  if(part==8&&material==1){
    // At transit a brief corona crawls out from the spindle, igniting the
    // raised parallels in succession. It follows the same event as a tap.
    float front=exp(-sq((radial-.064*burst())/.014));
    result+=vec3(.16,1.38,1.82)*burst()*(front+.085);
  }
  vec3 giltLight=vec3(1.,.49,.102)*(.055+.93*burst()+.15*sq(sin(phase()+local.x*7.)));
  result+=giltLight*ornaments;
  float spill=smoothstep(.13,.69,daylight.r)*sat(dot(V,-L));
  result+=vec3(.085,.108,.139)*spill*(.17+.83*sq(1.-nv));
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
