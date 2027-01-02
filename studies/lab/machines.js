import {T,scene,put,mesh,key,environment,prepareSurface} from './common.js'

// Roll the floor up behind the subject on every azimuth. The HDR remains
// available for reflections even at grazing angles across the sweep.
function sweep(material,tint){
 const profile=[new T.Vector2(.001,0),new T.Vector2(6,0)]
 for(let i=1;i<=20;i++){
  const a=i*Math.PI/40
  profile.push(new T.Vector2(6+6*Math.sin(a),6*(1-Math.cos(a))))
 }
 profile.push(new T.Vector2(12,32))
 const g=new T.LatheGeometry(profile,96)
 const pos=g.attributes.position,uv=g.attributes.uv
 for(let i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/4,pos.getZ(i)/4)
 material.side=T.BackSide
 material.normalScale.set(.38,.38)
 material.onBeforeCompile=s=>{
  s.uniforms.horizon={value:new T.Color(tint)}
  s.vertexShader='varying vec3 stagePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    stagePoint=position;`)
  s.fragmentShader='varying vec3 stagePoint; uniform vec3 horizon;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    float d=length(stagePoint.xz);
    float roll=smoothstep(2.,11.,d);
    float halo=exp(-.052*pow(abs(stagePoint.y-2.),2.));
    outgoingLight=mix(outgoingLight,horizon*(.19+halo),roll);
    #include <opaque_fragment>`)
 }
 const backdrop=mesh(g,material,0,0,0)
 backdrop.castShadow=false
 return backdrop
}
function studio(id){
 // Direction, fill and lamp power are chosen for the subject's silhouette.
 // The light count and the single shadow map stay fixed across studios.
 const [accent,tint,fill,power,direction,rim]={
  silk:[0xff9873,0x31232b,.78,2.85,[4,5,1.6],12],clock:[0xff8834,0x29232a,1.08,3.15,[5,6,2],16],
  arc:[0x755dff,0x171c32,.31,4.2,[4,5,2],15],engine:[0x83caff,0x203041,1.12,3.7,[5,6,1],25]
 }[id]
 const env=id==='clock'?'burnt_warehouse':'industrial_workshop_foundry'
 // Build with the final map objects. Decode can run during procedural assembly.
 const floor=prepareSurface('damaged_concrete_floor',1,0x696a70)
 const maps=Promise.all([environment(env,fill,.11,id==='engine'?1.05:.3),floor.ready])
 const backdrop=sweep(floor.material,tint)
 key(0xffefdb,power,direction,4.7).shadow.radius=2.6
 put(new T.PointLight(accent,rim,9),-2,2,-1,scene)
 return maps.then(()=>{
  scene.background=new T.Color(tint)
  // Breakdown dims the environment in its factory. The HDR may finish last.
  if(id==='arc')scene.environmentIntensity=fill
  return backdrop
 })
}
export async function build(id){
 const factory={
  meadow:()=>import('./meadow.js?v=2998287597895').then(m=>m.meadow),
  clock:()=>import('./clock.js?v=101948392906474').then(m=>m.escapement),
  silk:()=>import('./silk.js?v=248568363128716').then(m=>m.silk),
  engine:()=>import('./engine.js?v=246261722063513').then(m=>m.engine),
  arc:()=>import('./arc.js?v=87738474935438').then(m=>m.arc)
 }
 const studioReady=id==='meadow'?null:studio(id)
 const [demo,backdrop]=await Promise.all([factory[id]().then(create=>create()),studioReady])
 if(backdrop)demo.backdrop=backdrop
 return demo
}
