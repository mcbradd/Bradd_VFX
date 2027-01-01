// Pause the real Web Animations dissolve halfway through. Verify the stack,
// click target and teardown separately from the uninstrumented timing run.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {routes} from './matrix.mjs'
const [base,out,...names]=process.argv.slice(2)
assert(base&&out)
mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--mute-audio']})
try{
  for(const name of names.length?names:Object.keys(routes).filter(id=>routes[id].includes('lab/'))){
    const errors=[]
    const mobile=name==='walker'
    const page=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},
      reducedMotion:'no-preference',isMobile:mobile,hasTouch:mobile})
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      const animate=Element.prototype.animate
      Element.prototype.animate=function(frames,opts){
        const effect=animate.call(this,frames,opts)
        if(this.id==='preview'&&opts?.duration===180){
          effect.pause()
          effect.currentTime=90
          window.transfer=effect
        }
        return effect
      }
    })
    await page.goto(new URL(routes[name],base).href,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.transfer?.playState==='paused',null,{timeout:45000})
    const mid=await page.evaluate(()=>{
      const v=document.getElementById('preview'), c=document.querySelector('canvas.live')
      const box=c.getBoundingClientRect()
      const target=document.elementFromPoint(box.x+.5*box.width,box.y+.35*box.height)
      return {target:target===c,preview:Number(getComputedStyle(v).opacity),live:Number(getComputedStyle(c).opacity),
        z:getComputedStyle(c).zIndex,down:!!v.hidden,isolated:getComputedStyle(c.parentElement).isolation}
    })
    assert(mid.target&&!mid.down&&mid.live===1&&mid.preview>.25&&mid.preview<.40&&mid.z==='-1'&&mid.isolated==='isolate',JSON.stringify(mid))
    await page.locator('#screen').screenshot({path:out+'/'+name+'-mix.png'})
    await page.evaluate(cancel=>{if(cancel)window.transfer.cancel();else window.transfer.play()},name==='arc')
    await page.waitForFunction(()=>document.getElementById('preview').hidden)
    assert(await page.evaluate(()=>{
      const v=document.getElementById('preview'), c=document.querySelector('canvas.live')
      return c&&c.style.zIndex===''&&v.style.pointerEvents===''&&!document.getElementById('reset').disabled
    }))
    await page.locator('#screen').screenshot({path:out+'/'+name+'-live.png'})
    assert.deepEqual(errors,[])
    console.log(name,mid.preview,name==='arc'?'cancel':'finish')
    await page.close()
  }
}finally{await b.close()}
