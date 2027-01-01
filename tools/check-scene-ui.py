"""Run real Chrome against the served portfolio, including touch in portrait.
Usage: python tools/check-scene-ui.py URL [--tablet] [--fallback] [scene ...]
"""
import argparse
import io
import sys
from urllib.parse import urljoin

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url')
parser.add_argument('--tablet', action='store_true')
parser.add_argument('--fallback', action='store_true', help='Deny native fullscreen')
parser.add_argument('names', nargs='*')
args = parser.parse_intermixed_args()
base = args.url.rstrip('/') + '/'
gallery = 'redline ashfall undertow flux monolith eclipse bloom orrery'.split()
lab = 'water smoke walker fire engine silk meadow clock arc'.split()
films = 'contour forest-delivery salt-circuit still-water last-orders'.split()
audio_shots = gallery[:3]
timed = [*audio_shots, 'orreryFilm']
rigs = ['suit', 'arm']
routes = {'home': '', 'field': 'studies/field/'}
routes.update({k: 'studies/' + ('?shot=' if k in timed else '#') + k for k in gallery})
routes['orreryFilm'] = 'studies/?shot=orrery'
for shot in audio_shots:
    routes[shot+'Free'] = 'studies/#'+shot
gallery += ['orreryFilm', *(k+'Free' for k in audio_shots)]
routes.update({k: 'studies/lab/?study=' + k for k in lab})
routes.update({k: 'studies/' + k + '/' for k in films})
routes.update({k: 'studies/ashfall/' + k + '.html' for k in rigs})


