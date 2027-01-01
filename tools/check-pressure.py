"""Verify the preview, audio clock, handoff and deterministic boiler timeline."""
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
        page.route('**/common.js*', lambda route: pending.append(route))
        page.goto(url, wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('video').currentTime > .1")
        assert abs(page.locator('video').evaluate('v=>v.duration') - 361/24) < .01
        page.locator('#play').click()
        page.wait_for_function("document.querySelector('video').paused")
        paused = page.locator('video').evaluate('v=>Math.round(v.currentTime*100)')
        page.wait_for_function("n=>Number(document.querySelector('#time').value)===n", arg=paused)
        assert page.locator('progress').is_visible()
        sound = page.locator('#sound')
        if page.locator('video').evaluate('v=>v.muted'):
            sound.click()
        assert sound.get_attribute('aria-pressed') == 'true'
        assert page.locator('video').evaluate('v=>v.paused && !v.muted')
        pending.pop().continue_()
        page.wait_for_selector('#status:text("orbit")')
        assert page.locator('#time').input_value() == str(paused)
        assert page.locator('#variants button').all_text_contents() == ['Sequence','Steam','Firebox','Rupture']
        # Batching bakes the metal into shared meshes. The assembly pivots
        # still describe the seat, hub centre and face normal in world space.
        axes = page.evaluate("""async () => {
            const {world, V} = await import('./common.js')
            world.updateWorldMatrix(true, true)
            return ['inlet-left','inlet-right'].map(name => {
                const seat = world.getObjectByName(name)
                const hub = seat.getObjectByName('handwheel')
                const shaft = seat.getWorldDirection(V())
                const center = hub.getWorldPosition(V())
                const delta = center.clone().sub(seat.getWorldPosition(V()))
                return {
                    height:center.y, pitch:shaft.y, reach:delta.dot(shaft),
                    offset:delta.cross(shaft).length(),
                    tilt:hub.getWorldDirection(V()).distanceTo(shaft)
                }
            })
        }""")
        assert abs(axes[0]['height']-axes[1]['height']) < 1e-6, axes
        for axis in axes:
            assert axis['reach'] > 0, axis
            assert max(abs(axis['pitch']), axis['offset'], axis['tilt']) < 1e-6, axis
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
        # Read the very first frame on each seek. A delayed light update
        # can leave the explosion reflected on the gauges for one draw.
        bank = frame(146)
        assert frame(1425) != bank
        assert frame(146) == bank
        assert frame(650) == original
        # A seek, resume, mute/unmute and the jump to the rupture all share
        # one media element. Include a slow animation frame and a loop.
        assert page.locator('video').evaluate('v=>v.paused && Math.abs(v.currentTime-6.5)<.01')
        page.locator('#play').click()
        page.wait_for_function("document.querySelector('video').currentTime>6.65")
        sound.click()
        page.wait_for_function("document.querySelector('video').paused && document.querySelector('video').muted")
        page.wait_for_timeout(190)
        sound.click()
        page.wait_for_function("!document.querySelector('video').paused && !document.querySelector('video').muted")
        page.locator('#variants button').last.click()
        page.wait_for_function("document.querySelector('video').currentTime>13.37")
        result = page.evaluate("""async()=>{
           const v=document.querySelector('video'),slider=document.querySelector('#time')
           const rows=[]
           let wrapped=false,last=v.currentTime
           const start=performance.now()
           while(performance.now()-start<4400){
             await new Promise(requestAnimationFrame)
             const t=v.currentTime
             if(t<last-10)wrapped=true
             rows.push([t,slider.valueAsNumber/100])
             last=t
             if(wrapped&&t>.24)break
             if(rows.length===8){
                const deadline=performance.now()+136
                while(performance.now()<deadline){}
             }
           }
           const length=361/24
           return {wrapped,count:rows.length,decoded:v.webkitAudioDecodedByteCount,
             worst:Math.max(...rows.map(([t,s])=>Math.abs((t-s+length*1.5)%length-length*.5)))}
        }""")
        assert result['wrapped'] and result['count']>10 and result['decoded']>0, result
        assert result['worst']<1/24, result
        page.locator('#play').click()
        assert page.locator('video').evaluate('v=>v.paused')
        assert page.evaluate("Math.abs(document.querySelector('video').currentTime - Number(document.querySelector('#time').value)/100)<.042")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(w, 'audio and slider across stall and loop', result, flush=True)
        assert not errors, errors
        print(w, 'preview, handoff, intensity, rupture and rewind ok', flush=True)
        page.close()
