// A fixed element outside a modal is inert. Keep one real link and move it
// into the active top layer, including when a video is expanded from a dialog.
{
  const home = document.querySelector('.bm-home')
  const origin = document.createComment('BM home')
  home.before(origin)
  const dialogs = [...document.querySelectorAll('dialog')]
  function placeHome() {
    const layer = document.fullscreenElement || dialogs.findLast(dialog => dialog.open)
    if (layer) {
      if (home.parentNode !== layer && !(layer instanceof HTMLVideoElement)) layer.append(home)
    } else if (origin.nextSibling !== home) {
      origin.after(home)
    }
  }
  const observer = new MutationObserver(placeHome)
  for (const dialog of dialogs) {
    // The board configurator also replaces the contents of its open drawer.
    observer.observe(dialog, {attributeFilter:['open'], childList:true})
  }
  placeHome()

  // Native video-only fullscreen cannot contain a navigation link. Expand
  // the surrounding player instead, keeping native playback and captions.
  const expand = 'M9 4H4v5M15 4h5v5M4 15v5h5M15 20h5v-5'
  const collapse = 'M4 9h5V4M20 9h-5V4M9 20v-5H4M15 20v-5h5'
  function label(button) {
    const full = button.parentElement === document.fullscreenElement
    button.title = full ? 'Exit fullscreen' : 'Fullscreen'
    button.setAttribute('aria-label', button.title)
    button.querySelector('path').setAttribute('d',full ? collapse : expand)
  }
  function prepare(video) {
    if (!video.controls || !document.fullscreenEnabled) return
    const frame = video.parentElement
    if (frame.querySelector('.media-expand')) return
    frame.classList.add('media-frame')
    video.setAttribute('controlslist','nofullscreen')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'media-expand'
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg>'
    frame.append(button)
    label(button)
    button.onclick = async () => {
      try {
        if (document.fullscreenElement === frame) await document.exitFullscreen()
        else await frame.requestFullscreen()
      } catch {
        // Restore the browser's own control if embedding forbids fullscreen.
        video.removeAttribute('controlslist')
        button.remove()
      }
    }
  }
  for (const video of document.querySelectorAll('video[controls]')) prepare(video)
  // Salt Circuit creates a fresh video each time a visitor picks a take.
  document.addEventListener('loadedmetadata', event => {
    if (event.target instanceof HTMLVideoElement) prepare(event.target)
  }, true)
  document.addEventListener('fullscreenchange', () => {
    placeHome()
    document.querySelectorAll('.media-expand').forEach(label)
  })
}
