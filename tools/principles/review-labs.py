"""Review actual lab frames on a checkout and a published reference in Chrome."""

import argparse
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = "https://mcbradd.github.io/Bradd_VFX/"
OUT = ROOT.parent / "Bradd_VFX_Audits/principles/lab"
# Variant index, primary and following time in centiseconds.
SHOTS = {
    "water": (3, 584, 615),
    "smoke": (3, 1468, 1480),
    "fire": (2, 240, 267),
    "engine": (1, 355, 389),
    "silk": (3, 400, 438),
    "walker": (1, 240, 273),
    "meadow": (2, 240, 274),
    "clock": (1, 241, 263),
    "arc": (0, 215, 219),
}


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        return super().translate_path(path.removeprefix("/Bradd_VFX"))


@contextmanager
def local():
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(Handler, directory=ROOT)
    ) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/Bradd_VFX/"
        finally:
            server.shutdown()
            thread.join()


def capture(browser, base, name, folder):
    page = browser.new_page(
        viewport={"width": 900, "height": 620}, reduced_motion="reduce"
    )
    page.set_default_timeout(45000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console",
        lambda msg: (
            errors.append(msg.text)
            if msg.type == "error" or "WebGL: INVALID" in msg.text
            else None
        ),
    )
    page.on(
        "response",
        lambda response: (
            errors.append(f"{response.status} {response.url}")
            if response.status >= 400
            else None
        ),
    )
    page.add_init_script("localStorage.setItem('Bradd_VFX.muted','true')")
    try:
        page.goto(
            base.rstrip("/") + "/studies/lab/?study=" + name,
            wait_until="domcontentloaded",
        )
        page.wait_for_function(
            "document.querySelector('canvas.live') && document.querySelector('#preview').hidden || document.querySelector('#status').textContent.includes('unavailable')"
        )
        if errors:
            raise RuntimeError(errors)
        canvas = page.locator("canvas.live")
        gl_info = canvas.evaluate("""c => {
            const gl = c.getContext('webgl2')
            const ext = gl.getExtension('WEBGL_debug_renderer_info')
            return [gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),gl.getError()]
        }""")
        if gl_info[1] or "SwiftShader" in gl_info[0]:
            raise RuntimeError(gl_info)
        variant, first, second = SHOTS[name]
        page.locator("#variants button").nth(variant).click()
        page.locator("#reset").click()
        page.mouse.move(4, 4)
        images = {}

        def sample(label, frame=None):
            if frame is not None:
                page.locator("#time").fill(str(frame))
                if int(page.input_value("#time")) != frame:
                    raise RuntimeError(f"{name} did not seek to {frame}")
            canvas.evaluate(
                "() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))"
            )
            file = folder / f"{name}-{label}.png"
            canvas.screenshot(path=file)
            image = np.asarray(Image.open(file).convert("RGB"), dtype=np.int16)
            if image.std() < 4:
                raise ValueError(f"{name} {label} appears blank")
            images[label] = image

        sample("first", first)
        sample("next", second)
        sample("return", first)
        canvas.focus()
        if name == "smoke":
            for _ in range(14):
                canvas.press("ArrowRight")
            for _ in range(20):
                canvas.press("ArrowUp")
        else:
            canvas.press("ArrowLeft")
            canvas.press("ArrowLeft")
            canvas.press("ArrowUp")
        sample("orbit")
        if name == "smoke":
            page.locator("#reset").click()
            page.locator("#variants button").nth(0).click()
            sample("steam", 600)
            canvas.focus()
            for _ in range(8):
                canvas.press("ArrowUp")
            for _ in range(4):
                canvas.press("-")
            sample("valve")
        elif name == "walker":
            page.locator("#reset").click()
            for mass in (420, 1680):
                page.locator("#mass").fill(str(mass))
                sample(f"mass-{mass}", first)
        elif name == "fire":
            page.locator("#reset").click()
            page.locator("#variants button").nth(3).click()
            sample("smolder", first)
        elif name == "meadow":
            page.locator("#reset").click()
            page.locator("#variants button").nth(1).click()
            sample("still", first)
        # Probe the actual production passes after the final beauty sample.
        page.locator("#reset").click()
        for mode in ("Clay", "Mesh", "Effects", "Split"):
            page.get_by_role("button", name=mode, exact=True).click()
            sample(mode.lower(), first)
        if errors:
            raise RuntimeError(errors)
        if canvas.evaluate("c=>c.getContext('webgl2').getError()"):
            raise RuntimeError(f"{name} GL error")
        return images, gl_info[0]
    finally:
        page.close()


