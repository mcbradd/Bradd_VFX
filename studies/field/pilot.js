const get = id => document.getElementById(id)
const scene = get('scene').getContext('2d')
const detail = get('detail').getContext('2d')
const seek = get('seek'), play = get('play'), split = get('split')
const buttons = [...document.querySelectorAll('[data-mode]')]
const keys = ['damaged','direct','aligned','lama']
const plates = []
let opening
let mode = 2, rows, playing = false, start, request, available = 0

let interpolate, midpoint = false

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
}

function cropPositions(y) {
  return [[544,y], [688,y], [544,y+144], [688,y+144], [320,y+83]]
}

function source(n) {
  const image = n === 0 && opening ? opening : plates[n >> 3]
  const y = (n % 8 - (opening && n > 0 && n < 8 ? 1 : 0)) * 352
  return {image,y,crops: cropPositions(y)}
}

function tick(now) {
  const elapsed = Math.max(0, Math.floor((now-start)*.016))
  const next = elapsed % available
  // Keep the loop clock local so newly decoded frames extend the current lap.
  start += (elapsed - next) * 62.5
  interpolate?.prime?.(next,mode)
  const middle = interpolate && (now-start) >= (next+.5)*62.5
  if (next !== Number(seek.value) || Boolean(middle) !== midpoint) {
    seek.value = next
    if (middle) {
      try {
        interpolate(next,mode,Number(split.value))
        midpoint = true
        get('frame').value = 'F ' + String(rows[next].frame).padStart(3,'0') + '½'
        get('score').textContent = '—'
      } catch {
        interpolate.stop?.()
        interpolate = null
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
  play.textContent = state ? 'Pause' : 'Play'
  if (!state && midpoint) draw()
  if (state) {
    start = performance.now() - seek.value * 62.5
    request = requestAnimationFrame(tick)
  }
}
play.onclick = () => playback(!playing)
seek.oninput = () => { playback(false); draw() }
split.oninput = draw
// A native slider thumb sits at mid-height, far above the visible grip.
// Track the full surface directly, leaving native keyboard and AT controls intact.
function track(surface, input) {
  let active = null
  function move(event) {
    if (event.pointerId !== active) return
    const box = surface.getBoundingClientRect()
    input.value = (event.clientX - box.left) / box.width * Number(input.max || 100)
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
document.addEventListener('visibilitychange', () => { if (document.hidden) playback(false) })
buttons.forEach((button,i) => button.onclick = () => {
  mode = i
  buttons.forEach(b => b.setAttribute('aria-pressed',String(b === button)))
  draw()
})

async function decode(name) {
  const image = new Image()
  image.src = 'pilot-' + name + '.webp'
  await image.decode()
  return image
}

async function load(i) {
  plates[i] = await decode(i)
  if (i === 0) opening = null
}

async function loadOpening() {
  try {
    opening = await decode('opening')
  } catch {
    await load(0)
  }
}

async function loadRest() {
  try {
    plates[0] = await decode('rest')
  } catch {
    await load(0)
  }
}
function extend() {
  available = 0
  while (available < rows.length && plates[available >> 3]) available += 8
  if (!available && opening) available = 1
  seek.max = available - 1
  get('rate').textContent = available === rows.length ? '16 FPS' : available + '/' + rows.length
}

async function boot() {
  const [data] = await Promise.all([fetch('pilot.json').then(r=>r.json()),loadOpening()])
  rows = data
  extend()
  draw()
  play.disabled = seek.disabled = false
  if (!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) playback(true)
  // Decode in parallel, exposing only the contiguous range even on a slow link.
  const pending = [1,2,3].map(i => load(i).then(extend))
  if (opening) pending.unshift(loadRest().then(extend))
  const results = await Promise.allSettled(pending)
  if (available === rows.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    import('./motion.js?v=2').then(m => m.prepare(source, scene, detail)).then(render => {
      interpolate = render
      get('rate').textContent = '32 FPS'
    }).catch(() => {})
  }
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
