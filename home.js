const canvas=document.querySelector('#surface'),video=document.querySelector('video')
const play=document.querySelector('#play'),mode=document.querySelector('#mode')
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
play.releasePreview?.()
let blocked=play.dataset.motion==='blocked'
let playing=play.dataset.motion?play.dataset.motion==='on':!reduce.matches
let stage,live=false,failed=false,raf=0,last=0,time=1.5,yaw=0,pitch=0,drag
let previewReleased=false,previewRequest=0,resumeTime=null,resumeStart=null
const quality={}
let played=0,upgrade=false
let attempt=0,scale=1,times=[],dirty=true
video.muted=true
// Preserve continuous motion while the mesh competes for bandwidth.
// Separate thresholds prevent rate changes on every network chunk.
function pacePreview(){
 if(live||!video.buffered.length)return
 const t=video.currentTime
 for(let i=0;i<video.buffered.length;i++){
  if(video.buffered.start(i)>t||video.buffered.end(i)<t)continue
  const end=video.buffered.end(i),ahead=end-t
  const rate=end>=video.duration-.05||ahead>1?1:ahead<.45 ? .5 : video.playbackRate
  if(video.playbackRate!==rate)video.playbackRate=rate
  break
 }
}
video.addEventListener('playing',pacePreview)
video.addEventListener('timeupdate',pacePreview)
function label(){
 play.setAttribute('aria-label',playing?'Pause animation':'Play animation')
 play.querySelector('path').setAttribute('d',playing?'M4 3h4v14H4zm8 0h4v14h-4z':'M5 2l12 8-12 8z')
 mode.textContent=live?(playing?'Live 3D':'Paused · 3D'):failed?(playing?'Film preview':'Preview'):playing?'Loading 3D':'Preview'
}
function sceneTime(){
 if(resumeTime===null)return (1.5+video.currentTime)%15
 return (resumeTime+(resumeStart===null?0:(performance.now()-resumeStart)/1000))%15
}
function sync(){
 if(resumeTime!==null){
  resumeTime=sceneTime()
  resumeStart=playing&&!document.hidden?performance.now():null
 }
 const request=++previewRequest
 cancelAnimationFrame(raf);last=0
 if(playing&&!document.hidden){
  if(live)raf=requestAnimationFrame(frame)
  else {
   if(!video.hasAttribute('src')) video.src='start.mp4?v=4'
   if(video.error)video.load()
   if(resumeTime!==null)video.currentTime=(resumeTime+13.5)%15
   video.play().catch(()=>{
    if(request!==previewRequest||live||document.hidden)return
    if(resumeTime!==null)resumeTime=sceneTime()
    resumeStart=null;blocked=true;playing=false;label()
   })
  }
 }else video.pause()
 label()
}
function draw(){
 if(dirty){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const fit=q=>Math.min(2,devicePixelRatio,Math.sqrt((w<650?680000:1400000)*q/(w*h)),4096/w,4096/h)
  const full=fit(1),ratio=fit(scale)
  quality.width=Math.round(w*full);quality.height=Math.round(h*full)
  canvas.width=Math.max(2,Math.round(w*ratio));canvas.height=Math.max(2,Math.round(h*ratio))
  dirty=false
 }
 stage.draw(time,0,0,0,.65,{quality,upgrade,shot:time,yaw,pitch,amount:.65,steering:.5,split:.5})
}
function fallback(){
 if(live){
  resumeStart=null;resumeTime=time
  if(previewReleased){
   previewReleased=false
   video.preload='auto'
   video.src='start.mp4?v=4'
  }
  if(video.hasAttribute('src')&&!video.error)video.currentTime=(time+13.5)%15
 }
 drag=null;stage=null;times=[]
 attempt++;failed=true;live=false;canvas.classList.remove('active');sync()
}
function frame(now){
 if(!playing||!live||document.hidden)return
 if(last){
  const delta=now-last
  time=(time+Math.min(100,delta)/1000)%15
  // Avoid queuing long driver jobs while a visitor is choosing a project.
  // Combine the startup shaders after one loop, or sooner on slow frames.
  played+=Math.min(100,delta)
  times.push(delta)
  if(times.length===32){
   const median=times.sort((a,b)=>a-b)[16]
   if(played>=15000||median>19||times[28]>29)upgrade=true
   const next=median>29?Math.max(.36,scale*.72):median<19?Math.min(1,scale*1.12):scale
   if(next!==scale){scale=next;dirty=true}
   times=[]
  }
 }
 last=now
 try{draw()}catch{return fallback()}
 raf=requestAnimationFrame(frame)
}
// Give a cold graphics driver a head start without blocking links or video.
// The temporary context lives only until the page obtains its own context.
function warmDriver(){
 if(typeof OffscreenCanvas==='undefined'||typeof Worker==='undefined')return
 try{
  const worker=new Worker(new URL('./warm.js?v=1',import.meta.url))
  return new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);resolve(worker)}
   const timer=setTimeout(done,900)
   worker.onmessage=done
   worker.onerror=e=>{e.preventDefault();done()}
  })
 }catch{}
}
async function boot(){
 const ticket=++attempt
 let warming=ticket===1?warmDriver():null
 try{
  const {createStage,loadScene}=await import('./studies/stage.js?v=48')
  if(ticket!==attempt)return
  // Overlap module discovery with driver startup. Let Redline request
  // the mesh only after the scene and a working WebGL context exist.
  loadScene?.(3).catch(()=>{})
  // Let the decoder submit the first frame before synchronous scene setup.
  // A stalled or unavailable preview should never delay the scene indefinitely.
  if(playing&&!failed&&video.readyState<2&&resumeTime===null){
   await new Promise(resolve=>{
    const done=()=>{clearTimeout(timer);video.removeEventListener('playing',done);resolve()}
    const timer=setTimeout(done,100)
    video.addEventListener('playing',done)
   })
   if(ticket!==attempt)return
  }
  const worker=await warming
  if(ticket!==attempt)return
  const renderer=createStage(canvas)
  worker?.terminate();warming=null
  await renderer.select(3,{deferUpgrade:true})
  if(ticket!==attempt)return
  played=0;upgrade=false
  stage=renderer
  time=sceneTime()
  draw()
  await new Promise(requestAnimationFrame)
  if(ticket!==attempt)return
  time=sceneTime()
  draw()
  if(blocked&&!reduce.matches)playing=true
  blocked=false
  video.pause();resumeTime=null;live=true;canvas.classList.add('active')
  // Pause alone lets an unseen video finish downloading. Keep complete
  // buffers for instant fallback, and reopen partial ones only on loss.
  if(video.networkState===video.NETWORK_LOADING&&video.hasAttribute('src')){
   previewReleased=true
   video.removeAttribute('src')
   video.load()
  }
  performance.mark('redline-live')
  sync()
 }catch{if(ticket===attempt)fallback()}finally{warming?.then(worker=>worker.terminate())}
}
// Hosts without byte ranges can report a completed seek at zero instead
// of the requested frame. Retain the scene clock if that happens.
video.addEventListener('seeked',()=>{
 if(video.seeking||resumeTime===null)return
 const delta=Math.abs((video.currentTime+1.5)%15-resumeTime)
 if(Math.min(delta,15-delta)<.1)resumeTime=null
})
play.hidden=false
play.onclick=()=>{blocked=false;playing=!playing;sync()}
reduce.onchange=()=>{blocked=false;playing=!reduce.matches;sync()}
document.addEventListener('visibilitychange',sync)
window.addEventListener('pageshow',e=>{if(e.persisted)sync()})
new ResizeObserver(()=>{dirty=true;if(live&&!playing)draw()}).observe(canvas)
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()})
canvas.addEventListener('webglcontextrestored',()=>{failed=false;dirty=true;boot()})
canvas.onpointerdown=e=>{
 if(!live)return
 canvas.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId}
}
canvas.onpointermove=e=>{
 if(!live||drag?.id!==e.pointerId)return
 // Orbit inspection benefits from the lower draw count even while paused.
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)upgrade=true
 yaw=drag.yaw+(e.clientX-drag.x)*.006
 pitch=Math.max(-.6,Math.min(.6,drag.pitch+(e.clientY-drag.y)*.004))
 if(!playing)draw()
}
canvas.onlostpointercapture=()=>drag=null
canvas.ondblclick=()=>{yaw=pitch=0;if(live)draw()}
sync()
boot()
