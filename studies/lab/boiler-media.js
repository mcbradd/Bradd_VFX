const master='smoke.mp4?v=pressure10n'
const folder='../../assets/pressure-684bf689/'
const sound='audio/mp4; codecs="mp4a.40.2"'
const picture='video/mp4; codecs="avc1.640032"'
const duration=361/24

// Keep the AAC decoder and its clock running when the rendered scene takes over.
export function pressureMedia(video,live,retry){
 const link=navigator.connection
 if(link?.saveData||link?.effectiveType&&link.effectiveType!=='4g'||
    !window.MediaSource?.isTypeSupported(sound)||!MediaSource.isTypeSupported(picture)){
  video.src=master
  return
 }
 const media=new MediaSource()
 const url=URL.createObjectURL(media)
 const controller=new AbortController(),{signal}=controller
 const frames=new AbortController()
 let audio,images,index=0,busy=false,audioReady=false,handed=live()
 let timer,starved=false
 // An independently buffered AAC track can keep playing after video runs out.
 // Hold both tracks at the last usable frame until another segment arrives.
 function guard(){
  clearTimeout(timer)
  if(signal.aborted||handed||!images||index===31||!images.buffered.length||video.paused)return
  const remaining=images.buffered.end(0)-video.currentTime-1/24
  if(remaining>0){
   timer=setTimeout(guard,Math.max(1,remaining*1000))
  }else{
   pump()
   starved=true
   video.pause()
  }
 }
 function resume(){
  if(!starved)return
  starved=false
  retry()
 }
 function fallback(){
  if(signal.aborted)return
  const time=video.currentTime
  clearTimeout(timer)
  controller.abort()
  frames.abort()
  URL.revokeObjectURL(url)
  video.preload='auto'
  video.src=master
  video.load()
  if(time)video.currentTime=time
  retry()
 }
 async function append(buffer,file,request){
  const deadline=setTimeout(()=>{if(!request.aborted)fallback()},12000)
  try{
   const response=await fetch(folder+file,{signal:request})
   if(!response.ok)throw Error('Pressure preview unavailable')
   const bytes=await response.arrayBuffer()
   if(!request.aborted)buffer.appendBuffer(bytes)
  }finally{clearTimeout(deadline)}
 }
 function finish(){
  if(signal.aborted||!audioReady||audio.updating||images?.updating)return
  try{
   if(handed&&images){
    media.removeSourceBuffer(images)
    images=null
   }
   if((handed||index===31)&&media.readyState==='open')media.endOfStream()
   if(handed)resume()
  }catch{fallback()}
 }
 async function pump(){
  if(signal.aborted||busy||!images||images.updating||media.readyState!=='open')return
  if(handed||index===31)return finish()
  if(index&&(video.paused||video.buffered.length&&video.buffered.end(0)-video.currentTime>1.1))return
  busy=true
  try{
   await append(images,index+'.m4s',frames.signal)
   index++
  }catch{if(!frames.signal.aborted)fallback()}
  finally{busy=false}
 }
 media.addEventListener('sourceopen',()=>{
  try{
   audio=media.addSourceBuffer(sound)
   if(!handed)images=media.addSourceBuffer(picture)
   media.duration=duration
   // One AAC priming packet and two reordered AVC frames precede time zero.
   audio.timestampOffset=-1024/32000
   audio.addEventListener('error',fallback,{signal})
   audio.addEventListener('updateend',()=>{audioReady=true;finish()},{signal})
   if(images){
    images.timestampOffset=-2/24
    images.addEventListener('error',fallback,{signal})
    images.addEventListener('updateend',()=>{
     if(!handed)resume()
     guard()
     pump()
    },{signal})
    pump()
   }
   append(audio,'audio.m4s',signal).catch(fallback)
  }catch{fallback()}
 },{once:true,signal})
 video.addEventListener('error',fallback,{signal})
 video.addEventListener('playing',guard,{signal})
 for(const event of ['timeupdate','play','waiting'])video.addEventListener(event,pump,{signal})
 video.src=url
 return {
  get starved(){return starved&&!signal.aborted},
  seek(time){
   if(!handed&&(!video.buffered.length||time>video.buffered.end(0)))fallback()
  },
  handoff(){
   handed=true
   clearTimeout(timer)
   frames.abort()
   finish()
  }
 }
}
