"""Exercise the Ashfall WebGL stage and compare against a clear-air control.

Run with Python, Playwright, Chrome, Pillow and NumPy. The output folder
receives the forward, control and difference images and a JSON summary.
"""

import argparse
import base64
from io import BytesIO
import json
from pathlib import Path
import re

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright


FRAMES = (8, 44, 65, 71, 81, 126, 151, 171, 176, 181, 187, 203, 213, 261, 267, 287, 331, 352)
JUMPS = (331, 213, 65, 181, 8, 287, 187, 267, 176, 352, 44, 203, 261, 151, 171, 71, 126, 81)
SETUP = """async version => {
  const {createStage} = await import('./stage.js?v=' + version)
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 704
  const stage = createStage(canvas)
  const gl = canvas.getContext('webgl2')
  if (!await stage.select(0)) throw Error('Ashfall selection failed')
  window.expose = ({frame, mode=0, yaw=0, pitch=0, width=1280, launch=false, stir=null, amount=.65, wind=.5, energy=.65, read=true}) => {
    if (canvas.width !== width) canvas.width = width
    const time = frame/24
    const controls = {shot:time, yaw, pitch, amount, steering:wind, split:.5}
    if (stir) {
      if (stir.start) window.movingAir = {scour:true, x:stir.x, y:stir.y, began:stir.start}
      controls.tap = window.movingAir
      controls.tap.age = stir.age
    }
    if (launch) {
      controls.shot = -1
      controls.tap = {time:time-70/24, x:.5, y:.5}
    }
    stage.draw(time, 0, 0, mode, energy, controls)
    const error = gl.getError()
    if (error || gl.isContextLost()) throw Error('WebGL ' + error)
    if (!read) return
    return canvas.toDataURL('image/png').split(',')[1]
  }
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
}"""


def control_air(route, control):
    # Preserve the depth guide and both full-screen passes. Only remove the
    # point draw and, for the clear control, the optical integrals.
    response = route.fetch()
    source = response.text()
    # Remove complete statements, including nested count expressions.
    points = r"gl\.drawArrays\(gl\.POINTS,0,[^;\n]+\)"
    source, count = re.subn(points, "gl.drawArrays(gl.POINTS,0,0)", source)
    if count != 3:
        raise RuntimeError("Check air.js: expected drift, fallout and crest draws")
    if control == "clear":
        # Include the geometry of the intracloud leaders in the control.
        if source.count("   lightning(s)")!=1:
            raise RuntimeError("Check the storm leader pass")
        source=source.replace("   lightning(s)", "")
        integral = r"pixel=vec4\(1\.-tr,light,z/\(z\+4\.\),ion\);"
        source, count = re.subn(integral, "pixel=vec4(0.,0.,z/(z+4.),0.);", source)
        if count != 1:
            raise RuntimeError("Check air.js: expected one optical integral output")
    route.fulfill(response=response, body=source)


def page_for(browser, site, errors, control=None, *, hatch_control=None, fittings_control=None, touch=False):
    page = browser.new_page(viewport={"width": 1440, "height": 920}, reduced_motion="reduce", has_touch=touch)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if not r.ok else None)
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.route("**/favicon.ico", lambda route: route.fulfill(status=204))
    if hatch_control:
        page.route("**/ashfall/hatch.js*", hatch_control)
    if fittings_control:
        page.route("**/ashfall/fittings.js*", fittings_control)
    if control:
        page.route("**/ashfall/air.js*", lambda route: control_air(route, control))
    page.goto(site.rstrip("/") + "/studies/site.css")
    # Resolve the active deployment's stage version, including on remote sites.
    version = page.evaluate("""async () => {
      const source = await (await fetch('./site.js')).text()
      return source.match(/import\\('\\.\\/stage\\.js\\?v=(\\d+)'\\)/)[1]
    }""")
    renderer = page.evaluate(SETUP, version)
    return page, renderer


def capture(page, path, frame, **options):
    data = base64.b64decode(page.evaluate("args => expose(args)", {"frame": frame, **options}))
    path.write_bytes(data)
    with Image.open(BytesIO(data)) as image:
        return np.asarray(image.convert("RGB"))


def compare(a, b):
    delta = np.abs(a.astype(np.int16) - b).astype(np.uint8)
    peak = delta.max(axis=2)
    changed = int(np.count_nonzero(peak))
    return {
        "pixels": peak.size,
        "changed": changed,
        "fraction": changed / peak.size,
        "over_one": int(np.count_nonzero(peak > 1)),
        "p95": float(np.percentile(peak, 95)),
        "maximum": int(peak.max()),
    }, delta


