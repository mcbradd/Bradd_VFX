"""Compare fixed gallery exposures against another served revision. Keep frames outside Pages."""

import argparse
from pathlib import Path
from io import BytesIO
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

shots = {
    "ashfall": [68, 127, 182, 203],
    "undertow": [55, 64, 73, 92],
    "redline": [36, 144, 276, 355],
    "orrery": [173, 180, 185, 200],
}
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("base")
parser.add_argument("output", type=Path)
parser.add_argument("--reference", type=Path)
parser.add_argument("--shot", choices=shots)
args = parser.parse_args()
assert not args.output.resolve().is_relative_to(Path(__file__).resolve().parents[2])
args.output.mkdir(parents=True, exist_ok=True)


def sample(page, frame):
    page.locator("#seek").fill(str(frame))
    page.wait_for_timeout(240)
    assert page.locator("#seek").input_value() == str(frame)
    assert page.locator("#roll").get_attribute("aria-label") == "Play shot"
    im = Image.open(BytesIO(page.locator("#film").screenshot())).convert("RGB")
    assert np.asarray(im).std() > 5
    return im


def diff(a, b):
    delta = np.abs(np.asarray(a, dtype=float) - np.asarray(b, dtype=float))
    return round(float(delta.mean()), 4), int((delta.max(axis=-1) > 3).sum())


with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")
    for name, frames in shots.items():
        if args.shot and args.shot != name:
            continue
        page = b.new_page(
            viewport={"width": 900, "height": 560}, reduced_motion="reduce"
        )
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on(
            "console",
            lambda m: errors.append(m.text[:350]) if m.type == "error" else None,
        )
        page.goto(
            args.base.rstrip("/") + "/studies/?shot=" + name,
            wait_until="domcontentloaded",
        )
        page.wait_for_selector("#studio.ready #seek:enabled", timeout=60000)
        sample(page, frames[0])
        page.locator("#gesture").wait_for(state="hidden")
        output = {}
        for f in frames:
            output[str(f)] = sample(page, f)
        repeat = sample(page, frames[1])
        error = diff(repeat, output[str(frames[1])])
        print(
            name,
            "backward seek mean RGB difference and changed pixels",
            error,
            flush=True,
        )
        assert error[0] < 0.15, (name, error)
        mouse = page.mouse
        mouse.move(375, 270)
        mouse.down()
        mouse.move(490, 308, steps=5)
        mouse.up()
        output["orbit"] = sample(page, frames[1])
        assert diff(repeat, output["orbit"])[0] > 0.1
        assert not errors, errors
        sheet = Image.new("RGB", (800, 250 * len(output)))
        for i, (key, img) in enumerate(output.items()):
            file = name + "-" + key + ".png"
            img.save(args.output / file)
            if args.reference:
                reference = Image.open(args.reference / file).convert("RGB")
                print(name, key, diff(reference, img))
                sheet.paste(reference.resize((400, 250)), (0, 250 * i))
                sheet.paste(img.resize((400, 250)), (400, 250 * i))
        if args.reference:
            sheet.save(args.output / (name + ".jpg"), quality=93)
        page.close()
    b.close()
