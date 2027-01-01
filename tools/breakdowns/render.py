"""Render individual portfolio layers from the actual players. Run from repo root.
python tools/breakdowns/render.py [scene or clip ...] [--proof <private dir>]
Requires Playwright, Chrome, Pillow and FFmpeg. Source edits are in-memory only.
"""
from pathlib import Path
import argparse, base64, io, re, subprocess, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image
from playwright.sync_api import sync_playwright
from takes import takes

root = Path(__file__).resolve().parents[2] / 'studies'
dest = root.parent.parent / 'vfx-breakdown-review' / 'masters'
main = 'ashfall undertow flux redline monolith eclipse bloom orrery'.split()

class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    changes = {}
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(root), **kwargs)

    def log_message(self, *args):
        pass

    def do_GET(self):
        path = self.path.partition('?')[0].lstrip('/')
        if path == 'favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        if path.startswith('Bradd_VFX/'):
            self.path = self.path.removeprefix('/Bradd_VFX')
            self.directory = str(root.parent)
        if path.endswith('take.html'):
            source = (root / path).with_name('index.html').read_text(encoding='utf8')
            imports = re.search('<script type="importmap">.*?</script>', source, re.S)
            data = ('<!doctype html><meta charset="utf-8">' + (imports[0] if imports else '')
                    + '<canvas width="960" height="540"></canvas>').encode()
        elif path in self.changes:
            data = self.changes[path]
        else:
            return super().do_GET()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html' if path.endswith('.html') else 'text/javascript')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

def setup(page, url, key, take):
    name = key.split('-')[0]
    Handler.changes.clear()
    for path, old, new in take.get('changes', []):
        code = (Handler.changes[path].decode() if path in Handler.changes
                else (root / path).read_text(encoding='utf8'))
        if old not in code:
            raise ValueError(f'{path} missing {old}')
        Handler.changes[path] = code.replace(old,new).encode()
    if name == 'pilot':
        page.goto(url + 'field/')
        page.wait_for_function("document.querySelector('#seek').max==='31' && !document.querySelector('#seek').disabled")
        page.evaluate("""async k=>{
          const split=document.querySelector('#split')
          split.value=0
          const seek=document.querySelector('#seek'),ctx=document.createElement('canvas').getContext('2d')
          ctx.canvas.width=960;ctx.canvas.height=540
          const motion=k===5?await window.midpoint():null
          window.takeFrame=(t,p)=>{
            seek.value=Math.floor(t*16)
            seek.dispatchEvent(new Event('input'))
            for(const [i,j] of (motion?[2,2]:[0,k]).entries()){
              document.querySelectorAll('[data-mode]')[j].click()
              if(motion&&i&&Math.floor(t*32)%2)motion(+seek.value,2,0)
              ctx.drawImage(document.querySelector('#detail'),i*480,0,480,480)
              ctx.fillStyle='#141416';ctx.fillRect(i*480,480,480,60)
              ctx.fillStyle='#fff';ctx.font='600 26px sans-serif';ctx.textAlign='center'
              ctx.fillText(motion?['Source timing','With in-betweens'][i]:['Fault','Direct paste','Aligned donor','LaMa fill','Original'][j],240+i*480,519)
            }
            return ctx.canvas.toDataURL('image/jpeg',.97)
          }
        }""",take['variant'])
        return
    gallery = name in main
    page.goto(url + ('' if gallery else 'lab/') + 'take.html')
    driver = ('stage' if gallery else 'lab') + '.js'
    js = Path(__file__).with_name(driver).read_text(encoding='utf8')
    page.evaluate(js.replace('/*PRE*/',take.get('pre','')).replace('/*FRAME*/',take.get('frame','')),
                  dict(take, name=name,index=main.index(name) if gallery else -1,clip=key))

def render(browser, url, key, take, proof):
    print(key, flush=True)
    errors = []
    page = browser.new_page(reduced_motion='reduce')
    page.on('response',lambda r: print(r.url) if r.status>=400 else None)
    page.on('requestfailed',lambda r: errors.append(r.url+' '+str(r.failure)))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda e: errors.append(e.text) if e.type=='error' else None)
    try:
        setup(page,url,key,take)
        start = take.get('start', 0)
        fps = take.get('fps', 24)
        frames = round(take.get('length',4)*fps)
        span = take.get('span', frames/fps)
        poster = round(take.get('poster', .42)*(frames-1))
        def grab(i):
            data = page.evaluate("([t,p])=>takeFrame(t,p)", [start+span*i/frames,i/frames])
            if errors:
                raise RuntimeError(errors)
            return base64.b64decode(data.split(',')[1])
        grab(poster)
        if proof:
            sheet = Image.new('RGB',(960,180))
            for j,i in enumerate([0,poster,frames-1]):
                sheet.paste(Image.open(io.BytesIO(grab(i))).resize((320,180)),(320*j,0))
            sheet.save(proof/(key+'.jpg'),quality=92)
            return
        outfile = dest/(key+'.mp4')
        ff = subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg',
            '-framerate',str(fps),'-i','-','-an','-c:v','libx264','-threads','6',
            '-crf','17','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',str(outfile)],
            stdin=subprocess.PIPE)
        try:
            for i in range(frames):
                raw = grab(i)
                ff.stdin.write(raw)
                if i == poster:
                    Image.open(io.BytesIO(raw)).save(dest/(key+'.webp'),quality=87)
        finally:
            ff.stdin.close()
            if ff.wait():
                raise RuntimeError(key)
    finally:
        page.close()

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('ids',nargs='*')
    parser.add_argument('--proof',type=Path)
    args = parser.parse_args()
    (args.proof or dest).mkdir(exist_ok=True,parents=True)
    ThreadingHTTPServer.request_queue_size = 64
    http = ThreadingHTTPServer(('127.0.0.1',0), Handler)
    threading.Thread(target=http.serve_forever,daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        for key, take in takes.items():
            if not args.ids or key in args.ids or key.split('-')[0] in args.ids:
                render(browser,f'http://127.0.0.1:{http.server_port}/',key,take,args.proof)
        browser.close()
    http.shutdown()
