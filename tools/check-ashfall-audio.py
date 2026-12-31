"""Check decoded soundtrack fidelity and the gallery transport against a local server."""
import argparse
import hashlib
from pathlib import Path
import subprocess

import numpy as np
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = 481333
REFERENCE = "f5a66de4220f6222dec5088a7d965eabb4dc831018367792b213774929cb7c65"


def decode(path):
    data = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-map", "0:a:0", "-f", "f32le", "-"
    ])
    return np.frombuffer(data, "<f4").reshape(-1, 2)


def compare(path):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == REFERENCE
    reference = decode(path)
    wav = decode(ROOT / "studies/ashfall.wav")
    assert len(reference) >= SAMPLES and len(wav) == SAMPLES
    # Check the unchanged bed and dialogue separately from the opening
    # and the quarter-second of new foley over the explosion tail.
    at = round(193 * 32000 / 24)
    same = np.r_[96000:at-1000, at+8000:SAMPLES]
    error = wav[same] - reference[same]
    relative = np.linalg.norm(error) / np.linalg.norm(reference[same])
    delta = wav[at:at+8000] - reference[at:at+8000]
    assert abs(delta[:1600]).max() > .28 and abs(delta[-1000:]).max() < .015
    for frame in (37,44):
        at = round(frame * 32000 / 24)
        hit = abs(wav[at:at+2400]).max()
        assert .25 < hit < .995, (frame, hit)
    print(f"Stereo frames {len(wav)}, padding {len(reference)-SAMPLES}, "
          f"peak {abs(wav).max()}, peak error {abs(error).max()}, relative RMS error {relative:.8%}")
    assert relative < 0.001


def transport(browser, base):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # Isolate transport from WebGL compilation and GPU availability.
    def empty_scene(route):
        name = route.request.url.split("/")[-1].split(".")[0].capitalize()
        route.fulfill(content_type="text/javascript", body=f"export function create{name}(){{return ()=>{{}}}}")
    for scene in ["ashfall", "redline", "orrery"]:
        page.route(f"**/{scene}.js*", empty_scene)
    page.add_init_script("""
        // Force the first autoplay attempt to wait for a user gesture.
        const resume = AudioContext.prototype.resume
        let blocked = performance.getEntriesByType("navigation")[0].type === "navigate"
        AudioContext.prototype.resume = function() {
          if (blocked) {
            blocked = false
            return new Promise(() => {})
          }
          return resume.call(this)
        }
        window.started = []
        window.active = new Set()
        window.signal = () => {
          const samples = new Float32Array(window.meter.fftSize)
          window.meter.getFloatTimeDomainData(samples)
          return samples.some(sample => sample !== 0)
        }
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function(when, offset) {
          window.meter = this.context.createAnalyser()
          this.connect(window.meter)
          window.active.add(this)
          this.addEventListener('ended', () => window.active.delete(this))
          window.started.push({offset, loop: this.loop, length: this.buffer.length,
            peak: Math.max(...this.buffer.getChannelData(0).slice(0, 4096))})
          return start.call(this, when, offset)
        }
    """)
    page.goto(base + "?shot=ashfall")
    page.wait_for_selector("#studio.ready.ashfall.cinema")
    assert page.get_attribute("#seek", "max") == "360"
    page.wait_for_function("!document.querySelector('#sound').hasAttribute('aria-busy')")
    assert page.inner_text("#sound") == "Play sound"
    assert page.evaluate("started.length") == 0
    page.click("#sound")
    page.wait_for_function("window.started.length === 1")
    page.wait_for_function("window.signal() && active.size === 1")
    first = page.evaluate("started[0]")
    print("Ashfall", first)
    assert first["loop"] and first["length"] == SAMPLES
    page.click("#roll")
    page.locator("#seek").press("End")
    assert page.input_value("#seek") == "360"
    page.click("#roll")
    page.wait_for_function("started.length === 2 && +document.querySelector('#seek').value < 90")
    assert page.evaluate("started[1].offset") == 15
    page.click("#sound")
    assert page.inner_text("#sound") == "Sound off"
    page.wait_for_function("active.size === 0")
    page.wait_for_selector(".muteBadge:not([hidden])")
    page.reload()
    page.wait_for_selector("#studio.ready.ashfall.cinema")
    assert page.inner_text("#sound") == "Sound off"
    assert page.evaluate("started.length") == 0
    page.click(".muteBadge")
    page.wait_for_function("started.length === 1")
    page.wait_for_function("window.signal() && active.size === 1")
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    page.wait_for_function("active.size === 0")
    assert page.get_attribute("#roll", "aria-label") == "Play shot"
    page.evaluate("location.hash = 'redline'")
    page.wait_for_selector("#studio.ready.redline")
    page.click("#sequence")
    page.wait_for_function("started.length === 2")
    page.wait_for_function("window.signal() && active.size === 1")
    second = page.evaluate("started[1]")
    print("Redline", second)
    assert second["peak"] != first["peak"]
    page.evaluate("location.hash = 'orrery'")
    page.wait_for_selector("#studio.ready.orrery")
    page.click("#sequence")
    page.wait_for_function("active.size === 0")
    assert page.is_hidden("#sound")
    assert page.evaluate("started.length") == 2 and not errors, errors
    print("Transport passed")
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("reference", type=Path)
    parser.add_argument("--base", default="http://127.0.0.1:8264/studies/")
    args = parser.parse_args()
    compare(args.reference)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        transport(browser, args.base)
        browser.close()
