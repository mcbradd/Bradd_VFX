"""Check Home camera resets in Chrome. Use --all for all 17 gallery and lab scenes."""
import argparse
from io import BytesIO

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

GALLERY = ("redline", "ashfall", "undertow", "orrery", "flux", "monolith", "eclipse", "bloom")
LAB = ("clock", "water", "smoke", "fire", "engine", "silk", "walker", "meadow", "arc")


def capture(canvas):
    # Paused scenes queue a draw on the next frame. Exclude the keyboard focus ring.
    canvas.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    pixels = Image.open(BytesIO(canvas.screenshot())).convert("RGB")
    return np.asarray(pixels, dtype=np.int16)[5:-5, 5:-5]


def difference(first, second):
    return float(np.abs(first - second).mean())


def state(page):
    return page.evaluate("""() => Array.from(document.querySelectorAll(
        'input[type=range], #variants [aria-pressed=true], #passes [aria-pressed=true], ' +
        '[data-pass][aria-pressed=true], #play, #roll, #toggle'
    ), el => [el.id, el.value, el.textContent, el.getAttribute('aria-label')])""")


def drag(page, view):
    box = view.bounding_box()
    x = box["x"] + box["width"] * 0.42
    y = box["y"] + box["height"] * 0.42
    page.mouse.move(x + 85, y + 15)
    page.mouse.down()
    page.mouse.move(x, y, steps=4)
    page.mouse.up()


def open_gallery(page, base, scene):
    if scene == "redline":
        page.goto(base, wait_until="domcontentloaded")
        page.wait_for_selector("#surface.active")
        page.locator(".open").click()
        page.wait_for_url(base + "studies/?shot=redline")
        print("Redline homepage handoff passed", flush=True)
    else:
        route = "?shot=" if scene in GALLERY[:4] else "#"
        page.goto(base + "studies/" + route + scene, wait_until="domcontentloaded")
    page.wait_for_selector(f'#studio.ready[data-scene="{scene}"] #stage[tabindex="0"]')
    page.wait_for_selector(".scene-bar:visible [data-camera]:enabled")
    if scene in GALLERY[:4]:
        slider = page.locator("#seek")
        slider.fill("108")
        assert page.locator("#roll").get_attribute("aria-label") == "Play shot"
    else:
        if page.locator("#toggle").get_attribute("aria-label") == "Pause motion":
            page.locator("#toggle").click()
        page.locator("#explore").click()
        slider = page.locator("#amount")
        slider.fill("60")
    return page.locator("#stage"), page.locator("#film"), slider


def open_lab(page, base, scene):
    page.goto(base + "studies/lab/?study=" + scene, wait_until="domcontentloaded")
    page.wait_for_selector("#reset:enabled")
    page.wait_for_function("document.querySelector('#preview').hidden")
    page.locator("#variants button").nth(1).click()
    slider = page.locator("#time")
    slider.press("ArrowRight")
    assert page.locator("#play").get_attribute("aria-label") == "Play"
    canvas = page.locator("canvas.live")
    return canvas, canvas, slider


def check(browser, base, scene, gallery):
    page = browser.new_page(viewport={"width": 960, "height": 640}, reduced_motion="reduce")
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    try:
        open_scene = open_gallery if gallery else open_lab
        view, canvas, slider = open_scene(page, base, scene)
        assert view.get_attribute("aria-keyshortcuts") == "Home"
        assert "Home" in view.get_attribute("aria-label")
        assert int(slider.input_value()) > 0
        # Match the shortcut against the actual button in the same paused pose.
        page.locator("[data-camera]:visible").click()
        view.focus()
        if gallery:
            # Clear the reset button hover and keep the pointer fixed between captures.
            box = view.bounding_box()
            page.mouse.move(box["x"] + box["width"] * 0.42, box["y"] + box["height"] * 0.42)
        expected = state(page)
        before = capture(canvas)
        if gallery:
            drag(page, view)
        else:
            view.press("ArrowLeft")
            view.press("+")
        moved = capture(canvas)
        assert view.evaluate("el => document.activeElement === el")
        view.press("Home")
        restored = capture(canvas)
        assert state(page) == expected, (scene, expected, state(page))
        assert view.evaluate("el => document.activeElement === el")
        change = difference(before, moved)
        residual = difference(before, restored)
        assert change > 0.1 and residual < 0.05, (scene, change, residual)
        slider.press("Home")
        assert slider.input_value() == slider.get_attribute("min")
        assert not errors, errors
        print(f"{scene} passed, orbit difference {change:.3f}, reset difference {residual:.3f}", flush=True)
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", nargs="?", default="https://mcbradd.github.io/Bradd_VFX/",
                        help="Site root including the Pages prefix")
    parser.add_argument("--all", action="store_true", help="Test all scenes instead of Redline and Deadbeat")
    args = parser.parse_args()
    base = args.base.rstrip("/") + "/"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for gallery, scenes in ((True, GALLERY), (False, LAB)):
            for scene in scenes if args.all else scenes[:1]:
                check(browser, base, scene, gallery)
        browser.close()
