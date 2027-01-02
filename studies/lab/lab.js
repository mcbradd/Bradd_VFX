import {scenePoint,trackRange} from '../../scene-ui.js?v=1'
import {streamPreview} from './preview.js?v=3'
import {warmDriver} from '../driver.js?v=1'
import {entries} from './studies.js?v=studio1'
const get=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const row=entries.find(e=>e[0]!=='pilot'&&e[0]===params.get('study'))||entries[1]
const [id,title,type,options,lead,action,notes,sources]=row
const mediaVersion=key=>key==='water'?'?v=swell2':key==='pilot'?'?v=foam1':'?v=surface1'
const index=entries.indexOf(row)
document.title=title+' · Effect studies · Bradd McBrearty'
document.querySelector('h2').textContent=get('title').textContent=title
get('type').textContent=type
get('number').textContent='STUDY '+String(index+1).padStart(2,'0')
get('lede').textContent=lead;get('try').textContent=action;get('guide').textContent=notes
get('sources').innerHTML=sources.map(n=>'<a href="guide.html#post-'+String(n).padStart(2,'0')+'">Source '+n+'</a>').join(' &nbsp; ')
get('list').innerHTML=entries.map(([key,name,sub])=>{
  const label='<img loading="lazy" fetchpriority="low" alt="" src="'+key+'.webp'+mediaVersion(key)+'"><div>'+name+'<span>'+sub+'</span></div>'
  if(id===key)return '<div class="project" aria-current="page">'+label+'</div>'
  return '<a class="project" href="'+(key==='pilot'?'../field/':'?study='+key)+'">'+label+'</a>'
}).join('')
const canvas=document.querySelector('canvas')
let active=!matchMedia('(prefers-reduced-motion: reduce)').matches,dirty=true
let wake=()=>{}
function invalidate(){
 dirty=true
 wake()
}
const boiler=id==='smoke'
const walker=id==='walker'
const terrain={relief:.45,rocks:.68,roughness:.5,craters:.62,elevation:1,frequency:1,mass:840,grip:.65,bias:0,seed:42}
if(walker){
 document.body.classList.add('surveyor')
 get('power').firstChild.data='Aperture'
 const controls=document.createElement('div')
 controls.className='landscape'
 for(const [key,name,min,max,step,unit] of [
   ['rocks','Rocks',0,100,1,'%'],['craters','Craters',0,100,1,'%'],
   ['elevation','Elevation',0,180,5,'×'],['frequency','Frequency',35,200,5,'×'],
   ['relief','Relief',0,100,1,'%'],['roughness','Roughness',0,100,1,'%'],
   ['mass','Mass',420,1680,20,' kg'],['grip','Grip',0,120,1,' μ'],
   ['bias','CoM shift',-50,50,1,' cm']
 ]){
  const label=document.createElement('label'),slider=document.createElement('input')
  const value=document.createElement('span')
  const scale=key==='mass'?1:100
  Object.assign(slider,{type:'range',id:key,min,max,step,value:terrain[key]*scale})
  slider.setAttribute('aria-label',name)
  slider.oninput=()=>{
   terrain[key]=slider.value/scale
   value.textContent=(unit==='×'||key==='grip'?terrain[key].toFixed(2):slider.value)+unit
   slider.setAttribute('aria-valuetext',value.textContent)
   invalidate()
  }
  trackRange(slider)
  slider.oninput()
  label.append(name,value,slider);controls.append(label)
 }
 const seed=document.createElement('button')
 seed.textContent='New terrain'
 seed.onclick=()=>{terrain.seed=crypto.getRandomValues(new Uint32Array(1))[0]%1000000;invalidate()}
 const loads=document.createElement('span')
 loads.id='loads'
 const route=document.createElement('button')
 route.id='route'
 route.textContent='Route view'
 route.setAttribute('aria-pressed','false')
 controls.append(loads,route,seed)
 get('passes').before(controls)
}
const capture=boiler&&params.has('capture')
if(boiler){
 document.body.classList.add('pressure')
 if(capture){
  document.body.classList.add('capture')
  get('time').step='any'
 }
}
const duration=boiler?361/24:18
const start=boiler?0:2.4
get('time').max=Math.floor(duration*100)
const preview=get('preview')
preview.poster=id+'-stage.webp'+mediaVersion(id)
preview.muted=true
let launched=false
let laps=0,variant=0,pass=0,time=boiler?(active?0:6.5):2.4,gain=1
// Discover the selected scene and renderer while the soundtrack loads.
const warming=id==='water'?warmDriver():null
const load=walker?import('./surveyor.js?v=148588766315396'):boiler?import('./boiler.js?v=59220193685491'):id==='water'?import('./water.js?v=17531715315406'):id==='fire'?import('./plume.js?v=59006246047597'):import('./machines.js?v=22540508218368')
const startup=Promise.all([import('./common.js'),load]).then(value=>({value}),error=>({error}))
// Request data while the driver starts. Observe failures immediately even
// if WebGL fails and the preview remains the only playable version.
const preparation=(id==='water'&&warming)||boiler
 ?load.then(module=>module.prepare()).then(assets=>({assets}),error=>({error}))
 :null
