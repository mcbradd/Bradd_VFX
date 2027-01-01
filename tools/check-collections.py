"""Exercise collection overflow on a served /Bradd_VFX/ root, local or live."""
import argparse
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url')
parser.add_argument('--browser', choices=('chrome', 'webkit', 'firefox'), default='chrome')
parser.add_argument('--executable', help='Optional Playwright browser executable')
args = parser.parse_args()
base = args.url.rstrip('/') + '/'


def check_pager(page, selector, total, horizontal=False):
    """Reach both ends and check every card comes fully into view."""
    pager = page.locator('.collection-pager:visible')
    previous, more = pager.get_by_role('button').all()
    expect(previous).to_be_disabled()
    expect(more).to_be_enabled()
    cards = page.locator(selector)
    expect(cards).to_have_count(total)
    seen = set()
    for _ in range(total):
        visible = cards.evaluate_all("""(items, horizontal) => {
            const box = items[0].parentElement.getBoundingClientRect()
            return items.flatMap((item, i) => {
                const r = item.getBoundingClientRect()
                const fits = horizontal ? r.left >= box.left-1 && r.right <= box.right+1
                                        : r.top >= box.top-1 && r.bottom <= box.bottom+1
                return fits ? [i+1] : []
            })
        }""", horizontal)
        assert visible, (page.url, page.viewport_size)
        seen.update(visible)
        label = str(visible[0]) if len(visible) == 1 else f'{visible[0]}–{visible[-1]}'
        expect(pager.locator('.range')).to_contain_text(f'{label} of {total}')
        if more.is_disabled():
            break
        more.tap()
        page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    expect(more).to_be_disabled()
    expect(previous).to_be_enabled()
    assert len(seen) == total, (page.url, page.viewport_size, seen)
    for _ in range(total):
        previous.press('Enter')
        expect(more).to_be_enabled()
        expect(previous).to_be_focused()
        page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
        if previous.is_disabled():
            break
    expect(previous).to_be_disabled()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


with sync_playwright() as pw:
    if args.browser == 'chrome':
        browser = pw.chromium.launch(channel='chrome')
    else:
        browser = getattr(pw, args.browser).launch(executable_path=args.executable)
    page = browser.new_page(viewport=dict(width=390, height=844), has_touch=True, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    for route, cards, total in [('#scenes', '#scenes .links a', 18), ('studies/lab/?study=water', '#list .project', 10)]:
        page.goto(base + route, wait_until='domcontentloaded')
        page.evaluate('document.fonts.ready')
        for width, height in [(390, 844), (844, 390), (320, 568)]:
            page.set_viewport_size(dict(width=width, height=height))
            expect(page.locator('.collection-pager:visible')).to_have_count(1)
            check_pager(page, cards, total, horizontal=cards.startswith('#list'))
            print(route, width, height, 'both ends and all cards reached')
        page.set_viewport_size(dict(width=1366, height=768))
        expect(page.locator('.collection-pager:visible')).to_have_count(0)
    page.set_viewport_size(dict(width=667, height=375))
    page.goto(base + '#tools', wait_until='domcontentloaded')
    expect(page.locator('#tools .collection-pager')).to_be_visible()
    check_pager(page, '#tools .links a', 3)
    page.goto(base + 'studies/films/', wait_until='domcontentloaded')
    page.get_by_role('button', name='Show more films').press('Enter')
    expect(page.get_by_role('button', name='Show earlier films')).to_be_enabled()
    page.set_viewport_size(dict(width=1366, height=900))
    expect(page.locator('.collection-pager')).to_be_hidden()
    assert not errors, errors
    browser.close()
    print('Collection navigation passed in', args.browser)
