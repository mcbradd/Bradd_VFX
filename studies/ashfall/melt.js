import {flightPoint, panePoint, gravity} from './flight-world.js?v=64504'

// Swept ribbons, pinching threads and free drops share the same hot interior.
// Coordinates are metres along the pane, downwards and out of the pane.
// Emissions are analytic in exposure time so a seek never needs pre-roll.
const clamp=x=>Math.min(1,Math.max(0,x))
function ease(a,b,t){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const {sin,cos,exp,sqrt,hypot}=Math, tau=Math.PI*2
const sides=8, stride=7, capacity=12800
const directions=Array.from({length:sides},(_,i)=>[cos(i*tau/sides),sin(i*tau/sides)])
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function wall(frame){
  const [x,y,z]=flightPoint(panePoint.map(v=>-v),frame)
  return [.31*x+.951*z,y,.951*x-.31*z]
}

// Each tuple identifies a ridge or seal hit by the initial fan. The last
// column is the floor height sampled at the footprint of the falling bead.
export const drains=[
 // rail, start, radius, arrival, flow time, drip interval, support
 [-.203,-.102,.021,183,10,24,1.596],
 [-.161,.031,.012,184,17,37,1.596],
 [-.041,.267,.025,184,10,22,1.598],
 [ .078,.224,.014,185,16,31,1.599],
 [ .177,-.048,.018,184,15,28,1.603],
 [ .248,.118,.016,185,21,34,1.604]
]
function face(u,y){
  const rail=ease(.15,.21,Math.abs(u-(u>0?.042:0)))
  const sill=ease(.471,.535,y)
  return .005+.025*rail+(.03-.015*rail)*sill+.016*ease(.53,.568,y)
}
const lip=.566
export function release(row,cycle){
  const [u,,width,birth,travel,interval,floor]=row
  const t=birth+travel+interval*(cycle+.13*cycle*cycle)
  const a=cycle*3.1+31*u
  const vy=.59/(1+cycle*.24)
  const r=width*(1.41-.139*cycle)
  const span=(sqrt(vy*vy+2*gravity*(floor-lip-r))-vy)/gravity
  const vx=.04*sin(a),vz=.102+.052*cos(a)
  return {start:t,r,span,vx,vy,vz,floor,at(age){
    const s=Math.min(span,Math.max(0,age))
    return [u+vx*s,lip+s*(vy+.5*gravity*s),face(u,lip)+.006+vz*s]
  }}
}
// After three pinch-offs the remaining skin has cooled enough to
// stay attached. Material still radiates as the last drops settle.
export const drops=drains.map(row=>Array.from({length:3},(_,i)=>release(row,i)))
export function createMeltMesh(){
  const vertices=new Float32Array(capacity*stride)
  const indices=new Uint16Array(capacity*6)
  let count=0,end=0
  function ring(u,y,v,ru,rv,heat,seed,join,ux=1,uy=0,vx=0,vy=0,vz=1){
    const first=count
    for(let i=0;i<sides;i++){
      const [a,b]=directions[i]
      const du=ru*a,dv=rv*b
      const x=u+ux*du+vx*dv,h=y+uy*du+vy*dv,z=v+vz*dv
      const j=count++*stride
      vertices[j]=panePoint[0]+.31*x+.951*z
      vertices[j+1]=panePoint[1]+h
      vertices[j+2]=panePoint[2]+.951*x-.31*z
      vertices[j+3]=heat
      vertices[j+4]=a
      vertices[j+5]=b
      vertices[j+6]=seed
      if(join){
        const k=first+i,n=first+(i+1)%sides
        indices[end++]=k-sides;indices[end++]=n-sides;indices[end++]=k
        indices[end++]=k;indices[end++]=n-sides;indices[end++]=n
      }
    }
  }
  function glob(u,y,v,r,h,z,heat,seed,slant=0,lean=0){
    for(let i=0;i<=5;i++){
      const a=cos(i*Math.PI/5), b=sin(i*Math.PI/5)
      ring(u+a*slant,y+a*h,v+a*lean,b*r,b*z,heat-.054*a,seed,i>0)
    }
  }
  function pool(u,y,v,width,age,heat,seed){
    const grow=ease(-.8,5.8,age)
    const r=width*(1.15+1.16*grow)
    const h=width*(1.16-.81*grow)
    glob(u,y-.55*h,v,r,h,1.19*r,heat,seed)
    for(let j=0;j<3;j++){
      const a=seed*21+j*2.094,d=r*(.47+.49*grow)
      glob(u+d*cos(a),y-.34*h,v+d*sin(a),r*.53,h*.81,r*.48,heat*.87,seed+.41*j)
    }
  }
  function drainage(f){
    for(let i=0;i<drains.length;i++){
      const [u,top,w,birth,travel]=drains[i]
      if(f<birth)continue
      const seed=i*1.713, age=f-birth
      const front=top+(lip-top)*clamp(age/travel)**.83
      const hot=1.05*exp(-.009*age)
      let pulse=0
      for(const drop of drops[i]){
        const gap=f-drop.start
        pulse+=exp(-.013*(gap+3)**2)
        if(gap<0)continue
        const seconds=gap/24
        const [x,y,v]=drop.at(seconds)
        const size=drop.r
        const heat=(1.08-.0056*(drop.start-190))*exp(-.34*seconds)
        if(seconds<drop.span){
          const stretch=1+.94*exp(-seconds*8)+.47*seconds
          const neck=clamp(1-gap/3.4)
          // Two receding surfaces separate at a thinning capillary bridge.
          if(neck>0)for(let j=0;j<=6;j++){
            const t=j/6, pinch=1-.78*sin(Math.PI*t)
            const rad=w*.91*pinch*neck
            ring(u+(x-u)*t,lip+(y-lip)*t,face(u,lip)*(1-t)+v*t,rad,rad,heat,seed,j>0)
          }
          glob(x,y,v,size/sqrt(stretch),size*stretch,size/sqrt(stretch),heat,seed,.001,.002)
        }else{
          const landed=gap-24*drop.span
          pool(x,drop.floor,v,size,landed,heat*exp(-.011*landed),seed)
          // A short-lived crown breaks off at the leading edge.
          if(landed<6){
            const t=landed/6
            for(let j=0;j<5;j++){
              const a=seed+1.257*j, d=size*(1+3.5*t)
              const h=4*t*(1-t)*size*(.9+.83*cos(a*2.3))
              const r=size*.19*(1-.72*t)
              glob(x+d*cos(a),drop.floor-h,v+d*sin(a),r,r*1.5,r,heat*1.19,a)
            }
          }
        }
      }
      // The glass and raised lips steer the film. A front bead pulls the
      // feeding thread thin and leaves an irregular cooling skin behind.
      const congeal=ease(46,156,age)
      for(let j=0;j<=20;j++){
        const t=j/20,y=top+(front-top)*t
        const meander=(.007*sin(y*29+seed)+.004*sin(y*55-seed))*sin(t*Math.PI)
        const ripple=sin(42*y+seed-.16*Math.min(age,62))*.15+.17*cos(81*y+seed)
        const pin=ease(-.01,.12,t)*(1-.54*ease(.94,1.,t))
        const radius=w*(.61+ripple+.45*exp(-7*t)+pulse*.86*t**8)*pin*(1-.48*congeal)
        const head=.14*exp(-8*(1-t))
        ring(u+meander,y,face(u,y),radius,radius*.71,hot*(.86+.13*t+head)+.14*pulse*t,seed,j>0)
      }
      const living=w*(.52+.59*pulse)*(1-.6*congeal)
      glob(u,front,face(u,front),living,living*1.43,living,hot*(1+.18*pulse),seed)
    }
  }
  function splat(f){
    const rng=random(913)
    const age=f-181, ball=wall(f)
    for(let i=0;i<25;i++){
      const a=(i+.5*rng())*tau/25,x=cos(a),y=sin(a)
      const spread=.18+.12*rng()+(y>.3?.053:0)
      const rad=.012+.031*rng()
      const seed=rng()*13,lag=rng()*1.1
      const t=age+.58-lag
      const growth=1-exp(-Math.max(0,t)*(.56+.32*rng()))
      const reach=spread*growth
      const scar=clamp(1-.84*ease(5,72,t))
      const heat=(.83+.29*rng())*exp(-.033*Math.max(0,t-3))
      const w=rad*scar
      if(reach<.011)continue
      // The leading edge races out over the face. As the core peels
      // away, the roots tear free from the now open centre of the pane.
      const hole=.15+(y*y)*.123
      const base=.05+ease(1.1,5,t)*(hole-.042)
      const pull=clamp((reach-base)/.087)
      if(pull>0)for(let j=0;j<=8;j++){
        const k=j/8,d=base+(reach-base)*k
        const wave=.012*sin(seed+7*k)
        const u=d*x-.029*growth+wave*y
        const h=d*y+.035*growth+.031*ease(5,40,t)-wave*x
        const r=w*(.39+1.19*(1-k)**2+.56*k**7+.22*sin(seed+k*6))*pull
        const depth=face(u,h)+(.065*(1.-k)+.018*k)*exp(-.49*t)
        ring(u,h,depth,r,r*.61,heat*(1-.22*k),seed,j>0,-y,x)
      }
      // The heaviest tendrils follow the receding hot core until the
      // connecting neck pinches off, with a different break per strand.
      const until=4+seed*.67
      if(i%3===1&&t<until){
        const stretch=ease(1,until,t)
        for(let j=0;j<=9;j++){
          const k=j/9, p=k*(.93-.48*stretch**3),side=sin(k*Math.PI)
          const u=x*reach*(1-p)+(ball[0]+x*.069)*p-.03*side
          const h=y*reach*(1-p)+(ball[1]+y*.069)*p+.04*side*(1+stretch)
          const v=face(u,h)*(1-p)+ball[2]*p
          const r=w*(1-.87*side)*(.67-.67*stretch)
          ring(u,h,v,r,r,heat*(.86+.18*p),seed,j>0,-y,x,x*.75,y*.75,.65)
        }
      }
    }
    // Airborne drops leave the glass in a skewed cone. The component
    // along the rails retains some of the incoming downward momentum.
    if(age<49)for(let i=0;i<113;i++){
      const a=rng()*tau,delay=3*rng()**3,speed=.41+2.46*rng()
      const vx=cos(a)*speed-.39,vy=sin(a)*speed+.52,vz=.36+1.36*rng()
      const radius=.0015+.014*rng()**4
      const seed=rng()*7,t=(age+.12-delay)/24
      const duration=.28+.95*rng()
      if(t<0||t>=duration)continue
      const u=.134*cos(a)+vx*t,y=.126*sin(a)+vy*t+.5*gravity*t*t
      const v=.061+vz*t
      if(y>1.57)continue
      const r=radius*clamp((duration-t)*10)
      const shutter=.006+.0037*sin(seed)
      const color=(1.08+.15*cos(seed))*exp(-1.33*t/duration)
      glob(u,y,v,r,r+Math.abs(vy+gravity*t)*shutter,r,color,seed,
        vx*shutter*Math.sign(vy+gravity*t),vz*shutter*Math.sign(vy+gravity*t))
    }
  }
  function landing(f){
    for(const beat of [203,213]){
      if(f<beat)continue
      const age=f-beat,[u,y,v]=wall(beat)
      const r=beat===203?.078:.063
      const heat=1.12*exp(-.025*age)
      pool(u,y+.154,v,r,age,heat,beat*.731)
      for(let j=0;j<10;j++){
        const a=j*2.4, k=.5+.5*sin(j*27.13)
        const t=ease(-.1,6+k*6,age), d=t*r*(1.3+2.06*k)
        const h=.016+.019*k
        glob(u+cos(a)*d,y+.142-.063*4*t*(1-t),v+sin(a)*d,h,h*(1.6-t),h,heat*(.74+.25*k),k)
      }
    }
  }
  return f=>{
    count=end=0
    if(f>=181){
      splat(f)
      drainage(f)
      landing(f)
    }
    if(count>capacity)throw Error('Ashfall melt mesh overflow at '+f)
    return {vertices:vertices.subarray(0,stride*count),indices:indices.subarray(0,end)}
  }
}

const vs=`
layout(location=0) in vec3 lab;
layout(location=1) in vec4 info;
out vec3 point;
out vec4 skin;
void main(){
 point=lab;
 skin=info;
 gl_Position=project(anchored(point));
}`
const fs=`
uniform highp sampler3D veins;
in vec3 point;
in vec4 skin;
out vec4 pixel;
void main(){
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 vec3 eye=normalize(-cameraPoint(anchored(point)));
 vec3 normal=turnCamera(n);
 float facing=abs(dot(normal,eye));
 float phase=skin.w;
 vec3 grain=point*vec3(1.74,.75,1.74)+vec3(.38*phase,-.009*min(frame-181.,68.),.64*phase);
 vec3 noise=texture(veins,grain).rgb;
 float crack=texture(veins,grain*2.11+.46*noise).g;
 float crust=1.-smoothstep(.27,.79,skin.x+.41*(noise.r-.5)+.31*(crack-.5));
 float seam=1.-smoothstep(.019,.083,abs(noise.g+.23*(crack-.5)-.5));
 float heat=skin.x*(.74+.55*noise.r+.14*seam-.26*(1.-facing));
 float red=smoothstep(.12,.72,heat);
 float gold=smoothstep(.53,1.18,heat);
 float white=smoothstep(.92,1.39,heat);
 vec3 melt=vec3(1.26*red,.027*red+.65*gold+.28*white,.009*red+.055*gold+.28*white);
 melt*=1.-crust*(.95-.67*seam);
 vec3 basalt=vec3(.038,.021,.016)*(.46+.85*noise.g);
 vec3 h=normalize(eye+turnCamera(normalize(vec3(.6,-.6,.5))));
 float wet=pow(abs(dot(normal,h)),23.);
 vec3 c=basalt+melt+vec3(.58,.31,.16)*wet*(.49+.51*noise.r);
 c+=vec3(.21,.074,.022)*pow(1.-facing,3.)*(.5+noise.r);
 if(view()==1)c=vec3(.39,.37,.34)*(.51+.49*facing);
 if(view()==4){
   vec2 st=point.xy*90.;
   if(min(abs(fract(st.x)-.5),abs(fract(st.y)-.5))>.093)discard;
   c=vec3(.91,.49,.21);
 }
 if(view()==2)c=melt;
 pixel=vec4(c,1.);
}`
export function createMelt(api,field){
 const {gl,program,bind}=api,shader=program(vs,fs),mesh=createMeltMesh()
 const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer()
 const array=gl.getParameter(gl.VERTEX_ARRAY_BINDING),buffer=gl.getParameter(gl.ARRAY_BUFFER_BINDING)
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
 gl.bufferData(gl.ARRAY_BUFFER,capacity*stride*4,gl.DYNAMIC_DRAW)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo)
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,capacity*6*2,gl.DYNAMIC_DRAW)
 for(let i=0;i<2;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,i?4:3,gl.FLOAT,false,stride*4,i*12)
 }
 gl.bindVertexArray(array)
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 let loc,last=-1,total=0
 api.afterLinks(()=>{loc=gl.getUniformLocation(shader,'veins')})
 return s=>{
   if(s.frame<181)return
   bind(shader,s)
   gl.activeTexture(gl.TEXTURE2)
   gl.bindTexture(gl.TEXTURE_3D,field)
   gl.uniform1i(loc,2)
   gl.bindVertexArray(vao)
   if(last!==s.frame){
     const {vertices,indices}=mesh(s.frame)
     gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
     gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices)
     gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,indices)
     gl.bindBuffer(gl.ARRAY_BUFFER,null)
     total=indices.length
     last=s.frame
   }
   gl.drawElements(gl.TRIANGLES,total,gl.UNSIGNED_SHORT,0)
   gl.bindVertexArray(null)
   gl.bindTexture(gl.TEXTURE_3D,null)
   gl.activeTexture(gl.TEXTURE0)
 }
}
