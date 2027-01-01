"""Capture the actual WebGL study. Pass a private output directory and review before publishing."""
import argparse
import base64
import io
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1] / 'studies'


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(root), **kwargs)

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != '/take':
            return super().do_GET()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.end_headers()
        self.wfile.write(b'<canvas></canvas>')


def capture(page, dest, film):
    print(page.evaluate("""async ()=>{
      const {createStage}=await import('./stage.js')
      const c=document.querySelector('canvas'), stage=createStage(c)
      const gl=c.getContext('webgl2')
      await stage.select(7)
      window.render=(w,h,t,pass,shot,inspect=false)=>{
        if(c.width!==w||c.height!==h){c.width=w;c.height=h}
        stage.draw(t,0,0,pass,.65,{shot:shot?t:-1,master:true,inspect,steering:.5,amount:.65})
        if(gl.getError())throw Error('WebGL capture failed')
      }
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    }"""), flush=True)

    def grab(*args):
        data = page.evaluate("a=>{render(...a);return document.querySelector('canvas').toDataURL()}", args)
        return base64.b64decode(data.split(',')[1])

    for mode in [0, 1, 2]:
        still = Image.open(io.BytesIO(grab(1800, 800, 0, mode, False))).convert('RGB')
        still.save(dest / f'orrery-pass{mode}.webp', quality=90)
        if not mode:
            for w in [450, 576]:
                still.resize((w, w*4//9), Image.Resampling.LANCZOS).save(
                    dest / f'orrery-pass0-{w}.webp', quality=84)
    # Centre the small tile and use the directed angle so it matches its loop.
    opening = grab(1920, 1080, 0, 0, True)
    assert opening == grab(1920, 1080, 15, 0, True), 'Loop did not close'
    tile = Image.open(io.BytesIO(opening)).convert('RGB')
    for width in (576, 864, 1280):
        suffix = f'-{width}' if width < 1280 else ''
        tile.resize((width, width*9//16), Image.Resampling.LANCZOS).save(
            dest / f'orrery-opening{suffix}.webp', quality=82)
    tile.resize((360, 202), Image.Resampling.LANCZOS).save(dest/'orrery-sm.webp', quality=86)
    if not film:
        return

    with subprocess.Popen([
        'ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'png',
        '-framerate', '24', '-i', '-', '-vf', 'scale=out_color_matrix=bt709',
        '-pix_fmt', 'yuv420p', '-an', '-c:v', 'libx264', '-crf', '14',
        '-preset', 'medium', '-g', '48', '-threads', '8', '-movflags', '+faststart',
        '-color_primaries', 'bt709', '-colorspace', 'bt709', '-color_trc', 'bt709',
        str(dest/'source.mp4')
    ], stdin=subprocess.PIPE) as ff:
        for i in range(360):
            ff.stdin.write(opening if not i else grab(1920, 1080, i / 24, 0, True))
            if i % 48 == 0:
                print(i, flush=True)
        ff.stdin.close()
        if ff.wait():
            raise RuntimeError('Film encoding failed')
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-i', str(dest/'source.mp4'), '-c:v', 'libx264',
        '-crf', '18', '-maxrate', '15M', '-bufsize', '12M', '-threads', '7',
        '-pix_fmt', 'yuv420p', '-preset', 'slow', '-g', '48', '-movflags', '+faststart',
        '-an', str(dest/'orrery.mp4')
    ], check=True)
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-i', str(dest/'source.mp4'),
        '-vf', 'scale=384:216:flags=lanczos', '-an', '-c:v', 'libx264',
        '-preset', 'slow', '-crf', '23', '-maxrate', '400k', '-bufsize', '420k',
        '-movflags', '+faststart', str(dest/'orrery-loop.mp4')
    ], check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dest', type=Path)
    parser.add_argument('--film', action='store_true')
    args = parser.parse_args()
    args.dest.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(channel='chrome')
        try:
            page = browser.new_page()
            page.goto(f'http://127.0.0.1:{server.server_port}/take')
            capture(page, args.dest, args.film)
        finally:
            browser.close()
            server.shutdown()
