"""Check automatic preview handoff and live Ashfall controls in touch emulation.

Measure actual WebGL submissions using desktop Chrome with the iPhone user
agent and viewport. Use cadence.py to measure a complete warm playback loop.
"""
import argparse
import json
from io import BytesIO

from PIL import Image, ImageChops
from pathlib import Path

from playwright.sync_api import sync_playwright

PROBE = """
window.probe={ticks:0,cycleEnd:0,points:0,picks:0,frames:[],first:0,preview:0,contexts:0}
const get=HTMLCanvasElement.prototype.getContext
HTMLCanvasElement.prototype.getContext=function(type,...opts){
  if(this.id==='film'&&type==='webgl2')probe.contexts++
  return get.call(this,type,...opts)
}
const gl=WebGL2RenderingContext.prototype
const draw=gl.drawArrays,copy=gl.copyTexSubImage2D
gl.drawArrays=function(mode,start,count){
  if(this.canvas.id==='film'&&mode===this.POINTS){
    if(!probe.first)probe.first=performance.now()
    probe.points+=count
  }
  return draw.call(this,mode,start,count)
}
gl.copyTexSubImage2D=function(...a){
  if(this.canvas.id==='film'&&a[6]===1&&a[7]===1)probe.picks++
  return copy.apply(this,a)
}
document.addEventListener('playing',e=>{
  if(e.target.id==='loadingFilm')probe.preview=performance.now()
},true)
function record(){
  if(probe.points){
    const frame=+document.querySelector('#seek').value
    // The dolly can move several times within one authored exposure.
    // Count source ticks from handoff, including any skipped ones.
    if(!probe.cycleEnd&&probe.frames.length){
      probe.ticks+=(frame-probe.frames.at(-1)[0]+361)%361
      if(probe.ticks>=361)probe.cycleEnd=probe.frames.length
    }
    probe.frames.push([frame,probe.points,probe.picks])
    probe.points=0
  }
  requestAnimationFrame(record)
}
requestAnimationFrame(record)
"""


