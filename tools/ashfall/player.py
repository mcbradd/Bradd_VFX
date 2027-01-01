"""Exercise the public Ashfall player with hardware Chrome and real input.

The seek slider reflects the frame number submitted by the gallery on each
draw. Count changes at rAF boundaries, not physical screen presentations.
"""
import argparse
import json
from pathlib import Path
import statistics
import time

from playwright.sync_api import sync_playwright

PROFILES = {
    "phone": (390, 844, 3, True),
    "rotated": (844, 390, 3, True),
    "tablet": (820, 1180, 2, True),
    "laptop": (1366, 768, 1, False),
    "workstation": (1920, 1080, 1, False),
}
ROOT = Path(__file__).resolve().parents[2]
PROBE = """
window.samples = [];
window.wraps = 0;
window.longTasks = [];
if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
  new PerformanceObserver(list => list.getEntries().forEach(t => {
    window.longTasks.push([t.startTime,t.duration]);
  })).observe({type:"longtask"});
}
window.soundStarts = [];
const start = AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start = function(when, offset) {
  window.soundStarts.push([this.buffer.length, offset, this.loop]);
  return start.call(this, when, offset);
};
function sample() {
  const seek = document.getElementById('seek');
  if (seek && document.getElementById('roll').ariaLabel === 'Pause shot') {
    const canvas = document.getElementById('film');
    const frame = seek.valueAsNumber;
    if (samples.length && frame < samples.at(-1)[1]) wraps++;
    window.samples.push([performance.now(), frame, canvas.width, canvas.height]);
  }
  requestAnimationFrame(sample);
}
requestAnimationFrame(sample);
document.addEventListener('webglcontextlost', () => console.error('WebGL context lost'), true);
"""


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def device_info(page):
    info = page.evaluate("""() => {
      const canvas = document.querySelector('#film');
      const film = document.querySelector('#studio.video-take #cameraFilm');
      const gl = film ? null : canvas.getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      const renderer = film ? 'Inline video' : ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      const rect = id => {
        const {x,y,width,height} = document.querySelector(id).getBoundingClientRect();
        return {x,y,width,height};
      };
      return {renderer, glError:gl?.getError()||0, lost:gl?.isContextLost()||false,
        canvas:[canvas.width,canvas.height], dpr:devicePixelRatio,
        viewport:[innerWidth,innerHeight], stage:rect('#stage'), player:rect('#player'),
        controls:Object.fromEntries(['#roll','#sound','#seek','#again','#exit'].map(id=>[id,rect(id)]))};
    }""")
    renderer = info["renderer"] or ""
    require(renderer and not any(x in renderer.lower() for x in
            ["swiftshader", "llvmpipe", "software", "basic render"]), f"Hardware not verified: {renderer}")
    require(not info["glError"] and not info["lost"], f"WebGL failure {info}")
    stage = info["stage"]
    require(abs(stage["width"] / stage["height"] - 20 / 11) < .01, f"Wrong aspect {stage}")
    require(stage["y"] + stage["height"] <= info["player"]["y"] + 1, "Player covers scene")
    for name, rect in info["controls"].items():
        require(rect["width"] > 0 and rect["height"] > 0 and rect["x"] >= -1 and rect["y"] >= -1
                and rect["x"] + rect["width"] <= info["viewport"][0] + 1
                and rect["y"] + rect["height"] <= info["viewport"][1] + 1, f"Clipped {name}: {rect}")
    return info


def stats(samples):
    wraps = [i for i in range(1, len(samples)) if samples[i][1] < samples[i-1][1]]
    require(len(wraps) >= 2, "No complete loop")
    part = samples[wraps[0]:wraps[1]]
    duration = (samples[wraps[1]][0] - part[0][0]) / 1000
    frames = {s[1] for s in part}
    gaps = [b[0] - a[0] for a, b in zip(part, part[1:] + [samples[wraps[1]]])]
    exposure = [s[0] for i, s in enumerate(part) if not i or s[1] != part[i-1][1]]
    exposure.append(samples[wraps[1]][0])
    holds = [b-a for a, b in zip(exposure, exposure[1:])]
    return {
        "duration_s": round(duration, 4), "unique_frames": len(frames),
        "missing_frames": sorted(set(range(361)) - frames),
        "unique_fps": round(len(frames) / duration, 3),
        "raf_samples": len(part), "raf_median_ms": round(statistics.median(gaps), 2),
        "raf_p95_ms": round(statistics.quantiles(gaps, n=100)[94], 2),
        "raf_longest_ms": round(max(gaps), 2),
        "raf_over_41ms": sum(g > 1000/24 for g in gaps),
        "exposure_longest_ms": round(max(holds), 2),
        "exposures_over_83ms": sum(g > 2000/24 for g in holds),
        "canvas_sizes": sorted({tuple(s[2:]) for s in part}),
        "canvas_changes": [s for i, s in enumerate(part) if i == 0 or s[2:] != part[i-1][2:]],
        "sample_start_ms": part[0][0],
        "samples": [[round(t-part[0][0], 2), frame] for t, frame, _, _ in part],
    }


