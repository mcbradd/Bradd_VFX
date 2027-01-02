import {isMuted, rememberMute, muteBadge} from './sound.js'
import {scenePoint} from './scene-ui.js?v=1'
import {warmDriver} from './studies/driver.js?v=1'
const canvas=document.querySelector('#surface'),video=document.querySelector('video')
const play=document.querySelector('#play'),mode=document.querySelector('#mode')
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
const previewURL=video.dataset.preview||'start.mp4?v=27010101'
play.releasePreview?.()
let blocked=play.dataset.motion==='blocked'
let playing=play.dataset.motion?play.dataset.motion==='on':!reduce.matches
let stage,live=false,failed=false,raf=0,last=0,time=1.5,yaw=0,pitch=0,drag
let previewReleased=false,previewRequest=0,resumeTime=null,resumeStart=null
const quality={}
let played=0,upgrade=false
let attempt=0,scale=1,areaLimit=1,dirty=true,poseChanged=false
// Inlined from studies/site.js by tools/pack-gallery.py.
function createPacer(){
  const period=1000/60
  let due=0, count=0, total=0, late=0, stable=0
  function reset(){
    due=count=total=late=stable=0
  }
  function accept(now){
    if(now+1<due)return false
    if(!due||now-due>=period-1)due=now
    due+=period
    return true
  }
  function sample(ms){
    total+=Math.min(ms,100)
    if(ms>28)late++
    if(++count<32)return
    const slow=total>32*22||late>=8
    const fast=total<32*18&&late<=1
    const upgrade=total>32*19||late>=4
    stable=fast?stable+1:0
    const recover=stable===4
    if(recover)stable=0
    count=total=late=0
    return {slow,recover,upgrade,verified:stable===3}
  }
  return {accept,sample,reset}
}
const pacer=createPacer()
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
const progress=mode.querySelector('progress')
function label(){
 play.setAttribute('aria-label',playing?'Pause animation':'Play animation')
 play.querySelector('path').setAttribute('d',playing?'M4 3h4v14H4zm8 0h4v14h-4z':'M5 2l12 8-12 8z')
 if(live||failed)mode.textContent=live?'Realtime 3D':(playing?'Film preview':'Preview')
}
function sceneTime(){
 if(resumeTime===null)return (1.5+video.currentTime)%15
 return (resumeTime+(resumeStart===null?0:(performance.now()-resumeStart)/1000))%15
}
// The preview starts 1.5 seconds into the same directed shot. Keep one
// soundtrack across the switch and follow the picture during stalls.
const mix=new Audio()
mix.loop=true
mix.preload='none'
const soundtrack='./studies/redline.wav?v=2'
mix.src=soundtrack
// Without byte ranges a media seek can silently jump back to zero.
// Reopen the cached WAV as a seekable local resource on those hosts.
let localMix=false
mix.addEventListener('canplay',async()=>{
 if(localMix||mix.seekable.length&&mix.seekable.end(0)>0)return
 localMix=true
 try{
  const response=await fetch(soundtrack,{cache:'force-cache'})
  if(!response.ok)return
  const blob=await response.blob()
  audioAttempt++
  mix.src=URL.createObjectURL(blob)
  syncAudio()
 }catch{/* Keep playing the original stream if the cache is unavailable. */}
})
let quiet=isMuted(),audioAttempt=0
const controls=play.parentElement
const unmute=muteBadge(controls,()=>chooseSound(false))
const mute=document.createElement('button')
mute.type='button'
mute.className='homeMute'
mute.setAttribute('aria-label','Mute sound')
mute.title='Mute sound'
mute.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>'
mute.onclick=()=>chooseSound(true)
controls.prepend(unmute,mute)
function chooseSound(value){
 quiet=value
 rememberMute(value)
 syncAudio()
}
function syncAudio(){
 const request=++audioAttempt
 unmute.hidden=!quiet
 mute.hidden=quiet
 if(quiet||!playing||suspended()||(!live&&video.paused)){
  mix.pause()
  return
 }
 const at=live?time:sceneTime()
 mix.playbackRate=live?1:video.playbackRate
 if(!mix.readyState||mix.seekable.length&&mix.seekable.end(0)>=at){
  if(mix.paused||Math.abs(mix.currentTime-at)>.15)mix.currentTime=at
 }
 if(mix.paused)mix.play().catch(()=>{
  if(request!==audioAttempt)return
  quiet=true
  syncAudio()
 })
}
video.addEventListener('playing',()=>{if(!live)syncAudio()})
video.addEventListener('waiting',()=>{if(!live)mix.pause()})
video.addEventListener('ratechange',()=>{if(!live)syncAudio()})
mix.addEventListener('timeupdate',()=>{
 if(!quiet&&!mix.paused&&!mix.seeking&&Math.abs(mix.currentTime-(live?time:sceneTime()))>.18)syncAudio()
})
function sync(){
 document.querySelector('[data-camera]').disabled=!live
 if(live&&(yaw||pitch))dirty=true
 if(resumeTime!==null){
  resumeTime=sceneTime()
  resumeStart=playing&&!suspended()?performance.now():null
 }
 const request=++previewRequest
 cancelAnimationFrame(raf);raf=0;last=0;pacer.reset()
 if(live&&!playing&&dirty&&!suspended())raf=requestAnimationFrame(frame)
 if(playing&&!suspended()){
  if(live)raf=requestAnimationFrame(frame)
  else {
   if(!video.hasAttribute('src')) video.attachPreview()
   if(video.error)video.load()
   if(resumeTime!==null)video.currentTime=(resumeTime+13.5)%15
   video.play().catch(()=>{
    if(request!==previewRequest||live||suspended())return
    if(resumeTime!==null)resumeTime=sceneTime()
    resumeStart=null;blocked=true;playing=false;label();syncAudio()
   })
  }
 }else{
  video.pause()
  if(live&&!suspended()&&(poseChanged||dirty))raf=requestAnimationFrame(frame)
 }
 label()
 syncAudio()
}
function draw(){
 if(dirty){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const orbiting=!!(yaw||pitch)
  const budget=orbiting?(w<650?1370000:4200000):(w<650?680000:1400000)
  const fit=q=>Math.min(2,devicePixelRatio,Math.sqrt(budget*q/(w*h)),4096/w,4096/h)
  const full=fit(1)
  areaLimit=Math.max(.36,Math.min(1,w*h*full*full/budget))
  scale=Math.min(scale,areaLimit)
  const ratio=orbiting&&!playing?full:fit(scale)
  quality.width=Math.round(w*full);quality.height=Math.round(h*full)
  const width=Math.max(2,Math.round(w*ratio)),height=Math.max(2,Math.round(h*ratio))
  if(canvas.width!==width)canvas.width=width
  if(canvas.height!==height)canvas.height=height
  dirty=false
 }
 poseChanged=false
 stage.draw(time,0,0,0,.65,{quality,upgrade,shot:time,yaw,pitch,amount:.65,steering:.5,split:.5})
}
function fallback(){
 if(live){
  resumeStart=null;resumeTime=time
  if(previewReleased){
   previewReleased=false
   video.preload='auto'
   video.src=previewURL
  }
  if(video.hasAttribute('src')&&!video.error)video.currentTime=(time+13.5)%15
 }
 drag=null;stage=null;poseChanged=false
 attempt++;failed=true;live=false;canvas.classList.remove('active');sync()
}
function requestPose(){
 dirty=poseChanged=true
 if(live&&!raf&&!suspended())raf=requestAnimationFrame(frame)
}
function frame(now){
 raf=0
 if(!live||suspended())return
 const advance=playing&&pacer.accept(now)
 if(advance){
  if(last){
   const delta=now-last
   time=(time+Math.min(100,delta)/1000)%15
   played+=Math.min(100,delta)
   // Combine the startup shaders after one loop, or sooner on slow frames.
   const stats=pacer.sample(delta)
   if(stats){
    if(played>=15000||stats.upgrade)upgrade=true
    const floor=yaw||pitch?Math.max(.36,areaLimit*.56):.36
    const next=stats.slow?Math.max(floor,scale*.72):
     stats.recover?Math.min(areaLimit,scale*1.12):scale
    if(next!==scale){scale=next;dirty=true}
   }
  }
  last=now
 }
 if(advance||(!playing&&(dirty||poseChanged))){
  try{draw()}catch{return fallback()}
 }
 if(playing)raf=requestAnimationFrame(frame)
}
async function boot(){
 progress.removeAttribute('value')
 mode.replaceChildren("Loading 3D Scene",progress)
 const ticket=++attempt
 let warming=ticket===1?warmDriver():null
 try{
  const {createStage,loadScene}=await import('./studies/stage.js?v=275971817358570')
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
  progress.value=1
  const renderer=createStage(canvas)
  progress.value=2
  worker?.terminate();warming=null
  await renderer.select(3,{deferUpgrade:true})
  if(ticket!==attempt)return
  progress.value=3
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
  progress.value=4
  video.pause();resumeTime=null;live=true;canvas.classList.add('active')
  // Pause alone lets an unseen video finish downloading. Keep complete
  // buffers for instant fallback, and reopen partial ones only on loss.
  // Let the first visible canvas frame composite before releasing the
  // decoder. A context loss during that frame still owns the preview.
  requestAnimationFrame(()=>{
   if(ticket!==attempt||!live)return
   if(video.releaseStream||video.networkState===video.NETWORK_LOADING&&video.hasAttribute('src')){
    video.releaseStream?.()
    previewReleased=true
    video.removeAttribute('src')
    video.load()
   }
  })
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
video.retryPreview=sync
play.hidden=false
play.onclick=()=>{blocked=false;playing=!playing;sync()}
reduce.onchange=()=>{blocked=false;playing=!reduce.matches;sync()}
document.addEventListener('visibilitychange',sync)
// Scrolling into the directory suspends rendering without changing play intent.
let offscreen=false
function suspended(){return document.hidden||offscreen}
new IntersectionObserver(([entry])=>{
 if(offscreen===!entry.isIntersecting)return
 offscreen=!entry.isIntersecting
 sync()
}).observe(canvas)

window.addEventListener('pageshow',e=>{if(e.persisted){quiet=isMuted();sync()}})
new ResizeObserver(()=>{
 dirty=true;scale=1;pacer.reset()
 if(live)requestPose()
}).observe(canvas)
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()})
canvas.addEventListener('webglcontextrestored',()=>{failed=false;dirty=true;boot()})
canvas.onpointerdown=e=>{
 if(!live||!e.isPrimary||e.button!==0)return
 canvas.setPointerCapture(e.pointerId)
 drag={...scenePoint(e),yaw,pitch,id:e.pointerId}
}
canvas.onpointermove=e=>{
 if(!live||drag?.id!==e.pointerId)return
 const {x,y}=scenePoint(e)
 // Orbit inspection benefits from the lower draw count even while paused.
 if(Math.hypot(x-drag.x,y-drag.y)>6)upgrade=true
 const nextYaw=drag.yaw+(x-drag.x)*.006
 const nextPitch=Math.max(-.6,Math.min(.6,drag.pitch+(y-drag.y)*.004))
 if(nextYaw===yaw&&nextPitch===pitch)return
 yaw=nextYaw;pitch=nextPitch
 requestPose()
}
canvas.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 canvas.onpointermove(e)
 drag=null
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 if(drag?.id===e.pointerId)drag=null
}
document.querySelector('[data-camera]').onclick=canvas.ondblclick=()=>{yaw=pitch=0;if(live)requestPose()}
sync()
boot()
