import {deposits,lab} from './runoff.js?v=64515'
import {bed} from './lava-bed.js?v=64515'
import {pieces,orientation,position,strike} from './spall.js?v=64565'
import {impactPoint, panePoint, gravity} from './flight-world.js?v=64508'

// Swept ribbons, pinching threads and free drops share the same hot interior.
// Coordinates are metres along the pane, downwards and out of the pane.
// Emissions are analytic in exposure time so a seek never needs pre-roll.
const clamp=x=>Math.min(1,Math.max(0,x))
function ease(a,b,t){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const {sin,cos,exp}=Math, tau=Math.PI*2
const sides=8, stride=7, capacity=15360
const directions=Array.from({length:sides},(_,i)=>[cos(i*tau/sides),sin(i*tau/sides)])
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function face(u,y){
  const rail=ease(.15,.21,Math.abs(u-(u>0?.042:0)))
  const sill=ease(.471,.535,y)
  return .005+.025*rail+(.03-.015*rail)*sill+.016*ease(.53,.568,y)
}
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
  // Follow the terrain with a shallow irregular pool. The same closed
  // surface makes the hot patch, the pendant, the falling mass and the
  // cooling pool. Its top stays continuous through the landing.
  function seat(grid,x,z){
    const i=clamp(.5+x/7.04)*15.999,j=clamp(.5+z/7.04)*15.999
    const a=Math.floor(i),b=Math.floor(j),k=17*b+a
    const fx=i-a,fz=j-b
    return 1.597+.001*((1-fz)*((1-fx)*grid[k]+fx*grid[k+1])+
                         fz*((1-fx)*grid[k+17]+fx*grid[k+18]))
  }
  function drainage(f){
    const segments=24
    for(const [id,d] of deposits.entries()){
      if(f<d.birth-2.5)continue
      const {r,start,birth,impact,side}=d
      const [u,y,v]=d.track(f)
      const flow=ease(birth-2.5,birth+1.4,f)
      const detach=ease(start-2,start+3,f)
      const airborne=ease(start,start+6,f)
      const droop=ease(birth,start,f)*(1-airborne)
      const touch=Math.max(0,f-impact)
      const squash=ease(0,3.7,touch)
      const spread=ease(.3,id?6.1:8.9,touch)
      const spreadR=1+.58*squash+(id?.29:.72)*spread
      const slump=.51*spread*(id?.46:1.)
      const seed=.38+id*2.15
      const heat=d.heat(f)
      const stretch=1+.55*(1-detach)+.31*droop+(.48-.21*airborne)*(1-squash)*detach
      // Support the end on the apron. The body arrives rounded instead
      // of visibly cutting into the ground before the impact time.
      const length=stretch-(stretch-1)*ease(impact-3,impact,f)
      const width=r*flow/Math.sqrt(length)
      for(let j=0;j<=16;j++){
        const angle=Math.PI*j/16
        const h=cos(angle),a=sin(angle)
        const row=count
        const tail=ease(.15,.98,-h)
        const hanging=(1-squash)*droop*tail
        const taper=1+.22*h*(1-.45*airborne)*(1-squash)-.38*droop*tail
        const height=y+r*flow*length*h-r*hanging*.82
        const thickness=(1-.69*squash-.10*spread)*r
        const takeup=1-(1-detach)*.36
        const lean=side*r*(.17*h+.33*tail)*(1-squash)
        for(let i=0;i<segments;i++){
          const phi=i*tau/segments,dx=cos(phi),dz=sin(phi)
          // Different torn margins on the two masses. The fold travels
          // with the crust, so there is no sliding texture in free fall.
          const rough=.12*cos(3*phi+seed+h)+.075*sin(5*phi-1.8*seed-.49*h)
                     +.052*sin(8*phi+h*2+seed)
          const lobe=a*width*taper*spreadR*(1+rough*(1.02+.24*spread))
          const x=lobe*dx*(1.28-.28*detach-.095*spread)+lean
          const rock=1+.13*cos(3*phi+seed)
          const z=lobe*dz*(takeup+.16*spread)-hanging*r*.56+r*slump
          const floor=seat(bed[id],x/r,z/r)
          // Place the lower surface just inside the porous rock and
          // preserve a convex centre above the toes of the spreading rim.
          const cap=floor+thickness*(h*rock-.67+.19*a*a+.48*ease(-.2,.4,h)*a*a)+.002
          const depth=height+(cap-height)*squash
          const k=count++*stride
          const pos=lab(u+x,depth,v+z)
          vertices[k]=pos[0]
          vertices[k+1]=pos[1]
          vertices[k+2]=pos[2]
          vertices[k+3]=heat*(1-.13*tail+.382*squash*tail-.063*spread*a*a+.095*rough)
          vertices[k+4]=dx*a
          vertices[k+5]=dz*a
          vertices[k+6]=16+6*id+h
          if(j){
            const k0=row+i,n=row+(i+1)%segments
            indices[end++]=k0-segments;indices[end++]=n-segments;indices[end++]=k0
            indices[end++]=k0;indices[end++]=n-segments;indices[end++]=n
          }
        }
      }
      // The neck is fed by the lobe. It thins at one end, breaks once
      // and vanishes before the mass has travelled a body length.
      if(f>start-2.3&&f<start+4){
        const pull=ease(start-2.3,start,f)*(1-ease(start+.15,start+4,f))
        for(let j=0;j<=8;j++){
          const q=j/8,rad=r*.49*(.16+.84*(1-sin(Math.PI*q)))*pull
          ring(d.u+(u-d.u)*q,.548+(y-.548)*q,.053+(v-.053)*q,rad,rad*.86,heat*.83,4+id,j>0)
        }
      }
    }
  }
  function splat(f){
    const rng=random(913)
    const age=f-181
    if(age>22)return
    for(let i=0;i<25;i++){
      const a=(i+.5*rng())*tau/25,x=cos(a),y=sin(a)
      const spread=.192+.159*rng()+(y>.3?.067:0)
      const rad=.015+.038*rng()
      const seed=rng()*13,lag=rng()*1.1
      const t=age+.89-lag
      const growth=1-exp(-Math.max(0,t)*(.69+.36*rng()))
      const reach=spread*growth
      const scar=clamp(1-ease(3,9,t))
      const heat=(.92+.29*rng())*exp(-.033*Math.max(0,t-3))
      const w=rad*scar
      if(reach<.011||scar===0)continue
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
    }
    // Airborne drops leave the glass in a skewed cone. The component
    // along the rails retains some of the incoming downward momentum.
    if(age<22)for(let i=0;i<113;i++){
      const a=rng()*tau,delay=3*rng()**3,speed=.41+2.46*rng()
      // Most liquid slides along the glazing. Only the torn edges
      // atomize into the air in front of the frame.
      const vx=cos(a)*speed-.55,vy=sin(a)*speed+.74,vz=.11+1.57*rng()**2
      const radius=.0017+.008*rng()**4
      const seed=rng()*7,t=(age+.12-delay)/24
      const duration=.15+.55*rng()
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
        vertices[j+3]=(fresh?-2:-1)-(local===corners[0]?.48:0)-(id===strike.id?2:0)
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
   float wedge=step(3.,-skin.x);
   float face=-skin.x-2.*wedge;
   float fresh=step(1.5,face);
   // The field has one R8 channel. Offset its coordinates for
   // independent vein, blister and grain frequencies.
   float grit=texture(veins,q*.26+.13).r;
   float pores=texture(veins,q*.76+vec3(.51,.61,.04)).r;
   float grain=texture(veins,q*2.51+.013*pores).r;
   float crack=abs(grit+.24*(pores-.5)+.09*(grain-.5)-.5);
   float seam=1.-smoothstep(.011,.058,crack);
   float core=1.-smoothstep(.054,.125,length(q));
   float facet=clamp((face-1.-fresh)/.48,0.,1.);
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
   // Keep the fresh cleavage legible against the black chest webbing.
   // A little remaining melt shears off when it skips off the bracer.
   float live=wedge*(1.-smoothstep(193.,206.,frame));
   heat+=live*(.16+.65*seam+.55*rim+.36*exposed)*(.68+.57*grain);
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
   coal+=live*vec3(.69,.139,.009)*edge*(.6+.5*pores);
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
 // The deposit carries its material around the corner and into the
 // puddle. Irregular insulated plates stay dark between hot fissures.
 if(skin.w>14.){
   float small=step(19.,skin.w);
   vec3 shell=vec3(skin.y,skin.w-16.-6.*small,skin.z);
   vec3 uvw=shell*(.064-.017*small)+vec3(.26+small*.48,.74,.21);
   float slab=texture(veins,uvw).r;
   float grain=texture(veins,uvw*3.85+.036*slab).r;
   float pits=texture(veins,uvw*10.1).r;
   float field=slab+.25*(grain-.5)+.09*(pits-.5);
   float seam=1.-smoothstep(.016,.122,abs(field-.535));
   // The skin wrinkles against the ground. Rolling the insulated
   // upper surface out exposes a much hotter band inside the lip.
   float exposed=1.-smoothstep(.11,.42,abs(shell.y+.43));
   float temp=skin.x*(1.04+.17*(grain-.5)-.18*abs(shell.y));
   float fresh=exposed*smoothstep(.3,.73,skin.x)*(.68+.63*grain);
   temp+=.166*fresh;
   float open=smoothstep(.37,1.13,temp+.28*(pits-.5)-1.23*abs(field-.5));
   float glow=clamp(open+.79*seam*smoothstep(.16,.56,temp)+.19*fresh,0.,1.);
   float gold=smoothstep(.65,1.33,temp+.23*seam-.63*abs(field-.5))*glow;
   vec3 lit=vec3(1.47*glow,.068*glow+.706*gold,.011*glow+.124*gold*gold);
   vec3 basalt=vec3(.085,.064,.059)*(.48+.68*grain+.64*pits)*(.47+.62*facing);
   vec3 halfway=normalize(eye+turnCamera(normalize(vec3(.6,-.6,.5))));
   float wet=pow(abs(dot(normal,halfway)),17.)*(.22+.78*temp);
   vec3 c=lit+basalt+vec3(.49,.29,.19)*wet+.053*pow(1.-facing,3.);
   if(view()==1)c=vec3(.41,.36,.32)*(.42+.58*facing);
   if(view()==2)c=lit;
   if(view()==4){
     vec2 bands=vec2(atan(shell.x,shell.z)*3.81972,acos(clamp(shell.y,-1.,1.))*5.09296);
     vec2 edge=abs(fract(bands+.5)-.5)/max(fwidth(bands),vec2(.001));
     if(min(edge.x,edge.y)>.72)discard;
     c=vec3(.91,.5,.21);
   }
   pixel=vec4(c,1.);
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
