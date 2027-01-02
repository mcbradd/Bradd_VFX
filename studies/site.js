import {isMuted, rememberMute, muteBadge} from '../sound.js'
import {loadWave} from './wave.js'
import {scenePoint,sceneRect,trackRange} from '../scene-ui.js?v=1'
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const studio=$('#studio'), canvas=$('#film')
const view=$('#stage')
const {shots,names,order}=galleryEntry
const details=[
  {
    detail:'He presses the window into place. Keep an eye on the volcano.',
    action:'Tap to launch a volcanic bomb. Drag to orbit the astronaut.'
  },{
    detail:'Watch the diver’s lamp sweep across the creature’s jaw as a surge of bubbles rolls past.',
    action:'Drag to orbit the creature. Move to steer the diver’s lamp.'
  },{
    detail:'Follow the bright crest of a pulse around the glass braid. The trail records where it passed, and only the bright strands spread light into the dark.',
    action:'Tap to send a pulse along the knot. Drag to orbit.'
  },{
    detail:'Flash the headlights to catch drops in the mist and ripples on the asphalt. Play the shot to see tire smoke and fresh tracks through the turn.',
    action:'Drag to orbit. Move across the paint to sweep a light or tap to flash the headlights.'
  },{
    detail:'Look down through the ring at the valley. Lightning picks out the gold seams and reaches the lake through a shifting reflection broken by rain.',
    action:'Tap to call lightning. Drag to see through the portal.'
  },{
    detail:'Hot bands shear as they orbit. A bent ray can pass through the disc more than once, showing its far side above and below the dark center.',
    action:'Drag to orbit the disc and watch the stars bend around it.'
  },{
    detail:'Turn the light to move the shadows between petals and catch dew on their veins. A tap shakes pollen from the tips of the stamens.',
    action:'Drag to turn the flower and see how the petals overlap.'
  },{
    detail:'Tilt the gimbals to change how the rings cross the sun. Turn the window light to trace the edges of the metal.',
    action:'Drag to orbit the rings and tap for a solar burst.'
  }
]
const directions=[
  ['Launch a volcanic bomb','Tap to launch a volcanic bomb. Drag to orbit the astronaut.','Wind'],
  ['Follow the dive','Tap for a wave of light. Drag to orbit the creature.','Sun angle'],
  ['Orbit the knot','Tap a strand to fire two pulses. Drag to turn the sculpture.','Shape'],
  ['Light the rain','Drag to orbit. Flash the headlights with a tap.','Rain angle'],
  ['Steer the wind','Tap to call lightning. Drag to orbit the ring.','Wind'],
  ['Bend the light','Tap to send a flare inward. Drag to orbit the disc.','Inclination'],
  ['Open the petals','Tap to release pollen. Drag to turn the flower.','Sun angle'],
  ['Move the rings','Drag or use WASD to orbit. Tap or press F for a solar burst.','Window light']
]
const amount=$('#amount'),amountNames=['Lava flow','Approach','Trail length','Runoff','Pull','Gravity','Unfurl','Gimbal travel']
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let playing=!motion.matches, index=0, stage, ready=false, fallback=false
let time=0, last=0, raf=0, pass=0, token=0, quality=1, budget
let x=0, y=0, toX=0, toY=0
// Count visible Redline playback across visits to this stage. Its renderer
// stays cached while the visitor browses other studies.
let redlineMs=0, upgradeDue=false
const intensity=$('#intensity'), lab=$('#lab')
const steering=$('#steering'),rate=$('#rate'),comparison=$('#comparison')
let cinema=false,wasPlaying=false,opening=false,stillCamera=false
const fullSize={width:0,height:0}
const seek=$('#seek'), sound=$('#sound')
const counter=$('#counter'), roll=$('#roll'), rollIcon=$('#roll use')
const fps=24
// The seek bar includes frame 360. Undertow returns to frame zero there,
// while Ashfall and Redline hold one more exposure before looping.
const soundtracks={
  ashfall:{url:'./ashfall.wav?v=4',samples:481333},
  undertow:{url:'./undertow.wav?v=1',samples:480000},
  redline:{url:'./redline.wav?v=2',samples:481333}
}
const soundtrack=()=>soundtracks[names[index]]?.url
const shotDuration=()=>soundtrack()?soundtracks[names[index]].samples/32000:shots[index].frames/fps
// iOS can silence Web Audio with the ringer even while its clock runs.
// Use the native media path, including on iPads with a desktop user agent.
const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
let elapsed=0, origin=0, audio, mix, source, media, audioTicket=0, audible=true, muted=isMuted(), holdFrame=false
let tap,yaw=0,pitch=0,drag,previousFocus
const directing=()=>lab.classList.contains('live')
const passButtons=$$('.passes button')
const thumbs=$$('#strip button')
const adjacent=step=>order[(order.indexOf(index)+step+order.length)%order.length]
const gesture=$('#gesture')
let hintTimer
function hideGesture(){
  clearTimeout(hintTimer)
  gesture.hidden=true
}
function hintOrbit(){
  hideGesture()
  if(!ready||inspecting())return
  gesture.lastChild.textContent=index===0&&cinema?'Tap to stir ash · Drag to orbit':'Drag to orbit'
  gesture.hidden=false
  hintTimer=setTimeout(hideGesture,1800)
}
const inspecting=()=>!lab.hidden

