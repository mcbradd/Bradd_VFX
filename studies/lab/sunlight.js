import {T,shader} from './common.js'

// Flux on a horizontal receiver. Rasterization sums overlapping patches,
// including folds where two different wave facets illuminate the same point.
export function sunlight(mobile,field,uniforms){
 const resolution=mobile?288:576,segments=mobile?128:240
 const target=new T.WebGLRenderTarget(resolution,resolution,{depthBuffer:false})
 const stage=new T.Scene(),camera=new T.Camera()
 const lens=shader(field+`
 uniform vec3 lightDir;
 uniform sampler2D coast;
 varying vec2 start,end;
 varying float through;
 void main(){
  vec2 p=position.xy;
  float h=field(p).x;
  vec2 e=vec2(.045,0.);
  vec2 tilt=vec2(field(p-e).x-field(p+e).x,field(p-e.yx).x-field(p+e.yx).x)/.09;
  float t=clock*.34906585;
  // Short refracting fronts follow the same bends as the surface.
  vec2 q=bent(p);
  tilt+=gain*(vec2(.019,.023)*sin(dot(q,vec2(17.2,20.7))-27.*t)
             +vec2(-.017,.016)*sin(dot(q,vec2(-23.5,22.1))-31.*t+2.7)
             +vec2(.007,.021)*sin(dot(q,vec2(11.6,34.2))-33.*t+1.3)
             +vec2(.023,-.006)*sin(dot(q,vec2(30.7,-8.4))-29.*t+4.6)
             +vec2(-.018,-.012)*sin(dot(q,vec2(-20.6,-13.7))-26.*t+3.9));
  vec3 ray=refract(-lightDir,normalize(vec3(tilt.x,1.,tilt.y)),.7502);
  start=p;
  end=p+ray.xz*max(0.,h+.72)/max(.28,-ray.y);
  vec3 terrain=texture2D(coast,p*.1+.5).rgb;
  through=smoothstep(terrain.b*2.-1.-.04,terrain.b*2.-1.+.04,h);
  through*=1.-.78*min(1.,field(p).y);
  gl_Position=vec4(end*.2,0.,1.);
 }`,`
 varying vec2 start,end;
 varying float through;
 float area(vec2 p){
  vec2 x=dFdx(p),y=dFdy(p);
  return abs(x.x*y.y-y.x*x.y);
 }
 void main(){
  float flux=area(start)/max(.000001,area(end));
  gl_FragColor=vec4(vec3(min(.96,.22*flux)*through),1.);
 }`,{}, {side:T.DoubleSide,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending})
 lens.forceSinglePass=true
 lens.uniforms=uniforms
 const surface=new T.Mesh(new T.PlaneGeometry(10,10,segments,segments),lens)
 surface.frustumCulled=false;stage.add(surface)
 return {map:target.texture,
 // Three caches the uniform dictionary during compile. Keep that identity
 // and share the live water uniform entries when the assets are ready.
 bind(uniforms){Object.assign(lens.uniforms,uniforms)},
 dispose(){
  surface.geometry.dispose()
  lens.dispose()
  target.dispose()
 },
 submit(renderer){
  const previous=renderer.getRenderTarget()
  try{
   renderer.setRenderTarget(target)
   renderer.compile(stage,camera)
  }finally{renderer.setRenderTarget(previous)}
 },
 async warm(renderer){
  renderer.setRenderTarget(target)
  await renderer.compileAsync(stage,camera)
  renderer.setRenderTarget(null)
 },
 draw(renderer){
  const old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  renderer.setClearColor(0,0);renderer.setRenderTarget(target)
  renderer.render(stage,camera);renderer.setClearColor(old,alpha)
 }}
}
