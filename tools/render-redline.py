"""Render the Redline landing still, responsive posters and 24 fps silent fallback."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,base64,sys
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome')
 page=b.new_page()
 page.on("console",lambda m: print(m.text[:900]) if m.type=='error' else None)
 page.goto(sys.argv[1].rstrip('/')+'/studies/site.css')
 page.evaluate(r"""async()=>{
 const html=await (await fetch('./')).text()
 const {createStage}=await import('./'+html.match(/stage\.js\?v=\d+/)[0])
 const canvas=document.createElement('canvas')
 const stage=createStage(canvas)
 if(!await stage.select(3))throw Error('Unavailable')
 window.capture=([w,h,t,pass,movie,video])=>{
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  stage.draw(t,0,0,pass,.65,{shot:movie?t:-1,yaw:0,pitch:0,amount:.65,steering:.5,split:.5})
  const gl=canvas.getContext('webgl2')
  if(gl.isContextLost()||gl.getError())throw Error('Invalid Redline frame at '+t)
  const quality=video ? .97 : w===864 ? .76 : .87
  return canvas.toDataURL(video?'image/jpeg':'image/webp',quality).split(',')[1]
 }
}""")
 def frame(*args):
    return base64.b64decode(page.evaluate("args=>capture(args)",list(args)))
 for w in [450,576,864,1800]:
    suffix='' if w==1800 else '-'+str(w)
    (root/'studies'/('redline-pass0'+suffix+'.webp')).write_bytes(frame(w,round(w*4/9),0,0,False))
 for name,w in [('redline',1881),('redline-sm',360)]:
    (root/'studies'/(name+'.webp')).write_bytes(frame(w,round(w*4/9),0,0,False))
 for k in [1,2]:
    (root/'studies'/f'redline-pass{k}.webp').write_bytes(frame(1800,800,0,k,False))
 # Match the handoff and fallback clock in home.js, including tire history.
 opening=1.5
 (root/'start.webp').write_bytes(frame(1152,576,opening,0,True))
 if '--still' in sys.argv:sys.exit()
 # Encode the same exposure and clock once for desktop and downsample
 # it for the low-bandwidth path. Keep the first keyframe at the front.
 encode=['-an','-c:v','libx264','-crf','22','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart','-g','24']
 process=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','24','-c:v','mjpeg','-i','pipe:0',
    *encode,str(root/'start-hd.mp4'),'-vf','scale=768:384:flags=lanczos',*encode,str(root/'start.mp4')],stdin=subprocess.PIPE)
 for n in range(360):
    process.stdin.write(frame(1152,576,(opening+n/24)%15,0,True,True))
    if n%60==0:print(n,flush=True)
 process.stdin.close()
 assert process.wait()==0
