// The same controls work before WebGL takes over and on the live canvas.
const view = document.querySelector('[data-viewer]')
const page = document.documentElement
const buttons = [...view.querySelectorAll('[data-expand]')]
const icon = paths => '<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">' + paths + '</svg>'
const camera = icon('<path fill-rule="evenodd" d="M3 6h3l2-3h8l2 3h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm9 2a5 5 0 1 0 0 10 5 5 0 1 0 0-10Zm0 2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5Z"/>')
const playback = icon('<path class="pause" d="M4 3h6v18H4zM14 3h6v18h-6z"/><path class="resume" d="M5 2 22 12 5 22Z"/>')
const line = d => icon('<path fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" d="'+d+'"/>')
const expand = line('M9 4H4v5M15 4h5v5M4 15v5h5M15 20h5v-5')
const collapse = line('M4 9h5V4M20 9h-5V4M9 20v-5H4M15 20v-5h5')
for (const button of view.querySelectorAll('[data-camera]')) {
  button.innerHTML = camera + '<span>Reset camera</span>'
  button.title = 'Restore the original camera without changing playback'
}
for (const button of view.querySelectorAll('[data-play]')) button.innerHTML = playback
for (const button of view.querySelectorAll('[data-replay]')) {
  button.title = 'Replay'
  button.innerHTML = line('M4 4v6h6M4 10a8.2 8.2 0 1 1 1.7 7.6') + '<span>Replay</span>'
}

// Chrome can suppress the click from a quick tap just after orbiting or scrubbing.
// Only consume a single, stationary tap released over the same control.
function guardDragTap(button){
  let start
  function stationary(t){
    return start&&t.identifier===start.identifier&&
      Math.hypot(t.clientX-start.clientX,t.clientY-start.clientY)<10
  }
  button.addEventListener('touchstart',e=>{
    start=e.touches.length===1?e.touches[0]:null
  },{passive:true})
  button.addEventListener('touchmove',e=>{
    if(e.touches.length!==1||!stationary(e.touches[0]))start=null
  },{passive:true})
  button.addEventListener('touchcancel',()=>{start=null})
  button.addEventListener('touchend',e=>{
    const t=e.changedTouches[0],tap=stationary(t)
    start=null
    if(!tap||e.touches.length||!e.cancelable||e.defaultPrevented)return
    if(!button.contains(document.elementFromPoint(t.clientX,t.clientY)))return
    e.preventDefault()
    button.click()
  },{passive:false})
}
for (const button of view.querySelectorAll('[data-camera],#exit,.passes button,#restore,#roll')) {
  guardDragTap(button)
}

// Map a physical touch back into landscape coordinates. Use the same space
// for the hit rectangle, including when a fixed-aspect film is cropped.
export function scenePoint(event) {
  return view.classList.contains('turned')
    ? {x:event.clientY, y:innerWidth-event.clientX}
    : {x:event.clientX, y:event.clientY}
}
export function sceneRect(element) {
  const r = element.getBoundingClientRect()
  return view.classList.contains('turned')
    ? {left:r.top, top:innerWidth-r.right, width:r.height, height:r.width, bottom:innerWidth-r.left}
    : r
}

// Native sliders can follow physical X after a CSS rotation. Keep keyboard
// input native, but track the full pointer stroke in the displayed direction.
export function trackRange(control, {always=false, inset=8, start}={}) {
  let active
  const enabled = () => always || view.classList.contains('turned')
  function slide(event) {
    if (event.pointerId !== active || control.disabled) return
    const rect = sceneRect(control)
    const t = (scenePoint(event).x - rect.left - inset) / (rect.width - 2*inset)
    const before = control.value
    control.valueAsNumber = Number(control.min) + Math.max(0, Math.min(1,t)) * (control.max - control.min)
    if (before !== control.value) control.dispatchEvent(new Event('input', {bubbles:true}))
  }
  control.addEventListener('touchstart', event => {
    if (enabled() && event.cancelable && event.touches.length === 1) event.preventDefault()
  }, {passive:false})
  control.onpointerdown = event => {
    if (!enabled() || !event.isPrimary || event.button !== 0 || control.disabled) return
    event.preventDefault()
    active = event.pointerId
    control.setPointerCapture(active)
    control.focus({preventScroll:true})
    start?.()
    slide(event)
  }
  control.onpointermove = slide
  control.onpointerup = event => {
    if (event.pointerId !== active) return
    slide(event)
    active = undefined
    control.dispatchEvent(new Event('change', {bubbles:true}))
  }
  control.onpointercancel = control.onlostpointercapture = event => {
    if (event.pointerId === active) active = undefined
  }
}
if (!view.matches('#studio,[data-viewer=field]')) {
  for (const control of view.querySelectorAll('input[type=range]')) trackRange(control)
}

