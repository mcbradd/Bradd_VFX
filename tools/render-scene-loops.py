"""Build one silent 6 by 3 video sheet for the homepage scene picker."""
import base64, subprocess, threading, tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
    server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/studies/'
    browser=p.chromium.launch(channel='chrome')
    page=browser.new_page(reduced_motion='reduce')
    page.goto(base+'site.css')
    page.evaluate("""async()=>{
      const {createStage}=await import('./stage.js')
      const c=document.createElement('canvas')
      c.width=512;c.height=288
      window.stage=createStage(c)
      window.frame=t=>{
        stage.draw(t,0,0,0,.65,{quality:true,tap:null,shot:-1,yaw:0,pitch:0,amount:.65,steering:.5,split:.5})
        return c.toDataURL('image/jpeg',.96)
      }
    }""")
    def capture(name,expr,count):
        print(name,flush=True)
        for i in range(count):
            data=page.evaluate(expr,i)
            (Path(folder)/f'{name}{i:02}.jpg').write_bytes(base64.b64decode(data.split(',')[1]))
    shots=['ashfall','undertow','flux',None,'monolith','eclipse','bloom']
    for i,name in enumerate(shots):
        if name:
            assert page.evaluate('i=>stage.select(i)',i)
            capture(name,'i=>frame(2+i/16)',64)
    page.goto(base+'field/')
    page.wait_for_function("document.querySelector('#rate').textContent==='16 FPS'")
    capture('pilot',"""i=>{
      const el=document.querySelector('#seek')
      el.value=i;el.dispatchEvent(new Event('input'))
      return document.querySelector('#scene').toDataURL('image/jpeg',.96)
    }""",32)
    browser.close()
    server.shutdown()
    inputs=['start.mp4','studies/lab/water-small.mp4',*filter(None,shots),'studies/orrery.mp4','pilot']
    inputs+=['studies/lab/'+s+'.mp4' for s in 'smoke fire engine silk walker meadow clock arc'.split()]
    cmd=['ffmpeg','-y','-loglevel','error']
    filters=[]
    for i,item in enumerate(inputs):
        if item.endswith('.mp4'):
            cmd+=['-ss','3' if 'smoke' in item else '0','-i',item]
        else:
            cmd+=['-stream_loop','1' if item=='pilot' else '0','-framerate','16','-i',str(Path(folder)/(item+'%02d.jpg'))]
        filters.append(f'[{i}:v]fps=16,scale=256:144:force_original_aspect_ratio=increase,crop=256:144,setsar=1,format=yuv420p[v{i}]')
    filters.append(''.join(f'[v{i}]' for i in range(18))+'xstack=inputs=18:grid=6x3:shortest=1')
    subprocess.run(cmd+['-filter_complex',';'.join(filters),'-frames:v','64','-an','-c:v','libx264','-preset','slow','-crf','23','-movflags','+faststart','scene-loops.mp4'],check=True)
