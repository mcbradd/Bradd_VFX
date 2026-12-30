import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as api:
 b=api.chromium.launch(channel='chrome')
 t=b.new_page(viewport=dict(width=1280,height=855),reduced_motion='reduce')
 t.goto(sys.argv[1]+'/studies/lab/?study=water')
 t.locator('#launch').click()
 t.wait_for_selector('#status:text("orbit")')
 print(t.evaluate("""()=>{const r=performance.getEntriesByType('resource');return [r.reduce((n,e)=>n+e.encodedBodySize,0),r.filter(e=>e.name.includes('/assets/tide/')).length,r.filter(e=>e.name.includes('rock_0')).length]}"""))
 def snap(cs):
  return t.evaluate("""cs=>new Promise(done=>{
   const e=document.querySelector('#time')
   e.value=cs;e.dispatchEvent(new Event('input'))
   requestAnimationFrame(()=>done(document.querySelector('canvas').toDataURL()))
  })""",cs)
 for mode in [0,3]:
  t.locator('#variants button').nth(mode).click()
  first=snap(241)
  snap(1799)
  t.locator('#play').click()
  t.wait_for_function("Number(document.querySelector('#time').value)<150")
  t.locator('#play').click()
  second=snap(241)
  assert second!=first and snap(241)==second
  print(mode,'changed after wrap and repeatable within take')
