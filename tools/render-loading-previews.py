"""Render silent loading loops from the same cameras and clocks as the players."""
import base64
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import threading

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix("/Bradd_VFX"))

    def log_message(self, *args):
        pass


def encode(page, name, fps, frames, draw):
    print(name, flush=True)
    target = Path("studies/previews") / (name + ".mp4")
    target.parent.mkdir(exist_ok=True)
    with subprocess.Popen([
        "ffmpeg", "-loglevel", "error", "-y", "-f", "image2pipe", "-r", str(fps),
        "-i", "-", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p",
        "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "24",
        "-movflags", "+faststart", str(target)
    ], stdin=subprocess.PIPE) as process:
        for i in range(frames):
            image = page.evaluate(draw, i)
            process.stdin.write(base64.b64decode(image.split(",")[1]))
    if process.returncode:
        raise RuntimeError(name)


def selected(name):
    return len(sys.argv) == 1 or name in sys.argv[1:]


with sync_playwright() as pw:
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/Bradd_VFX/studies/"
    browser = pw.chromium.launch(channel="chrome")
    page = browser.new_page(reduced_motion="reduce", viewport=dict(width=960, height=640))
    page.goto(base + "site.css")
    page.evaluate("""async () => {
      const {createStage} = await import('./stage.js')
      const c = document.createElement('canvas')
      c.width = 640
      c.height = 360
      window.surface = c
      window.stage = createStage(c)
      window.draw = (i, directed) => {
        const t = i/24
        stage.draw(t,0,0,0,.65,{quality:{width:c.width,height:c.height},tap:null,
          cameraFrame:i,shot:directed?t:-1,yaw:0,pitch:0,amount:.65,steering:.5,split:.5})
        return c.toDataURL('image/jpeg',.96)
      }
    }""")
    for index, slug in enumerate("ashfall undertow flux redline monolith eclipse bloom orrery".split()):
        for directed in (False, True):
            if directed and slug not in ("redline", "orrery"):
                continue
            name = slug + ("-shot" if directed else "")
            if selected(name):
                assert page.evaluate("i => stage.select(i)", index)
                page.evaluate("h => window.surface.height = h", 282 if name == "redline-shot" else 360)
                encode(page, name, 24, 144, "i => draw(i," + str(directed).lower() + ")")
    for name in "still-water last-orders forest-delivery contour salt-circuit".split():
        if not selected(name):
            continue
        page.goto(base + name + "/", wait_until="domcontentloaded")
        page.wait_for_function("window.atelierPlayer?.state.ready")
        fps = 24 if name == "salt-circuit" else 16
        encode(page, name, fps, 6*fps, """i => {
          atelierPlayer.seek(i)
          const c = document.createElement('canvas')
          c.width = 640
          c.height = 2*Math.round(320*atelierPlayer.canvas.height/atelierPlayer.canvas.width)
          c.getContext('2d').drawImage(atelierPlayer.canvas,0,0,c.width,c.height)
          return c.toDataURL('image/jpeg',.96)
        }""")
    page.add_init_script("""
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, options){
        if(type==='webgl2')options={...options,preserveDrawingBuffer:true}
        return get.call(this,type,options)
      }
    """)
    for name in ("arm", "suit"):
        if not selected(name):
            continue
        page.goto(base + "ashfall/" + name + ".html", wait_until="domcontentloaded")
        page.wait_for_selector("#play:enabled")
        page.wait_for_timeout(800)
        encode(page, name, 24, 144, """async i => {
          const input = document.querySelector('#timeline')
          input.value = i + (document.body.dataset.viewer==='suit'?103:0)
          input.dispatchEvent(new Event('input'))
          await new Promise(requestAnimationFrame)
          return document.querySelector('canvas').toDataURL('image/jpeg',.96)
        }""")
    browser.close()
    server.shutdown()
