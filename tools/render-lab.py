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
  water=shot=="water"
  boiler=shot=='smoke'
  fps=24 if boiler else 25 if water else 20
  t.evaluate("""fps=>{
   const c=document.querySelector('canvas'),el=document.querySelector('#time')
   window.snap=(n)=>new Promise(done=>{
    el.value=fps===24?(n?Math.round((n-1)*100/24):650):(240+(fps===25?Math.max(0,n-1):n)*100/fps)%1800;el.dispatchEvent(new Event('input'))
    requestAnimationFrame(()=>done(c.toDataURL(n>0?'image/jpeg':'image/webp',n?.95:.88).split(',')[1]))
   })
  }""",fps)
  cover=base64.b64decode(t.evaluate('snap(0)'))
  (folder/(shot+'-stage.webp')).write_bytes(cover)
  if water or boiler:
   subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(folder/(shot+'-stage.webp')),'-vf','scale=288:-2',str(folder/(shot+'.webp'))],check=True)
  proc=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate',str(fps),'-c:v','mjpeg','-i','pipe:0','-vf','scale=912:-2' if boiler else 'scale=800:-2' if water else 'scale=672:-2','-c:v','libx264','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',str(folder/(shot+'.mp4'))],stdin=subprocess.PIPE)
  for n in range(1,362 if boiler else 451 if water else 81):proc.stdin.write(base64.b64decode(t.evaluate('n=>snap(n)',n)))
  proc.stdin.close()
  assert proc.wait()==0
  if water:
   subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(folder/'water.mp4'),'-vf','scale=512:-2','-crf','25','-movflags','+faststart',str(folder/'water-small.mp4')],check=True)
  print(shot,len(cover),flush=True)
