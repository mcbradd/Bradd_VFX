const get = id => document.getElementById(id)
const scene = get('scene').getContext('2d')
const detail = get('detail').getContext('2d')
const seek = get('seek'), play = get('play'), split = get('split')
const buttons = [...document.querySelectorAll('[data-mode]')]
const keys = ['damaged','direct','aligned','lama']
const plates = []
let mode = 2, rows, playing = false, start, request

function draw() {
  const n = Number(seek.value)
  const image = plates[n >> 3]
  if (!image || !rows) return
  const y = (n % 8) * 352
  const crops = [[544,y], [688,y], [544,y+144], [688,y+144], [320,y+83]]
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

function tick(now) {
  const next = Math.max(0,Math.floor((now-start)*.016)) % rows.length
  if (next !== Number(seek.value)) {
    seek.value = next
    draw()
  }
  request = requestAnimationFrame(tick)
}
function playback(state) {
  playing = state
  cancelAnimationFrame(request)
  play.textContent = state ? 'Pause' : 'Play'
  if (state) {
    start = performance.now() - seek.value * 62.5
    request = requestAnimationFrame(tick)
  }
}
play.onclick = () => playback(!playing)
seek.oninput = () => { playback(false); draw() }
split.oninput = draw
document.addEventListener('visibilitychange', () => { if (document.hidden) playback(false) })
buttons.forEach((button,i) => button.onclick = () => {
  mode = i
  buttons.forEach(b => b.setAttribute('aria-pressed',String(b === button)))
  draw()
})

async function load(i) {
  const image = new Image()
  image.src = 'pilot-' + i + '.webp'
  await image.decode()
  plates[i] = image
}
try {
  const [data] = await Promise.all([fetch('pilot.json').then(r=>r.json()),load(0)])
  rows = data
  draw()
  await Promise.all([1,2,3].map(load))
  play.disabled = seek.disabled = false
  if (!document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) playback(true)
} catch {
  get('label').textContent = 'Plate unavailable · reload to retry'
}
