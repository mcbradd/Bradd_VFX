"""Check the persistent home link. Pass a served /Bradd_VFX/ root (local or Pages)."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url')
parser.add_argument('--executable', help='Optional local Playwright browser executable')
parser.add_argument('--browser', choices=('chrome','webkit','firefox'), default='chrome')
args = parser.parse_args()
base = args.url.rstrip('/') + '/'
pages = sorted(root.rglob('*.html'))
for path in pages:
    text = path.read_text(encoding='utf8')
    assert text.count('class="bm-home" href="/Bradd_VFX/"') == 1, path
    assert 'studio.css?' in text and 'aria-label="Back to portfolio"' not in text, path
    if '<dialog' in text:
        assert '/Bradd_VFX/navigation.js' in text, path

def check_home(page):
    page.wait_for_function("""() => {
        const link = document.querySelector('.bm-home')
        if (!link || !link.querySelector('img')?.naturalWidth) return false
        const rect = link.getBoundingClientRect()
        // Check the top left in the viewer's landscape coordinates. Hit
        // testing still uses the physical screen, including the rotated mark.
        const {left, top, width, height} = link.closest('.turned') ?
          {left:rect.top, top:innerWidth-rect.right, width:rect.height, height:rect.width} : rect
        return left >= 0 && left < 80 && top >= 0 && top < 60 && width >= 44 && width <= 70 && height >= 44 && height <= 52 &&
          getComputedStyle(link).position === 'fixed' && link.getAttribute('aria-label') &&
          [0.15,0.5,0.85].every(i => link.contains(document.elementFromPoint(rect.left + rect.width*i, rect.top + rect.height*i)))
    }""", timeout=8000)
    assert page.locator('.bm-home').count() == 1
    assert page.locator('.bm-home').evaluate('a => a.href') == base

def go_home(page, touch):
    check_home(page)
    link = page.locator('.bm-home')
    if touch:
        link.tap()
    else:
        link.focus()
        page.keyboard.press('Enter')
    expect(page).to_have_url(base, timeout=20000)
    page.wait_for_selector('#projects a', state='visible')
    assert page.locator('#projects a').count() == 5
    assert not page.locator('dialog[open]').count()
    if args.browser == 'webkit':
        # Let the preview handoff finish before visiting the next page. WebKit
        # reports a cancelled in-flight model request as an access error.
        page.wait_for_function("document.querySelector('#mode').textContent !== '3D Scene Loading'")

def fullscreen(page, selector):
    if not page.evaluate('document.fullscreenEnabled'):
        return
    page.click(selector)
    page.wait_for_function("document.fullscreenElement?.contains(document.querySelector('.bm-home'))")
    check_home(page)

def check(browser, w, h, touch):
    errors = []
    page = browser.new_page(viewport=dict(width=w,height=h), has_touch=touch, reduced_motion='reduce')
    page.on('pageerror', lambda err: errors.append((page.url, str(err))))
    page.set_default_timeout(20000)
    def visit(route):
        page.goto(base + route, wait_until='domcontentloaded')
        check_home(page)

    visit('')
    if args.browser == 'webkit':
        page.wait_for_function("document.querySelector('#mode').textContent !== '3D Scene Loading'")
    page.click('#projects a[href="#scenes"]')
    page.wait_for_selector('#scenes[open]')
    page.locator('#scenes .links').evaluate('list => list.scrollTop = list.scrollHeight')
    assert page.locator('#scenes .links a').count() == 18
    check_home(page)
    page.click('#watchReel')
    page.wait_for_selector('#originalReel[open]')
    check_home(page)
    fullscreen(page, '#originalReel .media-expand')
    if args.browser == 'chrome' and w == 1366:
        # Back closes the collection and its nested player in one step.
        page.go_back(wait_until='domcontentloaded')
        expect(page).to_have_url(base)
        page.wait_for_function('!document.fullscreenElement && !document.querySelector("dialog[open]")')
        check_home(page)
        page.click('#projects a[href="#scenes"]')
        page.click('#watchReel')
        fullscreen(page, '#originalReel .media-expand')
    go_home(page,touch)
    print(w, 'scene index, reel, home')

    visit('portfolio/work/')
    page.evaluate('scrollTo(0, document.body.scrollHeight)')
    check_home(page)
    page.locator('.gallery-open').first.click()
    page.wait_for_selector('.gallery-dialog[open]')
    go_home(page,touch)

    visit('studies/lab/guide.html')
    page.locator('input[type=search]').fill('zzzz-no-result')
    page.click('#empty button')
    assert page.locator('details:visible').count() == 39
    page.evaluate('scrollTo(0, document.body.scrollHeight)')
    go_home(page,touch)
    print(w, 'credits, inspection, guide, home')

    visit('atelier/salt-circuit/')
    page.click('header [data-piece=reel]')
    page.wait_for_selector('#screen[open]')
    check_home(page)
    if page.evaluate('document.fullscreenEnabled') and page.evaluate('!!document.querySelector("#player video").canPlayType("video/mp4")'):
        fullscreen(page, '#player .media-expand')
    go_home(page,touch)
    print(w, 'video overlay, home')

    # Delay the renderer to catch unresponsive controls during film startup.
    waiting = []
    if args.browser == 'chrome' and w == 390:
        page.route('**/realtime/player.js*', lambda route: waiting.append(route), times=1)
    visit('studies/contour/')
    fullscreen(page,'[data-action=full]')
    if args.browser == 'chrome' and w == 390:
        assert len(waiting) == 1
        waiting[0].continue_()
    go_home(page,touch)
    print(w, 'film, home')

    if args.browser != 'chrome':
        # Headless WebKit and Firefox can run without a WebGL driver.
        visit('studies/?shot=redline')
        page.wait_for_selector('#studio.ready, #studio.inactive')
        go_home(page,touch)
    else:
        page.wait_for_selector('#surface.active',timeout=45000)
        page.click('.open')
        page.wait_for_selector('#studio.cinema.ready',timeout=45000)
        assert page.url == base+'studies/?shot=redline'
        page.locator('#seek').press('ArrowRight')
        page.click('#player [data-pass="3"]')
        frame = page.locator('#seek').input_value()
        fullscreen(page,'#shotFull')
        if page.evaluate('!!document.fullscreenElement'):
            page.click('#shotFull')
            page.wait_for_function('!document.fullscreenElement')
        assert page.locator('#seek').input_value() == frame
        assert page.locator('#player [data-pass="3"]').get_attribute('aria-pressed') == 'true'
        page.click('#exit')
        page.click('#explore')
        check_home(page)
        page.click('#back')
        fullscreen(page,'#full')
        go_home(page,touch)
    print(w, 'Redline, home')
    page.close()
    assert not errors, errors

with sync_playwright() as pw:
    if args.browser == 'chrome':
        browser = pw.chromium.launch(channel='chrome')
    elif args.browser == 'firefox':
        # Exercise the still-preview navigation path without hardware WebGL.
        browser = pw.firefox.launch(executable_path=args.executable, firefox_user_prefs={'webgl.disabled':True})
    else:
        browser = pw.webkit.launch(executable_path=args.executable)
    for size in [(1366,768,False),(390,844,True),(844,390,True)]:
        check(browser,*size)
    browser.close()
    print(len(pages),'entry points. Navigation passed in',args.browser)
