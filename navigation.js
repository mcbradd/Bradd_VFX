// A fixed element outside a modal is inert. Keep one real link and move it
// into the active top layer, including when a video is expanded from a dialog.
{
  const home = document.querySelector('.bm-home')
  const origin = document.createComment('BM home')
  home.before(origin)
  const dialogs = [...document.querySelectorAll('dialog')]
  let expanded = null
  function placeHome() {
    if (home.closest('[data-viewer].expanded')) return
    const layer = document.fullscreenElement || expanded || dialogs.findLast(dialog => dialog.open)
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
    // Browser Back can close the collection while its reel is still expanded.
    dialog.addEventListener('close', () => {
      if (dialog.open) return
      if (dialog.contains(expanded)) fitWindow(expanded)
      if (dialog.contains(document.fullscreenElement)) document.exitFullscreen().catch(() => {})
    })
  }
  placeHome()

  // Native video-only fullscreen cannot contain a navigation link. Expand
  // the surrounding player instead, keeping native playback and captions.
  const expand = 'M9 4H4v5M15 4h5v5M4 15v5h5M15 20h5v-5'
  const collapse = 'M4 9h5V4M20 9h-5V4M9 20v-5H4M15 20v-5h5'
  function label(button) {
    const full = button.parentElement === (document.fullscreenElement || expanded)
    button.title = full ? 'Exit fullscreen' : 'Fullscreen'
    button.setAttribute('aria-label', button.title)
    button.querySelector('path').setAttribute('d',full ? collapse : expand)
  }
  // Some mobile browsers only support the OS video player in fullscreen.
  // A manual popover keeps the playing video, controls and BM in the page.
  function fitWindow(frame) {
    if (expanded) {
      expanded.hidePopover()
      expanded.removeAttribute('popover')
      expanded = null
    } else {
      frame.popover = 'manual'
      frame.showPopover()
      expanded = frame
    }
    placeHome()
    const button = frame.querySelector('.media-expand')
    if (!button) return
    label(button)
    button.focus({preventScroll:true})
  }
  document.addEventListener('keydown', event => {
    if (!expanded || event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    fitWindow(expanded)
  }, true)
  function prepare(video) {
    if (!video.controls) return
    const frame = video.parentElement
    if (frame.querySelector('.media-expand') || (!document.fullscreenEnabled && !frame.showPopover)) return
    frame.classList.add('media-frame')
    video.setAttribute('controlslist','nofullscreen')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'media-expand'
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg>'
    frame.append(button)
    label(button)
    button.onclick = async () => {
      if (expanded || !document.fullscreenEnabled) return fitWindow(frame)
      try {
        if (document.fullscreenElement === frame) await document.exitFullscreen()
        else await frame.requestFullscreen()
      } catch {
        if (frame.showPopover) return fitWindow(frame)
        // A legacy browser may only offer its own native control.
        video.removeAttribute('controlslist')
        button.remove()
      }
    }
  }
  for (const video of document.querySelectorAll('video[controls]')) prepare(video)
  // Salt Circuit inserts a new player for every take. Keep fullscreen and
  // the Home link available even while the first video bytes are pending.
  document.addEventListener('loadstart', event => {
    if (event.target instanceof HTMLVideoElement) prepare(event.target)
  }, true)
  document.addEventListener('fullscreenchange', () => {
    placeHome()
    document.querySelectorAll('.media-expand').forEach(label)
  })
}

// The art direction pages share one responsive navigation menu.
{
  const toggle = document.querySelector('.site-header .menu-toggle[aria-controls="navigation"]')
  if (toggle) {
    const menu = document.getElementById('navigation')
    const header = toggle.closest('header')
    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open))
      toggle.firstChild.textContent = open ? 'Close ' : 'Menu '
      menu.classList.toggle('is-open', open)
    }
    function dismissOutside(event) {
      if (menu.classList.contains('is-open') && !header.contains(event.target)) setOpen(false)
    }
    toggle.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')))
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('focusin', dismissOutside)
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !menu.classList.contains('is-open')) return
      setOpen(false)
      toggle.focus()
    })
    matchMedia('(max-width:800px)').addEventListener('change', () => setOpen(false))
  }
}
