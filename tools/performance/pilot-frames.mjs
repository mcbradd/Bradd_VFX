// node tools/performance/pilot-frames.mjs https://mcbradd.github.io/Bradd_VFX/
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const url=new URL('studies/field/',process.argv[2]).href
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 for(const trial of ['source','opening','rest','motion','corrupt','partial','moving']){
  const errors=[],requests=[]
  const motion=['motion','corrupt','moving'].includes(trial)
  const page=await browser.newPage({reducedMotion:motion?'no-preference':'reduce'})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('request',r=>requests.push(r.url().split('/').pop()))
  if(['opening','rest','partial'].includes(trial)){
   await page.route('**/pilot-'+(trial==='partial'?'2':trial)+'.webp',r=>r.abort())
  }
  if(['motion','corrupt'].includes(trial)){
   await page.route('**/pilot-motion.bin',r=>trial==='motion'?r.abort():r.fulfill({body:Buffer.alloc(213376)}))
  }
  await page.goto(url,{waitUntil:'domcontentloaded'})
  if(trial==='partial'){
    await page.waitForSelector('.timeline + p')
    assert.equal(await page.locator('#seek').getAttribute('max'),'15')
    assert.match(await page.locator('.timeline + p').textContent(),/Only 16 frames loaded/)
  }else{
    await page.waitForSelector('#seek[max="31"]:enabled')
    if(trial==='source'||trial==='rest'||trial==='opening'){
      // Check fallback before the oracle loads its own reference plates.
      assert.equal(requests.includes('pilot-0.webp'),trial!=='source')
      const count=await page.evaluate(async exhaustive=>{
        const id=s=>document.getElementById(s)
        const data=await (await fetch('pilot.json')).json()
        const refs=await Promise.all([0,1,2,3].map(async n=>{
          const pic=new Image()
          pic.src='pilot-'+n+'.webp'
          await pic.decode()
          return pic
        }))
        const expected=document.createElement('canvas')
        expected.width=544
        expected.height=352
        const ctx=expected.getContext('2d',{willReadFrequently:true})
        const pixels=(c,w,h)=>new Uint32Array(c.getImageData(0,0,w,h).data.buffer)
        function check(name,w,h){
          const a=pixels(ctx,w,h),b=pixels(id(name).getContext('2d'),w,h)
          for(let i=0;i<a.length;i++)if(a[i]!==b[i])throw Error([name,id('frame').value,id('label').textContent,id('split').value,i,a[i],b[i]].join(' '))
        }
        const input=(key,v)=>{id(key).value=v;id(key).dispatchEvent(new Event('input'))}
        let count=0
        for(let n=0;n<(exhaustive?32:8);n++){
          input('seek',n)
          const image=refs[n>>3],y=(n%8)*352
          const crops=[[544,y],[688,y],[544,y+144],[688,y+144],[320,y+83]]
          for(let mode=0;mode<5;mode++){
            document.querySelectorAll('[data-mode]')[mode].click()
            const score=mode===4?0:data[n][['damaged','direct','aligned','lama'][mode]]
            if(id('score').textContent!==score.toFixed(2)||id('frame').value!=='F '+String(12+n).padStart(3,'0'))throw Error('Score '+n+' '+mode)
            ctx.drawImage(image,0,y,544,352,0,0,544,352)
            ctx.drawImage(image,...crops[mode],144,144,320,83,144,144)
            check('scene',544,352)
            for(const split of [0,50,100]){
              input('split',split)
              ctx.drawImage(image,...crops[mode],144,144,0,0,144,144)
              if(split)ctx.drawImage(image,544,y,144*split/100,144,0,0,144*split/100,144)
              check('detail',144,144)
              count++
            }
          }
        }
        return count
      },trial==='source')
      assert.equal(count,trial==='source'?480:120)
      assert(!requests.includes('pilot-motion.bin'))
      console.log(trial,count,'exact frame, score and split checks')
    }else if(trial==='moving'){
      await page.waitForFunction(()=>document.getElementById('rate').textContent==='32 FPS')
      const result=await page.evaluate(async()=>{
        const id=s=>document.getElementById(s),seen=new Set(),raw=new Set()
        const start=performance.now()
        const next=()=>new Promise(r=>requestAnimationFrame(r))
        while(performance.now()-start<6500){
          await next()
          const f=id('frame').value,half=f.endsWith('½')
          if(half!==(id('score').textContent==='—'))throw Error('Score on wrong exposure '+f)
          ;(half?seen:raw).add(f)
          if(half&&seen.size>=30&&raw.size>=30&&performance.now()-start>2100){
            id('play').click()
            return [seen.size,raw.size,id('frame').value===f.slice(0,-1),id('score').textContent!=='—']
          }
        }
        return [seen.size,raw.size,false,false]
      })
      console.log(trial,result)
      assert(result[2]&&result[3])
    }else{
      await page.waitForFunction(()=>document.getElementById('rate').textContent==='16 FPS'&&Number(document.getElementById('seek').value)>12)
      assert(requests.includes('pilot-motion.bin'))
      assert(!((await page.locator('#frame').textContent()).includes('½')))
    }
  }
  console.log(trial,errors)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{await browser.close()}
