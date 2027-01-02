// Start before the rig modules arrive. Deep links request a specific still pose.
{
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (!location.hash && !motion.matches) {
    const status = document.getElementById('status')
    const video = document.createElement('video')
    video.muted = video.defaultMuted = video.playsInline = video.loop = true
    video.setAttribute('aria-hidden', 'true')
    video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none'
    status.before(video)
    status.finishPreview = () => {
      const frame = video.readyState >= 2 ? Math.floor(video.currentTime * 24) : 0
      motion.removeEventListener('change', status.finishPreview)
      video.pause()
      video.remove()
      video.removeAttribute('src')
      video.load()
      delete status.finishPreview
      return frame
    }
    motion.addEventListener('change', status.finishPreview)
    video.src = '../previews/' + document.body.dataset.viewer + '.mp4'
    video.play().catch(() => {})
  }
}
