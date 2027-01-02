import {scenePoint,sceneRect} from '../../scene-ui.js?v=1'
import {isMuted, rememberMute, muteBadge} from '../../sound.js'
import * as THREE from 'three'
import {presentationAt, films, poseAt, sampleRate, stepFrame} from './clock.mjs'
import {resetView, sliderOwnsKey, updateView} from './inspection.mjs'
import {compositor} from './compositor.js?v=2'

const root = document.querySelector('[data-film]')
const slug = root.dataset.film
const edit = films[slug]
const duration = edit.frames / edit.fps
const assetURL = path => new URL(path, import.meta.url).href
const find = selector => root.querySelector(selector)
const button = name => find('[data-action="' + name + '"]')
const slider = name => find('[data-control="' + name + '"]')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const reference = new URLSearchParams(location.search).get("timing") === "source"
const initial = resetView({...poseAt(slug, 0), playing: false, sound: false, ready: false})
let state = {...initial}
let canvas = find('canvas')
let session, renderer, layers, film, pending, failedImport = false
let audio, mix, source, soundRequest, soundError = false
let preview = false, resumeWhenVisible = false
let rate = 1
let start = 0, raf = 0, offset = 0, interval = 1000 / 60, priorTick, renderTime = 0

const loading = find('.loading')
let firstOpen = true
function status(message = '', retry = false) {
  const label = find('[data-status]')
  loading.stopTimer?.()
  const restoreFocus = !message && document.activeElement === button('retry')
  loading.hidden = !message
  if (restoreFocus) canvas.focus({preventScroll: true})
  label.textContent = message
  label.hidden = !message
  button('retry').hidden = !retry
}

function attribute(node, key, value) {
  if (node.getAttribute(key) !== String(value)) node.setAttribute(key, value)
}

function label(action, text, pressed, title = text, accessible = text) {
  const control = button(action)
  attribute(control, 'aria-label', accessible)
  attribute(control, 'title', title)
  const caption = control.querySelector('[data-label]') ?? control
  if (caption.textContent !== text) caption.textContent = text
  if (pressed !== undefined) attribute(control, 'aria-pressed', pressed)
}

const ranges = new Map()
for (const output of root.querySelectorAll('[data-value]')) {
  const name = output.dataset.value
  output.setAttribute('aria-live', 'off')
  ranges.set(name, {input: slider(name), output})
}

function range(name, value, suffix = '') {
  const entry = ranges.get(name)
  const {input, output} = entry
  // A user may have moved the input since the last presented frame.
  if (input.valueAsNumber !== value) input.value = value
  if (entry.value === value) return
  entry.value = value
  input.style.setProperty('--progress', 100 * (value - input.min) / (input.max - input.min) + '%')
  output.value = name === 'frame' ? (value / edit.fps).toFixed(2) + ' s' : value + suffix
}

const badge = muteBadge(find('#stage'), () => sound())
const shots = root.querySelectorAll('button[data-shot]')
const passes = root.querySelectorAll('button[data-pass]')
let displayedShot
function showTime() {
  range('frame', state.frame)
  if (displayedShot === state.shot) return
  displayedShot = state.shot
  for (const shot of shots) attribute(shot, 'aria-current', Number(shot.dataset.shot) === state.shot)
}

function refresh() {
  const controls = find('fieldset')
  if (controls.disabled !== !state.ready) controls.disabled = !state.ready
  attribute(root, 'data-pass', state.pass)
  attribute(root, 'data-playing', state.playing)
  root.style.setProperty('--split', state.split * 100 + '%')
  label('play', state.playing ? 'Pause' : 'Play')
  const loadingSound = Boolean(soundRequest)
  const soundLabel = loadingSound ? 'Cancel' : soundError ? 'Retry sound' :
    state.sound ? 'Sound on' : isMuted() ? 'Sound off' : 'Play sound'
  const soundTitle = loadingSound ? 'Cancel sound loading' : soundError ? 'Retry sound' :
    state.sound ? 'Mute sound' : 'Enable sound'
  label('sound', soundLabel, state.sound, soundTitle, loadingSound || soundError ? soundTitle : state.sound ? 'Mute sound' : 'Unmute')
  const hideBadge = !state.ready || state.sound || loadingSound || root.hasAttribute('data-capture')
  if (badge.hidden !== hideBadge) badge.hidden = hideBadge
  attribute(button('sound'), 'aria-busy', loadingSound)
  for (const pass of passes) attribute(pass, 'aria-pressed', pass.dataset.pass === state.pass)
  const hideSplit = state.pass !== 'split'
  for (const node of root.querySelectorAll('[data-split-only]')) {
    if (node.hidden !== hideSplit) node.hidden = hideSplit
  }
  range('intensity', Math.round(100 * state.intensity), '%')
  range('light', Math.round(state.light * 180 / Math.PI), '°')
  range('rate', rate, '×')
  range('split', Math.round(100 * state.split), '%')
  showTime()
}

