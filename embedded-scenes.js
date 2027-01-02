// These standalone projects mount and replace their own canvases.
// Watch their public loading states, keeping indicators inside each scene.
const suite = document.documentElement.dataset.suite
function show(host, state){
  if(!host)return
  let label = host.querySelector(':scope > .sceneLamp')
  if(!state){label?.remove();return}
  if(!label){
    label = document.createElement('span')
    label.className = 'sceneLamp'
    label.setAttribute('role','status')
    host.append(label)
  }
  if(label.dataset.state === state)return
  label.dataset.state = state
  label.textContent = state === 'live' ? 'Realtime 3D' : 'Loading 3D Scene'
}
const find = selector => document.querySelector(selector)
function refresh(){
  switch(suite){
    case 'terrain': {
      const message = find('.wb-loading')?.textContent || ''
      const frame = find('.wb-scene-frame')
      show(find('#startup'), !frame && !find('#startup').hidden && 'loading')
      show(frame, /^Unable/.test(message) && !message.includes('Showing') ? null :
        message.startsWith('Loading') || !find('#view[data-engine]') ? 'loading' : 'live')
      const model = find('.wb-studio-canvas')
      if(model)show(model.parentElement, !model.hidden && (model.dataset.engine && !find('.wb-studio-status')?.textContent.startsWith('Loading') ? 'live' : 'loading'))
      break
    }
    case 'classroom':
      show(find('.scene-shell'), !find('.scene-error') && (find('.scene-loading') ? 'loading' : 'live'))
      break
    case 'game':
      show(find('#arena'), find('#arena canvas') ? 'live' : 'loading')
      break
    case 'eskate': {
      const studio = find('.studio:has(canvas)')
      const state = studio?.closest('[data-state]')?.dataset.state
      show(studio, state !== 'static' && (state === 'ready' ? 'live' : 'loading'))
      break
    }
    case 'atelier':
      for(const el of [find('#model-space'),find('#material').parentElement])show(el, el.dataset.scene)
  }
}
let scheduled = false
new MutationObserver(()=>{
  if(scheduled)return
  scheduled = true
  requestAnimationFrame(()=>{scheduled=false;refresh()})
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['data-state','data-scene','data-engine','hidden']})
refresh()