def play(page, touch, directory, result):
    def click(selector):
        loc = page.locator(selector)
        loc.tap() if touch else loc.click()

    def shot(name):
        page.screenshot(path=str(directory / (name + ".png")))

    def seek(frame):
        bounds = page.locator("#seek").bounding_box()
        x = bounds["x"] + 8 + (bounds["width"] - 16) * frame / 360
        y = bounds["y"] + bounds["height"]/2
        page.touchscreen.tap(x, y) if touch else page.mouse.click(x, y)
        # A narrow mobile track cannot address every frame with a touch.
        slider = page.locator("#seek")
        for _ in range(8):
            current = int(slider.input_value())
            if current == frame:
                break
            slider.press("ArrowRight" if current < frame else "ArrowLeft")
        require(slider.input_value() == str(frame), "Seek mismatch")

    page.wait_for_selector("#studio.ashfall.cinema.ready")
    page.wait_for_function("!document.querySelector('#sound').hasAttribute('aria-busy')")
    result["initial_sound"] = page.inner_text("#sound")
    if result["initial_sound"] == "Play sound":
        click("#sound")
    if touch:
        page.wait_for_function("cameraFilm.loop && !cameraFilm.paused && !cameraFilm.muted")
        require(abs(page.evaluate("cameraFilm.duration") - 361/24) < .002, "Unexpected film length")
    else:
        page.wait_for_function("soundStarts.length && document.querySelector('#sound').ariaPressed==='true'")
        starts = page.evaluate("soundStarts")
        require(starts[-1][0] == 481333 and starts[-1][2], f"Unexpected audio {starts}")
    require(page.get_attribute("#seek", "max") == "360", "Unexpected frame range")
    if result["profile"] == "rotated":
        result["before_rotation"] = device_info(page)
        shot("portrait")
        width, height, _, _ = PROFILES["rotated"]
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_function("innerWidth>800 && cameraFilm.clientWidth>cameraFilm.clientHeight")
    result["device"] = device_info(page)
    require(page.locator("#gesture").is_hidden(), "Orbit prompt blocks the shot")
    shot("cinema")
    click("#roll")
    require(page.get_attribute("#roll", "aria-label") == "Play shot", "Pause failed")
    seek(181)
    shot("impact")
    click("#roll")
    page.wait_for_function("Number(document.querySelector('#seek').value)>184")
    if touch:
        delta = page.evaluate("Math.abs(cameraFilm.currentTime - +seek.value/24)")
        require(delta < .1 and page.evaluate("!cameraFilm.muted"), "Film seek mismatch")
    else:
        require(abs(page.evaluate("soundStarts.at(-1)[1]") - 181/24) < .001, "Audio seek mismatch")
    click("#roll")
    seek(360)
    click("#roll")
    page.wait_for_function("+document.querySelector('#seek').value < 60")
    result["wrap"] = True
    page.evaluate("window.samples=[]; window.wraps=0; window.longTasks=[]")
    page.wait_for_function("window.wraps>=2", timeout=45000)
    result["long_tasks_ms"] = page.evaluate("longTasks")
    result["playback"] = stats(page.evaluate("samples"))
    click("#roll")
    result["audio_starts"] = page.evaluate("soundStarts")
    seek(181)
    for mode in [1, 4, 2, 3, 0]:
        button = f'[data-pass="{mode}"]'
        click(button)
        if touch:
            page.wait_for_selector("#studio.video-take" if mode == 0 else
                                   "#studio:not(.video-take) #stage:not([data-loading-pass])", timeout=30000)
        require(page.get_attribute(button, "aria-pressed") == "true", f"Pass {mode} failed")
        if mode == 3:
            page.locator("#comparison").press("Home")
            require(page.input_value("#comparison") == "4", "Split did not move")
            page.locator("#comparison").press("End")
            require(page.input_value("#comparison") == "96", "Split did not move")
            page.locator("#comparison").press("Home")
            for _ in range(12):
                page.locator("#comparison").press("ArrowRight")
        shot(f"pass-{mode}")
    stage = page.locator("#stage").bounding_box()
    x, y = stage["x"] + stage["width"]*.5, stage["y"] + stage["height"]*.5
    if touch:
        session = page.context.new_cdp_session(page)
        for kind, dx in [("touchStart", 0), ("touchMove", 30), ("touchMove", 65), ("touchEnd", None)]:
            points = [] if dx is None else [{"x": x+dx, "y": y+dx*.15}]
            session.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
    else:
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x+65, y+10, steps=5)
        page.mouse.up()
    shot("orbit")
    require((directory / "orbit.png").read_bytes() != (directory / "pass-0.png").read_bytes(),
            "Orbit did not change screenshot")
    result["after_orbit"] = device_info(page)
    click("#exit")
    page.wait_for_selector("#studio.ready.ashfall:not(.cinema)")
    click("#inspect")
    page.wait_for_selector("#lab:not([hidden])")
    shot("inspect")
    click("#switchMode")
    page.wait_for_selector("#lab.live")
    page.locator("#steering").press("End")
    page.locator("#amount").press("Home")
    page.locator("#intensity").press("End")
    shot("explore")
    click("#restore")
    require([page.input_value("#"+s) for s in ["steering","amount","intensity"]] == ["50","65","65"],
            "Reset failed")
    click("#stepForward")
    page.wait_for_selector("#studio.ready:not(.ashfall)")
    click("#stepBack")
    page.wait_for_selector("#studio.ready.ashfall")
    click("#back")
    click("#sequence")
    page.wait_for_selector("#studio.ready.ashfall.cinema")
    page.wait_for_function("cameraFilm.currentTime>0 && !cameraFilm.muted" if touch else "soundStarts.length > 3")
    click("#roll")
    result["returned"] = device_info(page)
    shot("returned")


