"""Verify the inline film, transport and transition to the interactive passes.

Desktop Chrome with touch emulation. This checks the actual media path and
decoder counters on the test machine, not performance on Apple hardware.
"""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


def measure(page, url, loops):
    requests, errors = [], []
    page.on("request", lambda req: requests.append(req.url))
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""{
      const get = HTMLCanvasElement.prototype.getContext;
      window.glStarts = 0;
      HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
        if (this.id==='film' && kind.includes('webgl')) glStarts++;
        return get.call(this,kind,...args);
      };
    }""")
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector("#studio.cinema.video-take.ready")
    page.wait_for_function("cameraFilm.currentTime > .12 && !cameraFilm.paused")
    if page.evaluate("cameraFilm.muted"):
        page.tap("#sound")
    page.wait_for_function("!cameraFilm.muted && !cameraFilm.paused && cameraFilm.currentTime>.5")
    result = page.evaluate("""async loops=>{
      const v=cameraFilm, start=v.getVideoPlaybackQuality(), t=performance.now();
      const waits=[], first=v.currentTime;
      let wraps=0, prev=first, last=t, longest=0, boundary=0;
      const count=()=>waits.push(v.currentTime);
      v.addEventListener('waiting',count);
      return await new Promise(resolve=>{
        function step(now) {
          if(prev-v.currentTime>v.duration*.5){
            wraps++;
            boundary=Math.max(boundary,now-last);
          }else longest=Math.max(longest,now-last);
          prev=v.currentTime;
          last=now;
          let dt=now-t;
          if((wraps<loops||v.currentTime<first)&&dt<loops*16000+6000)
            return v.requestVideoFrameCallback(step);
          const end=v.getVideoPlaybackQuality();
          v.removeEventListener('waiting',count);
          resolve({seconds:dt/1000,wraps,waits,glStarts,inline:v.playsInline,loop:v.loop,
            loopBoundaryMs:boundary,
            decoded:end.totalVideoFrames-start.totalVideoFrames,
            dropped:end.droppedVideoFrames-start.droppedVideoFrames,
            width:v.videoWidth,height:v.videoHeight,longestCallbackMs:longest,
            duration:v.duration,counterError:Math.abs(+seek.value-v.currentTime*24)});
        }
        v.requestVideoFrameCallback(step);
        setTimeout(()=>resolve({timeout:true}),loops*16000+7000);
      });
    }""", loops)
    result["unwanted"] = [u for u in requests if any(js in u for js in (
        "/stage.js", "/ashfall.js", "/ashfall/air.js", "/ashfall/take.", "/ashfall/ashfall.mp4"))]
    result["errors"] = errors
    print(json.dumps(result, indent=2), flush=True)
    assert not result.get("timeout") and result["wraps"] >= loops
    assert result["duration"] > 15 and result["loop"] and result["inline"]
    assert result["width"] == 1120 and result["height"] == 616
    assert result["decoded"] >= 350*loops and result["dropped"] <= 4*loops
    assert not (errors or result["glStarts"] or result["unwanted"])
    assert result["counterError"] < 3
    assert all(t < .05 or t > 15 for t in result["waits"]), result["waits"]
    return result


def controls(page, url, folder):
    page.set_default_timeout(30000)
    page.tap("#roll")
    page.wait_for_function("cameraFilm.paused")
    def adjust(selector, value):
        page.eval_on_selector(selector, """(el,v)=>{
          el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))
        }""", value)
    adjust("#seek", 81)
    page.wait_for_function("!cameraFilm.seeking && Math.abs(cameraFilm.currentTime-81/24)<.01")
    page.wait_for_timeout(180)
    assert page.evaluate("glStarts===0 && cameraFilm.paused")
    page.screenshot(path=folder/"directed.jpg", scale="css")
    page.set_viewport_size({"width": 844, "height": 390})
    page.wait_for_timeout(280)
    page.screenshot(path=folder/"landscape.jpg", scale="css")
    page.tap('[data-pass="2"]')
    page.wait_for_selector("#studio.cinema.ready:not(.video-take) #stage:not([data-loading-pass])")
    assert page.evaluate("glStarts>0 && cameraFilm.paused && +seek.value===81")
    page.wait_for_timeout(200)
    page.screenshot(path=folder/"effects.jpg", scale="css")
    page.tap('[data-pass="0"]')
    page.wait_for_selector("#studio.video-take")
    adjust("#intensity", 40)
    page.wait_for_selector("#studio:not(.video-take)")
    adjust("#intensity", 65)
    page.wait_for_selector("#studio.video-take")
    page.tap("#roll")
    page.wait_for_function("cameraFilm.currentTime>3.6 && !cameraFilm.paused")
    page.tap("#again")
    page.wait_for_function("cameraFilm.currentTime<1 && !cameraFilm.paused")
    page.tap("#sound")
    assert page.evaluate("cameraFilm.muted")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("window.cameraFilm && cameraFilm.currentTime>.2 && cameraFilm.muted")
    page.tap("#exit")
    page.wait_for_selector("#studio.ready:not(.cinema) #sequence:enabled", state="attached")
    page.wait_for_function("glStarts>0 && !document.querySelector('#cameraFilm')")
    page.route("**/ashfall/mobile.mp4*", lambda route: route.abort())
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector("#studio.cinema.ready:not(.video-take)")
    page.wait_for_function("glStarts>0 && +seek.value>3")
    page.unroute("**/ashfall/mobile.mp4*")
    page.emulate_media(reduced_motion="reduce")
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector("#studio.ready.video-take")
    assert page.evaluate("cameraFilm.paused && !glStarts")
    page.tap("#roll")
    page.wait_for_function("cameraFilm.currentTime>.2")
    print("Play, seek, rotate, inspection, replay, mute state, exit and media fallback passed.")


def run(folder, site, profile, loops, check_controls=False):
    folder.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome")
        device = "iPhone 13" if profile == "phone" else "iPad (gen 7)"
        page = browser.new_page(**p.devices[device])
        url = site.rstrip("/") + "/studies/?shot=ashfall"
        result = measure(page, url, loops)
        result.update(site=site, emulation=device, chrome=browser.version)
        if check_controls:
            controls(page, url, folder)
            assert not result["errors"], result["errors"]
        (folder/"cadence.json").write_text(json.dumps(result, indent=2))
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--site", default="http://127.0.0.1:8265/Bradd_VFX/")
    args = parser.parse_args()
    run(args.folder, args.site, "phone", 1, check_controls=True)
