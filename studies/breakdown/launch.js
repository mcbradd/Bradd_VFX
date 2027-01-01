// The player supplies a resume function so a paused scene stays paused.
let pending=false
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-breakdown]')
  if(!button||pending||document.getElementById('vfx-gallery'))return
  pending=true
  const label=button.lastChild
  const old='VFX Breakdown'
  const timer=setTimeout(()=>label.textContent='Opening…',250)
  try{
    const {openGallery}=await import('./gallery.js?v=2701011417')
    const detail={}
    document.dispatchEvent(new CustomEvent('breakdownopen',{detail}))
    try{
      openGallery(detail.key,detail.title,button,detail.resume)
    }catch(error){
      detail.resume?.()
      throw error
    }
    label.textContent=old
  }catch(error){
    console.error(error)
    label.textContent='Retry breakdown'
  }finally{
    clearTimeout(timer)
    pending=false
  }
})