def run(browser, base, directory, profile):
    width, height, dpr, touch = PROFILES["phone" if profile == "rotated" else profile]
    directory.mkdir(parents=True, exist_ok=True)
    page = browser.new_page(viewport={"width":width,"height":height},
                            device_scale_factor=dpr, is_mobile=touch, has_touch=touch)
    page.set_default_timeout(15000)
    errors = []
    result = {"profile": profile, "errors": errors}
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.on("requestfailed", lambda r: errors.append(f"{r.failure} {r.url}"))
    page.add_init_script(PROBE)
    began = time.monotonic()
    try:
        page.goto(base + "studies/?shot=ashfall", wait_until="domcontentloaded")
        play(page, touch, directory, result)
    except Exception as exc:
        errors.append(str(exc))
        try:
            page.screenshot(path=str(directory / "error.png"), timeout=5000)
        except Exception as capture_error:
            errors.append(str(capture_error))
    finally:
        result["elapsed_seconds"] = round(time.monotonic()-began, 2)
        page.close()
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--site", default="http://127.0.0.1:8265/Bradd_VFX/")
    parser.add_argument("--profiles", nargs="+", choices=PROFILES, default=list(PROFILES))
    args = parser.parse_args()
    output = args.folder.resolve()
    require(not output.is_relative_to(ROOT), "Choose an output directory outside the repository")
    output.mkdir(parents=True, exist_ok=True)
    report = {
        "site": args.site, "runs": [],
        "method": "Each profile samples one full wrap-to-wrap loop via requestAnimationFrame. "
                  "Frame numbers come from the gallery seek slider, not display scanout. "
                  "Audio checks observe Web Audio source starts or the clock of the inline film. "
                  "Mobile profiles emulate CSS dimensions and input on desktop Chrome.",
    }
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        report["chrome"] = browser.version
        for profile in args.profiles:
            print(f"Checking {profile}", flush=True)
            run_data = run(browser, args.site.rstrip("/") + "/", output / profile, profile)
            report["runs"].append(run_data)
            (output/"player.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
            print(profile, run_data.get("playback", {}).get("unique_fps"), run_data["errors"], flush=True)
        browser.close()
    if any(r["errors"] or r["playback"]["missing_frames"] for r in report["runs"]):
        raise SystemExit(1)
