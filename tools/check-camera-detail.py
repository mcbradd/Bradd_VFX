"""Check demand loading and orbit cadence. Touch layouts use desktop hardware."""
from playwright.sync_api import sync_playwright
from statistics import mean
import sys

base = sys.argv[1].rstrip('/') + '/'
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for width, height, scale, tier in [(390,900,1,2048),(1440,900,1,4096),(1760,990,2,8192),(1760,990,2,2048)]:
        save_data = width == 1760 and tier == 2048
        for route, selector in [('studies/lab/?study=water','canvas.live'),('studies/?shot=redline','#studio.ready #film')]:
            if save_data and 'redline' in route:
                continue
            page = browser.new_page(viewport=dict(width=width,height=height),
                device_scale_factor=scale,has_touch=width<500,is_mobile=width<500)
            if save_data:
                page.add_init_script("Object.defineProperty(navigator.connection,'saveData',{value:true})")
            errors, coast = [], []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('request', lambda r: coast.append(r.url.split('/')[-1]) if 'coastal-horizon' in r.url else None)
            page.goto(base+route,wait_until='domcontentloaded')
            canvas = page.locator(selector)
            canvas.wait_for(timeout=45000)
            def measure():
                result = canvas.evaluate("""async c=>{
                  const times=[]
                  let last=await new Promise(requestAnimationFrame),start=last
                  while(last-start<2200){
                    const now=await new Promise(requestAnimationFrame)
                    times.push(now-last);last=now
                  }
                  return [c.width,c.height,times,c.getContext('webgl2').getError()]
                }""")
                w,h,times,error = result
                assert not error and w and h, result
                return (w,h,round(1000/mean(times),1),round(sorted(times)[int(.95*len(times))],1))
            normal = measure()
            assert not coast, coast
            rect = canvas.bounding_box()
            x,y = rect['x']+rect['width']/2,rect['y']+rect['height']/2
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x+min(480,width*.42),y-110,steps=5)
            page.mouse.up()
            if 'water' in route:
                name='coastal-horizon'+('' if tier==8192 else '-'+str(tier))+'.webp'
                page.wait_for_function("name=>performance.getEntriesByType('resource').some(r=>r.name.endsWith(name))",arg=name)
            page.wait_for_timeout(400)
            orbit = measure()
            assert coast==([name] if 'water' in route else []), coast
            if 'water' in route:
                page.locator('#play').click()
                page.locator('#reset').click()
            assert not errors,errors
            print(route,width,scale,'saveData',save_data,normal,orbit,coast,flush=True)
            page.close()
    browser.close()
