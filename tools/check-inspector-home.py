"""Check Ashfall camera resets on an interactive Pages deployment or local server."""
import argparse
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright


def capture(canvas, path):
    # Suit edits are queued for the next animation frame.
    canvas.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    png = canvas.screenshot(path=path)
    # Keyboard focus paints a ring inside the canvas edge. Compare the scene.
    return np.asarray(Image.open(BytesIO(png)).convert("RGB"), dtype=np.int16)[5:-5, 5:-5]


def distance(a, b):
    return float(np.abs(a - b).mean())


def state(page):
    return page.evaluate("""() => [
        document.querySelector('#timeline').value,
        document.querySelector('#play').getAttribute('aria-label'),
        document.querySelector('#light').value,
        document.querySelector('#layer')?.value,
        document.querySelector('[data-mode][aria-pressed=true], [data-pass][aria-pressed=true]')?.textContent
    ]""")


def check(browser, base, name, mobile, output):
    width, height = (375, 812) if mobile else (1280, 800)
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=mobile,
                            device_scale_factor=1, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
    page.set_default_timeout(40000)
    page.goto(f"{base}/studies/ashfall/{name}.html", wait_until="domcontentloaded")
    reset = page.locator("[data-camera]")
    page.wait_for_selector("[data-camera]:enabled")
    canvas = page.locator("canvas")
    assert reset.is_visible() and reset.get_attribute("aria-keyshortcuts") == "Home"
    assert "Home" in canvas.get_attribute("aria-label")
    if name == "arm":
        page.locator("#bend").click()
        page.wait_for_function("performance.getEntriesByType('resource').some(r => r.name.includes('softbox.hdr'))")
    else:
        page.locator("[data-pass='1']").click()
    page.locator("#light").fill("25")
    timeline = page.locator("#timeline")
    expected = state(page)
    assert expected[:3] == ["106" if name == "arm" else "103", "Play", "25"], expected
    reset.click()
    canvas.focus()
    prefix = output / f"{name}-{width}"
    before = capture(canvas, f"{prefix}-before.png")
    # A late environment map can change arm lighting after the controls unlock.
    for _ in range(3):
        settled = capture(canvas, f"{prefix}-before.png")
        if distance(before, settled) < 0.05:
            break
        before = settled
    else:
        raise AssertionError("Paused frame did not settle")
    before = settled
    if mobile:
        box = canvas.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        cdp = page.context.new_cdp_session(page)
        for action, points in [("touchStart", [{"x": x, "y": y}]),
                               ("touchMove", [{"x": x + 45, "y": y + 12}]),
                               ("touchEnd", [])]:
            cdp.send("Input.dispatchTouchEvent", {"type": action, "touchPoints": points})
    else:
        canvas.press("ArrowLeft")
    moved = capture(canvas, f"{prefix}-orbit.png")
    if mobile:
        reset.tap()
    else:
        canvas.press("+")
        assert int(page.locator("#zoom").input_value()) > 100
        canvas.press("Home")
        assert canvas.evaluate("el => document.activeElement === el")
    restored = capture(canvas, f"{prefix}-reset.png")
    assert state(page) == expected, (name, state(page), expected)
    assert page.locator("#zoom").input_value() == "100"
    change, residual = distance(before, moved), distance(before, restored)
    # Allow minor differences in multisample resolves on the same GPU.
    assert change > 0.1 and residual < 0.05, (name, width, change, residual)
    timeline.press("Home")
    assert timeline.input_value() == "0"
    assert not errors, errors
    print(f"{name} {width}x{height} {'touch' if mobile else 'keyboard'} "
          f"frame {expected[0]} orbit difference {change:.4f} reset difference {residual:.4f}", flush=True)
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", help="Site root, including the /Bradd_VFX prefix if served there")
    parser.add_argument("--output", type=Path, help="Keep PNG captures in this directory")
    args = parser.parse_args()
    with sync_playwright() as pw, TemporaryDirectory() as scratch:
        output = args.output or Path(scratch)
        output.mkdir(parents=True, exist_ok=True)
        browser = pw.chromium.launch(channel="chrome")
        for name in ("arm", "suit"):
            for mobile in (False, True):
                check(browser, args.base.rstrip("/"), name, mobile, output)
        browser.close()
