"""Run against a served Pages checkout or the public site."""
import sys, pathlib, tempfile
from playwright.sync_api import sync_playwright
base=sys.argv[1].rstrip('/')+'/studies/'
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome')
    for w,h in [(1360,940),(375,812)]:
        t=b.new_page(viewport=dict(width=w,height=h),reduced_motion="reduce")
        errors=[]
        t.on('pageerror',lambda e: errors.append(str(e)))
        t.goto(base+'field/',wait_until='domcontentloaded')
        t.wait_for_selector('#play:enabled',timeout=30000)
        t.screenshot(path=str(pathlib.Path(tempfile.gettempdir())/f'pilot{w}.jpg'))
        assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
        for i in range(5):
            t.locator('[data-mode]').nth(i).click()
            print(w,i,t.locator('#score').inner_text())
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
        if w<500: t.locator('[data-open="navigation"]').click()
        link=t.locator('a[href="field/"]:visible').first
        link.wait_for(timeout=7000)
        print(link.bounding_box())
        link.click(timeout=5000)
        t.wait_for_url(base+'field/')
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