def delta(a, b):
    return round(float(np.abs(a - b).mean()), 4)


def review(browser, baseline, base, name, output):
    folders = [output / "before", output / "after"]
    for folder in folders:
        folder.mkdir(parents=True, exist_ok=True)
    old, hardware = capture(browser, baseline, name, folders[0])
    new, candidate = capture(browser, base, name, folders[1])
    if hardware != candidate:
        raise RuntimeError("Comparison requires the same renderer")
    result = {
        "renderer": hardware,
        "scene": name,
        "frames": SHOTS[name],
        "size": list(new["first"].shape[:2][::-1]),
        "change": delta(old["first"], new["first"]),
        "motion": delta(new["first"], new["next"]),
        "seek": delta(new["first"], new["return"]),
        "baseline_seek": delta(old["first"], old["return"]),
        "orbit": delta(new["first"], new["orbit"]),
        "orbit_change": delta(old["orbit"], new["orbit"]),
    }
    for label in new.keys() - {"first", "next", "return", "orbit"}:
        result[label] = delta(old[label], new[label])
    if name == "walker":
        result["mass_response"] = delta(new["mass-420"], new["mass-1680"])
    sheet = Image.fromarray(
        np.vstack(
            [
                np.hstack([images[label] for label in ("first", "next", "orbit")])
                for images in (old, new)
            ]
        ).astype("uint8")
    )
    sheet.save(output / f"{name}.png")
    for label in new.keys() - {"first", "next", "return", "orbit"}:
        Image.fromarray(np.vstack([old[label], new[label]]).astype("uint8")).save(
            output / f"{name}-{label}.png"
        )
    (output / f"{name}.json").write_text(json.dumps(result, indent=2), encoding="utf8")
    print(json.dumps(result), flush=True)
    if result["motion"] < 0.1 or result["orbit"] < 0.1 or result["seek"] > 0.2:
        raise ValueError(f"{name} needs orbit or seek inspection")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--base", help="Candidate site root. Defaults to a local loopback server."
    )
    parser.add_argument(
        "--baseline",
        help="Reference site root. Defaults to Pages for checkout comparisons.",
    )
    parser.add_argument("--output", type=Path, default=OUT)
    parser.add_argument("scenes", nargs="*", default=list(SHOTS))
    args = parser.parse_args()
    if not set(args.scenes) <= SHOTS.keys():
        parser.error("Use scene names from " + ", ".join(SHOTS))
    if args.base and not args.baseline:
        # Keep previous local comparison evidence when testing a deployed revision.
        args.output = args.output / "live"
    failures = []
    with sync_playwright() as api, local() as server:
        browser = api.chromium.launch(channel="chrome")
        for name in args.scenes:
            try:
                base = args.base or server
                if args.base and not args.baseline:
                    args.output.mkdir(parents=True, exist_ok=True)
                    images, hardware = capture(browser, base, name, args.output)
                    motion = delta(images["first"], images["next"])
                    orbit = delta(images["first"], images["orbit"])
                    seek = delta(images["first"], images["return"])
                    print(
                        name,
                        hardware,
                        "motion",
                        motion,
                        "orbit",
                        orbit,
                        "seek",
                        seek,
                        flush=True,
                    )
                    if motion < 0.1 or orbit < 0.1 or seek > 0.2:
                        raise ValueError(
                            f"{name} needs motion, orbit or seek inspection"
                        )
                else:
                    review(browser, args.baseline or PUBLIC, base, name, args.output)
            except Exception as error:
                print(f"{name} failed {error}", flush=True)
                failures.append(name)
        browser.close()
    if failures:
        raise SystemExit("Failed scenes " + ", ".join(failures))


if __name__ == "__main__":
    main()
