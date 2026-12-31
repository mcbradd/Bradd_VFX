import {pieces,orientation,position,contacts} from './spall.js?v=64508'
import {impactPoint, panePoint, gravity} from './flight-world.js?v=64508'

// Swept ribbons, pinching threads and free drops share the same hot interior.
// Coordinates are metres along the pane, downwards and out of the pane.
// Emissions are analytic in exposure time so a seek never needs pre-roll.
const clamp=x=>Math.min(1,Math.max(0,x))
function ease(a,b,t){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const {sin,cos,exp,sqrt,hypot}=Math, tau=Math.PI*2
const sides=8, stride=7, capacity=15360
const directions=Array.from({length:sides},(_,i)=>[cos(i*tau/sides),sin(i*tau/sides)])
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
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
      vertices[j+3]=Math.max(0,heat)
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
      const congeal=ease(29,109,age)
      for(let j=0;j<=20;j++){
        const t=j/20,y=top+(front-top)*t
        const meander=(.007*sin(y*29+seed)+.004*sin(y*55-seed))*sin(t*Math.PI)
        const ripple=sin(42*y+seed-.16*Math.min(age,62))*.15+.17*cos(81*y+seed)
        const pin=ease(-.01,.12,t)*(1-.54*ease(.94,1.,t))
        // The film drains away unevenly on the hot rail. A few thicker
        // beads cling to the metal after the flow has slowed.
        const beads=ease(.35,.94,sin(71*y+seed)*.58+.42*cos(162*y-2*seed))
        const radius=w*(.61+ripple+.45*exp(-7*t)+pulse*.86*t**8)*pin*(1-(.92-.46*beads)*congeal)
        const head=.14*exp(-8*(1-t))
        ring(u+meander,y,face(u,y),radius,radius*.71,hot*(.86+.13*t+head)+.14*pulse*t,seed,j>0)
      }
      const living=w*(.52+.59*pulse)*(1-.79*congeal)
      glob(u,front,face(u,front),living,living*1.43,living,hot*(1+.18*pulse),seed)
    }
  }
  function splat(f){
    const rng=random(913)
    const age=f-181
    for(let i=0;i<25;i++){
      const a=(i+.5*rng())*tau/25,x=cos(a),y=sin(a)
      const spread=.192+.159*rng()+(y>.3?.067:0)
      const rad=.015+.038*rng()
      const seed=rng()*13,lag=rng()*1.1
      const t=age+.89-lag
      const growth=1-exp(-Math.max(0,t)*(.69+.36*rng()))
      const reach=spread*growth
      const scar=clamp(1-.88*ease(5,72,t))
      const heat=(.92+.29*rng())*exp(-.033*Math.max(0,t-3))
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
        const r=w*(.39+1.19*(1-k)**2+.56*k**7+.22*sin(seed+k*6))*pull*Math.sqrt(1.-(2*k-1)**8)
        const depth=face(u,h)+(.065*(1.-k)+.018*k)*exp(-.49*t)
        ring(u,h,depth,r,r*.61,heat*(1-.22*k),seed,j>0,-y,x)
      }
      // A viscous curtain stays attached to the lower edge. Gravity
      // draws out its free end. The neck thins from the bottom up.
      if(i%3===1 && t>0 && t<18){
        // Keep the free end moving down as the feeding neck pinches.
        // Only the cross-section vanishes. Retracting its length would
        // pull the tip back up the pane after it has already fallen.
        const drop=ease(.1,12,t),end=ease(9,18,t)
        const u0=x*reach-.023,h0=y*reach+.035
        const reachOut=.045+.091*Math.abs(sin(seed))
        const tip=(.16+.19*Math.abs(sin(seed)))*drop+.5*gravity*(Math.max(0,t-9)/24)**2
        for(let j=0;j<=9;j++){
          const k=j/9,bow=sin(k*Math.PI)
          const u=u0-.054*k*drop+.018*bow*sin(seed)
          const h=h0+tip*k
          const v=face(u,h)+reachOut*(.34*bow+k)*exp(-.18*t)
          const neck=.59-.38*bow+.48*exp(-112*(k-.83)**2)
          const r=1.22*w*neck*(1.-end)*(1.-.94*ease(7,12,t)*bow)*ease(.05,1.4,t)*Math.sqrt(1.-k**12)*ease(0,.16,k)
          ring(u,h,v,r,r,heat*(1.-.15*k),seed,j>0)
        }
      }
    }
    // Airborne drops leave the glass in a skewed cone. The component
    // along the rails retains some of the incoming downward momentum.
    if(age<49)for(let i=0;i<113;i++){
      const a=rng()*tau,delay=3*rng()**3,speed=.41+2.46*rng()
      // Most liquid slides along the glazing. Only the torn edges
      // atomize into the air in front of the frame.
      const vx=cos(a)*speed-.55,vy=sin(a)*speed+.74,vz=.11+1.57*rng()**2
      const radius=.0017+.016*rng()**4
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
  // The opaque chunks share the index buffer with the splash. Each
  // triangle carries local surface coordinates and a cut-face flag.
  // The material stays attached during independent three-axis motion.
  function eject(f){
    const fragments=pieces()
    for(let id=0;id<fragments.length;id++){
      const piece=fragments[id],rotate=orientation(piece,f)
      const center=position(impactPoint,gravity,id,f)
      const a=rotate([1,0,0]),b=rotate([0,1,0]),c=rotate([0,0,1])
      for(const {corners,fresh} of piece.tris)for(const local of corners){
        indices[end++]=count
        const j=count++*stride
        for(let k=0;k<3;k++){
          vertices[j+k]=center[k]+local[0]*a[k]+local[1]*b[k]+local[2]*c[k]
          vertices[j+4+k]=local[k]+piece.center[k]
        }
        vertices[j+3]=(fresh?-2:-1)-(local===corners[0]?.48:0)
      }
      // The crust scuffs through the loose ash. A small amount of
      // residual melt strips off the cut faces on first contact only.
      const age=f-piece.hit
      if(age<0)continue
      const start=contacts[id]
      const x=start[0]-panePoint[0],z=start[2]-panePoint[2]
      const u=.31*x+.951*z,v=.951*x-.31*z
      const floor=start[1]-panePoint[1]
      const hot=(id?.81:1.09)*exp(-.056*age)
      const width=id?.016:.043
      pool(u,floor,v,width,age,hot,id+.23)
      if(age<11)for(let j=0;j<(id?4:13);j++){
        const a=j*2.4+id,k=.5+.5*sin(j*27.13+id)
        const t=clamp((age+.47)/(6.+4*k))
        const d=t*width*(1.3+4.06*k)
        const h=width*(.067+.128*k)*(1.-t**3)
        glob(u+cos(a)*d,floor-h-1.59*width*4*t*(1-t),v+sin(a)*d,
          h,h*(2.1-t),h,hot*(.74+.7*k),k)
      }
    }
  }
  return f=>{
    count=end=0
    if(f>=181){
      splat(f)
      drainage(f)
      eject(f)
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
 if(skin.x<0.){
   vec3 q=skin.yzw;
   // The skin is quenched. Fresh breaks show a hotter band where
   // the thin melt layer was trapped between two blocks.
   float fresh=step(1.5,-skin.x);
   // The field has one R8 channel. Offset its coordinates for
   // independent vein, blister and grain frequencies.
   float grit=texture(veins,q*.26+.13).r;
   float pores=texture(veins,q*.76+vec3(.51,.61,.04)).r;
   float grain=texture(veins,q*2.51+.013*pores).r;
   float crack=abs(grit+.24*(pores-.5)+.09*(grain-.5)-.5);
   float seam=1.-smoothstep(.011,.058,crack);
   float core=1.-smoothstep(.054,.125,length(q));
   float facet=clamp((-skin.x-1.-fresh)/.48,0.,1.);
   float rim=1.-smoothstep(.012,.16,facet+.17*(grain-.45));
   float exposed=fresh*(.29+.52*core+.45*(grit-.39)+.36*(pores-.44));
   float age=max(0.,frame-182.);
   // The hard fragments lose their thin coating quickly. Keep
   // narrow incandescent faults among the dark planes of basalt.
   float burn=(.69+.31*exp(-.56*age))*exp(-.031*age);
   float heat=(.055+.98*seam+.25*exposed+.11*rim)*burn;
   heat+=.15*exp(-age*.55)*(.28+grit);
   heat*=.68+.53*pores+.19*grain;
   float spot=texture(veins,q*1.69+.04*grain).r;
   float scab=smoothstep(.33,.62,pores*.68+grain*.14+.34*spot);
   heat*=.39+.79*scab;
   float glow=smoothstep(.34,1.07,heat);
   float light=max(0.,dot(n,normalize(vec3(.64,-.54,.46))));
   float edge=pow(1.-facing,3.);
   vec3 basalt=vec3(.124,.083,.061)*(.36+1.08*light+.52*edge)
               *(.29+.38*grit+.65*pores+.54*grain);
   vec3 lava=vec3(1.17,.041+.38*glow,.004+.036*glow);
   lava+=vec3(.1,.44,.24)*smoothstep(1.29,1.68,heat);
   vec3 coal=mix(basalt,lava,glow)+vec3(.33,.041,.009)*exposed*burn;
   coal+=vec3(.38,.105,.038)*edge*burn*(.32+pores);
   coal+=vec3(.186,.112,.066)*light*rim*grain;
   float pits=smoothstep(.19,.69,grain*.43+.54*spot+.21*pores);
   coal*=.48+.63*pits;
   vec3 halfLight=normalize(eye+turnCamera(normalize(vec3(.69,-.51,-.32))));
   float shine=pow(abs(dot(normal,halfLight)),15.);
   coal+=vec3(.31,.181,.078)*(shine*spot+.44*rim*grain)*pits;
   coal+=vec3(.31,.046,.009)*burn*burn*exposed*(.28+grit);
   if(view()==1)coal=vec3(.46,.43,.41)*(.41+.59*light);
   if(view()==2)coal=lava*glow;
   if(view()==4){
     vec3 line=abs(fract(q*82.+.5)-.5);
     if(min(line.x,min(line.y,line.z))>.05)discard;
     coal=vec3(1.,.57,.24);
   }
   pixel=vec4(coal,1.);
   return;
 }
 float phase=skin.w;
 vec3 grain=point*vec3(1.74,.75,1.74)+vec3(.38*phase,-.009*min(frame-181.,68.),.64*phase);
 vec3 noise=vec3(texture(veins,grain).r,texture(veins,grain*.39+.34).r,
                 texture(veins,grain*.97+.66).r);
 float crack=texture(veins,grain*2.11+.021*noise).r;
 float crust=1.-smoothstep(.27,.79,skin.x+.41*(noise.r-.5)+.31*(crack-.5));
 float seam=1.-smoothstep(.019,.083,abs(noise.g+.23*(crack-.5)-.5));
 float heat=skin.x*(.68+.52*noise.r+.16*seam-.26*(1.-facing));
 float red=smoothstep(.12,.72,heat);
 float gold=smoothstep(.53,1.18,heat);
 float white=smoothstep(.92,1.39,heat);
 vec3 melt=vec3(1.19*red,.027*red+.65*gold+.28*white,.009*red+.055*gold+.28*white);
 melt*=1.-crust*(.95-.67*seam);
 vec3 basalt=vec3(.108,.063,.045)*(.33+.89*noise.g);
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
