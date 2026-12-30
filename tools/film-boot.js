{
  const loading = document.querySelector('.loading')
  const retry = loading.querySelector('button')
  const label = loading.querySelector('[data-status]')
  const root = document.querySelector('[data-film]')
  // Visitors can expand the film before the renderer has downloaded.
  const full = root.querySelector('[data-action=full]')
  full.hidden = !document.fullscreenEnabled
  function updateFullscreen(retry = false) {
    const active = document.fullscreenElement === root
    const text = retry ? 'Retry fullscreen' : active ? 'Exit fullscreen' : 'Fullscreen'
    full.setAttribute('aria-label', text)
    full.setAttribute('aria-pressed', active)
    full.title = text
    full.querySelector('[data-label]').textContent = text
    full.querySelector('use').setAttribute('href', active ? '#collapse' : '#expand')
  }
  full.onclick = async () => {
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen()
      else await root.requestFullscreen()
    } catch {
      updateFullscreen(true)
    }
  }
  document.addEventListener('fullscreenchange', () => updateFullscreen())
  updateFullscreen()
  const controls = root.querySelector('fieldset')
  const play = controls.querySelector('[data-action=play]')
  const deferred = controls.querySelectorAll('input,button:not([data-action=play],[data-pass])')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  function playback(enabled) {
    loading.autoplay = enabled
    root.dataset.playing = enabled
    play.setAttribute('aria-label', enabled ? 'Pause' : 'Play')
    play.querySelector('[data-label]').textContent = play.getAttribute('aria-label')
  }
  function queue(event) {
    const choice = event.target.closest('button')
    if (!choice) return
    event.stopImmediatePropagation()
    if (choice === play) playback(!loading.autoplay)
    if (choice.dataset.pass) {
      loading.pass = choice.dataset.pass
      for (const item of controls.querySelectorAll('[data-pass]'))
        item.setAttribute('aria-pressed', item === choice)
    }
  }
  const reduce = event => { if (event.matches) playback(false) }
  motion.addEventListener('change', reduce)
  playback(!motion.matches)
  controls.addEventListener('click', queue, true)
  for (const item of deferred) item.disabled = true
  controls.disabled = false
  loading.finish = () => {
    motion.removeEventListener('change', reduce)
    controls.removeEventListener('click', queue, true)
    for (const item of deferred) item.disabled = false
    delete loading.finish
  }
  let timer
  loading.stopTimer = () => clearTimeout(timer)
  loading.startTimer = () => {
    loading.stopTimer()
    timer = setTimeout(() => {
      label.textContent = 'Still loading. Keep waiting or retry.'
      retry.hidden = false
    }, 15000)
  }
  retry.onclick = () => location.reload()
  loading.startTimer()
  import('../realtime/player.js?v=24').catch(() => {
    loading.stopTimer()
    loading.finish?.()
    controls.disabled = true
    label.textContent = 'Film player failed to load.'
    retry.hidden = false
    retry.onclick = () => location.reload()
  })
}
