const key = 'Bradd_VFX.muted'
let preference = false
export function isMuted() {
  try { preference = localStorage.getItem(key) === 'true' } catch {}
  return preference
}
export function rememberMute(value) {
  preference = value
  try { localStorage.setItem(key, String(value)) } catch {}
}

export function muteBadge(parent, enable) {
  const badge = document.createElement('button')
  badge.type = 'button'
  badge.hidden = true
  badge.className = 'muteBadge'
  badge.setAttribute('aria-label', 'Muted. Enable sound')
  badge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/></svg>Muted'
  badge.onclick = enable
  parent.append(badge)
  return badge
}

export function bindVideo(video) {
  const parent = video.parentElement
  if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative'
  const badge = muteBadge(parent, () => {
    if (!video.volume) video.volume = 1
    video.muted = false
    const cover = parent.querySelector('.cover:not([hidden])')
    if (cover) return cover.click()
    if (video.paused) video.play().catch(() => {})
  })
  badge.classList.add('nativeMute')
  function sync() {
    badge.hidden = !video.muted && video.volume > 0
  }
  video.muted = isMuted()
  sync()
  video.addEventListener('volumechange', () => {
    sync()
    rememberMute(!badge.hidden)
  })
}
document.querySelectorAll('video[src$="film.mp4"],video[data-src="reel.mp4"]').forEach(bindVideo)