// Phase-lock to 60 Hz. On a 90 Hz display the gaps alternate between
// one and two refreshes instead of always waiting for two.
function createPacer(){
  const period=1000/60
  let due=0, count=0, total=0, late=0, stable=0
  function reset(){
    due=count=total=late=stable=0
  }
  function accept(now){
    if(now+1<due)return false
    if(!due||now-due>=period-1)due=now
    due+=period
    return true
  }
  function sample(ms){
    total+=Math.min(ms,100)
    if(ms>28)late++
    if(++count<32)return
    const slow=total>32*22||late>=8
    const fast=total<32*18&&late<=1
    const upgrade=total>32*19||late>=4
    stable=fast?stable+1:0
    const recover=stable===4
    if(recover)stable=0
    count=total=late=0
    return {slow,recover,upgrade,verified:stable===3}
  }
  return {accept,sample,reset}
}
const pacer=createPacer(), safeAreas=new Map()
let profile='', areaLimit=1, slowWindows=0
let smoothAshCamera=true
let orbitPressure=0,orbitTimeouts=0
function resetTiming(){
  orbitPressure=orbitTimeouts=0
  last=0
  slowWindows=0
  pacer.reset()
}
// The cinematic camera is always 20:11. Keep a single drawing surface
// through handoff, rotation, orbit and pass changes. Reallocating the
// presented WebGL canvas can leave it black on WebKit after a resize.
const ashWidth=Math.min(screen.width,screen.height)>=700?820:640
const fixedAshCamera=()=>index===0&&galleryEntry.handheld&&(opening||cinema)
function sizeStage(){
  const area=$('#stage')
  const w=area.clientWidth,h=area.clientHeight
  if(!ready)galleryEntry.fit(index,opening,stillCamera)
  if(fixedAshCamera()){
    fullSize.width=ashWidth
    fullSize.height=ashWidth*11/20
    if(canvas.width!==fullSize.width||canvas.height!==fullSize.height){
      lastExposure=-1
      canvas.width=fullSize.width
      canvas.height=fullSize.height
    }
    return
  }
  const orbiting=!!(yaw||pitch)
  const pixels=orbiting&&!(index===0&&galleryEntry.handheld)?Math.max(budget,Math.min(w*h,4200000)):budget
  const scaleFor=q=>Math.min(devicePixelRatio||1,2,Math.sqrt(pixels*q/(w*h)),4096/w,4096/h)
  const fullScale=scaleFor(1)
  fullSize.width=Math.round(w*fullScale)
  fullSize.height=Math.round(h*fullScale)
  // Scale from the actual pixel count when DPR caps the render budget.
  areaLimit=Math.max(.32,Math.min(1,w*h*fullScale*fullScale/budget))
  const key=[index,pass,cinema||opening,fullSize.width,fullSize.height,budget,orbiting].join('/')
  if(key!==profile){
    resetTiming()
    profile=key
    quality=safeAreas.get(key)??areaLimit
  }
  const scale=orbiting&&!playing?fullScale:scaleFor(quality)
  const width=Math.round(w*scale), height=Math.round(h*scale)
  if(canvas.width!==width||canvas.height!==height){
    lastExposure=-1
    canvas.width=width
    canvas.height=height
  }
}
// Input handlers update the model immediately. One scheduled frame consumes
// the latest pose, including the last change before a pause or release.
let pendingDraw=false, pendingSize=false, lastExposure=-1
// The transport can run while the first 3D frame is compiling. The preview
// is silent and disposable. Audio, camera and controls belong to the scene.
let loadingFilm, loadingScene=false
function showLoadingFilm(directed){
  const v=loadingFilm=document.createElement('video')
  v.id='loadingFilm'
  v.setAttribute('aria-hidden','true')
  v.loop=v.playsInline=v.muted=v.defaultMuted=true
  v.onerror=()=>{if(v===loadingFilm)removeLoadingFilm()}
  canvas.before(v)
  const shot=directed&&(index===3||index===7)
  v.src=directed&&index===0?'./ashfall/mobile.mp4?v=27010302':
    './previews/'+names[index]+(shot?'-shot':'')+'.mp4'
  v.onplaying=()=>{if(v===loadingFilm)previewChanged()}
  // Let the compositor start the video before synchronous shader work.
  // An unavailable movie must never prevent the renderer from starting.
  v.started=Promise.race([
    v.play().then(()=>new Promise(resolve=>{
      if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(resolve)
      else requestAnimationFrame(resolve)
    })).catch(error=>{
      if(v===loadingFilm&&playing&&error.name!=='AbortError')removeLoadingFilm()
    }),
    new Promise(resolve=>setTimeout(resolve,180))
  ])
}
function removeLoadingFilm(){
  const v=loadingFilm
  loadingFilm=null
  if(v)releaseFilm(v)
}
function releaseFilm(v){
  v.pause()
  v.remove()
  v.removeAttribute('src')
  v.load()
}
function syncPreview(){
  const v=loadingFilm
  if(!v)return
  if(!playing)v.pause()
  if(v.readyState&&!v.seeking&&Math.abs(v.currentTime-time)>(playing?.2:.01))v.currentTime=time
  if(playing&&v.paused&&!v.ended)v.play().catch(()=>{if(v===loadingFilm&&playing)removeLoadingFilm()})
}
function render(){
  if(!ready||(!stage&&!loadingScene))return
  pendingDraw=true
  wake()
}
function paint(){
  pendingDraw=false
  try{
    drawStage()
  }catch(error){
    console.warn('Using the still edition.',error)
    handleFallback()
  }
}
// Match the directed exposure in undertow/ocean.js, including fractional clock error.
const undertowFrame=()=>Math.floor(time*fps+1e-5)
function drawStage(){
  if(loadingScene)return
  // Sample the pullback and shake without retiming the simulation, taps,
  // soundtrack or frame counter. Seeking to a tick still lands exactly
  // on the authored camera. Hold the last frame up to the loop seam.
  let cameraFrame
  if(index===0){
    const launch=!cinema&&tap&&tap.time<=time
    const cursor=launch?111+(time-tap.time)*fps:time*fps
    const whole=Math.floor(cursor+1e-6)
    const phase=smoothAshCamera?Math.max(0,cursor-whole):0
    const frame=cinema?Math.min(360,whole):whole%361
    const shake=frame>=111&&frame<122||frame>=181&&frame<190||
      frame>=193&&frame<198||frame>=331&&frame<339
    cameraFrame=(frame>=14&&frame<159||shake)?frame+phase:frame
  }
  if((index===0||index===1&&cinema)&&playing){
    const tick=!cinema&&tap&&tap.time<=time?Math.floor((time-tap.time)*fps+1e-6):-1
    const exposure=index===1?undertowFrame()%360:cameraFrame
    const stamp=[index,cinema,exposure,tick,tap?.scour?tap.tick:-1,pass,intensity.value,yaw,pitch,
      amount.value,steering.value,comparison.value,canvas.width,canvas.height].join('/')
    if(lastExposure===stamp&&studio.classList.contains('ready'))return
    lastExposure=stamp
  }else lastExposure=-1
  stage.draw(time,x,y,pass,Number(intensity.value)*.01,{
    upgrade:index===3&&!document.hidden&&(upgradeDue||cinema||inspecting()||!!drag||pass!==0),
    inspect:index===7&&inspecting(),
    cameraFrame,streamPoses:playing&&(cinema||orbitPressure>=3),quality:fullSize,tap,yaw,pitch,shot:cinema?time:-1,amount:amount.valueAsNumber/100,steering:steering.valueAsNumber/100,split:comparison.valueAsNumber/100
  })
  if(!studio.classList.contains('ready')){
    studio.classList.add('ready')
    // Keep the decoded frame behind the first painted canvas until
    // compositing completes. A rapid switch may already own a new preview.
    if(loadingFilm){
      const presented=loadingFilm
      presented.pause()
      loadingFilm=null
      requestAnimationFrame(()=>releaseFilm(presented))
    }
    delete $('#stage').dataset.loadingPass
    if(index===0&&cinema)hintOrbit()
  }
}
function loop(now){
  raf=0
  if(!ready||document.hidden||$('dialog[open]')){resetTiming();return}
  if(pendingSize){
    pendingSize=false
    sizeStage()
  }
  // A viewer can stir ash on a paused exposure. The transport, sound
  // and all scene animation stay frozen. Retire with one unmodified draw.
  if(tap?.scour){
    const tick=Math.max(0,Math.floor((now-tap.began)*.024))
    if(tick!==tap.tick){
      tap.tick=tick
      tap.age=tick/24
      if(tick>=36)tap=null
      pendingDraw=true
    }
  }
  if(!playing){
    resetTiming()
    if(pendingDraw)paint()
    if(ready&&tap?.scour)raf=requestAnimationFrame(loop)
    return
  }
  if(loadingScene){
    if(cinema){advanceShot();updateShot()}
    raf=requestAnimationFrame(loop)
    return
  }
  if(!pacer.accept(now)){
    if(pendingDraw)paint()
    if(ready)raf=requestAnimationFrame(loop)
    return
  }
  const elapsed=last?now-last:0
  last=now
  const delta=Math.min(elapsed,100)*.001*rate.valueAsNumber/100
  if(cinema){
    advanceShot()
    updateShot()
  }else time+=delta
  const k=1-Math.exp(-.009*elapsed)
  x+=(toX-x)*k
  y+=(toY-y)*k
  if(index===3&&!upgradeDue){
    redlineMs+=Math.min(elapsed,100)
    if(redlineMs>=15000)upgradeDue=true
  }
  const windowStats=elapsed>0&&pacer.sample(elapsed)
  // Spend spare display slots on camera movement only while there is headroom.
  // Under pressure, restore the original tick schedule before considering
  // a smaller buffer. On handheld shots the buffer must never change.
  if(windowStats?.slow&&index===0&&smoothAshCamera){
    smoothAshCamera=false
    slowWindows=0
  }else if(windowStats&&!fixedAshCamera()){
    if(index===3&&windowStats.upgrade)upgradeDue=true
    const floor=yaw||pitch?Math.max(.32,areaLimit*.56):.32
    // A transient stall during the take can trigger several backing
    // buffer reallocations. Require sustained pressure before resizing.
    slowWindows=windowStats.slow?slowWindows+1:0
    const scaleDown=windowStats.slow&&(index!==0||!cinema||slowWindows>=2)
    if(scaleDown&&safeAreas.get(profile)>=quality)safeAreas.delete(profile)
    if(windowStats.verified){
      safeAreas.set(profile,quality)
      if(safeAreas.size>64)safeAreas.delete(safeAreas.keys().next().value)
    }
    const next=scaleDown?Math.max(floor,quality*.70):
      windowStats.recover?Math.min(areaLimit,quality*1.12):quality
    if(next!==quality){quality=next;sizeStage()}
  }
  // On slow free-camera frames, overlap the two expensive skinning
  // passes. Do not change time, stall on a late worker or render a
  // superseded frame after a seek, pause, scene change or visibility event.
  if(index===1&&!cinema&&studio.classList.contains('ready')){
    if(orbitPressure<3)orbitPressure=elapsed>31?orbitPressure+1:0
    if(orbitPressure>=3&&orbitTimeouts<8){
      const job=stage.preparePose(time)
      if(job){
        const ticket=token,at=time
        let done=false
        const draw=timedOut=>{
          if(done)return
          done=true
          clearTimeout(limit)
          if(ticket===token&&orbitPressure>=3)orbitTimeouts=timedOut?orbitTimeouts+1:0
          raf=0
          if(ticket===token&&ready&&!cinema&&index===1&&time===at&&
            !document.hidden&&!loadingScene&&!$('dialog[open]'))paint()
          if(ready&&(playing||pendingDraw))raf=requestAnimationFrame(loop)
        }
        raf=-1
        const limit=setTimeout(()=>draw(true),14)
        job.then(()=>draw(false),()=>draw(true))
        return
      }
    }
  }
  paint()
  if(ready&&playing)raf=requestAnimationFrame(loop)
}
function wake(){
  if(!raf&&ready){resetTiming();raf=requestAnimationFrame(loop)}
}
function syncPlay(){
  for(const button of $$('[data-camera]'))button.disabled=!ready||loadingScene
  view.tabIndex=ready&&!loadingScene?0:-1
  if(ready&&(yaw||pitch)){pendingSize=true;render()}
  $('#prompt').textContent=fallback?'Compare the available stills or retry 3D for live controls.'
    :playing?details[index].action:'Motion paused. Compare the passes or open Explore scene to edit this frame.'
  if(directing())$('#prompt').textContent=directions[index][1]
  if(pass===4)$('#prompt').textContent=index===5?'Blue contours show each ray’s nearest approach. Gold marks crossings of the gas disc.':'The lines trace the triangles used to draw the moving surfaces.'
  if(pass===3)$('#prompt').textContent=index===5?'Drag to compare straight rays on the left with curved rays on the right.':index===2?'Drag the divider. Left shows the raw render, right adds bloom.':'Drag to compare the clay model with the final lighting.'
  if(!ready&&!fallback)$('#prompt').textContent='Still preview. Your settings will apply when 3D is ready.'
  const label=playing?'Pause motion':'Resume motion'
  $('#toggle use').setAttribute('href',playing?'#pause':'#start')
  $('#toggle').setAttribute('aria-label',label)
  $('#toggle').title=label
  $('#toggle').hidden=fallback
  if(!ready&&!fallback){
    // The muted movie runs independently of module downloads and shader setup.
    if(pass!==0)removeLoadingFilm()
    else if(!playing)loadingFilm?.pause()
    else if(!loadingFilm)showLoadingFilm(opening)
    else if(loadingFilm.paused)loadingFilm.play().catch(()=>{})
    if(opening){
      roll.disabled=false
      updateShot()
    }
  }
  if(cinema)updateShot()
  if(playing)wake()
}
function selectPass(n){
  const changed=pass!==n
  pass=n
  if(changed&&ready)sizeStage()
  $('#divider').hidden=n!==3||!ready
  for(const button of passButtons)button.setAttribute('aria-pressed',Number(button.dataset.pass)===n)
  intensity.disabled=pass===1||pass===4
  if(!ready){
    // Only Final, Clay and Effects have stills. Queue the other views
    // without showing a comparison divider over a single image.
    galleryEntry.select(index,pass<=2?pass:0,opening,stillCamera)
    updateNotes()
  }
  syncPlay()
  render()
}
function leaveOpening(){
  if(!opening)return
  removeLoadingFilm()
  cancelPacket()
  opening=false
  studio.classList.remove('cinema','immersive')
  $('#exit').hidden=$('#player').hidden=true
  sizeStage()
}
let retryTimer
function clearDelay(){
  clearTimeout(retryTimer)
  if(document.activeElement.matches('[data-retry]')&&studio.classList.contains('delayed')){
    focusPreviewControl()
  }
  studio.classList.remove('delayed')
}
const previewStatus=$('#previewStatus')
const retryImage=$('#retryImage')
function focusPreviewControl(){
  const target=inspecting()?$('.passes [aria-pressed="true"]'):!$('#exit').hidden?$('#exit'):$('#inspect')
  target.focus({preventScroll:true})
}
function previewChanged(){
  const state=galleryEntry.poster.dataset.state
  const failed=!ready&&(state==='failed'||state==='slow')
  if(failed)previewStatus.querySelector('span').textContent=state==='slow'?'Still loading image…':'Image unavailable'
  if(!failed&&document.activeElement===retryImage)focusPreviewControl()
  previewStatus.hidden=!failed||loadingFilm?.readyState>=2
  if(fallback)updateNotes()
}
document.addEventListener('previewchange',previewChanged)
retryImage.onclick=()=>galleryEntry.select(index,pass<=2?pass:0,opening,stillCamera,true)
function clearSceneLoad(){
  cancelPacket()
  loadingScene=false
  removeLoadingFilm()
  delete $('#stage').dataset.loadingPass
}
function handleFallback(){
  clearSceneLoad()
  clearDelay()
  const focused=document.activeElement
  stillCamera=opening||cinema
  leaveOpening()
  hideGesture()
  ready=false
  if(cinema)endShot()
  $('#sequence').hidden=true
  fallback=true
  stage=null
  if(pass===3||pass===4)selectPass(0)
  studio.classList.add('inactive')
  if(directing())setLabMode(false,pass)
  studio.classList.remove('ready')
  view.dataset.prepared=.08
  galleryEntry.select(index,pass,opening,stillCamera)
  $('.energy').hidden=true
  previewChanged()
  syncPlay()
  if(focused!==document.body&&!focused.getClientRects().length)focusPreviewControl()
}
async function show(i,update=true,launch=false,initialPass=0){
  clearSceneLoad()
  clearDelay()
  hideGesture()
  leaveOpening()
  stillCamera=false
  const ticket=++token
  if(cinema)endShot()
  lastExposure=-1
  const previous=index
  index=(i+shots.length)%shots.length
  if(index!==previous){mixController?.abort();mix=null;media=null}
  const shot=shots[index], name=names[index]
  studio.dataset.scene=name
  $('#sequence').hidden=!shot.frames||fallback
  $('#sequence').disabled=true
  opening=launch&&!!shot.frames&&!fallback
  if(opening){
    // Leave fullscreen usable while the renderer downloads and compiles.
    $('#player').hidden=false
    sound.hidden=!soundtrack()
    if(!sound.hidden){muted=isMuted();setSound(!muted);badge.hidden=true}
    seek.value=0
    counter.value='0.00 s'
    for(const item of [seek,roll,sound,$('#again')])item.disabled=true
    studio.classList.add('cinema','immersive')
    $('#exit').hidden=false
  }else if(studio.classList.contains('cinema')){
    studio.classList.remove('cinema','immersive')
  }
  studio.classList.toggle('ashfall',index===0)
  studio.classList.toggle('undertow',index===1)
  studio.classList.toggle('redline',index===3)
  studio.classList.toggle('orrery',index===7)
  $('#explore').title=index===7?'WASD to orbit, F for a solar burst':''
  $('#sequence').title=index===7?'WASD to orbit during playback':''
  $('#roll').title=$('#sequence').title
  $('#sequence').lastChild.textContent='Loading 3D…'
  ready=false
  resetControls()
  profile=''
  smoothAshCamera=true
  budget=index===0&&galleryEntry.handheld?380000:matchMedia('(pointer:coarse)').matches?1370000:2620000
  resetTiming()
  studio.classList.remove('ready')
  view.dataset.prepared=.08
  studio.style.setProperty('--focus',shot.focus+'%')
  $('#shotName').textContent=$('#title').textContent=$('#breakTitle').textContent=shot.name
  $('#technique').textContent=shot.technique
  $('#current').textContent=String(order.indexOf(index)+1).padStart(2,'0')
  const description=$('#description')
  description.textContent=details[index].detail
  if(index===0){
    const link=document.createElement('a')
    link.href='./ashfall/suit.html'
    link.textContent='Inspect the suit in 3D'
    link.style.textDecoration='underline'
    const film=document.createElement('a')
    film.href='./ashfall/ashfall.mp4?v=27010302'
    film.download='Ashfall.mp4'
    film.textContent='Download film'
    film.style.textDecoration='underline'
    description.append(' ',link,' · ',film)
  }
  $('[data-pass="1"]').textContent=index===5?'Straight':index===2?'Strands':'Clay'
  $('[data-pass="2"]').textContent=index===5?'Gas':index===6?'Light':index===2?'Trails':'Effects'
  $('[data-pass="4"]').textContent=index===5?'Rays':'Mesh'
  thumbs.forEach((button,j)=>order[j]===index?button.setAttribute('aria-current','true'):button.removeAttribute('aria-current'))
  selectPass(initialPass)
  previewChanged()
  if(update&&location.hash!=='#'+name){
    try{history.replaceState(null,'','#'+name)}catch{} // Some embedded viewers restrict history changes.
  }
  if(!motion.matches&&update){
    $('#intro').animate([{opacity:.25,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,easing:'cubic-bezier(.18,.78,.16,1)'})
  }
  sizeStage()
  if(fallback)return
  // Start WebGL on entry even if video decoding is blocked. Keep the
  // same clock and any input received during compilation at the handoff.
  if(opening&&index===0&&galleryEntry.handheld){
    loadingScene=ready=true
    opening=false
    $('#stage').dataset.loadingPass='Loading 3D…'
    startShot(!motion.matches&&!$('#vfx-gallery'),true)
  }
  // Slow connections can still finish. Offer a restart without replacing
  // the current attempt or letting an old timer affect the next shot.
  retryTimer=setTimeout(()=>{
    if(ticket===token&&(!ready||loadingScene))studio.classList.add('delayed')
  },15000)
  try{
    const {createStage,warmDriver}=await import('./stage.js?v=275971817358570')
    await loadingFilm?.started
    if(ticket!==token)return
    view.dataset.prepared=.28
    if(!stage){
      const worker=index===3?await warmDriver():null
      try{
        if(ticket!==token)return
        stage=createStage(canvas)
      }finally{worker?.terminate()}
      redlineMs=0
      upgradeDue=false
    }
    // Don't leave expensive optional driver jobs queued behind a quick visit.
    // A direct shot can also combine its two startup passes during playback.
    const deferUpgrade=index===3&&!inspecting()
    const onAssetsReady=()=>{if(ticket===token){view.dataset.prepared=.74;preparePacket()}}
    if(!await stage.select(index,{deferUpgrade,onAssetsReady})||ticket!==token)return
    clearDelay()
    loadingScene=false
    lastExposure=-1
    ready=true
    previewChanged()
    $('#divider').hidden=pass!==3
    updateNotes()
    syncPlay()
    $('#sequence').disabled=false
    $('#sequence').lastChild.textContent=soundtrack()||!shot.frames?'Play shot':'Play '+shot.frames/fps+'s shot'
    // Continue from the decoded preview frame, including an explicit pause.
    const at=loadingFilm?.readyState>=2?loadingFilm.currentTime:0
    if(opening){opening=false;startShot(playing&&!$('#vfx-gallery'),true,at)}
    else if(!cinema){if(at)time=at;hintOrbit()}
    if(cinema&&playing){advanceShot();updateShot()}
    render()
    wake()
  }catch(e){
    if(ticket===token){console.warn('Using the still edition.',e);handleFallback()}
  }
}

function updateNotes(){
  $('#amountName').textContent=amountNames[index]
  $('[for="intensity"]').textContent=index===7?'Flare strength':'Intensity'
  $('[data-pass="4"]').hidden=false
  $('#steerName').textContent=directions[index][2]
  const selected=$('[data-pass="'+pass+'"]').textContent
  const status=galleryEntry.poster.dataset.state
  const still=status==='loaded'?'Still preview':status==='failed'?selected+' unavailable':'Loading image…'
  $('#credit').textContent=fallback?still:!ready
    ?'Loading 3D Scene'
    :directing()?directions[index][0]:index===0||index===1?'Realtime 3D · WebGL 2':'Procedural 3D · WebGL 2'
}
function resetCamera(){
  yaw=pitch=x=y=toX=toY=0
  drag=null
  pendingSize=true
  lastExposure=-1
}
for(const button of $$('[data-camera]'))button.onclick=()=>{
  resetCamera()
  render()
}
function resetControls(){
  resetCamera()
  time=0
  tap=null
  amount.value=intensity.value=65
  rate.value=100
  steering.value=comparison.value=50
  updateReadouts()
}
function updateReadouts(){
  $('#amountValue').textContent=amount.value+'%'
  $('#value').textContent=intensity.value+'%'
  $('#rateValue').textContent=rate.valueAsNumber/100+'×'
  $('#steerValue').textContent=steering.value+'%'
  $('#divider').style.setProperty('--split',comparison.value+'%')
  comparison.setAttribute('aria-valuetext',comparison.value+'% before')
}
function setLabMode(live,view=0){
  lab.classList.toggle('live',live)
  $('#switchMode span').textContent=live?'Render passes':'Explore scene'
  $('#switchMode use').setAttribute('href',live?'#layers':'#adjust')
  $('#back').setAttribute('aria-label',live?'Close scene controls':'Close breakdown')
  updateNotes()
  selectPass(view)
}
function inspect(open,live=false){
  hideGesture()
  if(open)previousFocus=live?$('#explore'):$('#inspect')
  if(lab.hidden===open)resetTiming()
  lab.hidden=!open
  studio.classList.toggle('inspecting',open)
  setLabMode(open&&live&&!fallback)
  const focus=open?$('#back'):fallback?$('#inspect'):previousFocus
  focus.focus({preventScroll:true})
}
function immersive(on,focus=true){
  if(!on&&opening){leaveOpening();return}
  if(!on&&cinema){endShot();return}
  studio.classList.toggle('immersive',on)
  $('#exit').hidden=!on
  if(focus)$(on?'#exit':'#full').focus({preventScroll:true})
}
studio.addEventListener('viewerchange',()=>{
  if(studio.classList.contains('expanded')||cinema)$('#stage').append($('#divider'))
  else $('.labBody').before($('#divider'))
})
function updateShot(){
  if(loadingFilm&&cinema)syncPreview()
  const frame=index===1?undertowFrame():Math.floor(time*fps+1e-8)
  if(seek.valueAsNumber!==frame)seek.value=frame
  const text=time.toFixed(2)+' s'
  if(counter.value!==text)counter.value=text
  const label=playing?'Pause shot':'Play shot'
  if(roll.getAttribute('aria-label')!==label){
    roll.setAttribute('aria-label',label)
    rollIcon.setAttribute('href',playing?'#pause':'#start')
  }
}
function clock(){
  if(!source)return performance.now()/1000
  if(source===media)return media.ended?shotDuration():media.currentTime
  // The output timestamp estimates which sample has reached the device.
  const output=audio.getOutputTimestamp?.()
  return output?.contextTime??Math.max(0,audio.currentTime-(audio.baseLatency||0)-(audio.outputLatency||0))
}
let stalledAt
function stopSource(){
  stalledAt=null
  audioTicket++
  holdFrame=false
  if(sound.hasAttribute('aria-busy'))setSound(audible)
  if(media)media.pause()
  if(source&&source!==media){
    source.stop()
    source.disconnect()
  }
  source=null
  origin=clock()-elapsed
}
function advanceShot(){
  if(holdFrame)return
  if(media&&source===media&&media.error)retrySound()
  if(media&&source===media&&media.paused&&!media.ended){
    // WebKit may pause a looping WAV at zero immediately after a tail
    // seek. Recover just this boundary, once, while the take is active.
    if(playing&&!document.hidden&&elapsed>shotDuration()-.16&&media.currentTime<.08){
      const ticket=audioTicket
      tap=null
      elapsed=time=0
      media.play().catch(()=>{if(ticket===audioTicket)retrySound()})
      return
    }
    // Losing the audio device or decoder must not stop the camera.
    retrySound()
    return
  }
  const duration=shotDuration()
  // Native media wraps its own clock. Web Audio and silent playback use an advancing clock.
  const next=source&&source===media?clock():Math.max(elapsed,clock()-origin)
  // A buffering audio element can report playing while its clock is frozen.
  if(source&&next===elapsed){
    stalledAt??=performance.now()
    if(performance.now()-stalledAt>600)retrySound()
  }else stalledAt=null
  elapsed=next
  if(elapsed>=duration){
    origin+=Math.floor(elapsed/duration)*duration
    elapsed%=duration
  }
  if(index===0&&elapsed<time-.05)tap=null
  time=Math.min(elapsed,shots[index].frames/fps)
}
function pauseShot(){
  if(playing)advanceShot()
  playing=false
  stopSource()
  syncPlay()
  render()
}
const badge = muteBadge($('#stage'), () => sound.click())
function setSound(on){
  badge.hidden = on
  audible=on
  sound.setAttribute('aria-pressed',on)
  sound.removeAttribute('aria-busy')
  sound.textContent=on?'Sound on':muted?'Sound off':'Play sound'
  sound.setAttribute('aria-label',on?'Mute sound':'Unmute')
  sound.title=on?'Mute shot':muted?'Enable sound':'Browser blocked autoplay. Play sound.'
}
// The directed shot holds the handoff frame while its audio starts.
// Use the shader link time for the verified packet, leaving
// AudioContext creation, permission and playback at the real handoff.
let openingPacket
function cancelPacket(){
  openingPacket?.controller.abort()
  openingPacket=null
}
function preparePacket(){
  if(index!==0||!opening||galleryEntry.handheld||muted||mix||media||appleMobile||
    motion.matches||document.hidden||$('#vfx-gallery')||navigator.connection?.saveData||
    !globalThis.crypto?.subtle||!globalThis.DecompressionStream||
    !(window.AudioContext||window.webkitAudioContext))return
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),15000)
  const packet=openingPacket={controller}
  packet.bytes=loadWave(names[index],import.meta.url,controller.signal)
    .catch(()=>{
      // A failed speculative read leaves the normal play request available.
      if(openingPacket===packet)openingPacket=null
      return null
    }).finally(()=>clearTimeout(timeout))
}
let mixController
async function loadMix(){
  const ctx=audio, name=names[index], wav=soundtrack(), duration=shotDuration()
  const packet=openingPacket
  openingPacket=null
  const controller=mixController=packet?.controller??new AbortController()
  const {signal}=controller
  const deadline=setTimeout(()=>controller.abort(),15000)
  try{
    let bytes
    if(globalThis.crypto?.subtle&&globalThis.DecompressionStream){
      bytes=packet?await packet.bytes:await loadWave(name,import.meta.url,signal)
      if(!bytes)throw Error('Opening audio unavailable')
    }else{
      const response=await fetch(wav,{signal})
      if(!response.ok)throw Error('Audio unavailable')
      bytes=await response.arrayBuffer()
    }
    if(signal.aborted)throw Error('Cancelled soundtrack')
    const buffer=await ctx.decodeAudioData(bytes)
    if(signal.aborted||ctx!==audio)throw Error('Stale soundtrack')
    // decodeAudioData resamples to the device rate if 32 kHz is unavailable.
    if(buffer.numberOfChannels!==2||buffer.sampleRate!==ctx.sampleRate||
      Math.abs(buffer.length-duration*buffer.sampleRate)>=1)throw Error('Unexpected audio format')
    return buffer
  }finally{
    clearTimeout(deadline)
    if(mixController===controller)mixController=null
  }
}
function playMix(buffer){
  const node=audio.createBufferSource()
  node.buffer=buffer
  node.loop=true
  node.connect(audio.destination)
  const start=audio.currentTime
  node.start(start,elapsed)
  source=node
  origin=start-elapsed
}
function retrySound(){
  stopSource()
  media=null
  setSound(false)
  sound.setAttribute('aria-label','Retry sound')
  sound.textContent='Retry sound'
  sound.title='Sound unavailable. Try again.'
}
async function startSound(hold=false,automatic=false){
  const ticket=++audioTicket
  let timer,opening,pending
  try{
    if(audio?.state==='running'&&mix?.duration){
      playMix(mix)
      setSound(true)
      return
    }
    holdFrame=hold
    sound.setAttribute('aria-busy','true')
    sound.textContent='Loading…'
    if(!appleMobile&&!media&&(!audio||audio.state==='closed')){
      const Context=window.AudioContext||window.webkitAudioContext
      try{audio=new Context({sampleRate:32000})}
      catch{
        try{audio=new Context()}
        catch{audio=null}
      }
      if(audio)audio.onstatechange=()=>{if(source&&audio.state!=='running')retrySound()}
    }
    let ready
    if(audio){
      const resume=audio.resume()
      // A blocked resume can remain pending until the next gesture.
      if(automatic){
        holdFrame=true
        const allowed=await Promise.race([resume.then(()=>true),new Promise(resolve=>setTimeout(()=>resolve(false),120))])
        if(ticket!==audioTicket)return
        if(!allowed||audio.state!=='running'){
          holdFrame=false
          cancelPacket()
          return setSound(false)
        }
        // Keep the opening cue on a fast load, but let slow downloads catch up.
        opening=setTimeout(()=>{
          if(ticket!==audioTicket)return
          holdFrame=false
          origin=clock()-elapsed
        },600)
      }
      pending=mix??=loadMix().catch(error=>{
        if(mix===pending)mix=null
        throw error
      })
      ready=Promise.all([resume,pending])
    }else{
      // Safari needs audible play() in the tap itself. Unmuting later can
      // lose the gesture and cause the browser to pause the element.
      media??=new Audio(soundtrack())
      media.loop=true
      media.muted=false
      if(media.readyState||elapsed)media.currentTime=elapsed
      ready=media.play()
    }
    const timeout=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Audio timed out')),15000)
    })
    const result=await Promise.race([ready,timeout])
    if(pending&&mix===pending)mix=result[1]
    if(ticket!==audioTicket||!cinema||!audible||document.hidden||$('dialog[open]'))return
    if(audio&&audio.state!=='running')throw new Error('Audio suspended')
    if(playing)advanceShot()
    if(!playing)return startShot(true)
    holdFrame=false
    if(media){
      if(media.paused)return retrySound()
      if(media.muted)throw new Error('Media playback interrupted')
      if(Math.abs(media.currentTime-elapsed)>1/32000)media.currentTime=elapsed
      source=media
      origin=0
    }else playMix(result[1])
    setSound(true)
  }catch(error){
    if(mix===pending&&ticket===audioTicket){mixController?.abort();mix=null}
    if(ticket!==audioTicket)return
    if(automatic&&error.name==='NotAllowedError'){
      stopSource()
      return setSound(false)
    }
    retrySound()
  }finally{
    clearTimeout(timer)
    clearTimeout(opening)
  }
}
sound.onclick=()=>{
  if(playing)advanceShot()
  stopSource()
  muted=audible
  rememberMute(muted)
  setSound(!muted)
  if(audible){
    if(time>=shots[index].frames/fps)return startShot(true)
    const paused=!playing
    playing=true
    startSound(paused)
    syncPlay()
    return
  }
  updateShot()
}
function startShot(play,automatic=false,at=0){
  if(!ready||!shots[index].frames)return
  if(!cinema){
    wasPlaying=playing
    $('#player').append($('.processing'))
    $('#stage').append($('#divider'))
    // Keep the glove release and the opening dive unobstructed.
    if(index===0||index===1)hideGesture()
    else hintOrbit()
  }
  stopSource()
  cinema=true
  studio.classList.add('cinema')
  immersive(true,!automatic)
  $('#player').hidden=false
  for(const item of [seek,roll,sound,$('#again')])item.disabled=false
  $('#transport').setAttribute('aria-label',shots[index].name+' camera playback')
  seek.max=shots[index].frames
  sound.hidden=!soundtrack()
  if(!automatic)$('#roll').focus({preventScroll:true})
  resetControls()
  elapsed=time=at
  origin=clock()-elapsed
  resetTiming()
  playing=play
  if(soundtrack()){
    muted=isMuted()
    setSound(!muted)
    if(play&&!muted&&!document.hidden)startSound(!automatic,automatic)
    else cancelPacket()
  }
  sizeStage()
  syncPlay()
  render()
}
function endShot(){
  cancelPacket()
  removeLoadingFilm()
  stopSource()
  media=null
  cinema=false
  hideGesture()
  $('.labBody').prepend($('.processing'))
  if(!studio.classList.contains('expanded'))$('.labBody').before($('#divider'))
  selectPass(0)
  studio.classList.remove('cinema','immersive')
  $('#exit').hidden=$('#player').hidden=true
  playing=wasPlaying
  resetControls()
  sizeStage()
  syncPlay()
  render()
  $('#sequence').focus({preventScroll:true})
}
$('#sequence').onclick=$('#again').onclick=()=>startShot(true)
$('#roll').onclick=()=>{
  if(opening){playing=!playing;syncPlay();return}
  if(playing)return pauseShot()
  if(elapsed>=shotDuration())return startShot(true)
  origin=clock()-elapsed
  playing=true
  if(soundtrack()&&!muted){
    setSound(true)
    startSound(true)
  }
  syncPlay()
}
seek.oninput=()=>{
  playing=false
  elapsed=time=seek.valueAsNumber/fps
  stopSource()
  tap=null
  syncPlay()
  render()
}
const exitButton=$('#exit')
exitButton.onclick=()=>{
  if(studio.classList.contains('expanded'))$('#shotFull').click()
  immersive(false)
}
$('#toggle').onclick=()=>{playing=!playing;syncPlay()}
motion.addEventListener('change',e=>{
  if(cinema){if(e.matches)pauseShot();return}
  playing=!e.matches
  syncPlay()
})
$('#stillPasses').onclick=()=>inspect(true)
document.addEventListener('breakdownopen',({detail})=>{
  const resume=playing
  const scene=index
  if(cinema)pauseShot()
  else {playing=false;syncPlay()}
  detail.key=names[index]
  detail.title=shots[index].name
  detail.resume=()=>{
    if(index!==scene)return
    if(cinema){
      if(resume&&!playing)roll.click()
    }else{
      playing=resume
      syncPlay()
    }
    wake()
  }
})
// A failed module import is cached by the document. Reloading retries the
// complete graph with a clean context and preserves the selected URL.
for(const button of $$('[data-retry]'))button.onclick=()=>location.reload()
$('#explore').onclick=()=>inspect(true,true)
$('#switchMode').onclick=()=>setLabMode(!directing())
$('#stepBack').onclick=()=>show(adjacent(-1))
$('#stepForward').onclick=()=>show(adjacent(1))
$('#restore').onclick=()=>{
  pendingSize=true
  resetControls()
  render()
}
$('#back').onclick=()=>inspect(false)
for(const button of passButtons)button.onclick=()=>selectPass(Number(button.dataset.pass))
for(const control of [intensity,steering,amount,rate,comparison,seek]){
  if(control!==seek)control.oninput=()=>{updateReadouts();render()}
  trackRange(control,{
    always:true,
    inset:control===comparison?0:8,
    start(){if(control===seek&&playing)pauseShot()}
  })
}
thumbs.forEach((button,i)=>button.onclick=()=>show(order[i]))
$('#prev').onclick=()=>show(adjacent(-1))
$('#next').onclick=()=>show(adjacent(1))
window.addEventListener('hashchange',()=>show(galleryEntry.resolve().id,false))
document.addEventListener('visibilitychange',()=>{
  resetTiming()
  if(document.hidden){
    if(tap?.scour){tap=null;pendingDraw=true;lastExposure=-1}
    // Suspend the soundtrack without converting a background load or
    // tab switch into a user pause. Resume from the last presented frame.
    if(cinema&&playing)stopSource()
  }else{
    if(cinema&&playing){
      origin=clock()-elapsed
      if(soundtrack()&&!muted){setSound(true);startSound(false,true)}
    }
    wake()
  }
})
window.addEventListener('pagehide',()=>{if(cinema&&playing)stopSource()})
window.addEventListener('pageshow',event=>{
  if(!event.persisted&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward')return
  if(!history.state?.fromFilms)return
  const {fromFilms,...rest}=history.state
  try{history.replaceState(rest,'')}catch{}
  const link=$('.bar a[href="films/"]')
  const target=$('#navigation[open] a')|| (link.offsetWidth?link:$('[data-open="navigation"]'))
  target.focus({preventScroll:true})
})
for(const link of $$('a[href="films/"]'))link.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
  try{history.replaceState({...history.state,fromFilms:true},'')}catch{}
})
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();token++;handleFallback()})
canvas.addEventListener('webglcontextrestored',()=>{
  const retryFocused=document.activeElement.matches('[data-retry]')
  fallback=false
  studio.classList.remove('inactive')
  $('.energy').hidden=false
  show(index,false,false,pass)
  if(retryFocused)focusPreviewControl()
})
new ResizeObserver(()=>{
  if(!ready){sizeStage();return}
  pendingSize=true
  render()
}).observe($('#stage'))
// Keep trackpad gestures on the artwork, even inside a scrolling embed.
// Leave browser zoom and native scrolling in the sibling dialogs untouched.
studio.addEventListener('wheel',e=>{
  if(e.cancelable&&!e.ctrlKey&&!e.metaKey&&!e.target.closest('.expanded #lab,.expanded .processing'))e.preventDefault()
},{passive:false})
studio.addEventListener('dragstart',e=>e.preventDefault())
function tiltOrrery(delta){
  // Mirror camera() in orrery.js. Both stops move during the shot, so
  // start each input at the visible tilt and discard travel past a stop.
  const phase=time*Math.PI*2/15
  const push=Math.sin(phase/2)**2
  const radius=cinema?4.5-2.95*push:4.6-.55*push
  const elevation=.026487*push+.23*Math.sin(phase)
  const lower=Math.asin(-1.25/radius)-elevation
  const upper=1.18-elevation
  const clamp=value=>Math.max(lower,Math.min(upper,value))
  pitch=clamp(clamp(pitch)+delta)
}
function move(e){
  if(!e.isPrimary||e.target.closest('button,a,input,dialog,.processing,.labLinks,.scene-bar,.expanded #lab')||$('dialog[open]'))return
  if(!drag&&(!playing||cinema))return
  if(inspecting()&&!drag&&index!==0&&index!==1&&index!==3)return
  const rect=sceneRect($('#stage'))
  const point=scenePoint(e)
  if(drag){
    if(Math.hypot(point.x-drag.x,point.y-drag.y)<5&&!yaw&&!pitch&&index===0)return
    pendingSize=true
    yaw=drag.yaw+(point.x-drag.x)*Math.PI*2/rect.width
    if(index===7){
      tiltOrrery((point.y-(drag.lastY??drag.y))*Math.PI/rect.height)
      drag.lastY=point.y
    }else pitch=drag.pitch+(point.y-drag.y)*Math.PI/rect.height
  }else{
    toX=(point.x-rect.left)/rect.width*2-1
    toY=(point.y-rect.top)/rect.height*2-1
  }
  // A deliberate stroke must also work with reduced motion and on a paused frame.
  if(drag&&!playing){
    render()
  }
}
studio.addEventListener('pointermove',move)
studio.addEventListener('pointerdown',e=>{
  hideGesture()
  if(!e.isPrimary||e.button!==0||e.target.closest('a,button,input,.processing,.labLinks,.scene-bar,.expanded #lab'))return
  if(pass===3)return
  if(view.tabIndex===0){
    e.preventDefault()
    view.focus({preventScroll:true})
  }
  drag={id:e.pointerId,...scenePoint(e),yaw,pitch}
  studio.setPointerCapture(e.pointerId)
  move(e)
})
function burst(x,y){
  const age=playing?0:index===0?.5:index===7?.14:0
  tap={time:time-age,x,y}
}
function endStroke(e){
  if(!drag||e.pointerId!==drag.id)return
  const point=scenePoint(e)
  const dx=point.x-drag.x,dy=point.y-drag.y
  if(e.type==='pointerup')move(e)
  if(e.type==='pointerup'&&Math.hypot(dx,dy)<7){
    const r=sceneRect($('#stage'))
    if(!cinema)burst((point.x-r.left)/r.width,1-(point.y-r.top)/r.height)
    else if(index===0&&(pass===0||pass===2)&&studio.classList.contains('ready')){
      const rect=sceneRect(canvas)
      const u=(point.x-rect.left)/rect.width,v=(rect.bottom-point.y)/rect.height
      if(u>=0&&v>=0&&u<=1&&v<=1){
        tap={x:u,y:v,began:performance.now(),age:0,scour:true}
        lastExposure=-1
      }
    }
  }
  drag=null
  if(!playing)render()
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])studio.addEventListener(type,endStroke)
function orbitKey(e){
  if(index!==7||!ready||e.isComposing||e.shiftKey||e.defaultPrevented)return
  const direct=cinema&&(e.target===document.body||e.target===view)
  if(!direct&&e.target!==view&&(!e.target.closest('button,input[type="range"]')||!studio.contains(e.target)))return
  if(cinema&&!direct&&!e.target.closest('#player,#exit,#comparison'))return
  if(!cinema&&(!inspecting()||!directing()))return
  switch(e.key){
    case 'a': yaw-=.12;break
    case 'd': yaw+=.12;break
    case 'w': tiltOrrery(-.1);break
    case 's': tiltOrrery(.1);break
    case 'f':
      if(cinema||e.repeat)return
      burst(.5,.5)
      break
    default:return
  }
  e.preventDefault()
  pendingSize=true
  if(!playing)render()
}
document.addEventListener('keydown',e=>{
  if($('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.key==='Home'&&!e.shiftKey&&!e.isComposing&&!e.defaultPrevented&&
    (e.target===view||e.target.matches('[data-camera]'))){
    const reset=$('[data-camera]:enabled')
    if(reset){
      e.preventDefault()
      if(!e.repeat)reset.click()
    }
    return
  }
  orbitKey(e)
  if(e.key==='Escape'){
    if(inspecting())inspect(false)
    else if(!$('#exit').hidden&&!document.fullscreenElement)immersive(false)
  }
  if(e.target.matches('input')&&e.target!==seek)return
  if(cinema&&e.key.startsWith('Arrow')){
    e.preventDefault()
    seek.value=seek.valueAsNumber+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)
    seek.oninput()
    return
  }
  if(e.target.matches('input'))return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    show(adjacent(e.key==='ArrowRight'?1:-1))
  }
  if(e.code==='Space'&&!e.target.closest('button,a,input')&&!$('#toggle').hidden){
    e.preventDefault()
    if(!e.repeat)$(cinema?'#roll':'#toggle').click()
  }
})

