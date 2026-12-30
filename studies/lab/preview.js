export function streamPreview(video,master,folder,count,level,fps,duration,retry){
   const link=navigator.connection
   const codec='video/mp4; codecs="avc1.6400'+level+'"'
   if(link?.saveData||link?.effectiveType&&link.effectiveType!=='4g'||!window.MediaSource?.isTypeSupported(codec)){
     video.src=master
     return
   }
   const media=new MediaSource(),url=URL.createObjectURL(media)
   const controller=new AbortController(),{signal}=controller
   let source,index=0,busy=false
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
   async function pump(){
     if(signal.aborted||busy||!source||source.updating||media.readyState!=='open')return
     let deadline
     try{
       if(index===count)return media.endOfStream()
       if(index&&(video.paused||video.buffered.length&&video.buffered.end(0)-video.currentTime>1.1))return
       busy=true
       // A hung segment must not strand visitors when WebGL is unavailable.
       deadline=setTimeout(native,12000)
       const response=await fetch(folder+'/'+index+'.m4s',{signal})
       if(!response.ok)throw Error('Preview unavailable')
       const bytes=await response.arrayBuffer()
       if(signal.aborted)return
       index++
       source.appendBuffer(bytes)
     }catch{native()}finally{clearTimeout(deadline);busy=false}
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
   video.addEventListener('error',native,{signal})
   for(const event of ['timeupdate','play','waiting'])video.addEventListener(event,pump,{signal})
   video.releaseStream=release
   video.nativePreview=native
   video.src=url
 }
