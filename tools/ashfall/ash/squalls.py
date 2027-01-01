"""Isolate the two density fronts and measure the response with all grit hidden.

These image checks catch a missing or screen-locked disturbance, not art quality.
Use in addition to motion review and the touch checks in mobile.py.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from seek import capture, compare, page_for, sync_playwright


def measure(browser, args):
    errors = []
    page, device = page_for(browser, args.site, errors, control="volume", touch=args.touch)
    results = {}
    for frame, x, y in ((79, .66, .54), (287, .40, .54), (333, .46, .54)):
        def draw(name, **opts):
            return capture(page, args.folder / f"{frame:03d}-{name}.png", frame, **opts)

        base = draw("base")
        start = draw("start", stir=dict(x=x, y=y, age=0, start=1000*frame))
        peak = draw("peak", stir=dict(age=.40))
        orbit = draw("orbit", yaw=.42, pitch=.16, stir=dict(age=.40))
        back = draw("return", stir=dict(age=.40))
        ease = draw("ease", stir=dict(age=.81))
        end = draw("end", stir=dict(age=1.5))
        clear = draw("no-input")
        side = draw("orbit-clear", yaw=.42, pitch=.16)
        for image in (start, end, clear):
            if compare(base, image)[0]["over_one"]:
                errors.append(f"Residual at {frame}")
        if compare(peak, back)[0]["over_one"]:
            errors.append(f"Orbit return at {frame}")
        if not compare(orbit, side)[0]["over_one"]:
            errors.append(f"No side response at {frame}")
        delta = compare(base, peak)[1].max(axis=2)
        h, w = delta.shape
        i, j = int(w*x), int(h*(1-y))
        local = delta[j-h//5:j+h//5, i-w//6:i+w//6]
        changed = float((local > 5).mean())
        results[frame] = dict(coverage=changed, peak=int(delta.max()),
                              returning=compare(peak, ease)[0]["over_one"])
        if changed < .03 or results[frame]["returning"] < 1000:
            errors.append(f"Weak response at {frame}")
        print(frame, results[frame], flush=True)

    # Check alternate valley approaches and the full closing wake.
    for frame in (65, 181, 297, 320, 339, 350, 360):
        normal = draw("default")
        opposite = draw("wind", wind=0)
        maximum = draw("intense", energy=1)
        draw("rear", yaw=3.11, pitch=.06, energy=1)
        draw("top", yaw=-.65, pitch=.06)
        for altered in (opposite, maximum):
            if compare(normal, altered)[0]["over_one"] < 1000:
                errors.append(f"Missing control at {frame}")
    page.close()
    return dict(renderer=device, touch=args.touch, response=results, errors=errors)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--site", default="http://127.0.0.1:8273/Bradd_VFX/")
    parser.add_argument("--touch", action="store_true")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome")
        report = measure(chrome, args)
        chrome.close()
    (args.folder / "squalls.json").write_text(json.dumps(report, indent=2), encoding="utf8")
    if args.check and report["errors"]:
        raise SystemExit(report["errors"])
