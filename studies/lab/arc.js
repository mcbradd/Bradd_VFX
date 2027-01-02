import {dischargeAt,terminal,stations,lightOffsets,windingFinish} from '../principles/arc.mjs?v=202298456995141'
import {T,V,pi,scene,fx,put,mesh,mat,cyl,ring,rod} from './common.js'
import {nickel,brass,bead} from './workshop.js?v=27010101'

// A screen-facing capsule per segment keeps the fine filaments legible in orbit.
// Overlap the soft edges at each joint and draw the white core in the same pass.
function discharge(){
 const geometry=new T.BufferGeometry()
 // 32 leader segments, four 12-segment forks and seven 32-segment bridges.
 const capacity=304
 const data=new T.InterleavedBuffer(new Float32Array(capacity*4*10),10)
 data.setUsage(T.DynamicDrawUsage)
 const corners=[0,0,1,0,1,1,0,1]
 const indices=new Uint16Array(capacity*6)
 for(let i=0;i<capacity;i++){
  const base=i*4
  indices.set([base,base+1,base+2,base,base+2,base+3],i*6)
 }
 geometry.setIndex(new T.BufferAttribute(indices,1))
 geometry.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
 geometry.setAttribute('span',new T.InterleavedBufferAttribute(data,3,3))
 geometry.setAttribute('style',new T.InterleavedBufferAttribute(data,4,6))
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{tint:{value:new T.Color()}},
  vertexShader:`
   attribute vec3 span;
   attribute vec4 style;
   varying vec4 shape;
   varying float power;
   void main(){
    vec3 p=(modelViewMatrix*vec4(position,1.)).xyz;
    vec2 delta=(mat3(modelViewMatrix)*span).xy;
    float len=length(delta);
    vec2 axis=delta/max(len,.00001);
    float radius=style.z;
    vec2 offset=(style.xy*2.-1.)*radius;
    p.xy+=axis*offset.x+vec2(-axis.y,axis.x)*offset.y;
    shape=vec4(offset.x+len*style.x,offset.y,len,radius);
    power=style.w;
    gl_Position=projectionMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   uniform vec3 tint;
   varying vec4 shape;
   varying float power;
   void main(){
    float d=length(vec2(shape.x-clamp(shape.x,0.,shape.z),shape.y))/shape.w;
    float core=1.-smoothstep(.025,.045+fwidth(d),d);
    float glow=exp(-8.*d)+.13*exp(-3.*d);
    gl_FragColor=vec4((vec3(1.)*core+tint*glow)*power,1.);
   }`
 })
 const o=mesh(geometry,material,0,0,0,fx)
 o.frustumCulled=o.castShadow=false
 let count=0
 return {
  start(color){count=0;material.uniforms.tint.value.setHex(color)},
  segment(a,b,radius,power){
   const span=V().subVectors(b,a)
   for(let i=0;i<4;i++){
    const offset=count++*10
    const point=corners[i*2]?b:a
    point.toArray(data.array,offset)
    span.toArray(data.array,offset+3)
    data.array[offset+6]=corners[i*2]
    data.array[offset+7]=corners[i*2+1]
    data.array[offset+8]=radius
    data.array[offset+9]=power
   }
  },
  finish(){
   geometry.setDrawRange(0,count/4*6)
   data.clearUpdateRanges()
   data.addUpdateRange(0,count*data.stride)
   data.needsUpdate=true
  }
 }
}

function channel(seed,extra){
 const random=()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 const signed=()=>random()*2-1
 function trace(a,b,levels,bend){
  const points=[a]
  function split(left,right,n,size){
   if(!n){points.push(right);return}
   const mid=left.clone().lerp(right,.5)
   mid.y+=signed()*size
   mid.z+=signed()*size
   split(left,mid,n-1,size*.56)
   split(mid,right,n-1,size*.56)
  }
  split(a,b,levels,bend)
  return points
 }
 const left=V(-terminal.tip,terminal.height,0),right=V(terminal.tip,terminal.height,0)
 const main=trace(left,right,5,.25)
 const paths=[{points:main,width:.16,power:1}]
 function fork(origin,sign,scale){
  const tip=origin.clone().add(V((.16+random()*.21)*Math.sign(-origin.x||1),sign*scale,scale*signed()))
  const points=trace(origin,tip,3,scale*.3)
  paths.push({points,width:.075,power:.58,fade:true})
  const twig=points[3]
  const end=twig.clone().add(V(signed()*.16,sign*.12,signed()*.12))
  paths.push({points:trace(twig,end,2,.052),width:.049,power:.37,fade:true,delay:3/8})
 }
 for(let i=0;i<4;i++)fork(main[4+i*7+Math.floor(random()*4)],i%2?1:-1,.15+.18*random())
 for(let i=0;i<2+extra;i++){
  const side=i%2?1:-1
  const mid=V(signed()*.27,2.05+side*(.23+.14*random()),signed()*.34)
  const points=trace(left,mid,4,.14).concat(trace(mid,right,4,.14).slice(1))
  paths.push({points,width:i<2?.084:.053,power:i<2?.54:.31})
 }
 return paths
}

