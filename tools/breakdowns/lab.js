async config=>{
 const {name,variant=0,gain=1,mode=0,clip}=config
 const {T,V,scene,world,fx}=await import('./common.js')
 const canvas=document.querySelector('canvas')
 const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
 r.shadowMap.enabled=true
 r.shadowMap.type=T.PCFShadowMap
 r.toneMapping=T.ACESFilmicToneMapping
 r.userData={capture:true}
 const camera=new T.PerspectiveCamera(39,16/9,.05,120)
 const settings={relief:.45,rocks:.68,roughness:.5,craters:.62,elevation:1,frequency:1,mass:840,grip:.65,bias:0,seed:42,...config.settings}
 const module=await import('./'+({walker:'surveyor',fire:'plume',smoke:'boiler',water:'water'}[name]||'machines')+'.js')
 const demo=await module.build(name==='walker'?settings:name==='fire'?true:['water','smoke'].includes(name)?r:name,await module.prepare?.())
 const black=new T.Color(0x090b11)
 function isolate(){
   world.visible=false
   scene.background=black
   if(demo.sky)demo.sky.visible=false
 }
 function view(target,d,yaw=0,pitch=0){
   camera.position.copy(target).add(V(d*Math.sin(yaw)*Math.cos(pitch),d*Math.sin(pitch),d*Math.cos(yaw)*Math.cos(pitch)))
   camera.lookAt(target)
   camera.updateMatrixWorld()
 }
 /*PRE*/
 window.takeFrame=async(t,p)=>{
  const {angle,elev,distance}=demo
  if(name==='walker')demo.update(t,gain,variant,t)
  view(demo.target,distance,angle,elev)
  if(name!=='walker')demo.update(t,gain,variant,t)
  if(name==="water")world.visible=true
  demo.before?.(r,camera,angle,elev,1,mode)
  /*FRAME*/
  if(demo.render)demo.render(r,camera,mode)
  else r.render(scene,camera)
  return canvas.toDataURL('image/jpeg',.97)
 }
}
