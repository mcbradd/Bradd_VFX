// Give a cold graphics driver a head start without blocking links or video.
// The temporary context lives only until the page obtains its own context.
export function warmDriver(){
 if(typeof OffscreenCanvas==='undefined'||typeof Worker==='undefined')return
 try{
  const worker=new Worker(new URL('../warm.js?v=1',import.meta.url))
  return new Promise(resolve=>{
   const done=()=>{clearTimeout(timer);resolve(worker)}
   const timer=setTimeout(done,900)
   worker.onmessage=done
   worker.onerror=e=>{e.preventDefault();done()}
  })
 }catch{}
}
