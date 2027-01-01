"""Run with a checkout path or Pages URL. Results and frames go to a private temp folder.

Each camera gets a fresh Chrome process. Cold time ends at the studio ready gate.
After two seconds of warmup, sample five seconds of draw submissions, not GPU completion.
"""
import argparse
import json
import statistics
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix("/Bradd_VFX/"))

    def log_message(self, *args):
        pass


def measure(browser, base, output, mode):
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: print(r.status, r.url) if r.status >= 400 else None)
    page.on("console", lambda m: print(m.text) if m.type in ("warning", "error") else None)
    page.add_init_script("""(() => {
        const proto = WebGL2RenderingContext.prototype
        const submit = proto.drawArrays
        const frames = window.framesLog = []
        // Group all passes in one animation frame by the last drawArrays call.
        let batch = null
        proto.drawArrays = function(...args) {
            submit.apply(this,args)
            if(this.canvas.id !== 'film') return
            const now = performance.now()
            if(!batch) {
                batch = [now, this.canvas.width, this.canvas.height]
                frames.push(batch)
                requestAnimationFrame(() => batch = null)
            } else batch[0] = now
        }
        new MutationObserver(() => {
            if(document.querySelector('#studio.orrery.ready'))
                window.first ??= performance.now()
        }).observe(document,{subtree:true,attributes:true,attributeFilter:['class']})
    })()""")
    page.goto(base + "studies/" + ("?shot=orrery" if mode == "directed" else "#orrery"),
              wait_until="domcontentloaded")
    page.wait_for_function("window.first && framesLog.length")
    page.evaluate("() => window.start = performance.now()")
    page.wait_for_function("performance.now() - start >= 7000")
    data = page.evaluate("""() => {
        const gl = document.querySelector('#film').getContext('webgl2')
        const ext = gl.getExtension('WEBGL_debug_renderer_info')
        if(gl.getError()) throw Error('WebGL error')
        return {gpu:gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), cold_ms:first,
            frames:framesLog.filter(f => f[0] >= start+2000 && f[0] < start+7000)}
    }""")
    frames = data.pop("frames")
    if len(frames) < 2:
        raise RuntimeError(f"{mode} playback stalled: {len(frames)} submissions")
    intervals = sorted(b[0] - a[0] for a, b in zip(frames, frames[1:]))
    data.update(samples=len(intervals), median_ms=statistics.median(intervals),
                p95_ms=intervals[int(.95 * len(intervals))], max_ms=max(intervals),
                stalls_over_50ms=sum(value > 50 for value in intervals),
                sizes=sorted({tuple(frame[1:]) for frame in frames}))
    print(mode, json.dumps(data), flush=True)
    if mode == "directed":
        page.click("#roll")
        for frame in (0, 90, 180, 270, 359):
            page.eval_on_selector("#seek", "(el,v)=>{el.value=v;el.oninput()}", frame)
            page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            page.locator("#film").screenshot(path=output / f"frame-{frame:03}.png")
    if errors:
        raise RuntimeError(errors)
    page.close()
    return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", nargs="?", default=str(Path(__file__).resolve().parents[2]))
    args = parser.parse_args()
    output = Path(tempfile.mkdtemp(prefix="orrery-review-"))
    print(output, flush=True)
    base = args.base.rstrip("/") + "/"
    server = None
    if not base.startswith(("http://", "https://")):
        server = ThreadingHTTPServer(("127.0.0.1", 0), lambda *a: Handler(*a, directory=args.base))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
    try:
        with sync_playwright() as pw:
            results = {}
            for mode in ("directed", "free"):
                browser = pw.chromium.launch(channel="chrome", args=["--mute-audio"])
                results[mode] = measure(browser, base, output, mode)
                browser.close()
            (output / "results.json").write_text(json.dumps(results, indent=2))
    finally:
        if server:
            server.shutdown()
            server.server_close()