const track=boiler&&!capture?(await import('./boiler-player.js?v=137162602637559')).soundtrack(
 preview,()=>time,()=>active,()=>launched):null
const readout=document.querySelector('.counter')
function showTime(){
 get('time').value=Math.round(time*100)
 readout.textContent=time.toFixed(2)+' s'
 get('time').setAttribute('aria-valuetext',time.toFixed(2)+' seconds')
}
let pendingSeek=null
// A short teaser may not contain the selected frame. Preserve the 3D
// seek rather than replacing it with a clip-end clamp or loop restart.
function previewTime(){
 if(pendingSeek!==null&&!(pendingSeek<preview.duration))return time
 return (start+preview.currentTime)%duration
}
preview.ontimeupdate=()=>{
 if(!launched&&active&&preview.currentTime){
  time=previewTime()
  showTime()
 }
}
function previewPlayback(){
 if(track)return track.play()
 if(launched)return
 if(active){
   if(!preview.hasAttribute('src')){
    const small=id==='water'&&matchMedia('(max-width: 640px)').matches
    const master=(small?'water-small':id)+'.mp4'+mediaVersion(id)
    if(id==='water'&&!small&&pendingSeek===null)streamPreview(preview,master,'../../assets/water-510a7d3a',18,'1f',25,18,previewPlayback)
    else preview.src=master
   }
   if(pendingSeek!==null&&!preview.readyState)preview.currentTime=pendingSeek
   // A blocked or missing preview leaves the poster visible. Only the
   // transport, scrubber and breakdown may change the scene's play intent.
   preview.play().catch(()=>{})
 }else preview.pause()
}
showTime()
function buttons(group,names,change){
 const el=get(group)
 for(const [i,name] of names.entries()){
  const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',String(i===0))
  b.onclick=()=>{change(i);invalidate();for(const child of el.children)child.setAttribute('aria-pressed',String(child===b))}
  el.append(b)
 }
}
buttons('variants',options,i=>{
 variant=i
 if(boiler&&active&&i===3&&time<13.3){
  time=13.35
  showTime()
  track?.seek(time)
 }
})
const passes=['Final','Clay','Mesh','Effects','Split']
if(walker){
 passes.push('Rig')
 terrain.key=document.createElement('div')
 terrain.key.id='rigKey'
 terrain.key.hidden=true
 terrain.key.innerHTML='<b>Two-bone IK</b><span style="color:#80deff">Bones</span><span style="color:#ff97df">Knee poles</span><span style="color:#c6a2ff">Piston pins</span><span style="color:#ffd269">IK handles &amp; landing targets</span><span style="color:#7bffd0">Loaded feet</span><span style="color:#ff8274">Slip</span><small>Gold dashes trace each IK chain from hip to ankle and connect each swinging foot to its target. Dots sample the tread. White bars show foot load. The white ball marks the center of mass.</small>'
 get('desk').prepend(terrain.key)
}
buttons('passes',passes,i=>{
 if(walker)terrain.key.hidden=i!==5
 pass=i
 get('wipe').hidden=i!==4
 get('screen').classList.toggle('split',i===4)
})
if(walker&&params.get('view')==='rig')get('passes').lastElementChild.click()
get('wipe').oninput=()=>{invalidate();get('screen').style.setProperty('--wipe',get('wipe').value+'%')}
function play(state){
 active=state;wake();get('play').classList.toggle('paused',!active);get('play').setAttribute('aria-label',active?'Pause':'Play')
}
play(active)
document.addEventListener('breakdownopen',({detail})=>{
 const resume=active
 play(false)
 previewPlayback()
 Object.assign(detail,{key:id,title,resume:()=>{
  play(resume)
  previewPlayback()
  invalidate()
 }})
})
get('play').onclick=()=>{
 // Sample the stopped clock. Pause can advance the decoder across a
 // centisecond boundary between reading currentTime and updating the UI.
 const follow=active&&(!launched||track&&!preview.muted)&&preview.readyState>=2
 play(!active);previewPlayback()
 if(follow){time=previewTime();invalidate()}
 showTime()
}
previewPlayback()
get('time').oninput=e=>{
 play(false);if(id==='clock')laps=0
 time=e.target.value/100;invalidate();showTime()
 if(track){
  track.play();track.seek(time);showTime()
 }else if(!launched){
  preview.pause()
  preview.nativePreview?.()
  const offset=(time-start+duration)%duration
  pendingSeek=offset
  if(preview.hasAttribute('src'))preview.currentTime=offset
 }
}
function apertureLabel(){
 if(walker)get('gain').setAttribute('aria-valuetext','f/'+(4*Math.pow(2,(1-gain)*3)).toFixed(1))
}
apertureLabel()
get('gain').oninput=e=>{gain=e.target.value/100;invalidate();apertureLabel()}
const statusLabel=get('status')
const progress=statusLabel.querySelector('progress')
async function run(){
 const {value,error}=await startup
 const worker=await warming
 if(error){
  worker?.terminate()
  throw error
 }
 // Give a pending preview a chance to reach the compositor before creating
 // the GL context. Never wait for a blocked or slow stream indefinitely.
 if(active&&!preview.paused&&preview.readyState<2){
  await new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);preview.removeEventListener('playing',done);resolve()}
   const timer=setTimeout(done,150)
   preview.addEventListener('playing',done)
  })
 }
 const [{T,V,scene,world,fx,mat},module]=value
 progress.value=1
 let renderer
 try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}
 finally{worker?.terminate()}
 if(boiler)renderer.userData={capture}
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 const camera=new T.PerspectiveCamera(43,1,.05,120)
 progress.value=2
 const early=id==='water'?module.prewarm(renderer):null
 let demo
 try{
  const prepared=preparation&&await preparation
  if(prepared&&'error' in prepared)throw prepared.error
  demo=await module.build(walker?terrain:id==='fire'?true:boiler||id==='water'?renderer:id,prepared?.assets,early)
 }finally{early?.dispose()}
 progress.value=3
 let yaw,pitch,zoom
 function reset(){yaw=demo.angle;pitch=demo.elev;zoom=1;invalidate()}
 reset()
 if(walker){
  const inspect=document.createElement('button')
  inspect.id='hydraulics'
  inspect.textContent='Inspect pistons'
  inspect.setAttribute('aria-pressed','false')
  terrain.readout=document.createElement('span')
  terrain.readout.id='pinDistance'
  terrain.readout.hidden=true
  get('type').after(inspect,terrain.readout)
  const route=get('route')
  function selectDrive(enabled){
   terrain.overhead=false
   route.setAttribute('aria-pressed','false')
   reset()
   terrain.inspect=enabled
   inspect.setAttribute('aria-pressed',String(enabled))
   terrain.readout.hidden=!enabled
   inspect.textContent=enabled?'Full view':'Inspect pistons'
   if(enabled){yaw=.33;pitch=.12}
  }
  route.onclick=()=>{
   const overhead=!terrain.overhead
   selectDrive(false)
   terrain.overhead=overhead
   route.setAttribute('aria-pressed',String(overhead))
   if(overhead){yaw=Math.PI;pitch=.8;zoom=1.52}
  }
  if(params.get('view')==='route')route.click()
  inspect.onclick=()=>selectDrive(!terrain.inspect)
  get('reset').onclick=()=>selectDrive(false)
  if(params.get('view')==='pistons')selectDrive(true)
 }else get('reset').onclick=reset
 const clamp=T.MathUtils.clamp
 const fingers=new Map()
 function orbit(dx,dy){
  yaw-=dx*.006;pitch=clamp(pitch+dy*.005,boiler?-.95:.035,1.34);invalidate()
 }
 function scale(f){zoom=clamp(zoom*f,.64,1.7);invalidate()}
 function pointer(e){
  const {x,y}=scenePoint(e)
  return new T.Vector2(x,y)
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,pointer(e))}
 canvas.onpointermove=e=>{
 const p=fingers.get(e.pointerId);if(!p)return
 const q=pointer(e)
 if(fingers.size===1)orbit(q.x-p.x,q.y-p.y)
 else{const other=[...fingers.values()].find(a=>a!==p);scale(p.distanceTo(other)/Math.max(1,q.distanceTo(other)))}
 p.copy(q)
 }
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>fingers.delete(e.pointerId)
 canvas.onwheel=e=>{if(e.ctrlKey||document.activeElement===canvas){e.preventDefault();scale(Math.exp(e.deltaY*.001))}}
 canvas.onkeydown=e=>{
 if(e.key==='Home'){
  const button=get('reset')
  if(button.disabled||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.isComposing)return
  e.preventDefault()
  if(!e.repeat)button.click()
  return
 }
 const delta={ArrowUp:[0,12],ArrowDown:[0,-12],ArrowLeft:[12,0],ArrowRight:[-12,0]}[e.key]
 if(delta){e.preventDefault();orbit(...delta)}
 if(e.key==='+'||e.key==='-')scale(e.key==='+'?.9:1.1)
 }
 const clay=mat(0xada9a5,0,.83),wire=new T.MeshBasicMaterial({wireframe:true,color:0x9de3ee})
 const bg=scene.background,black=new T.Color(0x0c0d0e)
 let scaleFactor=1,late=0,stable=0
 const freeCamera=()=>!capture&&(yaw!==demo.angle||pitch!==demo.elev||zoom!==1)
 function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 const inspecting=freeCamera()
 const normalLimit=boiler?1240000:id==='fire'?780000:id==='water'&&matchMedia('(pointer: coarse)').matches?720000:1350000
 if(inspecting&&active)scaleFactor=Math.max(.72,scaleFactor)
 const limit=inspecting?(matchMedia('(pointer: coarse)').matches?1440000:4200000):normalLimit
 // The narrow rims at the crown flicker when undersampled. In the
 // directed shot, request the same detail as the desktop frame. Keep
 // the frame-time controller, pixel budget and free camera independent.
 const ratio=boiler?Math.max(devicePixelRatio,1.25):devicePixelRatio
 const detail=boiler&&!inspecting?Math.min(3.5,Math.max(1172/w,666/h)):0
 const requested=Math.max(Math.min(ratio,1.7),detail)
 renderer.setDrawingBufferSize(w,h,capture?1:(inspecting&&!active?1:scaleFactor)*Math.min(requested,Math.sqrt(limit/(w*h))))
 camera.aspect=boiler&&!canvas.closest('.expanded')?118/67:w/h;camera.fov=clamp(43/Math.pow(camera.aspect/1.32,.46),39,67);camera.updateProjectionMatrix()
 invalidate()
 }
 new ResizeObserver(resize).observe(canvas)
 function render(mode){
 scene.overrideMaterial=mode===1?clay:mode===2?wire:null
 if(demo.sky)demo.sky.visible=mode===0
 scene.background=mode===0?(demo.sky?null:bg):black
 world.visible=mode!==3
 if(id==='fire'||id==='smoke')fx.visible=mode!==1&&mode!==2
 if(demo.backdrop)demo.backdrop.visible=mode===0
 if(demo.render)demo.render(renderer,camera,mode)
 else renderer.render(scene,camera)
 if(demo.sky)demo.sky.visible=true
 scene.overrideMaterial=null;scene.background=demo.sky?null:bg;world.visible=fx.visible=true
 }
 let last=performance.now(),wasInspecting=false,wasActive=active
 let pending=false
 wake=()=>{
  if(!launched||pending||document.hidden)return
  pending=true
  requestAnimationFrame(frame)
 }
 document.addEventListener('visibilitychange',()=>{
  last=null
  if(!document.hidden)wake()
 })
 canvas.addEventListener('webglcontextrestored',invalidate)
 // Keep the preview visible if the driver resets during Surveyor or Tide Pools startup.
 const lost=()=>(walker||id==='water')&&renderer.getContext().isContextLost()
 async function recover(){
  while(lost()){
   await new Promise(resolve=>canvas.addEventListener('webglcontextrestored',resolve,{once:true}))
   last=performance.now()
   dirty=true
   // Restoration may already have queued the next playback frame.
   if(pending)await new Promise(requestAnimationFrame)
   else frame(last)
  }
 }
 function frame(now){
 const dt=last===null||!wasActive?0:Math.min(.075,(now-last)/1000)
 last=now
 const inspecting=freeCamera()
 if(inspecting!==wasInspecting||inspecting&&active!==wasActive){late=stable=0;resize()}
 wasInspecting=inspecting;wasActive=active
 if(active && !document.hidden){
  late=dt>.039?late+1:Math.max(0,late-1)
  stable=dt<.021?stable+1:0
  // Allow small GPUs to fall back to roughly the old minimum density.
  const floor=inspecting ? .72 : boiler&&canvas.clientWidth<600 ? .4 : .56
  if(late>9&&scaleFactor>floor){scaleFactor=Math.max(floor,scaleFactor*.81);late=0;resize()}
  if(stable>200&&scaleFactor<1){scaleFactor=Math.min(1,scaleFactor+.08);stable=0;resize()}
 }
 if(active){
 if((walker||id==='water'||id==='clock')&&time+dt>=duration)laps++
 time=(track?track.read(time+dt):time+dt)%duration
 showTime()
 }
 if(dirty||active){
 if(walker){
  const {peak,sliding}=demo.update(time,gain,variant,time+duration*laps)
  get('loads').textContent='Peak load '+Math.round(peak)+' N · '+(sliding?sliding+' slipping':'Holding')
 }
 const d=zoom*demo.distance
 camera.position.copy(demo.target).add(V(d*Math.sin(yaw)*Math.cos(pitch),d*Math.sin(pitch),d*Math.cos(yaw)*Math.cos(pitch)))
 camera.lookAt(demo.target)
 demo.coastDetail?.(camera,pitch,inspecting&&(pass===0||pass===4),invalidate)
 if(!walker)demo.update(time,gain,variant,time+duration*laps)
 demo.before?.(renderer,camera,yaw,pitch,zoom,pass)
 if(pass===4){
 const w=canvas.clientWidth,h=canvas.clientHeight
 const cut=Math.round(w*get("wipe").value/100)
 renderer.setScissorTest(true);renderer.setScissor(0,0,cut,h);render(1)
 renderer.setScissor(cut,0,w-cut,h);render(0);renderer.setScissorTest(false)
 }else render(pass)
 dirty=false
 }
 pending=false
 if(active||dirty)wake()
 }
 // Warm shaders behind the video, then align the first visible draw with playback.
 canvas.hidden=false
 resize()
 if(id==='water'){
  // A reset invalidates the entire set of program handles, including ones
  // that already linked. Restart only after a real context restoration.
  let generation=0
  const restored=()=>generation++
  canvas.addEventListener('webglcontextrestored',restored)
  try{
   for(;;){
    if(lost())await new Promise(resolve=>canvas.addEventListener('webglcontextrestored',resolve,{once:true}))
    const before=generation
    try{await demo.warm(camera)}
    catch(error){if(!lost()&&generation===before)throw error}
    if(!lost()&&generation===before)break
   }
  }finally{canvas.removeEventListener('webglcontextrestored',restored)}
 }else await demo.warm?.(camera)
 if(lost())await recover()
 last=performance.now()
 frame(last)
 last=await new Promise(requestAnimationFrame)
 if(lost())await recover()
 if(active&&preview.readyState>=2)time=previewTime()
 invalidate()
 launched=true
 frame(last)
 if(lost())await recover()
 progress.value=4
 canvas.classList.add('live')
 get('reset').disabled=false
 statusLabel.textContent='Drag to orbit'
 if(active&&!capture&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  // #screen is isolated. Dissolve the preview above the opaque WebGL
  // layer to keep 4K compositing off the moving canvas. Pointer events
  // still go to the live camera during the handoff.
  canvas.style.zIndex='-1'
  preview.style.pointerEvents='none'
  try{
   const fade=preview.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out'})
   await fade.finished.catch(()=>{})
  }finally{
   canvas.style.zIndex=''
   preview.style.pointerEvents=''
  }
 }
 if(lost()){
  canvas.classList.remove('live')
  await recover()
  canvas.classList.add('live')
 }
 if(track)track.handoff()
 else preview.pause()
 preview.hidden=true
 if(preview.releaseStream||(walker&&preview.hasAttribute('src'))||(id==='water'&&preview.networkState===preview.NETWORK_LOADING)){
  preview.releaseStream?.()
  preview.removeAttribute('src')
  preview.load()
 }
}
run().catch(e=>{
 console.error(e)
 statusLabel.textContent='3D unavailable · Preview only'
 preview.hidden=false
 canvas.hidden=true
 launched=false
 previewPlayback()
})