def check(page, name):
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('response', lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.set_default_timeout(20000)
    page.add_init_script("""
      localStorage.setItem('Bradd_VFX.muted','true')
      window.starts = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function(...args) {
        const data = this.buffer?.getChannelData(0)
        if (this.context.state==='running' && data?.some(v=>Math.abs(v)>.001))
          starts.push(this.context.currentTime)
        return start.apply(this,args)
      }
    """)
    if args.fallback:
        page.add_init_script("Object.defineProperty(document,'fullscreenEnabled',{value:false})")
    page.goto(urljoin(base, routes[name]), wait_until='domcontentloaded', timeout=60000)
    loc = page.locator
    wait = page.wait_for_function
    bar = loc('.scene-bar:visible')
    play = bar.locator('#play,#toggle,#roll,[data-action=play]')
    reset = bar.locator('[data-camera]')
    expand = bar.locator('[data-expand]')
    clock = bar.locator('input')
    sound = bar.locator('[data-audio]')
    view = loc('[data-viewer]')
    canvas = view.locator('canvas').first
    if name == 'field':
        page.wait_for_selector('#seek[max="31"]:enabled', timeout=60000)
    else:
        page.wait_for_selector('.scene-bar:visible [data-camera]:enabled', timeout=60000)
        assert reset.inner_text().replace('\n', ' ') == 'Reset camera'
    if name == 'arm':
        # The rig is interactive before the studio environment finishes loading.
        # Compare the camera under the same lighting on both sides of the orbit.
        wait("performance.getEntriesByType('resource').some(r=>r.name.endsWith('/softbox.hdr'))", timeout=60000)
        page.wait_for_load_state('networkidle')
    if name in films:
        wait('window.atelierPlayer?.state.ready', timeout=60000)
        assert view.get_attribute('data-film') == name
    if name in gallery:
        slug = name.removesuffix('Film').removesuffix('Free')
        page.wait_for_selector('#studio.ready[data-scene="' + slug + '"]')
        assert loc('#studio.cinema').count() == int(name in timed)
    if name in lab:
        current = loc('#list [aria-current="page"]')
        assert current.count() == 1 and current.get_attribute('href') is None
        assert current.locator('img').get_attribute('src').split('?')[0] == name + '.webp'
        assert loc('#list a').count() == len(lab)
        assert loc('header a[href="../../#scenes"]').is_visible()
        assert loc('#screen canvas.live').count()
    page.evaluate('document.fonts.ready')
    assert bar.count() == 1 and expand.is_visible()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert play.is_enabled(), 'play'
    assert sound.is_visible() == (name in films + audio_shots + ['smoke'])
    if sound.is_visible():
        badge = view.locator('.muteBadge')
        badge.tap()
        wait("""document.querySelector('[data-audio]').getAttribute('aria-pressed')==='true'""")
        if 'Play' in play.get_attribute('aria-label'):
            play.tap()
        wait("""starts.length || [...document.querySelectorAll('video')].some(v=>!v.muted &&
                 !v.paused && v.currentTime>0 && v.webkitAudioDecodedByteCount>0)""")
        sound.tap()
        wait("""localStorage.getItem('Bradd_VFX.muted')==='true'""")
        assert badge.is_visible()
    if 'Pause' in play.get_attribute('aria-label'):
        play.tap()

    def settle():
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))")

    def shot():
        settle()
        data = canvas.screenshot(timeout=12000)
        return Image.open(io.BytesIO(data)).convert('RGB').resize((96, 64))

    def delta(a, b):
        return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3

    def drag(x, y, dx, dy):
        session = page.context.new_cdp_session(page)
        for kind, offset in [('touchStart', 0), ('touchMove', .5), ('touchMove', 1), ('touchEnd', None)]:
            points = [] if offset is None else [dict(x=x+dx*offset, y=y+dy*offset)]
            session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))
        session.detach()
        settle()

    def bounds():
        issue = bar.evaluate("""b=>{
          const rect=b.getBoundingClientRect(), turned=!!b.closest('.turned')
          for (const e of b.querySelectorAll('button,input')) {
            if(!e.getClientRects().length)continue
            const r=e.getBoundingClientRect()
            if(r.left<rect.left-1||r.right>rect.right+1||r.top<rect.top-1||r.bottom>rect.bottom+1||
               (e.tagName==='BUTTON' && Math.min(r.height,r.width)<43) ||
               (e.tagName==='INPUT' && (turned?r.height:r.width)<40))return e.outerHTML.slice(0,85)
          }
        }""")
        assert not issue, issue

    bounds()
    if clock.count():
        clock.fill(str(int(float(clock.get_attribute('max')) * .28)))
        settle()
    if name != 'field':
        canvas.scroll_into_view_if_needed()
        before = shot()
        r = canvas.bounding_box()
        drag(r['x'] + r['width']*.39, r['y'] + r['height']*.45, r['width']*.19, 9)
        turned = shot()
        change = delta(before, turned)
        assert change > .2, ('orbit unchanged', change)
        frame = clock.input_value() if clock.count() else None
        reset.tap()
        restored = delta(before, shot())
        assert restored < max(1.2, change*.35), ('camera still displaced', change, restored)
        if frame is not None:
            assert clock.input_value() == frame
    if clock.count():
        prior = clock.input_value()
        play.tap()
        wait("""value=>[...document.querySelectorAll('.scene-bar input')].some(e=>e.offsetWidth&&e.value!==value)""", arg=prior)
        play.tap()
        assert 'Play' in play.get_attribute('aria-label')
    else:
        play.tap()
        assert 'Pause' in play.get_attribute('aria-label')
        play.tap()

    expand.tap()
    wait("document.querySelector('[data-viewer].expanded.turned')")
    if not args.fallback:
        wait('document.fullscreenElement===document.documentElement')
    settle()
    bounds()
    assert expand.get_attribute('aria-label') == 'Exit fullscreen'
    assert view.evaluate("""v=>Math.abs(v.clientWidth-innerHeight)<2&&Math.abs(v.clientHeight-innerWidth)<2""")
    assert loc('.bm-home').is_visible()
    if name != 'field':
        size = canvas.bounding_box()
        assert size['height'] >= page.viewport_size['height'] - 2, ('fill', size)
        assert size['width'] >= page.viewport_size['width'] - 2, ('fill', size)
        w, h = page.viewport_size.values()
        drag(w*.47, h*.4, 0, h*.14)
        if name in films:
            assert abs(page.evaluate('atelierPlayer.state.yaw')) > .1
        reset.tap()
    if clock.count():
        r = clock.bounding_box()
        drag(r['x'] + r['width']/2, r['y'] + r['height']*.3, 0, r['height']*.4)
        fraction = float(clock.input_value()) / float(clock.get_attribute('max'))
        assert .60 < fraction < .81, ('rotated seek', fraction)
    if name in films + timed:
        fit = loc('.view-actions button').first
        fit.tap()
        settle()
        r = canvas.bounding_box()
        assert r['width'] <= page.viewport_size['width']+1 and r['height'] <= page.viewport_size['height']+1
        fit.tap()
    if name != 'home':
        tools = loc('.view-actions button').last
        tools.tap()
        assert tools.get_attribute('aria-expanded') == 'true'
        if name in lab:
            loc('#variants button').last.tap()
            assert loc('#variants button').last.get_attribute('aria-pressed') == 'true'
        elif name in films + timed:
            loc('.passes button').first.tap()
            assert loc('.passes button').first.get_attribute('aria-pressed') == 'true'
            loc('.passes button').last.tap()
        elif name in gallery:
            loc('#explore').tap()
            assert expand.is_visible()
            assert loc('#lab [data-breakdown]').is_visible()
            bounds()
            loc('#back').tap()
        elif name in rigs:
            loc('#reset').tap()
        else:
            loc('[data-mode="0"]').tap()
        tools.tap()
    bounds()
    expand.tap()
    wait("!document.fullscreenElement&&!document.querySelector('.expanded')")
    assert expand.get_attribute('aria-label') == 'Fullscreen'
    if name in lab:
        for button in loc('#variants button').all() + loc('#passes button').all():
            button.click()
            assert button.get_attribute('aria-pressed') == 'true'
        loc('#passes button').first.click()
        loc('#gain').fill('130')
        if name == 'walker':
            for sel in ['#hydraulics','#route']:
                loc(sel).click()
                assert loc(sel).get_attribute('aria-pressed') == 'true'
                reset.click()
                assert loc(sel).get_attribute('aria-pressed') == 'false'
            for slider in loc('.landscape input').all():
                slider.press('ArrowRight')
                assert slider.get_attribute('aria-valuetext')
            loc('.landscape button').last.click()
            assert 'N' in loc('#loads').inner_text()
    if name in films + timed:
        for button in loc('.passes button').all():
            button.click()
            assert button.get_attribute('aria-pressed') == 'true'
        bar.locator('[data-replay]').click()
        wait("""document.querySelector('.scene-bar [aria-label^="Pause"]')""")
        play.click()
    if name in films:
        loc('summary').click()
        for button in loc('button[data-shot]').all():
            button.click()
            assert button.get_attribute('aria-current') == 'true'
        for step in ['next','previous']:
            loc('[data-action='+step+']').click()
        loc('button[data-pass=split]').first.click()
        for control, value in [('light','60'),('rate','0.5'),('split','65'),('intensity','75')]:
            loc('[data-control='+control+']').fill(value)
        settle()
        reset.click()
        assert page.evaluate("""()=>{const s=atelierPlayer.state;return s.yaw===0&&s.pitch===0&&s.pass==='split'&&
          s.light>1&&s.rate===.5&&s.split===.65&&s.intensity===.75}""")
        loc('[data-action=reset]').click()
        assert page.evaluate("atelierPlayer.state.pass==='final'")
    elif name in gallery:
        if name in timed:
            loc('#exit').tap()
        loc('#explore').tap()
        assert expand.is_visible()
        assert loc('#lab [data-breakdown]').is_visible()
        for slider in ['steering','amount','rate','intensity']:
            loc('#'+slider).fill('75')
        reset.click()
        assert all(loc('#'+k).input_value()=='75' for k in ['steering','amount','rate','intensity'])
        loc('#restore').click()
        assert loc('#rate').input_value() == '100'
        loc('#switchMode').tap()
        for button in loc('.passes button').all():
            button.click()
            assert button.get_attribute('aria-pressed') == 'true'
            if button.get_attribute('data-pass') == '3':
                loc('#comparison').press('ArrowRight')
                assert loc('#comparison').input_value()=='51'
        loc('#back').tap()
        if name == 'orrery':
            loc('#sequence').tap()
            page.wait_for_selector('#player:not([hidden])')
            loc('#roll').tap()
            loc('#seek').fill('180')
            assert loc('#counter').inner_text() == '7.50 s'
    elif name in rigs:
        for button in loc('[data-mode],[data-pass],[data-view]').all():
            button.click()
            assert button.get_attribute('aria-pressed') == 'true'
        if name=='arm':
            for select in loc('select').all():
                for opt in select.locator('option:enabled').all():
                    select.select_option(opt.get_attribute('value'))
            loc('#bend').click()
            assert clock.input_value()=='106'
        loc('#zoom').fill('120')
        loc('#light').fill('45')
        reset.click()
        assert loc('#zoom').input_value()=='100' and loc('#light').input_value()=='45'
        loc('#reset').click()
    elif name=='field':
        for button in loc('[data-mode]').all():
            button.click()
            assert loc('#result').inner_text().lower()==button.inner_text().lower()
    assert not errors, errors[:3]


failed = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome')
    for name in args.names or routes:
        width, height = (768,1024) if args.tablet else (390,844)
        page = browser.new_page(viewport=dict(width=width,height=height), reduced_motion='reduce',
                                has_touch=True, is_mobile=True)
        try:
            check(page, name)
            print(name, 'ok', flush=True)
        except Exception as e:
            import traceback
            site = next(f for f in traceback.extract_tb(e.__traceback__) if f.name == 'check')
            print(name, 'FAILED', site.lineno, str(e)[:350], flush=True)
            failed.append(name)
        finally:
            page.close()
    browser.close()
if failed:
    sys.exit('Failed: ' + ', '.join(failed))
