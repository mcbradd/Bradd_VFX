"""Capture a short silent preview from each study in the gallery."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,base64,subprocess
folder=Path(__file__).resolve().parents[1]/'studies/lab'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 t=b.new_page(viewport={'width':1250,'height':900},reduced_motion='reduce')
 for shot in sys.argv[2:] or 'water fire smoke walker silk arc engine meadow clock'.split():
  t.goto(sys.argv[1].rstrip('/')+'/studies/lab/?study='+shot)
  if t.locator('#launch').count():t.locator('#launch').click()
  t.wait_for_selector('#status:text("orbit")')
  t.evaluate("""()=>{
   const c=document.querySelector('canvas'),el=document.querySelector('#time')
   window.snap=(n)=>new Promise(done=>{
    el.value=240+n*5;el.dispatchEvent(new Event('input'))
    requestAnimationFrame(()=>done(c.toDataURL(n?'image/jpeg':'image/webp',n?.95:.88).split(',')[1]))
   })
  }""")
  cover=base64.b64decode(t.evaluate('snap(0)'))
  (folder/(shot+'-stage.webp')).write_bytes(cover)
  proc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','20','-c:v','mjpeg','-i','pipe:0','-vf','scale=672:-2','-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(folder/(shot+'.mp4'))],stdin=subprocess.PIPE)
  for n in range(1,81):proc.stdin.write(base64.b64decode(t.evaluate('n=>snap(n)',n)))
  proc.stdin.close()
  assert proc.wait()==0
  print(shot,len(cover),flush=True)
