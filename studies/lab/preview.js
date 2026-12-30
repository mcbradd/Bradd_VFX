export function streamPreview(video,master,folder,count,level,fps,duration,retry){
   const link=navigator.connection
   const codec='video/mp4; codecs="avc1.6400'+level+'"'
   if(link?.saveData||link?.effectiveType&&link.effectiveType!=='4g'||!window.MediaSource?.isTypeSupported(codec)){
     video.src=master
     return
   }
   const media=new MediaSource(),url=URL.createObjectURL(media)
   const controller=new AbortController(),{signal}=controller
   let source,index=0,busy=false,pendingNative=false
   function release(){
     controller.abort()
     URL.revokeObjectURL(url)
     delete video.releaseStream
     delete video.nativePreview
   }
   function native(){
     if(signal.aborted)return
     const t=video.currentTime,resume=!video.paused
     release()
     video.preload='auto'
     video.src=master
     video.load()
     if(t)video.currentTime=t
     retry(resume)
   }
   // Only retry a stalled continuation. The first segment may be a
   // preloaded response and can legitimately take longer on a cold link.
   async function segment(path,signal){
     if(!index||typeof TransformStream==='undefined'){
       const response=await fetch(path,{signal})
       if(!response.ok)throw Error('Preview unavailable')
       return response.arrayBuffer()
     }
     const request=new AbortController()
     let idle
     const cancel=()=>request.abort()
     const progress=()=>{
       clearTimeout(idle)
       idle=setTimeout(()=>{
         if(!video.paused&&!document.hidden)cancel()
         else progress()
       },1500)
     }
     signal.addEventListener('abort',cancel,{once:true})
     try{
       progress()
       const response=await fetch(path,{signal:request.signal})
       if(!response.ok||!response.body)throw Error('Preview unavailable')
       const body=response.body.pipeThrough(new TransformStream({
         transform(chunk,sink){progress();sink.enqueue(chunk)}
       }))
       const bytes=await new Response(body).arrayBuffer()
       if(!request.signal.aborted)return bytes
     }catch(error){
       if(!request.signal.aborted||signal.aborted)throw error
     }finally{
       clearTimeout(idle)
       signal.removeEventListener('abort',cancel)
     }
     if(signal.aborted||video.paused||document.hidden)return null
     const retry=await fetch(path+'?retry=1',{signal})
     if(!retry.ok)throw Error('Preview retry unavailable')
     return retry.arrayBuffer()
   }
   async function pump(){
     if(signal.aborted||busy||!source||source.updating||media.readyState!=='open')return
     if(pendingNative){
       if(!video.paused&&!document.hidden)native()
       return
     }
     let deadline,interrupted=false
     const transfer=new AbortController()
     const abort=()=>transfer.abort()
     try{
       if(index===count)return media.endOfStream()
       if(index&&(video.paused||video.buffered.length&&video.buffered.end(0)-video.currentTime>1.1))return
       busy=true
       // A hung segment must not strand visitors when WebGL is unavailable.
       signal.addEventListener('abort',abort,{once:true})
       deadline=setTimeout(()=>{
         pendingNative=true
         abort()
       },12000)
       const bytes=await segment(folder+'/'+index+'.m4s',transfer.signal)
       if(signal.aborted||pendingNative)return
       if(!bytes){interrupted=true;return}
       index++
       source.appendBuffer(bytes)
     }catch{
       pendingNative=true
     }finally{
       signal.removeEventListener('abort',abort)
       clearTimeout(deadline)
       busy=false
       if((pendingNative||interrupted)&&!signal.aborted&&!video.paused&&!document.hidden)pump()
     }
   }
   media.addEventListener('sourceopen',()=>{
     try{
       source=media.addSourceBuffer(codec)
       // The H.264 masters have two frames of reordering.
       source.timestampOffset=-2/fps
       media.duration=duration
       source.addEventListener('updateend',pump,{signal})
       source.addEventListener('error',native,{signal})
       pump()
     }catch{native()}
   },{once:true,signal})
   document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!video.paused)pump()},{signal})
   video.addEventListener('error',native,{signal})
   for(const event of ['timeupdate','play','waiting'])video.addEventListener(event,pump,{signal})
   video.releaseStream=release
   video.nativePreview=native
   video.src=url
 }