// Derive the inspection orbit from the directed camera anew at every pose.
// The scene can change cameras, lenses and pivots at a cut.
function render(pass, view = state) {
  const pose = {...poseAt(slug, view.frame),
    presentationFrame: view.presentationFrame ?? view.frame,
    continuous: Boolean(view.continuous), yaw: view.yaw, pitch: view.pitch, light: view.light, intensity: view.intensity, pass}
  film.update(pose)
  const {camera, orbitTarget} = film
  if (view.yaw || view.pitch) {
    const pivot = orbitTarget ?? camera.getWorldDirection(new THREE.Vector3()).add(camera.position)
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
    const turn = new THREE.Quaternion().setFromAxisAngle(up, view.yaw)
    turn.multiply(new THREE.Quaternion().setFromAxisAngle(right, view.pitch))
    camera.position.sub(pivot).applyQuaternion(turn).add(pivot)
    camera.quaternion.premultiply(turn)
    camera.updateMatrixWorld()
  }
  if (film.render) film.render(pose)
  else renderer.render(film.scene, camera)
}

// Continuous controls change state immediately. A playing film consumes
// the edit in tick, while a paused film needs one frame of its own.
let editFrame = null
function queueEdit() {
  if (editFrame !== null) return
  editFrame = requestAnimationFrame(stamp => {
    if (!state.playing) return draw()
    // A play request may have arrived after a paused edit was queued.
    cancelAnimationFrame(raf)
    tick(stamp)
  })
}
function clearEdit() {
  if (editFrame !== null) cancelAnimationFrame(editFrame)
  editFrame = null
}

function draw(pose, resuming = false) {
  if (!state.ready) return
  const edited = editFrame !== null
  clearEdit()
  const begin = performance.now()
  Object.assign(state, pose)
  try {
    film.foley?.aim(state)
    const reused = layers.draw(state, render, resuming)
    if (edited) refresh()
    else showTime()
    if (!reused) renderTime = .75 * renderTime + .25 * (performance.now() - begin)
  } catch (error) {
    fail(error)
  }
}

// A single looping PCM buffer is the epoch. Salt Circuit's remaining 2,160
// samples stay zero rather than looping the 891,840-sample mix prematurely.
async function loadMix(context, signal) {
  const response = await fetch(assetURL('audio/' + slug + '.f32'), {signal})
  if (!response.ok) throw Error('Sound download failed')
  const data = new DataView(await response.arrayBuffer())
  if (data.byteLength !== edit.samples * 8) throw Error('Incorrect sound duration')
  const buffer = context.createBuffer(2, duration * sampleRate, sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const output = buffer.getChannelData(channel)
    for (let i = 0; i < edit.samples; i++) output[i] = data.getFloat32(i * 8 + channel * 4, true)
  }
  return buffer
}

function clock() {
  const now = performance.now()
  if (!source) return now / 1000
  const stamp = audio.getOutputTimestamp?.()
  if (!stamp?.performanceTime) return audio.currentTime - (audio.outputLatency || 0) - (audio.baseLatency || 0)
  return Math.min(audio.currentTime, stamp.contextTime + (now - stamp.performanceTime) / 1000)
}

function elapsed(lead = 0) {
  return offset + rate * Math.max(0, clock() - start + lead)
}