// Keep the original header trigger across menu → About → contact transitions.
let dialogTrigger, copyRequest=0
function returnDialogFocus(id){
  const triggers=$$('.bar [data-open]').filter(button=>button.getClientRects().length)
  const visible=name=>triggers.find(button=>button.dataset.open===name)
  const target=triggers.includes(dialogTrigger)?dialogTrigger:
    visible(id)||visible('navigation')||visible('about')||triggers[0]
  dialogTrigger=null
  target?.focus({preventScroll:true})
}
for(const dialog of $$('dialog')){
  const close=$('#dismiss').content.firstElementChild.cloneNode(true)
  close.onclick=()=>dialog.close()
  dialog.prepend(close)
  dialog.addEventListener('click',e=>{
    const r=dialog.getBoundingClientRect()
    if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
  })
  dialog.addEventListener('close',()=>{
    // close is queued and may arrive after another dialog has opened.
    if(dialog.open)return
    if(dialog.id==='contact'){
      copyRequest++
      $('#status').textContent=''
    }
    if($('dialog[open]'))return
    returnDialogFocus(dialog.id)
    wake()
  })
}
for(const button of $$('[data-open]'))button.onclick=()=>{
  const dialog=$('#'+button.dataset.open)
  if(cinema)pauseShot()
  const previous=$('dialog[open]')
  if(!previous)dialogTrigger=button
  previous?.close()
  if(dialog.id==='contact'){
    copyRequest++
    $('#status').textContent=''
  }
  dialog.showModal()
  dialog.scrollTop=0
}
$('#copyEmail').onclick=async()=>{
  const email=$('.email a'), request=++copyRequest
  const current=()=>request===copyRequest&&$('#contact').open
  try {
    await navigator.clipboard.writeText(email.textContent)
    if(current())$('#status').textContent='Email copied'
  }catch{
    if(!current())return
    const range=document.createRange()
    range.selectNodeContents(email)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    $('#status').textContent='Email selected for copying'
  }
}
const entry=galleryEntry.resolve()
show(entry.id,false,entry.launch)
