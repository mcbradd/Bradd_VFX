"""Capture a preview from each study in the gallery."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,base64,subprocess,os
folder=Path(__file__).resolve().parents[1]/'studies/lab'
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 t=b.new_page(viewport={'width':1250,'height':900},reduced_motion='reduce')
 for shot in sys.argv[2:] or 'water fire smoke walker silk arc engine meadow clock'.split():
  boiler=shot=='smoke'
  video=folder/(shot+'.mp4')
  if boiler:
   from pressure_audio import analyse
   source=Path(os.environ.get('BOILER_SOURCE',video))
   analyse(source,folder/'assets/boiler-drive.json')
  t.set_viewport_size(dict(width=1888,height=1450) if boiler else dict(width=2087,height=1200) if shot=='walker' else dict(width=1250,height=900))
  t.goto(sys.argv[1].rstrip('/')+'/studies/lab/?study='+shot+('&capture' if boiler else ''))
  t.wait_for_selector('#status:text("orbit")')
  water=shot=="water"
  if boiler:
   assert t.locator('canvas').evaluate('c=>[c.width,c.height]') == [1888,1072]
  fps=24 if boiler else 25 if water else 20
  t.evaluate("""fps=>{
   const c=document.querySelector('canvas'),el=document.querySelector('#time')
   window.snap=(n)=>new Promise(done=>{
    el.value=fps===24?(n?(n-1)*100/24:650):(240+(fps===25?Math.max(0,n-1):n)*100/fps)%1800;el.dispatchEvent(new Event('input'))
    requestAnimationFrame(()=>done(c.toDataURL(n>0?'image/jpeg':'image/webp',n?(fps===24 ? .995 : .95):(fps===24 ? .91 : .88)).split(',')[1]))
   })
  }""",fps)
  cover=base64.b64decode(t.evaluate('snap(0)'))
  (folder/(shot+'-stage.webp')).write_bytes(cover)
  # Keep the picker thumbnail in sync with each captured study.
  subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(folder/(shot+'-stage.webp')),'-vf','scale=288:-2',str(folder/(shot+'.webp'))],check=True)
  video_filter='scale=800:-2' if water else 'scale=960:-2' if shot=='walker' else 'scale=672:-2'
  encoding=['-crf','23']
  if boiler:
   # Decode the browser JPEG at full range before converting RGB to limited BT.709.
   video_filter=('scale=1888:1072:in_range=pc,format=rgb24,'
                 'scale=1888:1072:out_color_matrix=bt709:out_range=tv,setsar=1')
   encoding=['-crf','18','-preset','slower','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709']
   # Keep BT.709 signalling in the stream when the source JPEG carries an ICC profile.
   encoding+=['-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1']
  # Copy only original AAC, leaving out source pictures, covers and metadata.
  sound=['-i',str(source),'-map','0:v:0','-map','1:a:0','-map_metadata','-1','-c:a','copy','-movie_timescale','96000'] if boiler else []
  output=video.with_suffix('.new.mp4') if boiler else video
  command=['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate',str(fps),
           '-c:v','mjpeg','-i','pipe:0',*sound,'-vf',video_filter,'-c:v','libx264',*encoding,
           '-pix_fmt','yuv420p','-movflags','+faststart',str(output)]
  with subprocess.Popen(command,stdin=subprocess.PIPE) as proc:
   for n in range(1,362 if boiler else 451 if water else 81):
    proc.stdin.write(base64.b64decode(t.evaluate('n=>snap(n)',n)))
  if proc.returncode:raise subprocess.CalledProcessError(proc.returncode,command)
  if boiler:output.replace(video)
  if water:
   subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(folder/'water.mp4'),'-vf','scale=512:-2','-crf','25','-movflags','+faststart',str(folder/'water-small.mp4')],check=True)
  print(shot,len(cover),flush=True)
