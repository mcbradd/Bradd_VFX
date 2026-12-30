"""Verify Tide Pools frame identity on nonsequential seeks and orbit resets."""
from playwright.sync_api import sync_playwright
import sys, hashlib
with sync_playwright() as api:
    # Use the same deterministic backend as check-lab.py when the
    # native driver produces varying multisample resolves on paused frames.
    args=['--use-angle=swiftshader'] if '--software' in sys.argv[2:] else []
    browser=api.chromium.launch(channel='chrome',args=args)
    for width,height in [(1340,870),(390,844)]:
        page=browser.new_page(viewport=dict(width=width,height=height),has_touch=width<500,
                              is_mobile=width<500,reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
        page.goto(sys.argv[1].rstrip('/')+'/studies/lab/?study=water')
        page.wait_for_selector('#status:text("orbit")')
        def frame(mode,cs):
            data=page.evaluate("""([mode,cs])=>new Promise(done=>{
              const input=document.querySelector('#time')
              document.querySelectorAll('#variants button')[mode].click()
              input.value=cs
              input.dispatchEvent(new Event('input'))
              requestAnimationFrame(()=>done(document.querySelector('canvas').toDataURL()))
            })""",[mode,cs])
            assert len(data)>30000,(mode,cs,len(data))
            return hashlib.sha256(data.encode()).digest()
        samples=[(mode,240) for mode in range(4)]
        samples.extend((3,cs) for cs in [211,228,247,260,419,586,831,1263,1584,1750])
        samples.extend((2,cs) for cs in [0,86,146,825,1799])
        first={pair:frame(*pair) for pair in samples}
        assert len(set(first.values()))==len(samples)
        page.locator('canvas').press('ArrowLeft')
        assert frame(3,247)!=first[3,247]
        page.locator('#reset').click()
        # The coast is retained for 20 seconds after inspecting a low
        # horizon. Compare the same background residency as the first draw.
        if page.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('coastal-horizon'))"):
            page.wait_for_timeout(20200)
        for pair in reversed(samples):
            assert frame(*pair)==first[pair],('seek',width,pair)
        assert not errors,errors
        print(width,len(samples),'repeatable timestamps across modes',flush=True)
        page.close()
