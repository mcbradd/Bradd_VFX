"""Capture gallery stage emissions at fixed exposure, with a single tap and an orbit."""

import argparse
import base64
from io import BytesIO
from pathlib import Path
import json
import re
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = "https://mcbradd.github.io/Bradd_VFX/"
PRIVATE = ROOT.parent / "Bradd_VFX_Audits/principles/tap"
SHOTS = {
    "monolith": (4, 0.59, 1.2),
    "bloom": (6, 0.18, 0.6),
    "flux": (2, 0.2, 0.8),
    "eclipse": (5, 0.6, 1.25),
}
FIXTURE = """async ({entry, index, width, height, early, late}) => {
  const {createStage} = await import(entry)
  const canvas = document.querySelector('canvas')
  Object.assign(canvas, {width, height})
  const stage = createStage(canvas)
  const gl = canvas.getContext('webgl2')
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
  await stage.select(index)
  const tap = {x:.5, y:.5, time:2}
  const images = {}
  for (const [label, age, yaw, pitch] of [
    ['rest',0,0,0], ['launch',0,0,0], ['early',early,0,0], ['late',late,0,0],
    ['orbit',late,.24,.3], ['settled',2.6,0,0], ['return',early,0,0],
    ['quiet',early,0,0], ['quietLate',late,0,0], ['quietEnd',2.6,0,0]
  ]) {
    stage.draw(2+age, 0, 0, 0, .65, {
      amount:.65, steering:.5, split:.5, yaw, pitch, quality:{width,height},
      tap:label==='rest' || label.startsWith('quiet') ? undefined : tap
    })
    gl.finish()
    const error = gl.getError()
    if (error || gl.isContextLost()) throw Error(label+': GL error '+error)
    images[label] = canvas.toDataURL().split(',')[1]
  }
  return {renderer, images}
}"""


def compare(images, reference, output, shot, width):
    """Keep matched images and a magnified difference for human review."""
    sheet = Image.new("RGB", (1152, 648))
    changes = {}
    for row, label in enumerate(("early", "late", "orbit")):
        with Image.open(reference / f"{shot}-{width}-{label}.png") as source:
            before = source.convert("RGB")
        current = images[label]
        difference = np.abs(np.asarray(before, dtype=np.int16) - current)
        changes[label] = {
            "mean": float(difference.mean()),
            "percent_over_8": float(100 * (difference.max(axis=2) > 8).mean()),
        }
        after = Image.fromarray(current.astype(np.uint8))
        amplified = Image.fromarray(np.minimum(255, 3 * difference).astype(np.uint8))
        for column, image in enumerate((before, after, amplified)):
            sheet.paste(image.resize((384, 216)), (column * 384, row * 216))
    sheet.save(output / f"{shot}-{width}-comparison.png")
    return changes


def capture(browser, base, entry, shot, output, width, height, reference):
    page = browser.new_page(
        viewport={"width": width, "height": height}, device_scale_factor=1
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console", lambda msg: errors.append(msg.text) if msg.type == "error" else None
    )
    url = (base or "https://gallery.test/") + "studies/"

    def serve(route):
        path = route.request.url.split("?")[0]
        if path == url + "fixture.html":
            route.fulfill(
                content_type="text/html", body="<!doctype html><canvas></canvas>"
            )
        elif base:
            route.continue_()
        elif path.startswith(url) and path.endswith((".js", ".mjs")):
            route.fulfill(
                path=ROOT / "studies" / path[len(url) :], content_type="text/javascript"
            )
        else:
            route.abort()

    page.route("**/*", serve)
    try:
        page.goto(url + "fixture.html")
        index, early, late = SHOTS[shot]
        info = page.evaluate(
            FIXTURE,
            dict(
                entry=entry,
                index=index,
                early=early,
                late=late,
                width=width,
                height=height,
            ),
        )
        if errors:
            raise RuntimeError(errors)
        images = {}
        for label, encoded in info["images"].items():
            data = base64.b64decode(encoded)
            image = Image.open(BytesIO(data)).convert("RGB")
            images[label] = np.asarray(image, dtype=np.int16)
            if images[label].std() < 3:
                raise ValueError(f"{shot} {label} blank frame")
            (output / f"{shot}-{width}-{label}.png").write_bytes(data)

        def delta(a, b):
            return float(np.abs(images[a] - images[b]).mean())

        stats = dict(
            renderer=info["renderer"],
            seek=delta("early", "return"),
            tap=delta("rest", "launch"),
            orbit=delta("late", "orbit"),
            response=delta("early", "quiet"),
            late=delta("late", "quietLate"),
            residual=delta("settled", "quietEnd"),
        )
        if reference:
            stats["comparison"] = compare(images, reference, output, shot, width)
        print(shot, width, stats, flush=True)
        if stats["seek"] > 0.01 or stats["orbit"] < 1:
            raise ValueError(f"{shot} failed orbit or return seek")
        if stats["response"] < 0.1 or stats["residual"] >= stats["response"]:
            raise ValueError(f"{shot} missing tap response or decay")
        return stats
    finally:
        page.close()