const home = document.querySelector('.bm-home')
const anchor = document.createComment('home position')
const actions = document.createElement('div')
actions.className = 'view-actions'
view.append(actions)
function action(text, toggle) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = text
  button.onclick = toggle
  guardDragTap(button)
  actions.append(button)
  return button
}
const fit = action('Fit frame', () => {
  const fitted = view.classList.toggle('fitted')
  fit.textContent = fitted ? 'Fill screen' : 'Fit frame'
})
const panel = action('Controls', () => {
  const shown = view.classList.toggle('show-tools')
  panel.setAttribute('aria-expanded', shown)
})
panel.setAttribute('aria-expanded', 'false')
panel.setAttribute('aria-label', 'Scene controls')
const portrait = matchMedia('(orientation: portrait)')
const mobile = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
let active = false, native = false, locked = false, trigger
const outside = []
function orient() {
  view.classList.toggle('turned', active && mobile && portrait.matches)
}
function refresh() {
  for (const button of buttons) {
    button.title = active ? 'Exit fullscreen' : 'Fullscreen'
    button.setAttribute('aria-label', button.title)
    button.setAttribute('aria-pressed', active)
    button.innerHTML = active ? collapse : expand
    button.hidden = false
  }
}
function finish() {
  if (!active) return
  active = native = false
  if (locked) {
    locked = false
    try { screen.orientation.unlock() } catch {}
  }
  if (anchor.isConnected) anchor.replaceWith(home)
  for (const element of outside.splice(0)) element.inert = false
  page.classList.remove('view-open')
  view.classList.remove('expanded','turned','show-tools','fitted')
  fit.textContent = 'Fit frame'
  panel.setAttribute('aria-expanded','false')
  refresh()
  view.dispatchEvent(new Event('viewerchange'))
  trigger.focus({preventScroll:true})
}
async function toggle(button) {
  if (active) {
    if (native && document.fullscreenElement === page) {
      try { await document.exitFullscreen() } catch {}
    }
    finish()
    return
  }
  active = true
  trigger = button
  // Request the document so the inner viewer remains transformable even
  // under the browser's !important fullscreen rules.
  const request = document.fullscreenEnabled && page.requestFullscreen
  if (home && !view.contains(home)) {
    home.before(anchor)
    view.append(home)
  }
  for (let node = view; node !== document.body; node = node.parentElement) {
    for (const other of node.parentElement.children) {
      if (other !== node && !other.inert && other instanceof HTMLElement) {
        other.inert = true
        outside.push(other)
      }
    }
  }
  page.classList.add('view-open')
  view.classList.add('expanded')
  orient()
  view.dispatchEvent(new Event('viewerchange'))
  refresh()
  if (!request) return
  try {
    await page.requestFullscreen({navigationUI:'hide'})
    if (!active || document.fullscreenElement !== page) return
    native = true
    if (mobile && screen.orientation?.lock) {
      await screen.orientation.lock('landscape')
      if (active) locked = true
      else screen.orientation.unlock()
    }
  } catch {
    // Browser denied fullscreen or landscape lock. Keep the in-page view
    // and rotate it for as long as the physical viewport stays portrait.
  }
}
for (const button of buttons) button.onclick = () => toggle(button)
refresh()
portrait.addEventListener('change', orient)
document.addEventListener('fullscreenchange', () => {
  if (active && document.fullscreenElement === page) native = true
  else if (native) finish()
})
document.addEventListener('keydown', event => {
  if (!active || event.key !== 'Escape' || document.querySelector('dialog[open]')) return
  event.stopImmediatePropagation()
  event.preventDefault()
  toggle(trigger)
}, true)
window.addEventListener('pagehide', finish)
