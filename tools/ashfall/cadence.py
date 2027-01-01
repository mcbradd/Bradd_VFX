"""Measure Ashfall stage draw submissions or native film playback in desktop Chrome.

Touch profiles measure the inline film via mobile.py. Desktop profiles
receive a locally instrumented stage module. Playback uses the
gallery controls, clock and audio. No GPU fences, screenshots or forced seeks.
"""
import argparse
import json
from pathlib import Path
import statistics

from playwright.sync_api import sync_playwright


PROFILES = {
    "workstation": (1920, 1080, 1, False),
    "laptop": (1366, 768, 1, False),
    "phone": (390, 844, 3, True),
    "tablet": (820, 1180, 2, True),
}

PROBE = r"""
(() => {
  const probe = window.cadence = {draws: [], starts: [], wraps: 0};
  let active, gl, calls = 0, recording = false;
  const source = AudioBufferSourceNode.prototype;
  const start = source.start, stop = source.stop;
  source.start = function(when, offset) {
    const result = start.apply(this, arguments);
    const buffer = this.buffer;
    if (buffer && this.loop) {
      active = {node:this, when:when ?? 0, offset:offset ?? 0, index:probe.starts.length};
      probe.starts.push({when, offset, samples:buffer.length, rate:buffer.sampleRate});
    }
    return result;
  };
  source.stop = function() {
    const result = stop.apply(this, arguments);
    if (active?.node === this) active = null;
    return result;
  };
  const webgl = WebGL2RenderingContext.prototype;
  for (const name of ['drawArrays','drawElements','drawArraysInstanced',
                      'drawElementsInstanced','drawRangeElements']) {
    const original = webgl[name];
    webgl[name] = function() {
      const result = original.apply(this, arguments);
      if (recording && this.canvas.id === 'film') {
        calls++;
        gl = this;
      }
      return result;
    };
  }
  probe.submit = function(draw, args) {
    if (!active || args[5]?.shot < 0 || document.hidden ||
        document.querySelector('#roll').ariaLabel !== 'Pause shot')
      return draw(...args);
    const {node, when, offset, index} = active;
    const context = node.context;
    const stamp = context.getOutputTimestamp();
    const begin = performance.now();
    calls = 0;
    recording = true;
    try { draw(...args); } finally { recording = false; }
    const end = performance.now();
    if (!calls) throw Error('Stage returned without a WebGL draw');
    if (!probe.renderer) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      probe.renderer = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unavailable';
    }
    const frame = Math.floor(args[0]*24+1e-6);
    const prev = probe.draws.at(-1);
    if (prev && frame < prev.frame) probe.wraps++;
    // Only extrapolate from a valid output timestamp. A zero timestamp
    // during startup is not evidence of an audio clock at zero.
    const output = stamp.performanceTime > 0 && context.state === 'running'
      ? stamp.contextTime + (end-stamp.performanceTime)/1000 : null;
    const phase = output === null ? null : (output-when+offset) % node.buffer.duration;
    probe.draws.push({frame, source:index, calls, begin, end, stampAgeMs:end-stamp.performanceTime,
      audioSeconds:phase, size:[gl.canvas.width,gl.canvas.height]});
  };
})();
"""


def instrument(route):
    response = route.fetch()
    code = response.text()
    marker = "return {select,draw}"
    if code.count(marker) != 1:
        route.abort()
        return
    wrapper = "return {select,draw:(...args)=>window.cadence.submit(draw,args)}"
    route.fulfill(response=response, body=code.replace(marker, wrapper))


def summarize(draws, loops):
    wraps = [i for i, row in enumerate(draws) if i and row["frame"] < draws[i-1]["frame"]]
    if len(wraps) < loops + 1:
        raise ValueError("Incomplete warm-up or playback")
    result = []
    for first, last in zip(wraps[:loops], wraps[1:loops+1]):
        part = draws[first:last]
        frames = {row["frame"] for row in part}
        gaps = [draws[i+1]["end"]-draws[i]["end"] for i in range(first, last)]
        duration = sum(gaps)
        strike = next((row for row in part if row["frame"] == 181), None)
        phase = strike["audioSeconds"] if strike else None
        drift = None if phase is None else 1000*(phase-181/24)
        result.append({
            "duration_ms": round(duration, 3),
            "submitted_fps": round(1000*len(frames)/duration, 3),
            "missing": sorted(set(range(361))-frames),
            "duplicates": len(part)-len(frames),
            "median_gap_ms": round(statistics.median(gaps), 3),
            "p95_gap_ms": round(statistics.quantiles(gaps, n=100)[94], 3),
            "max_gap_ms": round(max(gaps), 3),
            "frame_181": strike,
            "audio_minus_frame_181_ms": None if drift is None else round(drift, 3),
            "sources": sorted({row["source"] for row in part}),
            "canvas_sizes": sorted({tuple(row["size"]) for row in part}),
        })
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--site", default="http://127.0.0.1:8265/Bradd_VFX/")
    parser.add_argument("--loops", type=int, default=2)
    parser.add_argument("--profile", choices=PROFILES, default="workstation")
    args = parser.parse_args()
    if args.loops < 1:
        parser.error("Request at least one warmed loop")
    root = Path(__file__).resolve().parents[2]
    if args.folder.resolve().is_relative_to(root):
        parser.error("Choose a private output directory outside the checkout")
    args.folder.mkdir(parents=True, exist_ok=True)
    width, height, dpr, touch = PROFILES[args.profile]
    if touch:
        from mobile import run
        return run(args.folder, args.site, args.profile, args.loops)
    report = {
        "site": args.site, "profile": args.profile, "errors": [],
        "method": ("Discard the opening partial or full loop, then count stage calls with WebGL "
                   "draws from wrap to wrap. Timing is JS return, not GPU completion or scanout. "
                   "Audio phase extrapolates getOutputTimestamp to that instant relative to the "
                   "scheduled looping source. Positive means audio ahead of nominal frame 181 "
                   "(181/24 s), not a measured acoustic transient or speaker latency. "
                   "Phone and tablet profiles emulate viewport and input on desktop Chrome."),
    }
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        report["chrome"] = browser.version
        page = browser.new_page(viewport={"width":width,"height":height},
                                device_scale_factor=dpr, is_mobile=touch, has_touch=touch)
        page.on("pageerror", lambda e: report["errors"].append(str(e)))
        page.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" else None)
        page.add_init_script(PROBE)
        page.route("**/studies/stage.js*", instrument)
        try:
            page.goto(args.site.rstrip("/")+"/studies/?shot=ashfall", wait_until="domcontentloaded")
            page.wait_for_selector("#studio.ashfall.cinema.ready")
            page.wait_for_function("!document.querySelector('#sound').hasAttribute('aria-busy')")
            sound = page.locator("#sound")
            if sound.get_attribute("aria-pressed") != "true":
                sound.tap() if touch else sound.click()
            page.wait_for_function("cadence.starts.length && cadence.draws.length", timeout=15000)
            page.wait_for_function(f"cadence.wraps >= {args.loops+1}", timeout=20000*(args.loops+2))
            report.update(page.evaluate("cadence"))
            report["loops"] = summarize(report["draws"], args.loops)
        except Exception as exc:
            report["errors"].append(str(exc))
        finally:
            browser.close()
    (args.folder/"cadence.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if k != "draws"}, indent=2))
    if report["errors"] or any(row["missing"] or row["audio_minus_frame_181_ms"] is None
                               or abs(row["audio_minus_frame_181_ms"]) >= 1000/24
                               for row in report["loops"]):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
