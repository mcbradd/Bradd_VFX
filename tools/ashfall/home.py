"""Smoke-test the homepage, Redline handoff and VFX scene directory."""
import argparse
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def check(browser, base, reduced):
    page = browser.new_page(viewport={"width": 1440, "height": 900},
                            reduced_motion="reduce" if reduced else "no-preference")
    page.set_default_timeout(45000)
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.on("response", lambda response: errors.append(f"{response.status} {response.url}")
            if response.status >= 400 else None)
    page.on("request", lambda request: requests.append(urlsplit(request.url).path))
    page.on("requestfailed", lambda request: errors.append(f"{request.failure} {request.url}")
            if request.failure != "net::ERR_ABORTED" else None)
    page.add_init_script("""
        window.previewEvents = [];
        for (const event of ['playing', 'pause', 'error']) {
          document.addEventListener(event, e => {
            if (e.target.matches?.('.screen video')) {
              previewEvents.push([event, e.target.currentTime,
                !!document.querySelector('#surface.active')]);
            }
          }, true);
        }
    """)

    def visit_home():
        page.goto(base, wait_until="domcontentloaded")
        page.wait_for_selector("#surface.active")
        page.wait_for_function("performance.getEntriesByName('redline-live').length === 1")
        events = page.evaluate("previewEvents")
        print("Preview events", events, flush=True)
        assert page.evaluate("document.querySelector('.screen video').paused")
        assert page.inner_text(".sceneLamp") == "Realtime 3D"
        assert page.get_attribute("#play", "aria-label") == ("Play animation" if reduced else "Pause animation")
        if reduced:
            assert not any(event[0] == "playing" for event in events)
            assert not any(path.endswith((".m4s", "start.mp4", "start-hd.mp4")) for path in requests)
        else:
            assert any(event[0] == "playing" and not event[2] for event in events)
        assert not any(event[0] == "error" for event in events)
        gl_check("#surface")
        assert not any(path.endswith("ashfall-loop.mp4") for path in requests)

    def gl_check(selector):
        state = page.locator(selector).evaluate("""canvas => {
            const gl = canvas.getContext('webgl2');
            return [gl.isContextLost(), gl.getError(), canvas.width, canvas.height];
        }""")
        assert state[:2] == [False, 0] and min(state[2:]) > 0, state

    def open_shot(name, link):
        page.click(link)
        page.wait_for_url(base + "studies/?shot=" + name)
        page.wait_for_selector("#studio.ready.cinema." + name)
        gl_check("#film")
        if reduced:
            assert page.input_value("#seek") == "0"
            assert page.get_attribute("#roll", "aria-label") == "Play shot"
            page.click("#roll")
        page.wait_for_function("!document.querySelector('#sound').hasAttribute('aria-busy')")
        if page.inner_text("#sound") == "Play sound":
            page.click("#sound")
        page.wait_for_function("""() => document.querySelector('#sound').ariaPressed==='true'
            && Number(document.querySelector('#seek').value)>1""")
        page.click("#roll")
        assert page.get_attribute("#roll", "aria-label") == "Play shot"
        page.locator("#seek").press("Home")
        assert page.input_value("#seek") == "0"
        page.click("#roll")
        page.wait_for_function("Number(document.querySelector('#seek').value)>1")
        page.click("#exit")
        page.wait_for_selector("#studio.ready:not(.cinema)")
        print(name, "play, pause, seek, resume and exit passed", flush=True)

    try:
        visit_home()
        page.click("#play")
        assert page.inner_text(".sceneLamp") == "Realtime 3D"
        assert page.get_attribute("#play", "aria-label") == ("Pause animation" if reduced else "Play animation")
        page.click("#play")
        open_shot("redline", "a.open")
        visit_home()
        page.click('a[href="#scenes"]')
        page.wait_for_selector("#scenes[open]")
        if reduced:
            assert page.is_hidden("#loopToggle")
            assert page.evaluate("sheet.paused && ashPreview.paused && !ashPreview.src")
            assert not any(path.endswith(("ashfall-loop.mp4", "scene-loops.mp4")) for path in requests)
        else:
            page.wait_for_function("""() => !sheet.paused && !ashPreview.paused
                && ashPreview.currentTime > 0.1 && scenes.classList.contains('animated')""")
            assert page.evaluate("""ashPreview.loop && ashPreview.muted
                && ashPreview.videoWidth===256 && ashPreview.videoHeight===144
                && ashPreview.duration===4 && ashPreview.src.includes('ashfall-loop.mp4')""")
            # Count distinct exposures submitted to the Ashfall canvas.
            # The sheet callback runs at 16 fps and must not throttle this tile.
            stats = page.evaluate("""async () => {
              const ctx = tiles[2], draw = ctx.drawImage
              const sample = document.createElement('canvas')
              sample.width = 16
              sample.height = 9
              const probe = sample.getContext('2d',{willReadFrequently:true})
              let previous, frames = 0
              const start = performance.now()
              ctx.drawImage = function(video,...args) {
                draw.call(this,video,...args)
                if(video!==ashPreview) return
                probe.drawImage(this.canvas,0,0,16,9)
                const pixels = probe.getImageData(0,0,16,9).data
                if(!previous || pixels.some((v,i)=>v!==previous[i])) frames++
                previous = pixels
              }
              try {
                await new Promise(resolve=>setTimeout(resolve, 3000))
                return {frames, ms:performance.now()-start}
              } finally { delete ctx.drawImage }
            }""")
            print("Ashfall tile", stats)
            assert stats['frames'] * 1000 / stats['ms'] > 18, stats
            # Observe the actual tile, not just the detached video clock.
            page.evaluate("window.firstTile = tiles[2].canvas.toDataURL()")
            page.wait_for_function("tiles[2].canvas.toDataURL() !== firstTile")
            assert any(path.endswith("ashfall-loop.mp4") for path in requests)
            page.click("#loopToggle")
            assert page.evaluate("sheet.paused && ashPreview.paused && ashFrameId==null && !scenes.classList.contains('animated')")
            page.click("#loopToggle")
            page.wait_for_function("!sheet.paused && !ashPreview.paused")
            page.keyboard.press("Escape")
            page.wait_for_selector("#scenes:not([open])", state="attached")
            # Dialog close is dispatched after the open attribute is removed.
            page.wait_for_function("sheet.paused && ashPreview.paused", timeout=1000)
            page.click('a[href="#scenes"]')
            page.wait_for_function("!sheet.paused && !ashPreview.paused")
            page.emulate_media(reduced_motion="reduce")
            page.wait_for_function("sheet.paused && ashPreview.paused && !scenes.classList.contains('animated')")
            page.emulate_media(reduced_motion="no-preference")
            page.wait_for_function("!sheet.paused && !ashPreview.paused")
        open_shot("ashfall", '#scenes a[href="studies/?shot=ashfall"]')
        assert not errors, errors
    finally:
        page.close()
        if errors:
            print("Browser errors", errors, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", default="http://127.0.0.1:8265/Bradd_VFX/")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for reduced in [False, True]:
            print("Reduced motion", reduced, flush=True)
            check(browser, args.site.rstrip("/") + "/", reduced)
        browser.close()
    print("Homepage smoke checks passed")
