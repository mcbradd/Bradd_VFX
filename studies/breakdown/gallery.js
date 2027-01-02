// One player for all three scene viewers. Only the selected take loads a movie.
import {notes} from './notes.js?v=swell2'
const media=file=>{
  const url=new URL('./media/'+file,import.meta.url)
  if(file.startsWith('water-'))url.searchParams.set('v','swell2')
  if(file.startsWith('ashfall-'))url.searchParams.set('v','2701011417')
  if(file.startsWith('orrery-'))url.searchParams.set('v','27010207')
  return url.href
}
const icon=(path)=>`<svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="${path}"/></svg>`
const arrow='M14 5l-7 7 7 7'
const play='<svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22" fill="currentColor"><path d="M6 3v18l14-9z"/></svg>'
const pause=icon('M8 4v16M16 4v16')
const remembered=new Map()

export function openGallery(key,title,trigger,resume){
  const entries=notes[key]
  if(!entries?.length)throw new Error('Missing breakdown for '+key)
  const dialog=document.createElement('dialog')
  dialog.id='vfx-gallery'
  dialog.setAttribute('aria-label',title+' VFX Breakdown')
  // Keep the players’ own video, range, transport and heading styles separate.
  const host=document.createElement('div')
  host.style.visibility='hidden'
  const root=host.attachShadow({mode:'open'})
  dialog.append(host)
  root.innerHTML=`
    <link rel="stylesheet" href="${new URL('./gallery.css',import.meta.url)}">
    <div class="top">
      <button id="close" autofocus>${icon('M21 12H3m8-8-8 8 8 8')}<span></span></button>
      <h2>VFX Breakdown</h2>
    </div>
    <div class="layout">
      <section aria-label="Isolated effect">
        <div class="picture">
          <video muted loop playsinline preload="metadata"></video>
          <div id="message" role="status" hidden></div>
          <button hidden id="retry">Retry clip</button>
        </div>
        <div class="player">
          <button id="play" aria-label="Play effect">${play}</button>
          <input type="range" aria-label="Effect time" min="0" max="1" step="any" value="0" disabled>
          <output>0.00 s</output>
          <button id="speed" aria-label="Playback speed" title="Change playback speed">1×</button>
        </div>
      </section>
      <nav aria-label="Effects">
        <div class="index">
          <span></span>
          <button id="browse" aria-expanded="false" aria-controls="effects">${icon('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')}<b>All effects</b></button>
          <button id="prev" aria-label="Previous effect">${icon(arrow)}</button>
          <button id="next" aria-label="Next effect">${icon(arrow)}</button>
        </div>
        <div class="strip" id="effects"></div>
      </nav>
      <article aria-live="polite" aria-atomic="true">
        <h3></h3>
        <p class="lead"></p>
        <h4>How I built it</h4>
        <div class="steps"></div>
        <a target="_blank" rel="noopener">View source ${icon('M5 19 19 5H6m13 0v13')}</a>
      </article>
    </div>`
  const el=s=>root.querySelector(s)
  const film=el('video'),seek=el('input'),strip=el('.strip')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const browse=el('#browse')
  let index=remembered.get(key)||0,auto=!motion.matches,rate=1,timer,raf
  el('#close span').textContent=title
  el('#close').setAttribute('aria-label','Back to '+title)
  el('#close').onclick=()=>dialog.close()
  function clock(){
    const t=film.currentTime
    seek.value=t
    seek.setAttribute('aria-valuetext',t.toFixed(2)+' seconds')
    el('output').textContent=t.toFixed(2)+' s'
    seek.style.setProperty('--done',(100*t/seek.max)+'%')
  }
  function progress(){
    clock()
    if(!film.paused)raf=requestAnimationFrame(progress)
  }
  function state(){
    cancelAnimationFrame(raf)
    const label=film.paused?'Play effect':'Pause effect'
    el('#play').setAttribute('aria-label',label)
    el('#play').title=label
    el('#play').innerHTML=film.paused?play:pause
    progress()
  }
  function toggle(on){
    auto=on
    if(on)film.play().catch(state)
    else film.pause()
  }
  el('#play').onclick=film.onclick=()=>toggle(film.paused)
  el('#speed').onclick=()=>{
    rate=rate===1?.5:rate===.5?.25:1
    film.playbackRate=rate
    el('#speed').textContent=rate+'×'
    el('#speed').setAttribute('aria-label','Playback speed '+rate+'×')
  }
  function grid(show){
    el('.layout').classList.toggle('grid',show)
    browse.setAttribute('aria-expanded',String(show))
    el('#browse b').textContent=show?'Back to clip':'All effects'
    dialog.scrollTop=0
  }
  function centerActive(){
    const active=strip.children[index]
    strip.scrollTo({left:active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2,behavior:'instant'})
  }
  browse.onclick=()=>{
    const show=browse.getAttribute('aria-expanded')==='false'
    grid(show)
    if(show)film.pause()
    else {
      centerActive()
      toggle(auto)
    }
  }
  film.onplay=film.onpause=state
  film.onloadedmetadata=()=>{
    film.playbackRate=rate
    seek.disabled=false
    seek.max=film.duration
    clock()
  }
  seek.oninput=()=>{toggle(false);film.currentTime=Number(seek.value);clock()}
  const message=el('#message')
  film.oncanplay=()=>{
    clearTimeout(timer)
    message.hidden=true
    el('#play').disabled=false
  }
  film.onerror=()=>{
    clearTimeout(timer)
    message.hidden=el('#retry').hidden=false
    message.textContent='Clip unavailable'
    el('#play').disabled=seek.disabled=true
  }
  el('#retry').onclick=()=>select(index)
  function select(i){
    const expanded=browse.getAttribute('aria-expanded')==='true'
    if(expanded)grid(false)
    index=(i+entries.length)%entries.length
    remembered.set(key,index)
    const [id,name,lead,steps,path]=entries[index]
    const file=key+'-'+id
    el('h3').textContent=name
    el('.lead').textContent=lead
    el('.steps').replaceChildren(...steps.map(text=>{
      const p=document.createElement('p')
      p.textContent=text
      return p
    }))
    const source=path.startsWith('../')?path.slice(3):'studies/'+path
    el('a').href='https://github.com/mcbradd/Bradd_VFX/blob/main/'+source
    el('.index span').textContent='Effect '+(index+1)+' of '+entries.length
    const active=strip.children[index]
    for(const button of strip.children)button.setAttribute('aria-pressed',String(button===active))
    if(expanded)centerActive()
    else strip.scrollLeft=active.offsetLeft-(strip.clientWidth-active.offsetWidth)/2
    dialog.scrollTop=0
    el('article').scrollTop=0
    el('#retry').hidden=message.hidden=true
    clearTimeout(timer)
    el('#play').disabled=false
    timer=setTimeout(()=>{
      message.textContent='Loading clip…'
      message.hidden=false
    },500)
    film.setAttribute('aria-label',name+'. '+lead)
    film.poster=media(file+'.webp')
    film.src=media(file+'.mp4')
    seek.disabled=true
    clock()
    toggle(auto)
  }
  entries.forEach(([id,name],i)=>{
    const button=document.createElement('button')
    const poster=new Image()
    poster.alt=''
    poster.src=media(key+'-'+id+'.webp')
    button.append(poster,name)
    button.onclick=()=>select(i)
    strip.append(button)
  })
  el('#prev').onclick=()=>select(index-1)
  el('#next').onclick=()=>select(index+1)
  dialog.onkeydown=e=>{
    if(el('.layout').classList.contains('grid'))return
    if(e.ctrlKey||e.altKey||e.metaKey||root.activeElement===seek)return
    const dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
    if(dir){
      e.preventDefault()
      const inStrip=strip.contains(root.activeElement)
      select(index+dir)
      if(inStrip)strip.children[index].focus({preventScroll:true})
    }
  }
  const reduce=()=>{if(motion.matches)toggle(false)}
  motion.addEventListener('change',reduce)
  dialog.onclose=()=>{
    clearTimeout(timer)
    cancelAnimationFrame(raf)
    motion.removeEventListener('change',reduce)
    film.onerror=film.onpause=film.onplay=film.onloadedmetadata=film.oncanplay=null
    film.pause()
    film.removeAttribute('src')
    film.load()
    dialog.remove()
    trigger.focus({preventScroll:true})
    resume()
  }
  ;(document.fullscreenElement||document.body).append(dialog)
  const sheet=el('link')
  sheet.onload=()=>{
    host.style.visibility=''
    el('#close').focus({preventScroll:true})
    centerActive()
  }
  sheet.onerror=()=>{dialog.close();trigger.lastChild.textContent='Retry breakdown'}
  dialog.showModal()
  select(index)
}
