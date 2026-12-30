"""Exercise the public GLB inspector using its camera, material and time controls."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np

def run(site,directory):
    directory.mkdir(parents=True,exist_ok=True)
    errors=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome')
        page=browser.new_page(viewport=dict(width=1440,height=980))
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
        page.goto(site.rstrip('/')+'/studies/ashfall/suit.html')
        page.wait_for_function("document.querySelector('#status').hidden",timeout=45000)
        def shot(name):
            page.wait_for_timeout(120)
            path=directory/(name+'.png')
            page.screenshot(path=path)
            image=np.array(Image.open(path)).astype('f')
            assert image.std()>10
            assert page.evaluate('document.body.scrollWidth <= innerWidth+1 && document.body.scrollHeight<=innerHeight+1')
            return image
        def seek(f):
            page.eval_on_selector('#timeline','(e,n)=>{e.value=n;e.dispatchEvent(new Event("input"))}',f)
        def camera(key):
            page.locator(f'button[data-view="{key}"]').click()
        a=shot('suit')
        for v in ('head','armor','hand','pack'):
            camera(v);shot(v)
        seek(0);camera('hand');shot('grip')
        for f in (15,21,76,190,320):
            seek(f);camera('full');shot('f'+str(f))
        seek(103)
        camera("elbow")
        for k in (1,4,5,6,0):
            page.locator(f'button[data-pass="{k}"]').click()
            shot('layer'+str(k))
        camera("full")
        assert abs(a-shot('repeat')).mean()<.05
        box=page.locator('canvas').bounding_box()
        x,y=box['x']+box['width']*.5,box['y']+box['height']*.5
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+314,y+80,steps=7);page.mouse.up()
        assert abs(a-shot('rear')).mean()>.3
        page.locator('#play').click()
        page.wait_for_timeout(520)
        page.locator('#play').click()
        assert int(page.locator('#timeline').input_value())>103
        page.locator('#reset').click()
        for w,h,label in ((390,844,'portrait'),(844,390,'landscape'),(820,1180,'tablet'),(360,740,'compact')):
            page.set_viewport_size(dict(width=w,height=h))
            shot(label)
        assert not errors,errors
        print('Inspector cameras, random seeks, lighting modes, playback, orbit and responsive layouts passed',site)
        browser.close()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('site');p.add_argument('directory',type=Path)
    a=p.parse_args();run(a.site,a.directory)
