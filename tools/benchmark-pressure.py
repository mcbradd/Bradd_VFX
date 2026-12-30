"""Profile the interactive Pressure renderer in Chrome on the current machine."""
import argparse
import json
from pathlib import Path
from time import monotonic

import numpy as np
from playwright.sync_api import sync_playwright


def profile(browser, base):
    page = browser.new_page(viewport={'width': 1360, 'height': 930}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    # Measure only the lab frame. Draining WebGL makes a paused draw expensive
    # but comparable across builds. No readback is done during regular playback.
    page.add_init_script("""{
        const schedule = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = cb => schedule(ts => {
            const run = window.profileState
            if (!run?.probe || cb.name !== 'frame') return cb(ts)
            const start = performance.now(), gl = run.gl
            cb(ts)
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, run.out)
            run.time = performance.now() - start
        })
    }""")
    start = monotonic()
    page.goto(base.rstrip('/')+'/studies/lab/?study=smoke', wait_until='domcontentloaded')
    page.wait_for_selector('#status:text("orbit")', timeout=60000)
    startup = monotonic() - start
    info = page.evaluate("""() => {
        const canvas = document.querySelector('canvas'), gl = canvas.getContext('webgl2')
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        window.profileState = {gl, out:new Uint8Array(4), probe:true}
        return {size:[canvas.width,canvas.height],
            renderer:ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)}
    }""")
    frames = page.evaluate("""async () => {
        const d = profileState, slider = document.querySelector('#time'), data = []
        for (let i=-20; i<361; i++) {
            const n = i<0 ? (i+20)*18 : (i*17)%361
            // Playback sliders normally snap to a hundredth of a second.
            slider.value = n*100/24
            d.time = null
            slider.dispatchEvent(new Event('input'))
            await new Promise(requestAnimationFrame)
            if (d.time === null) throw new Error('Missing renderer callback')
            if (i>=0) data.push([n,d.time])
        }
        d.probe = false
        return data
    }""")
    page.locator('#play').click()
    trace = page.evaluate("""async () => {
        const c = document.querySelector('canvas'), video = document.querySelector('video')
        const rows = [], start = await new Promise(requestAnimationFrame)
        let last = start
        while (last-start < 16000) {
            const now = await new Promise(requestAnimationFrame)
            rows.push([now-last,c.width,c.height])
            last = now
        }
        return {intervals:rows, audio:!video.muted && !video.paused && video.currentTime>0}
    }""")
    page.close()
    assert not errors, errors
    return dict(info=info, startup=startup, frames=frames, **trace)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('site', help='Site root including the /Bradd_VFX mount')
    parser.add_argument('--json', type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        run = profile(browser, args.site)
        browser.close()
    print(run['info'], 'Audio', run['audio'], 'Handoff (s)', round(run['startup'], 2))
    data = np.array(run['frames'])
    for lo, hi in [(0, 361), (0, 84), (84, 193), (193, 334), (334, 361)]:
        t = data[(data[:, 0] >= lo) & (data[:, 0] < hi), 1]
        print(f'Frames {lo:3d}-{hi-1:3d} draw + readback (ms) p50, p95',
              np.percentile(t, [50, 95]).round(2))
    a = np.array(run['intervals'])
    print('Playback intervals', len(a), 'p50, p95 (ms)', np.percentile(a[:, 0], [50, 95]).round(2),
          'over 41.67 ms', int(np.sum(a[:, 0] > 1000 / 24)),
          'sizes', np.unique(a[:, 1:].astype(int), axis=0).tolist())
    if args.json:
        args.json.write_text(json.dumps(run)+'\n', encoding='utf8')
