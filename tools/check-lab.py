"""Verify the rendered gallery, controls, replay, camera and guide on a served checkout."""
import sys,tempfile,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
base=sys.argv[1].rstrip('/')+'/studies/lab/'
dest=Path(tempfile.gettempdir())
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 for w,h in [(1360,930),(375,812)]:
  t=b.new_page(viewport=dict(width=w,height=h),reduced_motion='reduce',has_touch=True)
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  t.on('console',lambda m:errors.append(m.text[:380]) if m.type=='error' and 'favicon' not in m.text else None)
  t.goto(base+'guide.html#post-35')
  assert t.locator('details').count()==39 and t.locator('#post-35').evaluate('e=>e.open')
  t.locator('input').fill('foam')
  assert t.locator('#post-35').is_visible() and 0<t.locator('details:visible').count()<39
  t.locator('input').fill('')
  for id in ('water','smoke','fire','engine','walker','silk','meadow','clock','arc'):
   t.goto(base+'?study='+id,wait_until='domcontentloaded')
   t.locator('#launch').click()
   t.wait_for_selector('#status:text("orbit")',timeout=25000)
   t.wait_for_function('document.querySelectorAll(".project img").length===10 && [...document.querySelectorAll(".project img")].every(i=>i.naturalWidth)')
   assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,id)
   t.screenshot(path=dest/f'{id}{w}.jpg')
   canvas=t.locator('canvas')
   def snap():
    # Wait for the requested draw and a presentation opportunity, including
    # slow shader builds. Keep the exact screenshot comparison below.
    t.evaluate("() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
    return hashlib.sha256(canvas.screenshot()).hexdigest()
   # Warm up the same paused scene after fonts, assets and GPU setup finish.
   # Re-present the original frame before comparing against later redraws.
   t.evaluate("() => document.fonts.ready.then(()=>true)")
   t.locator('#time').evaluate("el=>el.dispatchEvent(new Event('input'))")
   original=snap()
   if w>400:
    hashes=set()
    for i in range(4):
     t.locator('#variants button').nth(i).click()
     hashes.add(snap())
    assert len(hashes)>1,id
    for i in [1,2,3,4]:
     t.locator('#passes button').nth(i).click()
     assert snap()!=original,(id,i)
    t.locator('#wipe').press('End')
    t.locator('#passes button').first.click()
    t.locator('#variants button').first.click()
    assert snap()==original,('replay',id)
   canvas.press('ArrowLeft')
   assert snap()!=original,('orbit',id)
   t.locator('#reset').click()
   assert snap()==original,('reset',id)
   t.locator('#play').click()
   t.wait_for_function("document.querySelector('#time').value>245")
   t.locator('#play').click()
   assert not errors,errors[:3]
   print(w,id,'ok',flush=True)
  t.close()
