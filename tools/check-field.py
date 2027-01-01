"""Run against a served Pages checkout or the public site."""
import sys, pathlib, tempfile
from playwright.sync_api import sync_playwright
base=sys.argv[1].rstrip('/')+'/studies/'
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome')
    for w,h in [(1360,940),(375,812)]:
        t=b.new_page(viewport=dict(width=w,height=h),reduced_motion="reduce",has_touch=True,is_mobile=True)
        errors=[]
        t.on('pageerror',lambda e: errors.append(str(e)))
        t.goto(base+'field/',wait_until='domcontentloaded')
        t.wait_for_selector('#play:enabled',timeout=30000)
        # The first playable subset has a smaller seek range on cold loads.
        t.wait_for_selector('#seek[max="31"]:enabled',timeout=30000)
        t.screenshot(path=str(pathlib.Path(tempfile.gettempdir())/f'pilot{w}.jpg'))
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for i in range(5):
            t.locator('[data-mode]').nth(i).click()
            print(w,i,t.locator('#score').inner_text())
        # Touch the visible grip, reverse twice without lifting, then release.
        cdp=t.context.new_cdp_session(t)
        for name,maximum in [('split',100),('seek',31)]:
            control=t.locator('#'+name)
            control.scroll_into_view_if_needed()
            rect=control.bounding_box()
            top=t.evaluate('scrollY')
            for j,pos in enumerate([.32,.55,.86,.44,.08,.72]):
                cdp.send('Input.dispatchTouchEvent',dict(type='touchStart' if not j else 'touchMove',
                    touchPoints=[dict(x=rect['x']+pos*rect['width'],y=rect['y']+rect['height']*(.88 if name=='split' else .5))]))
                t.wait_for_timeout(50)
                value=int(control.input_value())
                assert abs(value-pos*maximum)<3,(name,pos,value)
                if name=='split':
                    assert t.locator('#rule').evaluate('e=>parseFloat(e.style.left)')==value
                assert t.evaluate('scrollY')==top
            cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        t.locator('#seek').press('Home')
        t.locator('#split').press('End')
        assert t.locator('#rule').evaluate('e=>e.style.left')=='100%'
        t.locator('#play').click()
        t.wait_for_function("document.querySelector('#seek').value>3")
        t.locator('#play').click()
        t.wait_for_selector('#seek[max="31"]:enabled')
        t.locator('#seek').press('End')
        assert t.locator('#frame').inner_text()=='F 043'
        assert not errors,errors
        t.goto(base,wait_until='domcontentloaded')
        # The portfolio redirects the old gallery landing to its scenes dialog.
        t.wait_for_url(sys.argv[1].rstrip('/')+'/#scenes')
        # Scene links now specify a study. Return through the collection
        # to enter the field player, just as a visitor would.
        t.locator('#scenes[open] a[href="studies/lab/?study=water"]').click()
        t.wait_for_url(base+'lab/?study=water')
        t.locator('a[href="../../#scenes"]').click()
        t.wait_for_url(sys.argv[1].rstrip('/')+'/#scenes')
        t.locator('#scenes[open] a[href="studies/field/"]').click()
        t.wait_for_url(base+'field/')
        t.wait_for_selector('#play:enabled')
        t.close()

    # A missing middle plate must leave a playable contiguous range.
    t=b.new_page(viewport=dict(width=320,height=568),reduced_motion="reduce")
    t.route("**/pilot-1.webp", lambda route: route.abort())
    t.goto(base+'field/',wait_until='domcontentloaded')
    t.get_by_text('Only 8 frames loaded', exact=False).wait_for()
    assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
    t.locator('#seek').press('End')
    assert t.locator('#frame').inner_text()=='F 019'
    t.locator('#play').click()
    t.wait_for_function("document.querySelector('#seek').value<4")
    t.close()
