import { isMuted, rememberMute } from '../../sound.js'

const sample = document.getElementById('impact-attack')
sample.muted = isMuted()
sample.addEventListener('volumechange', () => rememberMute(sample.muted || !sample.volume))
document.getElementById('post-33').addEventListener('toggle', event => {
  if (!event.target.open) sample.pause()
})
