{
  const loading = document.querySelector('.loading')
  const retry = loading.querySelector('button')
  const label = loading.querySelector('[data-status]')
  const root = document.querySelector('[data-film]')
  const controls = root.querySelector('fieldset')
  const play = controls.querySelector('[data-action=play]')
  const deferred = controls.querySelectorAll('input,button:not([data-action=play],[data-pass],[data-expand])')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const movie = document.createElement('video')
  movie.loop = movie.playsInline = movie.muted = movie.defaultMuted = true
  movie.className = 'cover'
  movie.setAttribute('aria-hidden', 'true')
  movie.hidden = true
  movie.onplaying = () => { movie.hidden = false }
  label.before(movie)
  function playback(enabled) {
    if (enabled) {
      if (!movie.hasAttribute('src')) movie.src = '../previews/' + root.dataset.film + '.mp4'
      movie.play().catch(() => {})
    } else movie.pause()
    loading.autoplay = enabled
    root.dataset.playing = enabled
    play.setAttribute('aria-label', enabled ? 'Pause' : 'Play')
    play.querySelector('[data-label]').textContent = play.getAttribute('aria-label')
  }
  function queue(event) {
    const choice = event.target.closest('button')
    if (!choice || choice.hasAttribute('data-expand')) return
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
    const position = movie.readyState >= 2 ? movie.currentTime : null
    movie.pause()
    movie.remove()
    movie.removeAttribute('src')
    movie.load()
    delete loading.finish
    return position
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
  import('__FILM_PLAYER_URL__').catch(() => {
    loading.stopTimer()
    loading.finish?.()
    controls.disabled = true
    label.textContent = 'Film player failed to load.'
    retry.hidden = false
    retry.onclick = () => location.reload()
  })
}
