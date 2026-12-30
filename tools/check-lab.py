"""Verify the rendered gallery, controls, replay, camera and guide on a served checkout."""
import sys,tempfile,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
base=sys.argv[1].rstrip('/')+'/studies/lab/'
dest=Path(tempfile.gettempdir())
with sync_playwright() as p:
 # Optional reference backend for exact image comparisons. Some GPU
 # multisample resolves vary by one channel level even on a paused frame.
 args=['--use-angle=swiftshader'] if '--software' in sys.argv[2:] else []
 b=p.chromium.launch(channel='chrome',args=args)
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
   t.wait_for_selector('#status:text("orbit")',timeout=25000)
   # The horizontal strip loads thumbnails on demand. Visit both ends
   # before requiring all ten images, then restore the opening scroll.
   if w<500:
    t.locator('#list .project').last.scroll_into_view_if_needed()
    t.locator('#list .project img').last.evaluate('img=>img.decode()')
    t.locator('#list').evaluate('e=>e.scrollLeft=0')
    t.evaluate('window.scrollTo(0,0)')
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
     # The walker eases new commands over 1.15 s. Compare all four
     # gaits at the same later time, then rewind before the next command.
     if id=='walker':
      assert snap()==original,('instantaneous gait jump',i)
      t.locator('#time').fill('400')
     hashes.add(snap())
     if id=='walker':
      t.locator('#time').fill('240')
      snap()
    if id=='walker':assert len(hashes)==4,id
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
   # A narrow viewport sees the coast during orbit. Let the 20-second
   # texture retention window expire so reset uses the same assets.
   if id=='water' and t.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('coastal-horizon'))"):
    t.wait_for_timeout(20200)
   assert snap()==original,('reset',id)
   t.locator('#play').click()
   t.wait_for_function("document.querySelector('#time').value>245")
   t.locator('#play').click()
   assert not errors,errors[:3]
   print(w,id,'ok',flush=True)
  t.close()
