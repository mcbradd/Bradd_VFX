"""Compare the five film players on Chrome/WebGL at fixed frames and camera offsets.

Default candidate is the Pages checkout on loopback. Pass --base for a deployed
candidate. Save an earlier reference with --reference-only before publishing, then
use --reuse-reference. All PNGs and statistics stay outside the repository.
"""

import argparse
import base64
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
import threading

import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT.parent / "Bradd_VFX_Audits" / "principles" / "film"
PUBLIC = "https://mcbradd.github.io/Bradd_VFX/"
# Each tuple is the principal pose, a second event and the recovery or cut.
FRAMES = {
    "still-water": (140, 148, 155),
    "last-orders": (108, 116, 197),
    "forest-delivery": (96, 209, 237),
    "contour": (136, 95, 52),
    "salt-circuit": (31, 332, 300),
}


class Pages(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix("/Bradd_VFX/"))

    def log_message(self, *args):
        pass


@contextmanager
def local_server():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Pages, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/Bradd_VFX/"
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def sample(page, frame, stage, yaw=0, pitch=0, light=0, intensity=1):
    data = page.evaluate(
        """([frame,yaw,pitch,light,intensity]) => {
        const p = window.atelierPlayer
        const g = p.canvas.getContext('webgl2')
        p.orbit(yaw,pitch)
        p.setLight(light)
        const png = p.capture(frame)
        if (!p.state.ready || p.state.frame !== frame || p.state.playing ||
            p.state.yaw !== yaw || p.state.pitch !== pitch || p.state.light !== light ||
            p.state.pass !== 'final' || p.state.intensity !== intensity)
            throw Error('Incorrect capture state')
        if (g.isContextLost() || g.getError() !== g.NO_ERROR)
            throw Error('WebGL error while drawing frame '+frame)
        return png.split(',')[1]
    }""",
        [frame, yaw, pitch, light, intensity],
    )
    img = Image.open(BytesIO(base64.b64decode(data))).convert("RGB")
    pixels = np.asarray(img)
    if (
        pixels.std(axis=(0, 1)).mean() < 6
        or np.unique(pixels[::8, ::8].reshape(-1, 3), axis=0).shape[0] < 40
    ):
        raise ValueError(f"Blank or sparse capture at frame {frame}")
    img.save(stage)
    return pixels


def difference(a, b):
    return np.abs(a.astype(np.int16) - b).mean()


def read_review(browser, base, slug, folder):
    folder.mkdir(parents=True, exist_ok=True)
    page = browser.new_page(
        viewport={"width": 760, "height": 480},
        reduced_motion="reduce",
        device_scale_factor=1,
    )
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on(
        "console",
        lambda msg: (
            errors.append(msg.text)
            if msg.type == "error"
            or "GL_INVALID" in msg.text
            or "WebGL: INVALID" in msg.text
            else None
        ),
    )
    page.on(
        "response",
        lambda res: (
            errors.append(f"{res.status} {res.url}") if res.status >= 400 else None
        ),
    )
    page.on(
        "requestfailed",
        lambda req: (
            errors.append(f"{req.failure} {req.url}")
            if req.failure != "net::ERR_ABORTED"
            else None
        ),
    )
    try:
        page.goto(
            base.rstrip("/") + "/studies/" + slug + "/", wait_until="domcontentloaded"
        )
        page.wait_for_function(
            "window.atelierPlayer?.state.ready || document.querySelector('[data-action=retry]')?.hidden === false",
            timeout=90000,
        )
        if not page.evaluate("window.atelierPlayer?.state.ready"):
            raise RuntimeError(f"Player failed {errors}")
        renderer = page.evaluate("""() => {
            const gl = window.atelierPlayer.canvas.getContext('webgl2')
            const ext = gl.getExtension('WEBGL_debug_renderer_info')
            return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
        }""")
        if "SwiftShader" in renderer or "WARP" in renderer:
            raise RuntimeError("Hardware WebGL required for comparison")
        first, second, third = FRAMES[slug]
        direct = sample(page, first, folder / "direct.png")
        oblique = sample(page, first, folder / "oblique.png", 0.14, -0.10)
        later = sample(page, second, folder / "later.png")
        sample(page, third, folder / "end.png")
        additional = {
            "last-orders": (32, 44),
            "forest-delivery": (125, 180, 220),
            "contour": (115,),
            "salt-circuit": (45,),
            "still-water": (40, 160),
        }
        for frame in additional[slug]:
            sample(page, frame, folder / f"frame-{frame}.png")
        if slug == "salt-circuit":
            sample(page, first, folder / "station-light.png", 0.23, -0.12, 1.5)
        if slug == "forest-delivery":
            page.evaluate("window.atelierPlayer.setIntensity(0)")
            sample(page, first, folder / "dry.png", intensity=0)
            page.evaluate("window.atelierPlayer.setIntensity(1)")
        if slug == "still-water":
            sample(page, first, folder / "key-left.png", light=-1.5)
            sample(page, first, folder / "key-right.png", light=1.5)
        returned = sample(page, first, folder / "return.png")
        delta = difference(direct, returned)
        metrics = {
            "base": base,
            "renderer": renderer,
            "browser": browser.version,
            "frames": FRAMES[slug],
            "size": list(direct.shape[:2][::-1]),
            "orbit": difference(direct, oblique),
            "advance": difference(direct, later),
            "return": delta,
            "errors": errors,
        }
        print(slug, json.dumps(metrics), flush=True)
        (folder / "metrics.json").write_text(
            json.dumps(metrics, indent=2), encoding="utf8"
        )
        if errors or delta > 0.05 or metrics["orbit"] < 0.1 or metrics["advance"] < 0.1:
            raise ValueError(f"{slug} failed rendering or seek checks")
    finally:
        if errors:
            print("Errors", errors[:10], flush=True)
        page.close()


