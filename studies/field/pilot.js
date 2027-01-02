import {scenePoint,sceneRect} from '../../scene-ui.js?v=1'
import {platePosition, exposure, frameMs, registration, inspectCrop, cropSize} from '../principles/pilot.mjs?v=1'
const get = id => document.getElementById(id)
const scene = get('scene').getContext('2d')
const detail = get('detail').getContext('2d')
const seek = get('seek'), play = get('play'), split = get('split')
const buttons = [...document.querySelectorAll('[data-mode]')]
const keys = ['damaged','direct','aligned','lama']
const plates = []
let opening
let mode = 2, rows, playing = false, start, request, available = 0

let interpolate, midpoint = false, moving = false

function draw() {
  midpoint = false
  const n = Number(seek.value)
  const {image,y,crops} = source(n)
  if (!image || !rows) return
  scene.drawImage(image,0,y,544,352,0,0,544,352)
  scene.drawImage(image,...crops[mode],144,144,320,83,144,144)
  detail.drawImage(image,...crops[mode],144,144,0,0,144,144)
  const width = Math.round(144 * split.value / 100)
  if (width) detail.drawImage(image,...crops[0],width,144,0,0,width,144)
  get('rule').style.left = split.value + '%'
  get('frame').value = 'F ' + String(rows[n].frame).padStart(3,'0')
  get('score').textContent = (mode === 4 ? 0 : rows[n][keys[mode]]).toFixed(2)
  get('label').textContent = get('result').textContent = buttons[mode].textContent
  if (panel.open) showFit(n)
}

// Read the lossless crops on demand. Keep the comparison independent of the
// split position and avoid the cost of reading back a playback canvas.
const fits = new Map()
const panel = get('registration')
function showFit(n) {
  if (!rows) return
  if (!fits.has(n)) {
    const {image,crops} = source(n)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = cropSize
    const scratch = canvas.getContext('2d',{willReadFrequently:true})
    function read(index) {
      scratch.drawImage(image,...crops[index],cropSize,cropSize,0,0,cropSize,cropSize)
      return scratch.getImageData(0,0,cropSize,cropSize).data
    }
    const fit = registration(rows[n])
    const result = inspectCrop(read(2),read(4))
    fits.set(n, 'Frame ' + rows[n].frame + ' · Donor shift ' + fit.displacement.toFixed(2) +
      ' px · Rim correlation ' + rows[n].ecc.toFixed(4) + ' · Seam error ' +
      result.seam.toFixed(2) + ' · Peak channel bias ' + result.maximumBias.toFixed(2))
  }
  get('fit').textContent = fits.get(n)
}
panel.ontoggle = () => {
  if (!panel.open || !rows) return
  playback(false)
  showFit(Number(seek.value))
}

function source(n) {
  const {sheet,y,crops} = platePosition(n, Boolean(opening))
  const image = n === 0 && opening ? opening : plates[sheet]
  return {image,y,crops}
}

