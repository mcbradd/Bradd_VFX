import {pressureMedia} from './boiler-media.js?v=pressure10n'
import {isMuted,rememberMute} from '../../sound.js'

// Keep the very same media element across the handoff. Its audio never needs
// to be restarted or lined up with another decoder. Muted 3D can shed video.
export function soundtrack(video,playButton,position,playing,live,pause){
 const button=document.createElement('button')
 button.type='button'
 button.id='sound'
 button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="currentColor"><path d="M2 9v6h4l6 5V4L6 9z"/><path class="silent" d="m16 8 2.5 2.5L21 8l1.5 1.5L20 12l2.5 2.5L21 16l-2.5-2.5L16 16l-1.5-1.5L17 12l-2.5-2.5Z"/><path class="audible" d="M15 8a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>'
 playButton.before(button)
 let request=0,media
 function mute(value){
  video.muted=value
  button.setAttribute('aria-pressed',String(!value))
  button.title=value?'Enable original soundtrack':'Mute original soundtrack'
  button.setAttribute('aria-label',button.title)
 }
 mute(isMuted())
 function play(resuming=false){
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
    button.title='Soundtrack unavailable'
    button.setAttribute('aria-label',button.title)
   }else pause()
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
   return video.muted||video.error?fallback:video.currentTime
  }
 }
}