const drawPeriod = 1000 / 60
let chaseSample
let nextDraw = 0
function tick(stamp) {
  if (!state.playing) return
  const delta = stamp - priorTick
  if (delta > 0 && delta <= 50) interval = .8 * interval + .2 * delta
  priorTick = stamp
  // Keep the display deadline independent of the audio epoch. Carry the
  // remainder on 90/144 Hz panels and discard missed slots after a stall.
  // Edits still paint on the next refresh, even between playback slots.
  if (!reference) {
    if (stamp + 1 >= nextDraw) {
      if (!nextDraw || stamp - nextDraw >= drawPeriod - 1) nextDraw = stamp
      nextDraw += drawPeriod
    } else if (editFrame === null) {
      raf = requestAnimationFrame(tick)
      return
    }
  }
  // Choose the nearest display opportunity. Never move the origin after a
  // delayed frame, and never schedule a second source at a picture wrap.
  const lead = Math.min(1000 / edit.fps, renderTime + interval / 2)
  let time = elapsed(lead / 1000)
  // Advance the pursuit on refresh timestamps. Correct small fluctuations
  // in audio timestamps and render cost gradually, without shifting a cut.
  if (!reference && slug === 'salt-circuit' && time % duration >= 339 / edit.fps) {
    if (chaseSample) {
      const predicted = chaseSample.time + rate * (stamp - chaseSample.stamp) / 1000
      const drift = time - predicted
      if (Math.abs(drift) < .05 && Math.floor(predicted / duration) === Math.floor(time / duration))
        time = predicted + Math.max(-.001, Math.min(.001, drift * .12))
    }
    chaseSample = {time, stamp}
  } else chaseSample = undefined
  const pose = presentationAt(slug, time)
  pose.continuous = !reference
  if (reference) pose.presentationFrame = pose.frame
  if (editFrame !== null || pose.presentationFrame !== (state.presentationFrame ?? state.frame)) draw(pose)
  if (state.playing) raf = requestAnimationFrame(tick)
}

function stop() {
  cancelAnimationFrame(raf)
  state.playing = false
  disconnectSource()
}

function disconnectSource() {
  film?.foley?.stop()
  source?.stop()
  source?.disconnect()
  source = undefined
}

function pause() {
  if (soundRequest) soundRequest.playWhenReady = false
  resumeWhenVisible = false
  if (!state.playing) return
  // Freeze the actual presented index even when the next boundary is near.
  offset = (state.presentationFrame ?? state.frame) / edit.fps
  stop()
  refresh()
}

function beginEpoch(moving) {
  chaseSample = undefined
  if (state.sound && audio.state === 'running') {
    source = audio.createBufferSource()
    source.buffer = mix
    source.loop = true
    source.playbackRate.value = rate
    source.connect(audio.destination)
    const when = (Math.round(audio.currentTime * sampleRate) + 1280) / sampleRate
    // During a mute change the picture is already moving. Schedule the
    // sample that will be current when the new source reaches its start.
    start = moving ? clock() : when
    const position = offset + rate * (when - start)
    const sample = Math.round(position * sampleRate) / sampleRate
    if (moving) start += (position - sample) / rate
    else offset = sample % duration
    source.start(when, sample % duration)
    film.foley?.start(audio, when, sample % duration, rate, state)
  } else {
    if (state.sound) soundError = true
    state.sound = false
    start = performance.now() / 1000
  }
}

function play() {
  if (!state.ready || state.playing || document.hidden) return
  if (preview) seek(0)
  if (!state.ready) return
  beginEpoch(false)
  state.playing = true
  priorTick = undefined
  nextDraw = 0
  refresh()
  raf = requestAnimationFrame(tick)
}

function seek(index, defer = false) {
  if (!state.ready) return
  if (soundRequest) soundRequest.playWhenReady = false
  const pose = poseAt(slug, index)
  const resume = state.playing
  preview = false
  stop()
  pose.continuous = false
  pose.presentationFrame = pose.frame
  offset = pose.time
  if (defer && !resume) {
    Object.assign(state, pose)
    queueEdit()
    return
  }
  draw(pose, resume)
  if (resume) play()
}

function step(delta) {
  pause()
  seek(stepFrame(slug, state.frame, delta))
}

function inspect(change, defer = false) {
  if (!state.ready) return
  state = updateView(state, change)
  if (defer) return queueEdit()
  draw()
  refresh()
}

