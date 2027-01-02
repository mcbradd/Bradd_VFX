"""Check visible scene motion after startup, without a play gesture."""
import argparse
from io import BytesIO

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

LABS = "water smoke walker fire engine silk meadow clock arc".split()
SHOTS = "ashfall redline undertow orrery".split()
FILMS = "still-water last-orders contour forest-delivery salt-circuit".split()
# route, presented surface, transport, timeline (free camera has no timeline)
SCENES = {
    "home": ("", "#surface.active", "#play", None),
    "pilot": ("studies/field/", "#scene", "#play", "#seek"),
    **{s: (f"studies/ashfall/{s}.html", "canvas", "#play", "#timeline") for s in ("arm", "suit")},
    **{s: ("studies/?shot=" + s, "#film", "#roll", "#seek") for s in SHOTS},
    **{s + "-free": ("studies/#" + s, "#film", "#toggle", None)
       for s in SHOTS + "flux monolith eclipse bloom".split()},
    **{s: ("studies/lab/?study=" + s, "canvas.live", "#play", "#time") for s in LABS},
    **{s: (f"studies/{s}/", "[data-film] canvas", "[data-action=play]", "[data-control=frame]")
       for s in FILMS},
}

DENY = """
const nativePlay = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function(){
  if(this.id === 'preview'){
    window.denied = true
    return Promise.reject(new DOMException('Preview denied', 'NotAllowedError'))
  }
  return nativePlay.call(this)
}
"""


INTERRUPT = """
// Exercise the native soundtrack path even on desktop Chrome.
window.AudioContext = window.webkitAudioContext = undefined
const nativePlay = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function(){
  if(this instanceof HTMLAudioElement){
    window.denied = true
    return Promise.reject(new DOMException('Media interrupted', 'AbortError'))
  }
  return nativePlay.call(this)
}
"""


def switch_tab(page):
    # Headless Chromium keeps every tab visible. Exercise the same events
    # and visibility flags as backgrounding a ready or paused viewer.
    page.evaluate("""() => {
        for (const hidden of [true, false]) {
            Object.defineProperty(document, 'hidden', {value: hidden, configurable: true})
            document.dispatchEvent(new Event('visibilitychange'))
        }
        delete document.hidden
    }""")


def center(surface):
    # Exclude changing labels, progress bars, hints and controls.
    image = Image.open(BytesIO(surface.screenshot())).convert("RGB")
    w, h = image.size
    return image.crop((w//4, h//4, 3*w//4, 3*h//4))


def check(browser, base, name, deny=False, mobile=False):
    path, canvas, control, timeline = SCENES[name]
    page = browser.new_page(viewport=dict(width=390, height=844) if mobile else dict(width=1100, height=760),
                            is_mobile=mobile, has_touch=mobile, reduced_motion="no-preference")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(45000)
    try:
        if deny:
            page.add_init_script(INTERRUPT if name in SHOTS else DENY)
        page.goto(base + path, wait_until="domcontentloaded")
        page.wait_for_selector("#play:enabled" if name == "pilot" else ".sceneLamp[data-state=live]")
        if deny:
            page.wait_for_function("window.denied", timeout=5000)
        button = page.locator(control)
        assert button.get_attribute("aria-label").startswith("Pause"), "started paused"
        surface = page.locator(canvas)
        page.wait_for_timeout(800)
        if name in ("pilot", "redline") and not deny:
            switch_tab(page)
        before = center(surface)
        slider = page.locator(timeline) if timeline else None
        start = slider.input_value() if slider else None
        for _ in range(5):
            page.wait_for_timeout(430)
            after = center(surface)
            if slider and slider.input_value() == start:
                continue
            diff = ImageChops.difference(before, after).convert("L")
            if sum(diff.histogram()[3:]) > diff.width * diff.height * .0005:
                break
        else:
            raise AssertionError("no visible playback after handoff")
        if name in ("pilot", "redline", "arm", "suit") or deny:
            button.click()
            if name in ("pilot", "redline") and not deny:
                switch_tab(page)
            paused = slider.input_value()
            page.wait_for_timeout(300)
            assert slider.input_value() == paused, "manual pause lost"
            assert button.get_attribute("aria-label").startswith("Play")
        assert not errors, errors
        print("PASS", name, "blocked media" if deny else "", flush=True)
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base")
    parser.add_argument("scenes", nargs="*")
    parser.add_argument("--mobile", action="store_true")
    args = parser.parse_args()
    base = args.base.rstrip("/") + "/"
    failures = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for scene in args.scenes or [*SCENES, "fire-blocked", "smoke-blocked", "redline-blocked"]:
            try:
                check(browser, base, scene.removesuffix("-blocked"), scene.endswith("-blocked"), args.mobile)
            except Exception as error:
                failures.append(scene)
                print("FAIL", scene, error, flush=True)
        browser.close()
    if failures:
        raise SystemExit("Playback failed for " + ", ".join(failures))
