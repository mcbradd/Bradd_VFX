const canvas=document.querySelector('#surface'),video=document.querySelector('video')
const play=document.querySelector('#play'),mode=document.querySelector('#mode')
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
let playing=!reduce.matches, stage,live=false,failed=false,raf=0,last=0,time=1.5,yaw=0,pitch=0,drag
let attempt=0,scale=1,times=[],dirty=true
video.muted=true
function label(){
 play.setAttribute('aria-label',playing?'Pause animation':'Play animation')
 play.querySelector('path').setAttribute('d',playing?'M4 3h4v14H4zm8 0h4v14h-4z':'M5 2l12 8-12 8z')
 mode.textContent=live?(playing?'Live 3D':'Paused Â· 3D'):failed?'Film preview':playing?'Loading 3D':'Preview'
}
function sync(){
 cancelAnimationFrame(raf);last=0
 if(playing&&!document.hidden){
  if(live)raf=requestAnimationFrame(frame)
  else {
   if(!video.hasAttribute('src')) video.src='start.mp4?v=2'
   video.play().catch(()=>{})
  }
 }else video.pause()
 label()
}
function draw(){
 if(dirty){
  const w=canvas.clientWidth,h=canvas.clientHeight
  const ratio=Math.min(2,devicePixelRatio,Math.sqrt((w<650?680000:1400000)*scale/(w*h)))
  canvas.width=Math.max(2,Math.round(w*ratio));canvas.height=Math.max(2,Math.round(h*ratio))
  dirty=false
 }
 stage.draw(time,0,0,0,.65,{shot:time,yaw,pitch,amount:.65,steering:.5,split:.5})
}
function fallback(){
 attempt++;failed=true;live=false;canvas.classList.remove('active');sync()
}
function frame(now){
 if(!playing||!live||document.hidden)return
 if(last){
  const delta=now-last
  time=(time+Math.min(100,delta)/1000)%15
  times.push(delta)
  if(times.length===32){
   const median=times.sort((a,b)=>a-b)[16]
   const next=median>29?Math.max(.36,scale*.72):median<19?Math.min(1,scale*1.12):scale
   if(next!==scale){scale=next;dirty=true}
   times=[]
  }
 }
 last=now
 try{draw()}catch{return fallback()}
 raf=requestAnimationFrame(frame)
}
async function boot(){
 const ticket=++attempt
 try{
  const {createStage}=await import('./studies/stage.js?v=36')
  if(ticket!==attempt)return
  const renderer=createStage(canvas)
  await renderer.select(3)
  if(ticket!==attempt)return
  stage=renderer
  time=(1.5+video.currentTime)%15
  draw()
  await new Promise(requestAnimationFrame)
  if(ticket!==attempt)return
  time=(1.5+video.currentTime)%15
  draw()
  video.pause();live=true;canvas.classList.add('active')
  performance.mark('redline-live')
  sync()
 }catch{if(ticket===attempt)fallback()}
}
play.hidden=false
play.onclick=()=>{playing=!playing;sync()}
reduce.onchange=()=>{playing=!reduce.matches;sync()}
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
 yaw=drag.yaw+(e.clientX-drag.x)*.006
 pitch=Math.max(-.6,Math.min(.6,drag.pitch+(e.clientY-drag.y)*.004))
 if(!playing)draw()
}
canvas.onlostpointercapture=()=>drag=null
canvas.ondblclick=()=>{yaw=pitch=0;if(live)draw()}
sync()
boot()