def run(browser, device, site, folder):
    errors, requests = [], []
    page = browser.new_page(**device)
    page.set_default_timeout(45000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: requests.append(req.url))
    page.add_init_script(PROBE)
    url = site.rstrip("/") + "/studies/?shot=ashfall"

    def adjust(selector, value):
        page.eval_on_selector(selector, """(el,v)=>{
          el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", value)

    def ready():
        page.wait_for_selector("#studio.ashfall.ready.cinema")
        page.wait_for_function("probe.frames.length>0 && !document.querySelector('#loadingFilm')")
        assert page.evaluate("""probe.contexts>0 && probe.frames[0][1]>0 &&
          getComputedStyle(document.querySelector('#film')).opacity==='1' &&
          !document.querySelector('#stage video')""")

    # No gesture, playback request or timer should be necessary for the handoff.
    page.goto(url, wait_until="domcontentloaded")
    ready()
    page.wait_for_function("probe.cycleEnd>0")
    cold = page.evaluate("probe")
    cold["frames"] = cold["frames"][:cold["cycleEnd"]]
    cold_requests = sum("/ashfall/mobile.mp4" in u for u in requests)
    assert len(set(row[0] for row in cold["frames"])) >= 330
    assert all(0 < row[1] < 54000 for row in cold["frames"])
    late = [row[1] for row in cold["frames"] if row[0] >= 330]
    assert late and max(late) < 54000 and not cold["picks"], late
    for asset in ("erosion.vol", "front.js", "cinders.js", "scour.js"):
        assert any("/ashfall/" + asset in u for u in requests), asset
    print("Time to first WebGL points (ms)", cold["first"], "preview", cold["preview"],
          "live draws", len(cold["frames"]), "source frames", len({r[0] for r in cold["frames"]}),
          "late points", min(late), max(late), flush=True)
    if page.locator("#sound").get_attribute("aria-pressed") != "true":
        page.tap("#sound")
    page.wait_for_function("document.querySelector('#sound').ariaPressed==='true'")
    page.tap("#roll")
    adjust("#seek", 81)
    page.wait_for_function("probe.frames.at(-1)[0]===81")
    page.screenshot(path=folder/"portrait.jpg", scale="css")
    rect = page.locator("#film").bounding_box()
    def plate():
        return page.locator("#film").screenshot(scale="css")
    before = plate()
    page.touchscreen.tap(rect["x"] + rect["width"] * .73, rect["y"] + rect["height"] * .56)
    page.wait_for_function("probe.picks===1 && probe.frames.at(-1)[2]===1")
    page.wait_for_timeout(345)
    after = plate()
    def delta(current):
        return ImageChops.difference(Image.open(BytesIO(before)), Image.open(BytesIO(current))).convert("L")
    assert sum(delta(after).histogram()[5:]) > 120, "Tap had no visible effect"
    (folder/"stir.png").write_bytes(after)
    page.wait_for_timeout(1400)
    assert page.locator("#seek").input_value() == "81", "Tap advanced the film"
    n = page.evaluate("probe.frames.length")
    page.wait_for_timeout(170)
    assert n == page.evaluate("probe.frames.length"), "Idle shot is still drawing"
    difference = ImageChops.difference(Image.open(BytesIO(before)), Image.open(BytesIO(plate())))
    # Match the one-code-value tolerance of ash/seek.py after resampling to CSS pixels.
    for channel in difference.split():
        assert channel.getextrema()[1] <= 1 and channel.histogram()[1] < 70, "Stirring did not settle on the original exposure"
    size = page.eval_on_selector("#film", "c=>[c.width,c.height]")
    assert size == [640, 352]
    page.set_viewport_size({"width": 844, "height": 390})
    page.wait_for_timeout(280)
    assert page.eval_on_selector("#film", "c=>[c.width,c.height]") == size
    page.screenshot(path=folder/"landscape.jpg", scale="css")
    count = page.evaluate("probe.frames.length")
    page.tap('[data-pass="2"]')
    page.wait_for_function(f"probe.frames.length>{count}")
    page.screenshot(path=folder/"effects.jpg", scale="css")
    page.tap('[data-pass="0"]')
    normal = page.evaluate("probe.frames.at(-1)[1]")
    adjust("#intensity", 20)
    page.wait_for_function(f"probe.frames.at(-1)[1]<{normal}")
    adjust("#intensity", 65)
    page.wait_for_function(f"probe.frames.at(-1)[1]==={normal}")
    page.tap("#again")
    page.wait_for_function("probe.frames.at(-1)[0]<24")
    page.tap("#sound")
    assert page.locator("#sound").get_attribute("aria-pressed") == "false"
    assert sum("/ashfall/mobile.mp4" in u for u in requests) == cold_requests
    page.tap("#exit")
    page.wait_for_selector("#studio.ready:not(.cinema) #sequence:enabled", state="attached")

    # Force a missing preview. Pause and seek while the scene is still loading.
    page.route("**/ashfall/mobile.mp4*", lambda route: route.abort())
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector("#stage[data-loading-pass]")
    adjust("#seek", 125)
    ready()
    assert page.evaluate("""+seek.value===125 && probe.frames[0][0]===125 &&
        document.querySelector('#sound').ariaPressed==='false' &&
        document.querySelector('#roll').ariaLabel==='Play shot'""")
    page.tap("#roll")
    page.wait_for_function("probe.frames.at(-1)[0]>129")
    page.unroute("**/ashfall/mobile.mp4*")
    page.emulate_media(reduced_motion="reduce")
    requests.clear()
    page.goto(url, wait_until="domcontentloaded")
    ready()
    assert not any("/ashfall/mobile.mp4" in u for u in requests)
    assert page.evaluate("probe.frames[0][0]===0 && !probe.preview")
    assert not errors, errors
    (folder / "handoff.json").write_text(json.dumps(cold, indent=2))
    page.close()
    print("Live handoff, passes, intensity, replay, early seek, preview failure and reduced motion passed.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--site", default="http://127.0.0.1:8265/Bradd_VFX/")
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome")
        run(chrome, pw.devices["iPhone 13"], args.site, args.folder)
        chrome.close()