function orbit(yaw, pitch) {
  root.dataset.inspected = 'true'
  inspect({yaw, pitch})
}
const reset = () => inspect(resetView(state))
const setLight = light => inspect({light})
const setPass = pass => inspect({pass})
const setSplit = split => inspect({split})
const setIntensity = intensity => inspect({intensity})

function activateSound(enabled) {
  if (state.playing) {
    offset = elapsed() % duration
    disconnectSource()
  }
  state.sound = enabled
  if (state.playing) beginEpoch(true)
  refresh()
}

function cancelSoundLoad() {
  if (!soundRequest) return
  clearTimeout(soundRequest.timeout)
  soundRequest.controller.abort()
  soundRequest = undefined
}

async function sound(automatic = false) {
  if (!state.ready) return
  if (soundRequest) {
    if (automatic) return
    rememberMute(true)
    cancelSoundLoad()
    refresh()
    return
  }
  if (automatic && (isMuted() || state.sound || root.hasAttribute('data-capture'))) return
  if (!automatic) rememberMute(state.sound)
  if (state.sound) return activateSound(false)
  // A sound request can be cancelled or retried independently of the scene.
  // A later pause or seek always wins over an earlier request to start playback.
  const request = {controller: new AbortController(), playWhenReady: !automatic && !state.playing}
  const {signal} = request.controller
  soundRequest = request
  request.timeout = setTimeout(() => {
    if (soundRequest !== request) return
    cancelSoundLoad()
    soundError = true
    refresh()
  }, 15000)
  soundError = false
  refresh()
  try {
    audio ??= new AudioContext({sampleRate})
    // A browser may leave resume() pending indefinitely until a gesture.
    if (audio.state !== 'running') {
      await Promise.race([audio.resume(), new Promise(resolve => setTimeout(resolve, 400))])
      if (audio.state !== 'running') return
    }
    if (signal.aborted) return
    film.foley?.prepare(audio, assetURL, signal)
    const buffer = mix ?? await loadMix(audio, signal)
    if (signal.aborted) return
    mix = buffer
    if (isMuted()) return
    activateSound(true)
    if (request.playWhenReady && !state.playing) play()
  } catch {
    if (!signal.aborted) soundError = true
  } finally {
    if (soundRequest === request) {
      clearTimeout(request.timeout)
      soundRequest = undefined
      refresh()
    }
  }
}

function release() {
  clearEdit()
  loading.stopTimer?.()
  loading.finish?.()
  stop()
  cancelSoundLoad()
  session?.abort()
  session = pending = undefined
  audio?.close()
  audio = mix = undefined
  film?.dispose()
  layers?.dispose()
  renderer?.resetState()
  renderer?.dispose()
  film = renderer = layers = undefined
  state = {...initial}
  soundError = preview = resumeWhenVisible = false
  offset = renderTime = 0
  rate = 1
  interval = 1000 / 60
  delete root.dataset.inspected
  refresh()
}

function fail(error) {
  console.error(error)
  release()
  status(failedImport ? 'Film scene failed to load.' :
    error?.message === 'WebGL 2 unavailable' ? 'This film requires WebGL 2.' : 'Could not start the 3D film.', true)
}

// Compiling the scene alone misses mirror, shadow and post-processing programs.
// Use the real drawing buffer behind the loader to exercise the same output
// transform and antialiasing as playback. Keep the public clock at rest.
async function warmShots(gl, signal) {
  const yieldTask = () => new Promise(resolve => setTimeout(resolve, 4))
  const views = edit.cuts.map(frame => ({...initial, ...poseAt(slug, frame)}))
  const parallel = film.compileBeauty && gl.getExtension('KHR_parallel_shader_compile')
  const programs = []
  // Submit the actual offscreen and reflection variants before any draw
  // blocks on linking. A real draw still warms every cut in edit order.
  if (parallel) {
    for (const view of views) {
      film.update(view)
      const first = renderer.info.programs.length
      film.compileBeauty()
      programs.push(renderer.info.programs.slice(first))
      await yieldTask()
      if (signal.aborted) return
    }
  }
  if (parallel) gl.flush()
  if (film.prepareMaps) {
    await film.prepareMaps()
    if (signal.aborted) return
  }
  const deadline = performance.now() + 1500
  for (const view of views) {
    if (parallel) {
      const pending = programs.shift()
      while (performance.now() < deadline && pending.some(program => !program.isReady())) {
        await yieldTask()
        if (signal.aborted) return
        if (gl.isContextLost()) throw Error('WebGL context lost during film preparation')
      }
    } else {
      film.update(view)
      if (film.compileBeauty) film.compileBeauty()
      else renderer.compile(film.scene, film.camera)
    }
    layers.draw(view, pass => render(pass, view))
    await yieldTask()
    if (signal.aborted) return
  }
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
  if (!fence) throw Error('Unable to prepare WebGL playback')
  gl.flush()
  try {
    while (!signal.aborted) {
      const result = gl.clientWaitSync(fence, 0, 0)
      if (result === gl.WAIT_FAILED) throw Error('WebGL preparation failed')
      if (result !== gl.TIMEOUT_EXPIRED) return
      await yieldTask()
    }
  } finally {
    gl.deleteSync(fence)
  }
}

