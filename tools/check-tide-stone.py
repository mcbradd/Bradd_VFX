"""Measure the real rock shader at fixed sites during a splash and a breaker."""
import sys
import numpy as np
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    page = browser.new_page(viewport=dict(width=1440, height=1000), reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:400]) if m.type == "error" else None)
    page.goto(sys.argv[1].rstrip("/")+"/studies/lab/?study=water")
    page.wait_for_selector('#status:text("orbit")')
    # Change only the diagnostic output in this test tab. Keep the production
    # geometry, clock, map updates, spray collisions and material evaluation.
    page.evaluate("""async () => {
      const {world}=await import('./common.js')
      const rocks=world.children.filter(o=>o.name==='Intertidal stone')
      if(rocks.length!==2) throw Error('Missing rock batches')
      for(const rock of rocks){
        const m=rock.material, compile=m.onBeforeCompile
        if(!m.isMeshPhysicalMaterial || !m.clearcoat || !m.diffuseRoughness || m.metalness)
          throw Error('Expected rough dielectric with independent coat')
        m.customProgramCacheKey=()=>'stone diagnostics'
        m.onBeforeCompile=s=>{
          compile(s)
          s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
            'gl_FragColor=vec4(wet,cover,submerged,1.);return;')
        }
        m.needsUpdate=true
      }
      window.probe=([mode,cs,x,y,w,h])=>new Promise(resolve=>{
        document.querySelectorAll('#variants button')[mode].click()
        const time=document.querySelector('#time')
        time.value=cs
        time.dispatchEvent(new Event('input'))
        requestAnimationFrame(()=>{
          const c=document.querySelector('canvas'),gl=c.getContext('webgl2')
          const buffer=new Uint8Array(w*h*4)
          gl.readPixels(x,c.height-y-h,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
          resolve(Array.from(buffer))
        })
      })
    }""")

    def probe(mode, cs, rect):
        return np.asarray(page.evaluate("args=>probe(args)", [mode, cs, *rect])).reshape(-1,4)

    # Track only the pixels that were dry before entry and caught bright
    # coverage on the high, exposed left face. No selection by drying speed.
    slab = (0,205,200,125)
    times = (540, 571, 672, 765, 910, 1200, 1600)
    samples = np.array([probe(3, t, slab) for t in times])
    hit = (samples[0,:,0]<10) & (samples[2,:,1]>130) & (samples[2,:,2]==0)
    assert 300 < hit.sum() < hit.size/3, hit.sum()
    moisture, film = samples[:,hit,:2].mean(axis=1).T
    print("Impact, affected pixels", hit.sum(), "times (cs)", times)
    print("pore darkening", moisture.round(1), "film", film.round(1))
    assert moisture[:2].max()<8 and film[2]>150 and film[2]>film[3]>film[4] and film[4]<8
    assert moisture[2]>moisture[3]>moisture[4]>130 and moisture[4]>moisture[5]>moisture[6]
    assert moisture[6]<28
    assert np.array_equal(probe(3,672,slab),samples[2])
    # Ambient swell alone must not create this mark. Rain reaches a different
    # area, including high spots normally untouched by the crests.
    assert probe(0,672,slab)[hit,0].mean()<10
    assert (probe(2,240,slab)[:,0]>80).sum()>1000

    # Exposed right ledge in the 994 x 598 drawing buffer.
    front = (908,543,48,30)
    before, crest, retreat = [probe(1,t,front) for t in (910,1140,1370)]
    renewed = (before[:,0]<10) & (crest[:,0]>160) & (crest[:,2]==0)
    assert renewed.sum()>12, renewed.sum()
    after = retreat[renewed,:2].mean(axis=0)
    print("Breakers, rewetted pixels", renewed.sum(), "remaining moisture and film", after.round(1))
    assert after[0]>80 and after[1]<15 and not errors, errors
    browser.close()