def run(browser, site, folder, touch=False):
    errors = []
    page, renderer = page_for(browser, site, errors, touch=touch)
    report = {"renderer": renderer, "repeat": {}, "ash": {}, "errors": errors}
    print(renderer, flush=True)
    forward = {f: capture(page, folder / f"{f:03d}.png", f) for f in FRAMES}

    def repeat(name, reference, frame, **options):
        image = capture(page, folder / f"{name}.png", frame, **options)
        stats, _ = compare(reference, image)
        report["repeat"][name] = stats
        print(name, "changed", stats["changed"], ">1", stats["over_one"], "max", stats["maximum"])
        if stats["over_one"] or stats["fraction"] > 0.001:
            errors.append(f"Seek discrepancy: {name}")

    for f in JUMPS:
        repeat(f"jump-{f:03d}", forward[f], f)
    if touch:
        # Exercise successive volume samples across both arrivals. Rewind,
        # change wind and vary the prefix of seeds selected by intensity.
        for frame in (81, 126, 287, 352):
            page.evaluate("""f => {
              for (let i=f-19; i<f; ++i) expose({frame:i,read:false})
            }""", frame)
            repeat(f"stream-{frame}", forward[frame], frame)
            page.evaluate("""f => {
              expose({frame:f-3,wind:.2,read:false})
              expose({frame:f-2,energy:.13,read:false})
              expose({frame:f-1,energy:1,read:false})
            }""", frame)
            repeat(f"edited-{frame}", forward[frame], frame)
    orbit = capture(page, folder / "orbit.png", 181, yaw=1.38, pitch=0.28)
    if compare(orbit, forward[181])[0]["fraction"] < 0.05:
        errors.append("Orbit did not move the view")
    repeat("orbit-return", forward[181], 181)
    resized = capture(page, folder / "narrow.png", 181, width=864)
    if resized.shape[:2] != (704, 864):
        errors.append("Unexpected resized surface dimensions")
    repeat("resize-return", forward[181], 181)
    # A trigger at clock frame 34 moves the stage to the impact at 104.
    # Compare against the same clock without the trigger, then seek back.
    natural = capture(page, folder / "natural.png", 104)
    launch = capture(page, folder / "launch.png", 104, launch=True)
    if compare(launch, natural)[0]["fraction"] < 0.01:
        errors.append("Manual trigger did not affect the view")
    repeat("launch-return", forward[181], 181)
    repeat("launch-repeat", launch, 104, launch=True)

    control, other = page_for(browser, site, errors, control="clear", touch=touch)
    if renderer != other:
        errors.append("Control uses another WebGL renderer")
    for f in FRAMES:
        clear = capture(control, folder / f"clear-{f:03d}.png", f)
        stats, delta = compare(forward[f], clear)
        report["ash"][str(f)] = stats
        print(f"ash {f:03d}: {stats['fraction']:.2%} changed, p95={stats['p95']:.1f}/255", flush=True)
        if stats["fraction"] < 0.001 or not stats["over_one"]:
            errors.append(f"Missing visible ash at {f}")
        Image.fromarray(np.minimum(delta.astype(np.uint16) * 6, 255).astype(np.uint8)).save(
            folder / f"difference-{f:03d}.png"
        )
    # A separate atmosphere-only page verifies that the moving points
    # actually reach the final image, even when the fog is prominent.
    atmosphere, other = page_for(browser, site, errors, control="volume", touch=touch)
    if renderer != other:
        errors.append("Atmosphere control uses another WebGL renderer")
    for f in (8, 181, 213, 331):
        mist = capture(atmosphere, folder / f"mist-{f:03d}.png", f)
        stats, _ = compare(forward[f], mist)
        report["ash"][f"points-{f:03d}"] = stats
        print(f"points {f:03d}: {stats['changed']} changed, {stats['over_one']} >1/255")
        if not stats["over_one"]:
            errors.append(f"Missing visible particles at {f}")
    for name, mode in (("clay", 1), ("wire", 4)):
        for f in (8, 181, 213):
            subject = capture(page, folder / f"{name}-{f:03d}.png", f, mode=mode)
            clear = capture(control, folder / f"clear-{name}-{f:03d}.png", f, mode=mode)
            stats, _ = compare(subject, clear)
            report["ash"][f"{name}-{f:03d}"] = stats
            print(name, f, "changed", stats["changed"])
            if stats["changed"]:
                errors.append(f"Unexpected {name} changes at {f}")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Private output directory")
    parser.add_argument("--site", default="http://127.0.0.1:8273/Bradd_VFX/")
    parser.add_argument("--touch", action="store_true", help="Check handheld ash and rewind")
    args = parser.parse_args()
    args.folder.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        report = run(browser, args.site, args.folder, args.touch)
        browser.close()
    (args.folder / "seek.json").write_text(json.dumps(report, indent=2), encoding="utf8")
    if report["errors"]:
        raise SystemExit("\n".join(report["errors"]))


if __name__ == "__main__":
    main()
