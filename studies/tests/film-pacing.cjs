const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const site=process.env.SITE||'http://127.0.0.1:8241/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 for(const slug of ['contour','last-orders','still-water','forest-delivery','salt-circuit']){
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:960,height:640}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(site+slug+'/')
  await page.waitForFunction(()=>window.atelierPlayer?.state.ready,null,{timeout:60000})
  const result=await page.evaluate(slug=>{
    const film=atelierPlayer
    const fps=slug==='salt-circuit'?24:16
    const cut=slug==='salt-circuit'?66:80
    const next=requestAnimationFrame,clock=performance.now.bind(performance)
    let tick,stamp=1000
    window.requestAnimationFrame=fn=>{
      if(fn.name!=='tick')return next(fn)
      tick=fn
      return -1
    }
    performance.now=()=>stamp
    const counts=[]
    try{
      for(const hz of [30,60,90,120,144]){
        film.seek(cut-fps/2)
        const start=stamp
        film.play()
        let draws=0,last=film.state.presentationFrame
        for(let i=0;i<hz;i++){
          stamp=start+i*1000/hz
          tick(stamp)
          const state=film.state
          if(state.presentationFrame!==last)draws++
          if(state.shot!==Number(state.frame>=cut))throw Error('Wrong shot')
          last=state.presentationFrame
        }
        film.pause()
        if(Math.abs(last-(cut+fps/2))>1)throw Error('Time drift')
        counts.push(draws)
        stamp+=500
      }
      // A missed slot must not displace the epoch, and an inspection
      // change on a skipped refresh must still reach the compositor.
      film.seek(cut-1)
      film.play()
      tick(stamp)
      const before=film.state.presentationFrame
      const light=document.querySelector('[data-control=light]')
      light.value=30
      light.dispatchEvent(new Event('input'))
      tick(stamp+=1000/144)
      if(film.state.presentationFrame===before)throw Error('Missed edit')
      tick(stamp+=500)
      const after=film.state.presentationFrame
      if(Math.abs(after-before-fps*.5)>1)throw Error('Missed elapsed time')
      tick(stamp+=1000/144)
      if(film.state.presentationFrame!==after)throw Error('Burst after stall')
      film.pause()
      const frames=slug==='salt-circuit'?447:240
      for(const rate of [.5,2]){
        const slider=document.querySelector('[data-control=rate]')
        slider.value=rate
        slider.dispatchEvent(new Event('input'))
        film.seek(frames-1)
        film.play()
        tick(stamp+=250)
        if(Math.abs(film.state.presentationFrame-(fps*rate*.25-1))>1)throw Error('Wrap drift')
        film.pause()
      }
    }finally{performance.now=clock;window.requestAnimationFrame=next}
    return counts
  },slug)
  console.log(slug,result,errors)
  assert.deepEqual(result,[30,60,60,60,60])
  assert.deepEqual(errors,[])
  await page.close()
 }
 }finally{await browser.close()}
})()
