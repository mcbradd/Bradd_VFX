"""Exercise the pressure suit inspector with browser-dispatched touch gestures."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright


def run(site, directory):
    directory.mkdir(parents=True, exist_ok=True)
    failures = []
    observations = {}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        page = browser.new_page(is_mobile=True, has_touch=True, device_scale_factor=1,
                                viewport={"width": 390, "height": 844})
        page.on("pageerror", lambda exc: failures.append(str(exc)))
        page.on("console", lambda m: failures.append(m.text) if m.type == "error" else None)
        page.on("response", lambda r: failures.append(f"{r.status} {r.url}") if r.status >= 400 else None)
        page.goto(site.rstrip("/") + "/studies/ashfall/suit.html")
        page.wait_for_function("document.querySelector('#status').hidden", timeout=45000)
        page.evaluate("""() => {
            window.scrolled = false;
            window.addEventListener('scroll', () => window.scrolled = true);
            visualViewport.addEventListener('scroll', () => window.scrolled = true);
        }""")
        canvas = page.locator("canvas")
        cdp = page.context.new_cdp_session(page)

        def touch(kind, *points):
            cdp.send("Input.dispatchTouchEvent", {
                "type": "touch" + kind,
                "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(points)]
            })

        def move(start, end):
            for step in range(1, 11):
                positions = []
                for (x0, y0), (x1, y1) in zip(start, end):
                    positions.append((x0 + (x1 - x0) * step / 10, y0 + (y1 - y0) * step / 10))
                touch("Move", *positions)

        def swipe(start, end, cancel=False):
            touch("Start", start)
            move([start], [end])
            touch("Cancel" if cancel else "End")

        def shot(name, previous=None):
            page.wait_for_timeout(100)
            path = directory / (name + ".png")
            page.screenshot(path=path)
            state = page.evaluate("""() => {
                const v = visualViewport;
                return {size: [innerWidth, innerHeight], visual: [v.width, v.height],
                    scale: v.scale, scrolled: window.scrolled,
                    offset: [scrollX, scrollY, v.offsetLeft, v.offsetTop],
                    extent: [document.documentElement.scrollWidth, document.documentElement.scrollHeight]};
            }""")
            state["zoom"] = int(page.locator("#zoom").input_value())
            observations[name] = state
            if (state["size"] != [width, height] or state["visual"] != [width, height]
                    or state["scale"] != 1 or state["scrolled"] or any(state["offset"])
                    or any(a > b + 1 for a, b in zip(state["extent"], state["size"]))):
                failures.append(f"{name}: page moved, zoomed or overflowed {state}")
            # Use a fixed crop from the model viewport, excluding all controls.
            with Image.open(path) as image:
                raster = np.asarray(image.convert("RGB").crop(crop), dtype=np.float32)
            if raster.std() < 5:
                failures.append(f"{name}: model viewport is blank")
            if previous is not None:
                delta = float(np.abs(raster - previous).mean())
                state["rgb_delta"] = round(delta, 3)
                # A frozen camera produces identical screenshots. Allow minor raster noise.
                if delta < .5:
                    failures.append(f"{name}: no visible rotation (RGB delta {delta:.3f})")
            return raster

        for label, width, height in (("portrait", 390, 844), ("landscape", 844, 390),
                                     ("short", 320, 480)):
            page.set_viewport_size({"width": width, "height": height})
            page.wait_for_timeout(200)
            page.locator("#reset").tap()
            page.locator('button[data-view="head"]').tap()
            box = canvas.bounding_box()
            x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
            w, h = box["width"], box["height"]
            crop = (round(x - w * .4), round(y - h * .4), round(x + w * .4), round(y + h * .4))
            if not (0 <= crop[0] < crop[2] <= width and 0 <= crop[1] < crop[3] <= height):
                failures.append(f"{label}: inspector is outside viewport {box}")
            initial = shot(label)
            if label == "portrait":
                for direction, sign in (("up", 1), ("down", -1)):
                    dy = h * .34 * sign
                    for index in range(1, 7):
                        swipe((x, y + dy), (x, y - dy))
                        initial = shot(f"{direction}{index}", initial)
                swipe((x - w * .3, y), (x + w * .3, y))
                shot("horizontal", initial)
                page.locator("#reset").tap()
                page.locator('button[data-view="head"]').tap()
                initial = shot("reset")
                start = [(x - 43, y), (x + 43, y)]
                end = [(x - 69, y), (x + 69, y)]
                touch("Start", *start)
                move(start, end)
                touch("End")
                zoomed = shot("pinch", initial)
                if observations["pinch"]["zoom"] <= observations["reset"]["zoom"]:
                    failures.append("pinch did not magnify the helmet")
                swipe((x, y - h * .075), (x, y + h * .075))
                shot("after-pinch", zoomed)
                if observations["after-pinch"]["zoom"] != observations["pinch"]["zoom"]:
                    failures.append("one-finger orbit changed the pinch zoom")
                swipe((x, y), (x - w * .2, y), cancel=True)
                cancelled = shot("cancel")
                swipe((x, y), (x + w * .22, y))
                recovered = shot("after-cancel", cancelled)
                swipe((x, y), (x, box["y"] - 12))
                shot("outside-canvas", recovered)
            else:
                swipe((x, y + h * .3), (x, y - h * .3))
                shot(label + "-drag", initial)

        browser.close()
    result = {"site": site, "observations": observations, "failures": failures}
    (directory / "touch.json").write_text(json.dumps(result, indent=2))
    print({name: state.get("rgb_delta") for name, state in observations.items()}, flush=True)
    if failures:
        raise SystemExit("\n".join(failures))
    print("Mobile orbit, pinch, cancellation and viewport checks passed", site)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site")
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    run(args.site, args.directory)