def check_gallery(browser, base, shot):
    """Use the published page with the normal controls and pointer handlers."""
    page = browser.new_page(
        viewport={"width": 960, "height": 640}, reduced_motion="reduce"
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console", lambda msg: errors.append(msg.text) if msg.type == "error" else None
    )
    try:
        page.goto(base + "studies/#" + shot, wait_until="domcontentloaded")
        view = page.locator(f'#studio.ready[data-scene="{shot}"] #stage[tabindex="0"]')
        view.wait_for(timeout=45000)
        box = view.bounding_box()
        x = box["x"] + box["width"] * 0.5
        y = box["y"] + box["height"] * 0.5
        page.mouse.click(x, y)
        page.mouse.down()
        page.mouse.move(x + 28, y + 16, steps=3)
        page.mouse.up()
        view.press("Home")
        page.evaluate(
            "() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))"
        )
        assert view.evaluate("el => document.activeElement === el")
        assert page.locator("#toggle").get_attribute("aria-label") == "Resume motion"
        assert page.locator("#film").evaluate(
            "c => {const g=c.getContext('webgl2');return !g.isContextLost() && !g.getError()}"
        )
        assert not errors, errors
        print(shot, "gallery tap, orbit and Home passed")
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--base", help=f"Use the deployed stage instead of local modules, e.g. {PUBLIC}"
    )
    parser.add_argument("--output", type=Path, default=PRIVATE)
    parser.add_argument(
        "--label", help="Output folder name, defaults to candidate or live"
    )
    parser.add_argument(
        "--compare", type=Path, help="Earlier capture folder for matched comparisons"
    )
    parser.add_argument("--shots", nargs="+", choices=SHOTS, default=list(SHOTS))
    args = parser.parse_args()
    base = args.base.rstrip("/") + "/" if args.base else None
    output = args.output / (args.label or ("live" if base else "candidate"))
    if output.resolve().is_relative_to(ROOT):
        parser.error("Keep captures outside the Pages checkout")
    if args.compare and args.compare.resolve() == output.resolve():
        parser.error("Use separate folders for the earlier and current captures")
    output.mkdir(parents=True, exist_ok=True)
    stats = {}
    with sync_playwright() as api:
        browser = api.chromium.launch(channel="chrome")
        html = (
            api.request.new_context().get(base + "studies/").text()
            if base
            else (ROOT / "studies/index.html").read_text(encoding="utf8")
        )
        entries = set(re.findall(r"import\(['\"](\./stage\.js\?v=[\w-]+)", html))
        if len(entries) != 1:
            raise ValueError(f"Expected a single gallery stage revision, got {entries}")
        entry = entries.pop()
        for shot in args.shots:
            if base:
                check_gallery(browser, base, shot)
            for width, height in (
                [(768, 432), (1088, 612)] if shot == "flux" else [(768, 432)]
            ):
                stats[f"{shot}-{width}"] = capture(
                    browser, base, entry, shot, output, width, height, args.compare
                )
        browser.close()
    (output / "stats.json").write_text(json.dumps(stats, indent=2), encoding="utf8")


if __name__ == "__main__":
    main()
