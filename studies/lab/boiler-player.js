import {pressureMedia} from './boiler-media.js?v=27010101'
import {isMuted,rememberMute,muteBadge} from '../../sound.js'

// Keep the very same media element across the handoff. Its audio never needs
// to be restarted or lined up with another decoder. Muted 3D can shed video.
export function soundtrack(video,position,playing,live){
 const button=document.createElement('button')
 button.type='button'
 button.id='sound'
 button.dataset.audio=''
 document.getElementById('reset').before(button)
 const badge=muteBadge(video.parentElement,()=>button.click())
 let request=0,media,stalledAt
 function mute(value){
  video.muted=value
  badge.hidden=!value
  button.textContent=value?'Sound off':'Sound on'
  button.setAttribute('aria-pressed',String(!value))
  button.title=value?'Enable original soundtrack':'Mute original soundtrack'
  button.setAttribute('aria-label',value?'Unmute':'Mute sound')
 }
 mute(isMuted())
 function play(resuming=false){
  stalledAt=null
  const token=++request
  if(!playing()||document.hidden||(live()&&video.muted)){
   video.pause()
   return
  }
  if(!video.hasAttribute('src')){
   // A reduced-motion user may scrub before the first media request.
   if(!live()&&position()>.002)video.src='smoke.mp4?v=pressure10n'
   else media=pressureMedia(video,live,()=>play(true))
  }
  if(media?.starved)return
  if(!resuming&&video.paused&&Math.abs(video.currentTime-position())>.002)video.currentTime=position()
  video.play().catch(err=>{
   if(token!==request||!playing()||err.name==='AbortError')return
   // Autoplay denial is temporary. Do not save it as a mute preference.
   if(!video.muted&&err.name==='NotAllowedError'){
    mute(true)
    play()
   }else if(video.error){
    mute(true)
    button.disabled=true
    badge.hidden=true
    button.title='Soundtrack unavailable'
    button.setAttribute('aria-label',button.title)
   }else mute(true)
  })
 }
 button.onclick=()=>{
  mute(!video.muted)
  rememberMute(video.muted)
  play()
 }
 document.addEventListener('visibilitychange',()=>play())
 return {
  play,
  seek(t){
   media?.seek(t)
   if(video.hasAttribute('src'))video.currentTime=t
  },
  handoff(){
   if(video.muted)video.pause()
   media?.handoff()
  },
  read(fallback){
   if(document.hidden)return position()
   // A stalled decoder cannot drive the live renderer. Let the user
   // retry sound at the current scene time without persisting a mute.
   if(live()&&!video.muted&&video.currentTime===position()){
    // Allow short decoder gaps while the preview track is detached.
    stalledAt??=performance.now()
    if(performance.now()-stalledAt>600){
     mute(true)
     video.pause()
    }
   }else stalledAt=null
   return video.muted||video.error?fallback:video.currentTime
  }
 }
}
