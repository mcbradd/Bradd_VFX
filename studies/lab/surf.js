import {T,world,fx,shader,finish} from './common.js'

const {sin,cos,PI,exp,sqrt,min,max}=Math
const clamp=x=>min(1,max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const fract=x=>x-Math.floor(x)
const hash=x=>fract(sin(x*52.145+47.348)*4137.27)

// There are independent positions for the uphill root, overhanging crest,
// falling leading edge and inward-turning tip. Never collapse these to h(x,z).
function overturns(mobile,uniforms){
 const across=mobile?18:32,along=mobile?12:18,capacity=10
 const count=(across+1)*(along+1)
 const g=new T.BufferGeometry()
 const xyz=new T.BufferAttribute(new Float32Array(capacity*count*3),3)
 const uv=new T.BufferAttribute(new Float32Array(capacity*count*2),2)
 const index=[]
 for(let k=0;k<capacity;k++)for(let j=0;j<=across;j++)for(let i=0;i<=along;i++){
  const p=k*count+j*(along+1)+i
  uv.setXY(p,j/across,i/along)
  if(j<across&&i<along)index.push(p,p+1,p+along+1,p+1,p+along+2,p+along+1)
 }
 g.setIndex(index)
 g.setAttribute('position',xyz.setUsage(T.DynamicDrawUsage))
 g.setAttribute('uv',uv)
 const material=shader(`
 varying vec3 P,N;
 varying vec2 wave;
 void main(){
  P=position;N=normal;wave=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }`,`
 varying vec3 P,N;
 varying vec2 wave;
 uniform sampler2D spume,mirrorMap,coast;
 uniform mat4 reflection;
 uniform vec3 lightDir;
 uniform float clock;
 void main(){
  vec2 q=P.xz+vec2(.78,-.83)*P.y;
  vec3 bubbles=texture2D(spume,q*1.19+vec2(.036*sin(clock*2.094395),.12*wave.y)).rgb;
  vec3 flecks=texture2D(spume,vec2(P.x-P.z,P.y+.32*P.z)*2.53+vec2(.11*wave.y,.05*cos(clock*2.094395))).rgb;
  bubbles=mix(bubbles,flecks,.47);
  vec3 V=normalize(cameraPosition-P);
  vec3 n=normalize(N+.42*(bubbles-.5));
  if(dot(n,V)<0.)n=-n;
  vec4 rc=reflection*vec4(P,1.);
  vec2 st=rc.xy/rc.w*.5+.5+.16*(mat3(viewMatrix)*n).xy;
  vec3 sky=texture2D(mirrorMap,clamp(st,.002,.998)).rgb;
  vec3 terrain=texture2D(coast,P.xz*.1+.5).rgb;
  float sun=smoothstep(-.05,.05,P.y-terrain.b*2.+1.);
  float glint=pow(max(0.,dot(reflect(-V,n),lightDir)),130.);
  float fres=.02+.98*pow(1.-clamp(dot(n,V),0.,1.),5.);
  float roll=smoothstep(.12,.79,wave.y);
  float light=max(.0,dot(n,lightDir));
  vec3 scattered=mix(vec3(.008,.076,.084),vec3(.042,.184,.186),.18+.65*roll+.16*light);
  vec3 water=mix(scattered,sky,fres)+vec3(2.4,2.15,1.86)*glint*sun;
  float film=smoothstep(.27,1.19,roll*.47+bubbles.r*.77+flecks.g*.59);
  vec3 white=vec3(.68,.81,.8)*(.46+.43*sun+.14*light);
  vec3 color=mix(water,white,clamp(film*.86+.28*bubbles.b,0.,1.));
  float side=smoothstep(.0,.14,min(wave.x,1.-wave.x));
  float edge=smoothstep(.025,.4,wave.y)*smoothstep(.0,.17,1.-wave.y+flecks.r*.15);
  gl_FragColor=vec4(color,side*edge*(.55+.41*film));
 `+finish,{}, {side:T.DoubleSide,transparent:true,depthWrite:false})
 material.uniforms=uniforms
 material.forceSinglePass=true
 const mesh=new T.Mesh(g,material)
 mesh.frustumCulled=false;mesh.name='Overturning fronts'
 fx.add(mesh)
 let active=0
 function emit(x,z,dx,dz,width,power,age,seed,sample){
  if(active>=capacity)return
  const base=active++*count
  for(let j=0;j<=across;j++){
   const u=j/across,s=u-.5,side=width*s
   const phase=seed+u*7
   const a=age+.098*s*sin(seed)+.019*sin(phase*1.84)
   const life=ease(a/.22)*ease((.84-a)/.32)
   const hood=ease((a-.052)/.35)
   const collapse=ease((a-.41)/.24)
   const edge=Math.pow(max(0,sin(PI*u)),.66)
   const advance=.22*a+.036*sin(phase)+.021*sin(phase*2.7)+.009*sin(phase*6.7+a*11)
   const height=power*life*edge*(.93+.18*sin(phase)+.15*sin(phase*3.2)+.095*sin(phase*7.1+a*16))
   const reach=min(.31,.085+.86*power)*(.44+.56*hood)
   for(let i=0;i<=along;i++){
    const v=i/along
    const turn=PI*v*(.71+.74*hood)
    const roll=1-cos(turn)
    const forward=advance-.145*(1-v)**3+reach*.5*roll
    const cross=side+.017*v*sin(phase*3+a*9)
    const px=x+dx*forward+dz*cross,pz=z+dz*forward-dx*cross
    const profile=sin(turn)*.58+sin(v*PI)*.55+.64*v
    const py=sample(px,pz)+height*(profile-1.37*collapse*v*v)-.039*(1-v)**2-.025*(1-edge*life)
    xyz.setXYZ(base+j*(along+1)+i,px,py,pz)
   }
  }
 }
 return {emit,begin(){active=0},end(){
  mesh.visible=active>0
  g.setDrawRange(0,active*across*along*6)
  if(!active)return
  xyz.clearUpdateRanges();xyz.addUpdateRange(0,active*count*3);xyz.needsUpdate=true
  g.computeVertexNormals()
 }}
}

// Air moves in the opaque scene below the interface. Its image is then
// refracted by the main water pass, as is the slowly settling mineral load.
function particles(limit,submerged){
 const g=new T.BufferGeometry()
 const position=new T.BufferAttribute(new Float32Array(limit*3),3)
 const props=new T.BufferAttribute(new Float32Array(limit*3),3)
 for(const [name,a] of [['position',position],['props',props]])g.setAttribute(name,a.setUsage(T.DynamicDrawUsage))
 const m=shader(`
 attribute vec3 props;
 varying vec2 typeAlpha;
 uniform float pixels;
 void main(){
  vec4 point=viewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*point;
  gl_PointSize=clamp(pixels*projectionMatrix[1][1]*props.x/max(.01,-point.z),1.,15.);
  typeAlpha=props.yz;
 }`,`
 varying vec2 typeAlpha;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=length(p);
  float alpha=typeAlpha.y*(1.-smoothstep(.62,1.,d));
  float rim=smoothstep(.22,.69,d);
  float shine=exp(-13.*dot(p+.32,p+.32));
  vec3 air=vec3(.68,.9,.96)*(.34+.72*rim+shine);
  vec3 grain=vec3(.65,.47,.29)*(.63+.32*shine);
  gl_FragColor=vec4(mix(air,grain,typeAlpha.x),alpha);
 `+finish,{pixels:640},{transparent:true,depthWrite:false})
 const points=new T.Points(g,m)
 points.name=submerged?'Entrained air and bedload':'Breaking spray'
 points.frustumCulled=false
 points.renderOrder=2
 ;(submerged?world:fx).add(points)
 let count=0
 return {points,begin(){count=0},add(x,y,z,r,type,alpha){
  if(count>=limit||alpha<=.01)return
  position.setXYZ(count,x,y,z);props.setXYZ(count++,r,type,alpha)
 },end(){
  points.visible=count>0;g.setDrawRange(0,count)
  for(const att of [position,props]){
   att.clearUpdateRanges();att.addUpdateRange(0,3*count);att.needsUpdate=true
  }
 },size(h){m.uniforms.pixels.value=h}}
}

export function surf(mobile,flow,folds,uniforms){
 const lips=overturns(mobile,uniforms)
 const under=particles(mobile?1800:4100,true),spray=particles(mobile?440:1080,false)
 const seeds=Array.from({length:401},(_,i)=>[hash(i+31),hash(i+423),hash(i+824),hash(i+1226)])
 const sites=Array.from({length:mobile?195:390},(_,i)=>[hash(i+310)*6-3,hash(i+2741)*5.6-2.4,hash(i+814)])
 function update(t,elapsed,gain,events,visit){
  if(!visit){lips.begin();under.begin();spray.begin()}
  const {surface,liquid}=flow
  for(const [f,x,z,angle,width,strength] of folds){
   const age=(t-f/12+18)%18
   if(age>(visit?1.21:2.45))continue
   const seed=f*7.11+5*x+3*z
   const dx=sin(angle),dz=cos(angle)
   const extra=max(0,elapsed-18)
   const pulse=.97+.19*sin((t-age)*PI/3+seed+.69*extra)+.14*sin((t-age)*PI/9+seed*11+.51*extra)
   const power=min(.255,width*.242,(.031+.098*strength)*gain*pulse)
   if(!visit&&age<.88)lips.emit(x,z,dx,dz,width,power,age,seed,surface)
   const travel=.18+power*.81
   const tx=x+dx*travel,tz=z+dz*travel
   const after=age-.42
   if(!visit&&after>0)flow.deposit(tx,tz,dx,dz,width,after,power)
   const n=Math.ceil((mobile?53:103)*(.47+strength))
   for(let i=0;i<n;i++){
    const [a,b,c,d]=seeds[(f+i)%401]
    const side=(a-.5)*width
    const offset=after+.21-.31*b-.07*sin(a*8+seed)
    if(offset<0)continue
    const px=tx+dz*side+dx*(d-.5)*.13,pz=tz-dx*side+dz*(d-.5)*.13
    const v=(.47+1.27*c)*sqrt(10*power)
    const h=offset*(v-4.905*offset)
    if(h>0){
     const vx=dx*.53+dz*(a-.5),vz=dz*.53-dx*(a-.5),r=.0021+.006*d*d
     if(visit)visit(px+offset*vx,flow.contact(t,px,pz,events)*gain+h,pz+offset*vz,vx,v-9.81*offset,vz,r,offset)
     else spray.add(px+offset*vx,surface(px,pz)+h,pz+offset*vz,r,0,min(.88,h*18))
    }
    if(visit)continue
    const life=offset/(.64+1.21*c)
    if(life>1)continue
    const swirl=sin(6*offset+seed+a*4)*power*.36
    const dist=power*(.61+1.52*b)*sin(life*2.93)
    const bx=px+dx*dist+dz*swirl,bz=pz+dz*dist-dx*swirl
    const depth=.026+power*(.84+1.78*d)*sin(PI*sqrt(life))
    under.add(bx,surface(bx,bz)-depth,bz,.0028+.008*c*c,0,.82*sin(PI*life))
   }
  }
  if(visit)return
  // Fine, independent streamlines persist in the lee between large waves.
  for(let i=0;i<sites.length;i++){
   const [x,z,seed]=sites[i]
   const index=4*(Math.floor(32+6.4*x)+64*Math.floor(32+6.4*z))
   const vx=(liquid[index]-128)/36,vz=(liquid[index+1]-128)/36
   const silt=clamp(liquid[index+3]/45),air=clamp(liquid[index+2]/66)
   const lift=fract(elapsed*(6+Math.floor(4*seed))/18+seed*91+max(0,elapsed-18)*seed*.052)
   for(let j=0;j<4;j++){
    const [a,b,c,d]=seeds[(i+j*61)%401]
    const q=fract(lift+.247*j)
    const drift=sin(q*PI)
    const px=x+vx*drift*.59+.06*sin(q*5+seed*28)+.064*a
    const pz=z+vz*drift*.59+.041*cos(q*5+seed*28)+.08*b
    under.add(px,-.786+drift*(.024+.21*c*silt),pz,.0017+.003*d,1,drift*(.18+.68*silt))
    if(air>.04||seed>.84){
     const bx=x+.11*vx+q*.19+.027*sin(seed*30+q*9)+a*.016
     const bz=z+.23*vz+.079*cos(seed*17+q*4)+b*.018
     under.add(bx,surface(bx,bz)-(.055+.36*d)*(1-q)-.018,bz,.002+.005*c,0,drift*(.19+.67*air))
    }
   }
  }
  for(const {age,x,z,r,seed} of events){
   if(age<.14||age>2.7)continue
   for(const [a,b,c,d] of seeds){
    const life=(age-.14-b*.27)/2.1
    if(life<=0||life>=1)continue
    const dist=(.08+life*r*4)*sqrt(d)
    const theta=2*PI*a+seed+.75*life
    under.add(x+dist*cos(theta),-.792+sin(PI*sqrt(life))*c*.32,z+dist*sin(theta),.002+.003*b,1,.74*sin(PI*life))
   }
  }
  lips.end();under.end();spray.end()
 }
 return {update,under:under.points,size(h){under.size(h);spray.size(h)}}
}