def compare(source, target, slug, expected=None):
    before = json.loads((source / "metrics.json").read_text(encoding="utf8"))
    after = json.loads((target / "metrics.json").read_text(encoding="utf8"))
    for name in ("size", "renderer", "frames", "browser"):
        if before[name] != after[name]:
            raise ValueError(f"{slug} unmatched {name}")
    if expected:
        live_errors = {}
        for path in sorted(target.glob("*.png")):
            if not (expected / path.name).is_file():
                raise ValueError(f"{slug} lacks local {path.name}")
            a = np.asarray(Image.open(expected / path.name))
            b = np.asarray(Image.open(path))
            live_errors[path.name] = difference(a, b)
        maximum = max(live_errors.values())
        if maximum > 0.05:
            raise ValueError(
                f"{slug} published output differs from the reviewed capture: {live_errors}"
            )
        after["live_error"] = maximum
        print(slug, "maximum live error", maximum, flush=True)
    row_height = round(360 * before["size"][1] / before["size"][0]) + 22
    sheet = Image.new("RGB", (1080, 3 * row_height), "#191919")
    labels = ImageDraw.Draw(sheet)
    for j, name in enumerate(("direct", "oblique", "later")):
        a = Image.open(source / (name + ".png"))
        b = Image.open(target / (name + ".png"))
        diff = np.abs(np.asarray(a, dtype=np.int16) - np.asarray(b, dtype=np.int16))
        values = {
            "mean": float(diff.mean()),
            "changed": float((diff.max(axis=2) > 3).mean()),
        }
        after[name] = values
        print(slug, name, values, flush=True)
        for i, (img, text) in enumerate(
            (
                (a, "Reference"),
                (b, "Candidate"),
                (
                    Image.fromarray(np.minimum(diff * 5, 255).astype("uint8")),
                    "Difference x5",
                ),
            )
        ):
            img.thumbnail((360, 325))
            sheet.paste(img, (360 * i, row_height * j + 20))
            labels.text(
                (360 * i + 5, row_height * j + 2), f"{slug} {name} {text}", fill="white"
            )
    sheet.save(target / "compare.jpg", quality=95)
    (target / "metrics.json").write_text(json.dumps(after, indent=2), encoding="utf8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", help="Candidate URL including Pages prefix")
    parser.add_argument("--reference", default=PUBLIC)
    parser.add_argument(
        "--match-local",
        action="store_true",
        help="Require published renders to match prior local captures",
    )
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--film", nargs="+", choices=FRAMES, default=list(FRAMES))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--reference-only", action="store_true")
    mode.add_argument("--reuse-reference", action="store_true")
    args = parser.parse_args()
    if args.match_local and (not args.base or args.reference_only):
        parser.error("--match-local requires --base and a candidate capture")
    with sync_playwright() as api, local_server() as local:
        browser = api.chromium.launch(channel="chrome")
        try:
            for slug in args.film:
                reference = args.output / slug / "reference"
                candidate = args.output / slug / ("live" if args.base else "candidate")
                if not args.reuse_reference:
                    read_review(browser, args.reference, slug, reference)
                if not args.reference_only:
                    read_review(browser, args.base or local, slug, candidate)
                    expected = (
                        args.output / slug / "candidate" if args.match_local else None
                    )
                    compare(reference, candidate, slug, expected)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