async function startScene(signal) {
  try {
    if (signal.aborted) return
    const attributes = {antialias: true, alpha: false, preserveDrawingBuffer: true}
    let context = canvas.getContext('webgl2', attributes)
    if (context?.isContextLost()) {
      const fresh = canvas.cloneNode()
      canvas.replaceWith(fresh)
      canvas = fresh
      bindCanvas()
      context = canvas.getContext('webgl2', attributes)
    }
    if (!context || context.isContextLost()) throw Error('WebGL 2 unavailable')
    renderer = new THREE.WebGLRenderer({canvas, context, antialias: true})
    renderer.setSize(edit.width, edit.height, false)
    layers = compositor(renderer, slug, edit)
    const revision = {'contour':73300802101514,'forest-delivery':134272834538914,'last-orders':138979090091944,'salt-circuit':11367552718385,'still-water':34406588789349}[slug]
    const module = await import('./scenes/' + slug + '.js?v=' + revision).catch(error => {
      failedImport = true
      throw error
    })
    if (signal.aborted) return
    const instance = await module.createFilm({THREE, renderer, assetURL, signal})
    if (signal.aborted) {
      instance.dispose()
      return
    }
    film = instance
    await film.ready
    if (signal.aborted) return
    canvas.style.visibility = 'hidden'
    await warmShots(context, signal)
    if (signal.aborted) return
    const autoplay = loading.autoplay ?? !motion.matches
    if (loading.pass) state = updateView(state, {pass: loading.pass})
    const position = loading.finish?.()
    state.ready = true
    seek(position == null ? (autoplay ? 0 : 8) : Math.floor(position * edit.fps))
    if (signal.aborted) return
    canvas.style.visibility = ''
    delete loading.autoplay
    delete loading.pass
    status()
    preview = !autoplay && position == null
    refresh()
    if (autoplay) {
      if (document.hidden) resumeWhenVisible = true
      else { play(); sound(true) }
    }
  } catch (error) {
    if (!signal.aborted) fail(error)
  }
}

function open() {
  if (pending) return pending
  // A failed module dependency is cached by the browser for this document.
  if (failedImport) return location.reload()
  if (!firstOpen || !loading.startTimer) {
    status('Loading 3D film…')
    loading.startTimer?.()
  }
  firstOpen = false
  session = new AbortController()
  const {signal} = session
  pending = Promise.resolve().then(() => startScene(signal))
  return pending
}

function capture(frame = state.frame) {
  pause()
  seek(frame)
  if (!state.ready) throw Error('Scene unavailable')
  return canvas.toDataURL('image/png')
}

function bindDrag(node, move) {
  let drag
  node.onpointerdown = event => {
    if (!state.ready || !event.isPrimary || event.button !== 0) return
    node.setPointerCapture(event.pointerId)
    drag = {id: event.pointerId, ...scenePoint(event), yaw: state.yaw, pitch: state.pitch}
  }
  node.onpointermove = event => {
    if (!state.ready || drag?.id !== event.pointerId) return
    drag.lastX = event.clientX
    drag.lastY = event.clientY
    move(drag, event)
  }
  node.onpointerup = event => {
    if (drag?.id !== event.pointerId) return
    const changed = event.clientX !== (drag.lastX ?? drag.x) || event.clientY !== (drag.lastY ?? drag.y)
    if (state.ready && changed) move(drag, event)
    drag = undefined
  }
  node.onpointercancel = node.onlostpointercapture = event => {
    if (drag?.id === event.pointerId) drag = undefined
  }
}

