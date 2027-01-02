"""Check published portfolio destinations without starting every 3D player."""
import argparse
import csv
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlsplit

import requests
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs/four'
NEW_PAGE = 'studies/lab/tools.html'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def fetch(url):
    response = requests.get(url, timeout=20)
    require(response.status_code == 200, f'{url} returned {response.status_code}')
    require(response.url == url, f'{url} redirected to {response.url}')
    return response


def check_html(url):
    response = fetch(url)
    require('text/html' in response.headers.get('Content-Type', ''), f'Expected HTML at {url}')
    page = BeautifulSoup(response.content, 'html.parser')
    require(page.title and page.title.get_text(strip=True), f'No title at {url}')
    require(page.select_one('body, main, article') is not None, f'No page content at {url}')
    require('404' in url or not re.search(r'page not found|404 error', page.title.text, re.I),
            f'Unexpected error page at {url}')
    return page


def validate_states(base, paths, pages):
    scripts = ['studies/lab/studies.js?v=studio1', 'studies/lab/lab.js',
               'studies/ashfall/arm.js', 'terrain/app.js', 'terrain/config.json']
    scripts.extend(node['src'] for node in pages['eskate/'].select('script[src]')
                   if 'index-' in node['src'])
    with ThreadPoolExecutor(max_workers=6) as pool:
        responses = list(pool.map(fetch, (urljoin(base, name) for name in scripts)))
    studies, lab, arm, terrain = (r.text for r in responses[:4])
    config = responses[4].json()
    store = responses[5].text
    shots = {shot.lower() for shot in re.findall(r"\bname:'([^']+)'", str(pages['studies/']))}
    labs = set(re.findall(r"^\['([^']+)'", studies, re.M)) - {'pilot'}
    gloves = set(re.findall(r"'(\w+)'", re.search(r'gloveViews=\[([^]]+)\]', arm)[1]))
    anchors = states = 0
    for route in paths:
        parsed = urlsplit(route)
        path, fragment = parsed.path, parsed.fragment
        query = {k: v[0] for k, v in parse_qs(parsed.query).items()}
        page = pages[path]
        if not fragment and not query:
            continue
        if fragment and page.find(id=fragment):
            anchors += 1
            continue
        if path == 'studies/':
            valid = (fragment or query.get('shot')) in shots
        elif path == 'studies/lab/':
            valid = query.get('study') in labs
            if 'view' in query:
                valid = valid and query['study'] == 'walker' and (
                    "params.get('view')==='" + query['view'] + "'" in lab)
        elif path == 'eskate/':
            valid = '#' + fragment in store and 'location.hash' in store
        elif path == 'studies/ashfall/arm.html':
            valid = fragment in gloves and page.select_one(f'option[value="{fragment}"]')
        elif path == 'studies/ashfall/suit.html':
            valid = "location.hash==='#" + fragment + "'" in str(page)
        elif path.startswith('terrain/'):
            valid = query.get('aoi') in config['aois'] and query.get('profile') in config['contexts'][query['aoi']]
            if 'item' in query:
                valid = valid and pages['terrain/library/catalog.html'].find(id=query['item'])
            if fragment:
                valid = valid and fragment in terrain
        else:
            valid = False
        require(valid, f'Unrecognized destination {route}')
        states += 1
    return anchors, states


def smoke(base, paths):
    urls = {urljoin(base, p) for p in paths}
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 1280, 'height': 880}, reduced_motion='reduce')
        page.set_default_timeout(15000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        page.goto(base, wait_until='domcontentloaded')
        for name, count in [('scenes', 18), ('interactive', 3), ('direction', 3), ('tools', 3)]:
            page.locator(f'#projects a[href="#{name}"]').click()
            panel = page.locator(f'dialog#{name}[open]')
            panel.wait_for()
            links = panel.locator('.links a').evaluate_all('items => items.map(a => a.href)')
            require(len(set(links)) == count and set(links) <= urls, f'{name} links: {links}')
            if name == 'scenes':
                expected = {urljoin(base, p) for p in paths if p.startswith(('studies/?shot=', 'studies/#'))
                            or (p.startswith('studies/lab/?study=') and '&view=' not in p)
                            or p == 'studies/field/'}
                require(set(links) == expected, 'Scene grid differs from the route matrix')
            panel.locator('button[autofocus]').click()
            panel.wait_for(state='hidden')
            page.wait_for_url(base)
        page.goto(urljoin(base, 'studies/films/'), wait_until='domcontentloaded')
        films = page.locator('.films a').evaluate_all('items => items.map(a => [a.id, a.href])')
        require(len(films) == 5 and len({href for _, href in films}) == 5, 'Expected five film links')
        for name, href in films:
            require(href == urljoin(base, f'studies/{name}/') and href in urls, f'Film link {name}: {href}')
        for path, selector in [('eskate/', '#build'), ('classroom/', 'button:has-text("Walk inside"):enabled'),
                               ('game/', 'button[data-start="skirmish"]')]:
            page.goto(urljoin(base, path), wait_until='domcontentloaded')
            page.locator(selector).first.wait_for()
        version = browser.version
        browser.close()
    require(not errors, f'Browser errors: {errors}')
    return version


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base', nargs='?', default='https://mcbradd.github.io/Bradd_VFX/')
    parser.add_argument('--before-tools-release', action='store_true',
                        help='Skip only the unpublished tools page for the baseline')
    parser.add_argument('--write-report', action='store_true', help='Update the evidence file after a successful run')
    args = parser.parse_args()
    base = args.base.rstrip('/') + '/'
    with (DOCS / 'matrix.csv').open(encoding='utf-8-sig', newline='') as source:
        paths = [row['Path'] for row in csv.DictReader(source)]
    require(len(set(paths)) == len(paths), 'Duplicate matrix route')
    if args.before_tools_release:
        paths.remove(NEW_PAGE)
    documents = sorted({urlsplit(p).path for p in paths})
    with ThreadPoolExecutor(max_workers=6) as pool:
        pages = dict(zip(documents, pool.map(check_html, (urljoin(base, p) for p in documents))))
    anchors, states = validate_states(base, paths, pages)
    print(f'{len(pages)} HTML documents, {anchors} anchors, {states} scripted destinations', flush=True)
    version = smoke(base, paths)
    scope = ('The baseline excludes the unpublished tools page.' if args.before_tools_release
             else 'The full matrix includes the tools page.')
    result = f"""# Portfolio route check

On {date.today().isoformat()}, {len(paths)} matrix entries resolved against the [published site]({base}). {scope}

- {len(pages)} distinct HTML responses returned HTTP 200 with a title and page content. Both explicit recovery pages were included.
- {anchors} fragments matched element IDs. {states} scripted destinations matched the published shot list, study definitions, viewer handlers, terrain configuration or catalog. These checks inspect source and do not load every 3D scene.
- Playwright in Chrome {version} at 1280 × 880 with reduced motion opened and dismissed four collections. All 18 scene destinations and nine other collection links matched the matrix. Five film links matched their named interactive pages.
- The board build button, classroom walk control and game Play button appeared. No page exceptions or HTTP errors were observed during the browser smoke check.

Run `python tools/check-portfolio-routes.py` from the Pages checkout. The optional `--before-tools-release` flag reproduces the baseline scope.
"""
    if args.write_report:
        (DOCS / 'routes-results.md').write_text(result, encoding='utf8')
    print(result)


if __name__ == '__main__':
    main()
