"""Check water playback and report callback median and p95 in ms. Touch layouts use desktop hardware."""
from playwright.sync_api import sync_playwright
import sys,os

with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 for w,h in [(1440,950),(390,844),(1024,768)]:
  t=b.new_page(viewport=dict(width=w,height=h),device_scale_factor=1 if w>1100 else 2,has_touch=w<1100,is_mobile=w<1100,reduced_motion='reduce')
  errs=[]
  t.on('pageerror',lambda m:errs.append(str(m)))
  t.on('console',lambda m:errs.append(m.text[:500]) if m.type=='error' and 'favicon' not in m.text else None)
  t.goto(sys.argv[1]+'/studies/lab/?study=water')
  t.locator('#play').click()
  # Capture both values in the playback tick before the WebGL handoff
  # can release the MediaSource and reset duration to NaN.
  duration,src=t.wait_for_function("""()=>{
   const v=document.querySelector('video')
   return v.currentTime>.08 && [v.duration,v.currentSrc]
  }""").json_value()
  assert abs(duration-18)<.05
  assert ('water-small.mp4' in src)==(w<640)
  t.locator('#play').click()
  t.wait_for_selector('#status:text("orbit")')
  print(w,t.evaluate("()=>{let gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}"),flush=True)
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
  for i in [0,1,2,3]:
   t.locator('#variants button').nth(i).click()
   t.evaluate("()=>{let e=document.querySelector('#time');e.value=248;e.dispatchEvent(new Event('input'))}")
   if i==2:
    t.locator('canvas').screenshot(path=os.path.join(os.environ['TEMP'],'rain'+str(w)+'.jpg'),quality=96)
   t.locator('#play').click()
   print(w,i,t.evaluate("""()=>new Promise(resolve=>{
    let a=[],last=0,c=document.querySelector('canvas')
    function frame(t){
     if(last)a.push(t-last)
     last=t
     if(a.length<85)return requestAnimationFrame(frame)
     a=a.slice(15).sort((x,y)=>x-y)
     resolve([c.width,c.height,Math.round(a[35]*10)/10,Math.round(a[66]*10)/10])
    }
    requestAnimationFrame(frame)
   })"""),flush=True)
   t.locator('#play').click()
  print(errs,flush=True)
  assert not errs
  t.close()
