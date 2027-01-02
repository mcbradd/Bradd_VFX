// Follow the presented layer. An initialized renderer may still be warming
// shaders or drawing under a moving preview.
const viewer = document.querySelector('[data-viewer]')
const kind = viewer.dataset.viewer
const find = selector => document.querySelector(selector)
const host = {home:viewer, lab:find('#screen'), arm:find('main')}[kind] || find('#stage')
let canvas = host.querySelector('canvas')
const status = find('#mode, #status, .loading')
const progress = status?.querySelector('progress')
const preview = find('#preview')
const lamp = document.createElement('span')
lamp.className = 'sceneLamp'
lamp.setAttribute('role','status')
host.append(lamp)
let lost = false
function update(){
  if(kind === 'film' && !canvas.isConnected){
    canvas = host.querySelector('canvas')
    lost = false
  }
  let live, unavailable = false
  switch(kind){
    case 'home':
      live = canvas.classList.contains('active')
      unavailable = !live && !progress.isConnected
      break
    case 'gallery':
      live = viewer.classList.contains('ready')
      unavailable = viewer.classList.contains('inactive')
      break
    case 'lab':
      live = canvas.classList.contains('live') && preview.hidden
      unavailable = canvas.hidden && !progress.isConnected
      break
    case 'film':
      live = status.hidden
      unavailable = !live && !status.querySelector('button').hidden && /failed|unavailable|cannot|could not|requires WebGL/i.test(status.textContent)
      break
    default:
      live = status.hidden
      unavailable = /unable|failed|could not/i.test(status.textContent)
  }
  lamp.hidden = unavailable || !!find('[data-capture],body.capture')
  const state = live && !lost ? 'live' : 'loading'
  if(lamp.dataset.state !== state){
    lamp.dataset.state = state
    lamp.textContent = state === 'live' ? 'Realtime 3D' : 'Loading 3D Scene'
  }
  const fraction = progress?.position ?? Number(host.dataset.prepared || 0)
  lamp.style.setProperty('--filled', Math.max(.08, fraction)*100+'%')
}
const observer = new MutationObserver(update)
for(const node of [viewer, canvas, host, progress, preview, status, status?.querySelector('button')]){
  if(node) observer.observe(node,{attributes:true,attributeFilter:['hidden','class','value','data-prepared'],childList:node===status || node===host})
}
host.addEventListener('webglcontextlost',()=>{lost=true;update()},true)
host.addEventListener('webglcontextrestored',()=>{lost=false;requestAnimationFrame(update)},true)
update()
