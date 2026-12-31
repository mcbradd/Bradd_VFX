"""Review the actual player through its visible controls in installed Chrome."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import hashlib
from PIL import Image
from io import BytesIO
import numpy as np

def run(site,output):
    out=Path(output)
    out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist','--disable-background-timer-throttling'])
        page=browser.new_page(viewport=dict(width=1320,height=840),device_scale_factor=1)
        errors=[];shots={}
        page.on('console',lambda msg:errors.append(msg.text[:500]) if msg.type in ('error','warning') else None)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:errors.append(f'{r.status} {r.url}') if r.status>=400 else None)
        page.goto(site.rstrip('/')+'/studies/ashfall/suit.html?review=arm')
        # Establish that both pages complete their own requests. Navigating
        # away immediately would cancel the full suit's in-flight textures.
        page.wait_for_function("document.querySelector('#status').hidden && !document.querySelector('#play').disabled",timeout=45000)
        page.locator('a[href="arm.html"]').click()
        page.wait_for_function("document.querySelector('#status').hidden",timeout=40000)
        page.wait_for_load_state('networkidle')
        page.wait_for_timeout(650)
        def shot(name):
            body=page.screenshot(path=out/(name+'.png'))
            arr=np.asarray(Image.open(BytesIO(body)).convert('RGB'))
            shots[name]=hashlib.sha256(body).hexdigest()
            assert np.percentile(arr,99.5)-np.percentile(arr,1)>60,name
            return arr
        def frame(f):
            page.eval_on_selector('#timeline',"(e,n)=>{e.value=n;e.dispatchEvent(new Event('input'))}",f)
        def mode(name):
            page.locator(f'[data-mode={name}]').click()
        def option(field,v):
            page.locator('#'+field).select_option(v)
        front=shot('front')
        page.locator('#bend').click()
        assert page.locator('#timeline').input_value()=='106'
        bend=shot('bend')
        frame(200);frame(72);frame(106)
        assert np.mean(np.abs(shot('repeat').astype(float)-bend)) < .04
        option('view','elbow')
        for m in ('loops','tris','clay'):
            mode(m);shot(m)
        option('layer','sleeve')
        mode('skin');shot('weights')
        mode('loops');shot('sleeve')
        mode('final');option('layer','hard');shot('plates')
        option('layer','jamb')
        shot('grip');frame(22);shot('clear')
        option('layer','hand');frame(54);shot('open')
        option('layer','liner');liner=shot('liner')
        option('layer','fit');fitted=shot('fitted')
        assert np.mean(np.abs(liner.astype(float)-fitted))>1.
        option('layer','liner')
        assert np.mean(np.abs(np.asarray(Image.open(BytesIO(page.screenshot())))[:,:,:3].astype(float)-liner))<.04
        page.locator('#reset').click()
        option('view','back');shot('back')
        page.locator('#reset').click()
        page.mouse.move(545,330);page.mouse.down();page.mouse.move(761,430,steps=12);page.mouse.up()
        page.mouse.wheel(0,-135);page.wait_for_timeout(180)
        orbit=shot('orbit')
        assert np.abs(orbit.astype(float)-front).mean()>3
        page.locator('#reset').click()
        reset_error=np.abs(shot('reset').astype(float)-front)
        assert reset_error.max()<=1 and reset_error.mean()<.0001
        page.locator('#play').click()
        page.wait_for_function("Number(document.querySelector('#timeline').value)>18")
        page.locator('#play').click()
        page.locator('#reset').click()
        # Watch the displayed frame index on every refresh for one full
        # test cycle. Track skipped exposures independently of refresh rate.
        playback=page.evaluate("""async () => {
            const t=document.querySelector('#timeline'), b=document.querySelector('#play');
            const list=[];let last=-1;
            b.click();
            const start=performance.now();
            while(performance.now()-start < 8600){
                await new Promise(requestAnimationFrame);
                const frame=Number(t.value);
                if(frame!==last){list.push(frame);last=frame;}
            }
            b.click();
            return {sampled:[...new Set(list)],skipped:list.slice(1).reduce((n,v,i)=>n+(v-list[i]+200)%201,0)};
        }""")
        print('Playback',len(playback['sampled']),'distinct frames,',playback['skipped'],'missed exposures.')
        for name,w,h in [('phone',390,780),('compact',840,390),('tablet',820,1080),('laptop',1366,768)]:
            page.set_viewport_size(dict(width=w,height=h));page.locator('#reset').click()
            page.wait_for_timeout(100);shot(name)
            assert page.evaluate("document.body.scrollWidth<=innerWidth+1 && document.body.scrollHeight<=innerHeight+1")
        # Compare repeat and reset above with pixel tolerances. A one-step
        # RGB rounding difference has an entirely different PNG digest.
        distinct=[h for k,h in shots.items() if k not in ('repeat','reset')]
        assert len(set(distinct))==len(distinct),shots
        print('Captured',len(shots),'views. Warnings/errors:',errors)
        (out/'review.json').write_text(json.dumps(dict(url=page.url,shots=shots,errors=errors,playback=playback),indent=2))
        assert not errors,errors
        browser.close()
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('site');p.add_argument('output')
    a=p.parse_args();run(a.site,a.output)