export function arc(){
 scene.environmentIntensity=.31
 scene.traverse(o=>{if(o.isLight)o.intensity*=.18})
 const ceramic=new T.MeshPhysicalMaterial({color:0x285167,roughness:.48,clearcoat:.92,clearcoatRoughness:.155})
 const copper=mat(0xfaa684,1,.235),foot=mat(0x161922,0,.58)
 const winding=Array.from({length:7},(_,turn)=>{
  const finish=copper.clone()
  finish.color.multiply(new T.Color(...windingFinish(turn)))
  return finish
 })
 for(const side of [-1,1]){
  const x=side*1.43
  cyl(.54,.21,foot,x,.11,0)
  cyl(.225,1.8,brass,x,1,0)
  for(let j=0;j<13;j++)cyl(.41-j*.008,.072,ceramic,x,.3+j*.106,0)
  for(let j=0;j<7;j++)ring(.31,.028,winding[j],x,1.66+j*.058,0).rotation.x=pi/2
  bead(.31,nickel,x,2.05,0)
  rod(V(x,2.05,0),V(side*terminal.center,terminal.height,0),.078,copper)
  bead(terminal.radius,nickel,side*terminal.center,terminal.height,0)
 }
 const lights=[-.63,0,.63].map(x=>put(new T.PointLight(0x6042ff,9,4),x,2,.13,fx))
 const arc=discharge()
 // SpriteMaterial reads the green channel of its alpha map.
 const pixels=new Uint8Array(64*64*4)
 for(let i=0;i<64*64;i++){
  const radius=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32
  pixels[i*4+1]=255*Math.max(0,Math.exp(-5*radius)-.007)
 }
 const glow=new T.DataTexture(pixels,64,64)
 glow.magFilter=glow.minFilter=T.LinearFilter
 glow.needsUpdate=true
 const contacts=[-1,1].map(side=>{
  const material=new T.SpriteMaterial({alphaMap:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  return put(new T.Sprite(material),side*(terminal.center-terminal.radius),terminal.height,0,fx)
 })
 let frame=-1,paths
 return {target:V(0,1.54,0),distance:4.7,angle:-.29,elev:.12,update(t,g,k){
  const {step,phase,power,lights:energy,contacts:halos,pulse}=dischargeAt(t,g,k)
  const id=step*4+k
  if(frame!==id){
   paths=channel(step+21,k===2?5:0)
   frame=id
  }
  const color=k===3?0xff5011:0x8153ff
  const leader=paths[0].points
  lights.forEach((light,i)=>{
   const point=leader[Math.round(stations[i]*(leader.length-1))]
   light.position.copy(point)
   light.position.z+=lightOffsets[i]
   light.color.setHex(color)
   light.intensity=energy[i]
  })
  contacts.forEach((contact,i)=>{
   contact.material.color.setHex(color)
   contact.material.opacity=halos[i]
   contact.scale.setScalar(.68*Math.sqrt(halos[i]))
  })
  arc.start(color)
  for(const {points,width,power:brightness,fade,delay=0} of paths){
   const length=points.length-1
   const growth=fade?Math.min(1,phase*4+.45-delay):1
   for(let i=0;i<length*growth;i++){
    const taper=fade?1-i/length:1
    const wave=1+.55*pulse(i/length)
    const end=points[i+1]
    const tip=i+1>length*growth?points[i].clone().lerp(end,length*growth-i):end
    arc.segment(points[i],tip,width*Math.sqrt(g*taper),power*brightness*taper*wave)
   }
  }
  arc.finish()
 },render(renderer,camera,mode){
  for(const contact of contacts)contact.visible=mode===0||mode===3
  renderer.render(scene,camera)
 }}
}
