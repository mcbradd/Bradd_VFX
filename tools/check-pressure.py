"""Verify the complete silent preview, handoff and deterministic boiler timeline."""
from playwright.sync_api import sync_playwright
import sys

url = sys.argv[1].rstrip('/') + '/studies/lab/?study=smoke'
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    for w, h in [(1360, 930), (375, 812)]:
        page = browser.new_page(viewport=dict(width=w, height=h), reduced_motion='no-preference')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        # Hold scene preparation so even a warm load exercises preview controls.
        pending = []
        page.route('**/common.js', lambda route: pending.append(route))
        page.goto(url, wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('video').currentTime > .1")
        assert abs(page.locator('video').evaluate('v=>v.duration') - 361/24) < .01
        page.locator('#play').click()
        page.wait_for_function("document.querySelector('video').paused")
        paused = page.locator('video').evaluate('v=>Math.round(v.currentTime*100)')
        page.wait_for_function("n=>Number(document.querySelector('#time').value)===n", arg=paused)
        assert page.locator('progress').is_visible()
        pending.pop().continue_()
        page.wait_for_selector('#status:text("orbit")')
        assert page.locator('#time').input_value() == str(paused)
        assert page.locator('#variants button').all_text_contents() == ['Sequence','Steam','Firebox','Rupture']
        def frame(t, gain=100):
            return page.evaluate("""([t, gain]) => new Promise(resolve=>{
              for(const [key,value] of [['time',t],['gain',gain]]){
                const el=document.getElementById(key)
                el.value=value
                el.dispatchEvent(new Event('input'))
              }
              requestAnimationFrame(()=>resolve(document.querySelector('canvas').toDataURL('image/jpeg',.93)))
            })""", [t, gain])
        original = frame(650)
        assert len(original) > 5000
        assert len({original, frame(0), frame(650, 30), frame(1180), frame(1405), frame(1480)}) == 6
        assert frame(650) == original
        assert not errors, errors
        print(w, 'preview, handoff, intensity, rupture and rewind ok', flush=True)
        page.close()
