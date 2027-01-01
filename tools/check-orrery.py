"""Exercise the deployed WebGL study and the preview handoff with Chrome."""
import argparse
from playwright.sync_api import sync_playwright


def check_pitch_limits(page):
    # Paused at frame zero. Drive well past each stop, then reverse slightly
    # without lifting the pointer. Extra travel must never have to be unwound.
    for start, stop, step, outward, inward in [(700,200,12,'w','s'), (200,700,-12,'s','w')]:
        page.mouse.move(720, start)
        page.mouse.down()
        page.mouse.move(720, stop)
        assert page.evaluate('async()=>initial!==(window.limit=await snap())')
        page.mouse.move(720, stop+step)
        assert page.evaluate('async()=>limit!==await snap()'), f'Drag reversal stuck at {stop}'
        page.mouse.up()
        page.locator('#restore').focus()
        for _ in range(3):
            page.keyboard.press(outward)
        assert page.evaluate('async()=>limit===await snap()')
        page.keyboard.press(inward)
        assert page.evaluate('async()=>limit!==await snap()'), f'Key reversal stuck at {stop}'
        page.click('#restore')
        assert page.evaluate('async()=>initial===await snap()')


def check(browser, base, touch):
    errors = []
    requests = []
    page = browser.new_page(viewport={'width':390, 'height':844} if touch else {'width':1440, 'height':900},
                            has_touch=touch, is_mobile=touch, reduced_motion='no-preference')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(kind,options){
        return get.call(this,kind,kind==='webgl2'?{...options,preserveDrawingBuffer:true}:options)
      }
    }""")
    page.goto(base+'#scenes', wait_until='domcontentloaded')
    tile = page.locator('a[href="studies/#orrery"]')
    tile.wait_for(state='attached')
    page.wait_for_selector('#scenes.animated')
    if not tile.evaluate('e=>e.getBoundingClientRect().top<innerHeight'):
        assert not any('orrery-loop.mp4' in r for r in requests)
    tile.scroll_into_view_if_needed()
    page.wait_for_function("()=>orreryPreview.currentTime>.15 && orreryFrameId!=null")
    frame = tile.locator('canvas')
    a = frame.evaluate('c=>c.toDataURL()')
    page.wait_for_function("a=>tiles[8].canvas.toDataURL()!==a", arg=a)
    page.click('#loopToggle')
    page.wait_for_function('()=>orreryPreview.paused && orreryFrameId==null')
    page.click('#loopToggle')
    page.wait_for_function('()=>!orreryPreview.paused && orreryFrameId!=null')
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_function('()=>orreryPreview.paused')
    (tile.tap if touch else tile.click)()
    page.wait_for_selector('#studio.orrery.ready')
    assert page.url.endswith('/studies/#orrery')
    page.click('#explore')
    page.evaluate("""()=>{
      const canvas=document.querySelector('#film')
      window.snap=async()=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        const gl=canvas.getContext('webgl2')
        if(gl.getError())throw Error('WebGL error')
        return canvas.toDataURL()
      }
    }""")
    page.evaluate("async()=>window.initial=await snap()")
    if touch:
        cdp = page.context.new_cdp_session(page)
        for action, x in [('touchStart',128),('touchMove',165),('touchMove',202),('touchEnd',None)]:
            points=[] if x is None else [dict(x=x,y=250)]
            cdp.send('Input.dispatchTouchEvent', dict(type=action,touchPoints=points))
    else:
        page.keyboard.press('d')
        page.keyboard.press('w')
    assert page.evaluate('async()=>initial!==await snap()')
    page.click('#restore')
    assert page.evaluate('async()=>initial===await snap()')
    if not touch:
        check_pitch_limits(page)
    if touch:
        page.touchscreen.tap(192,250)
    else:
        page.keyboard.press('f')
    assert page.evaluate('async()=>{window.pulse=await snap();return initial!==pulse}')
    assert page.evaluate('async()=>pulse===await snap()')
    page.click('#restore')
    assert page.evaluate('async()=>initial===await snap()')
    if touch:
        page.set_viewport_size(dict(width=844,height=390))
        page.wait_for_function("()=>document.querySelector('#film').width>document.querySelector('#film').height")
        page.set_viewport_size(dict(width=390,height=844))
        page.wait_for_function("()=>document.querySelector('#film').width<document.querySelector('#film').height")
        assert page.evaluate('async()=>initial===await snap()')
    page.click('#switchMode')
    for mode in (1,2,4,3,4,0):
        page.click(f'[data-pass="{mode}"]')
        assert page.evaluate("async mode=>(await snap()===initial)===(mode===0)", mode)
    page.click('#back')
    page.goto(base+'studies/?shot=orrery', wait_until='domcontentloaded')
    page.wait_for_selector('#studio.cinema.orrery.ready')
    assert any('/orrery-opening' in r for r in requests)
    assert not any('/orrery.mp4' in r for r in requests)
    assert page.locator('#seek').input_value()=='0'
    page.click('#roll')
    page.wait_for_function("()=>document.querySelector('#seek').valueAsNumber>12")
    page.click('#roll')
    seek=page.locator('#seek')
    seek.press('End')
    assert seek.input_value()=='360'
    seek.press('ArrowLeft')
    assert seek.input_value()=='359'
    assert not errors, errors
    page.close()
    print('Preview, handoff, orbit, tap, reset, passes and directed playback passed',
          'on emulated touch' if touch else 'on desktop', flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    args=parser.parse_args()
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        try:
            for touch in [False,True]:
                check(b,args.base.rstrip('/')+'/',touch)
        finally:
            b.close()