function bindCanvas() {
  bindDrag(canvas, (drag, event) => {
    const {x,y} = scenePoint(event)
    const scale = Math.PI / canvas.clientWidth
    root.dataset.inspected = 'true'
    inspect({
      yaw: drag.yaw + (x - drag.x) * scale,
      pitch: drag.pitch + (drag.y - y) * scale
    }, true)
  })
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    if (session) fail(Error('WebGL context lost'))
  })
}

bindCanvas()
bindDrag(find('[data-divider]'), (drag, event) => {
  const bounds = sceneRect(canvas)
  inspect({split: (scenePoint(event).x - bounds.left) / bounds.width}, true)
})

function startPlayback() {
  play()
  sound(true)
}
const toggle = () => state.playing ? pause() : startPlayback()
button('replay').onclick = () => {
  pause()
  reset()
  seek(0)
  startPlayback()
}
button('play').onclick = toggle
button('previous').onclick = () => step(-1)
button('next').onclick = () => step(1)
button('reset').onclick = reset
find('[data-camera]').onclick = () => inspect({yaw:0, pitch:0})
button('sound').onclick = () => sound()
button('retry').onclick = async () => {
  if (pending) return location.reload()
  await open()
  if (state.ready) canvas.focus()
}
for (const shot of shots) {
  shot.onclick = () => {
    pause()
    seek(edit.cuts[Number(shot.dataset.shot)])
  }
}
for (const pass of passes) pass.onclick = () => setPass(pass.dataset.pass)
slider('frame').max = edit.frames - 1
slider('frame').oninput = event => {
  const frame = event.target.valueAsNumber
  pause()
  seek(frame, true)
}
slider('light').oninput = event => inspect({light: event.target.valueAsNumber * Math.PI / 180}, true)
slider('rate').oninput = event => {
  const next = event.target.valueAsNumber
  const resume = state.playing
  pause()
  rate = next
  if (resume) play()
  else refresh()
}
slider('split').oninput = event => inspect({split: event.target.valueAsNumber / 100}, true)
slider('intensity').oninput = event => inspect({intensity: event.target.valueAsNumber / 100}, true)

document.addEventListener('keydown', event => {
  const {key, target} = event
  if (!state.ready || event.altKey || event.ctrlKey || event.metaKey || sliderOwnsKey(target, key)) return
  if (target.matches('input,button,a,summary') && (key === ' ' || key === 'Home' || key === 'End')) return
  const keys = {
    ArrowLeft: () => step(-1), ArrowRight: () => step(1),
    ArrowUp: () => step(1), ArrowDown: () => step(-1),
    a: () => orbit(state.yaw - .12, state.pitch),
    d: () => orbit(state.yaw + .12, state.pitch),
    w: () => orbit(state.yaw, state.pitch + .1),
    s: () => orbit(state.yaw, state.pitch - .1),
    ',': () => step(-1), '.': () => step(1),
    Home: reset, ' ': toggle
  }
  if (Object.hasOwn(keys, key)) {
    event.preventDefault()
    keys[key]()
  }
})

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    const resume = state.playing
    pause()
    resumeWhenVisible = resume
  } else if (resumeWhenVisible) {
    resumeWhenVisible = false
    startPlayback()
  }
})
motion.addEventListener('change', () => {
  if (!motion.matches) return
  // A failed start can leave a queued play choice for in-place retry.
  if (!state.ready) loading.autoplay = false
  pause()
})
window.addEventListener('pagehide', release)
window.addEventListener('pageshow', event => { if (event.persisted) open() })

window.atelierPlayer = {
  open, seek, play, pause, step, orbit, reset, setPass, setLight, setIntensity, setSplit, sound, capture, release,
  get canvas() { return canvas },
  get state() {
    return {...state, rate, elapsed: state.playing ? elapsed() % duration : offset, interval, renderTime}
  }
}
open()
