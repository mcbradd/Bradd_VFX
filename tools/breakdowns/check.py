"""Validate all scene routes, captions and published takes, optionally in Chrome.

python tools/breakdowns/check.py [--url http://127.0.0.1:8000/] [--media]
--media checks published assets byte for byte against this checkout.
--url runs browser interaction checks (Playwright and Chrome required).
"""
import argparse
import concurrent.futures
import json
from pathlib import Path
import re
import time
import urllib.request
from urllib.parse import urljoin

from takes import takes

root = Path(__file__).resolve().parents[2]
folder = root / 'studies' / 'breakdown'
notes = json.loads((folder/'notes.js').read_text(encoding='utf8').split('export const notes = ')[1])
routes = re.findall('<a href="(studies/[^"]*)"><img data-loop="\\d+"', (root/'index.html').read_text(encoding='utf8'))
routes = {re.split('[=#]',r)[-1] if r!='studies/field/' else 'pilot':r for r in routes}

def catalog():
    assert notes.keys()==routes.keys(),notes.keys()^routes.keys()
    expected=set()
    for key, entries in notes.items():
        assert entries
        for clip, title, intro, paragraphs, source in entries:
            name=key+'-'+clip
            assert name not in expected and title and intro and len(paragraphs)>=2, name
            assert (root/'studies'/source).is_file(), source
            expected.add(name)
    assert takes.keys()==expected, takes.keys()^expected
    media={name+ext for name in expected for ext in ['.mp4','.webp']}
    actual={p.name for p in (folder/'media').iterdir()}
    assert media==actual,media^actual
    print(len(routes),'scenes,',len(expected),'effects,',len(media),'assets',flush=True)

def verify_media(base):
    def verify(p):
        url=urljoin(base,p.relative_to(root).as_posix())
        for attempt in range(3):
            try:
                with urllib.request.urlopen(url,timeout=35) as r:
                    assert r.read()==p.read_bytes(),url
                    return
            except (OSError,AssertionError):
                if attempt==2:raise
                time.sleep(2)
    files=[p for p in folder.rglob('*') if p.is_file()]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        list(pool.map(verify,files))
    print('Matched',len(files),'files on',base,flush=True)

def exercise(browser,base,key,route,mobile):
    errors=[]
    page=browser.new_page(viewport=dict(width=390,height=844) if mobile else dict(width=1280,height=800),
                          is_mobile=mobile,has_touch=mobile,reduced_motion='reduce')
    page.set_default_timeout(15000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('response',lambda r: errors.append(str(r.status)+' '+r.url) if r.status>=400 and '/breakdown/' in r.url else None)
    try:
        page.goto(urljoin(base,route),wait_until='domcontentloaded',timeout=60000)
        launch=page.locator('[data-breakdown]:visible').first
        launch.wait_for()
        assert launch.inner_text().lower().strip()=='vfx breakdown'
        (launch.tap if mobile else launch.click)()
        dialog=page.locator('#vfx-gallery')
        movie=dialog.locator('video')
        movie.wait_for()
        assert dialog.locator('.strip button').count()==len(notes[key]),key
        assert movie.evaluate('v=>v.paused')
        article=dialog.locator('article')
        for i,(clip,title,lead,steps,source) in enumerate(notes[key]):
            if i:dialog.locator('#next').click()
            assert article.is_visible(),(key,clip,'article')
            assert article.locator('h3').inner_text()==title
            assert article.locator('.lead').inner_text()==lead,(key,clip,'observation')
            assert article.locator('.steps p').all_inner_texts()==steps,(key,clip,'build notes')
            assert article.evaluate('el=>el.scrollWidth<=el.clientWidth+1'),(key,clip,'text overflow')
            active=dialog.locator('.strip [aria-pressed=true]')
            assert active.count()==1 and active.text_content()==title
            assert article.locator('a').get_attribute('href').endswith((root/'studies'/source).resolve().relative_to(root).as_posix())
            movie.evaluate("""(v,name)=>new Promise((resolve,reject)=>{
                let start=performance.now()
                function check(){
                  if(v.error||performance.now()-start>14000)return reject(Error(name+' '+v.error?.message))
                  if(new URL(v.currentSrc).pathname.endsWith('/'+name+'.mp4')&&v.readyState>=2&&v.videoWidth&&v.duration>1)return resolve()
                  setTimeout(check,50)
                }
                check()
            })""",key+'-'+clip)
            if not i:
                dialog.locator('#play').click()
                page.wait_for_function("document.querySelector('#vfx-gallery div').shadowRoot.querySelector('video').currentTime>0.05")
                dialog.locator('#speed').click()
                assert movie.evaluate('v=>v.playbackRate')==.5
                dialog.locator('input').evaluate("e=>{e.value=e.max*.55;e.dispatchEvent(new Event('input'))}")
                assert movie.evaluate('v=>v.paused&&v.currentTime>v.duration*.5')
        page.keyboard.press('ArrowRight')
        assert dialog.locator('h3').text_content()==notes[key][0][1]
        page.keyboard.press('ArrowLeft')
        assert dialog.locator('h3').text_content()==notes[key][-1][1]
        assert not dialog.evaluate('el=>el.scrollWidth>el.clientWidth+1')
        assert dialog.locator('img').evaluate_all('images=>images.every(i=>i.complete&&i.naturalWidth>0)')
        page.keyboard.press('Escape')
        dialog.wait_for(state='detached')
        assert launch.evaluate('b=>b===document.activeElement')
        launch.click()
        dialog.locator('#close').wait_for()
        assert dialog.locator('h3').text_content()==notes[key][-1][1]
        dialog.locator('#browse').click()
        assert not movie.is_visible()
        dialog.locator('.strip button').first.click()
        assert movie.is_visible() and dialog.locator('h3').text_content()==notes[key][0][1]
        dialog.locator('#close').click()
        dialog.wait_for(state='detached')
        assert not errors,errors
        print(key,len(notes[key]),'touch' if mobile else 'desktop','OK',flush=True)
    finally:
        page.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url')
    parser.add_argument('--media',action='store_true')
    parser.add_argument('scenes',nargs='*')
    args=parser.parse_args()
    catalog()
    if args.media:
        if not args.url:parser.error('--media requires --url')
        verify_media(args.url)
    if args.url:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome')
            failed=[]
            for i,(key,route) in enumerate(routes.items()):
                if args.scenes and key not in args.scenes:continue
                try:
                    exercise(browser,args.url,key,route,i%2==1)
                except Exception as e:
                    import traceback
                    traceback.print_exc(limit=2)
                    failed.append(key)
            browser.close()
            if failed:raise SystemExit('Failed: '+', '.join(failed))