function tick(now) {
  const {next,completedMs,adjacent} = exposure(now-start,available,moving)
  // Keep the loop clock local so newly decoded frames extend the current lap.
  start += completedMs
  interpolate?.prime?.(next,mode,available)
  // Start on a prepared pair. An incomplete last plate has no right
  // neighbor and cannot yet use the full-loop wrap field.
  if (interpolate && !moving && adjacent && (!interpolate.ready || interpolate.ready(next,mode))) {
    moving = true
    if (available === rows.length) get('rate').textContent = '32 FPS'
  }
  const middle = exposure(now-start,available,moving).middle
  if (next !== Number(seek.value) || Boolean(middle) !== midpoint) {
    seek.value = next
    if (middle) {
      try {
        interpolate(next,mode,Number(split.value))
        midpoint = true
        get('frame').value = 'F ' + String(rows[next].frame).padStart(3,'0') + '½'
        get('score').textContent = '—'
        if (panel.open) get('fit').textContent = 'Pause to inspect the aligned source frame.'
      } catch {
        interpolate.stop?.()
        interpolate = null
        moving = false
        get('rate').textContent = '16 FPS'
        draw()
      }
    } else draw()
  }
  request = requestAnimationFrame(tick)
}
function playback(state) {
  playing = state
  cancelAnimationFrame(request)
  play.setAttribute('aria-label',state ? 'Pause' : 'Play')
  if (!state && midpoint) draw()
  if (state) {
    start = performance.now() - seek.value * frameMs
    request = requestAnimationFrame(tick)
  }
}
play.onclick = () => playback(!playing)
document.addEventListener('breakdownopen',({detail})=>{
  const resume = playing || (play.disabled && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  playback(false)
  Object.assign(detail,{key:'pilot',title:'Borrowing time',resume:()=>{
    if (resume && !play.disabled) playback(true)
  }})
})
seek.oninput = () => { playback(false); draw() }
split.oninput = draw
// A native slider thumb sits at mid-height, far above the visible grip.
// Track the full surface directly, leaving native keyboard and AT controls intact.
function track(surface, input) {
  let active = null
  function move(event) {
    if (event.pointerId !== active) return
    const box = sceneRect(surface)
    input.value = (scenePoint(event).x - box.left) / box.width * Number(input.max || 100)
    input.dispatchEvent(new Event('input', {bubbles:true}))
  }
  surface.onpointerdown = event => {
    if (event.button !== 0 || active !== null || input.disabled) return
    event.preventDefault()
    active = event.pointerId
    surface.setPointerCapture(active)
    input.focus({preventScroll:true})
    move(event)
  }
  surface.onpointermove = move
  surface.onpointerup = event => {
    if (active !== event.pointerId) return
    move(event)
    active = null
    input.dispatchEvent(new Event('change', {bubbles:true}))
  }
  surface.onlostpointercapture = surface.onpointercancel = event => {
    if (event.pointerId === active) active = null
  }
}
track(split.parentElement, split)
track(seek.parentElement, seek)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelAnimationFrame(request)
  else if (playing) playback(true)
})
buttons.forEach((button,i) => button.onclick = () => {
  mode = i
  buttons.forEach(b => b.setAttribute('aria-pressed',String(b === button)))
  draw()
})

async function decode(name) {
  const url = 'pilot-' + name + '.webp'
  const image = new Image()
  // The head starts the continuation. Reuse the same bytes even if
  // the bitmap decoder fails and a native image must decode the atlas.
  let objectURL
  if (typeof createImageBitmap === 'function') {
    const blob = name === 'rest' ? await pilotStart.rest :
      await fetch(url).then(r => r.ok ? r.blob() : null)
    if (!blob) throw Error('Missing atlas')
    try { return await createImageBitmap(blob) } catch {
      objectURL = URL.createObjectURL(blob)
    }
  }
  try {
    image.src = objectURL || url
    await image.decode()
    return image
  } finally {
    if (objectURL) URL.revokeObjectURL(objectURL)
  }
}

async function load(i) {
  plates[i] = await decode(i)
  if (i === 0) opening = null
}

async function loadOpening() {
  opening = await pilotStart.first
  pilotStart.first = null
  if (!opening) await load(0)
}

async function loadRest() {
  const image = await decode('rest').catch(() => null)
  pilotStart.rest = null
  if (image) plates[0] = image
  else await load(0)
}
function extend() {
  available = 0
  while (available < rows.length && plates[available >> 3]) available += 8
  if (!available && opening) available = 1
  seek.max = available - 1
  get('rate').textContent = available === rows.length ? (moving ? '32 FPS' : '16 FPS') : available + '/' + rows.length
}

async function boot() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const first = Promise.all([fetch('pilot.json').then(r=>r.json()),loadOpening()])
  // Start independent requests without delaying the opening or waiting for
  // the final atlas. No motion data is needed for reduced-motion inspection.
  if (!reduced.matches) import('./motion.js?v=3')
    .then(m => m.prepare(source, scene, detail))
    .then(render => { interpolate = render }).catch(() => {})
  const [data] = await first
  rows = data
  extend()
  draw()
  play.disabled = seek.disabled = false
  if (!reduced.matches && !document.getElementById("vfx-gallery")) playback(true)
  // Only contiguous frames are playable. Give the first eight the whole
  // image budget before requesting the three larger remaining atlases.
  const lead = opening ? loadRest() : Promise.resolve()
  const pending = [lead, ...[1,2,3].map(i => lead.then(() => load(i)))]
  const results = await Promise.allSettled(pending.map(task => task.then(extend)))
  if (results.some(r => r.status === 'rejected')) {
    get('rate').textContent = available + '/' + rows.length
    const notice = document.createElement('p')
    notice.textContent = 'Only ' + available + ' frames loaded. Reload to retry.'
    seek.parentElement.after(notice)
  }
}
boot().catch(() => {
  get('label').textContent = 'Plate unavailable · reload to retry'
})
