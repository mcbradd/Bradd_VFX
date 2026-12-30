"""Bake the bundled Three.js PMREM once for Tide Pools. Run from the Pages root."""
import base64, gzip, http.server, threading
from pathlib import Path
from lab_gzip import lab_gzip
import numpy as np
from playwright.sync_api import sync_playwright

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

with http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet) as server, sync_playwright() as p:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(channel='chrome')
    page=browser.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/studies/lab/assets/')
    data=page.evaluate("""async()=>{
      const T=await import('../../realtime/vendor/three.module.js')
      const {HDRLoader}=await import('../vendor/HDRLoader.js')
      const r=new T.WebGLRenderer(),gl=r.getContext()
      const src=await new HDRLoader().loadAsync('coastal_rocks.hdr')
      const cube=new T.PMREMGenerator(r).fromEquirectangular(src)
      if(cube.width!==256||cube.texture.mipmaps.length!==6)throw Error('Changed PMREM format')
      const chunks=[]
      for(const face of [1,0,2,3,4,5])for(let lod=0;lod<6;lod++){
        const side=256>>lod,buf=new Float32Array(side*side*4)
        r.setRenderTarget(cube,face,lod)
        gl.readPixels(0,0,side,side,gl.RGBA,gl.FLOAT,buf)
        if(gl.getError())throw Error('Could not read PMREM')
        const bytes=new Uint8Array(buf.buffer)
        for(let i=0;i<bytes.length;i+=24576)chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
      }
      return chunks
    }""")
    browser.close()
    server.shutdown()

pixels=np.frombuffer(b''.join(map(base64.b64decode,data)),dtype='<f4').reshape(-1,4)
assert np.isfinite(pixels).all() and pixels[:,:3].max()>1
# Three flips the X axis for imported cubemaps. Swap X faces above and
# reverse each row to match the orientation of an internal render target.
parts=[]
offset=0
for face in range(6):
    for lod in range(6):
        n=256>>lod
        layer=pixels[offset:offset+n*n,:3].reshape(n,n,3)[:,::-1]
        offset+=n*n
        parts.append(layer.reshape(-1,3))
assert offset==len(pixels)
# Store RGB half floats in byte planes with seven fractional bits.
rgb=np.concatenate(parts).astype('<f2').view('<u2')
# Predict red and blue from green, then delta encode across pixels.
v=((rgb+4)>>3).astype('<u2')
v[:,[0,2]]-=v[:,[1]]
v[1:]-=v[:-1]
packed=v.view('u1').T.tobytes()
path=Path('studies/lab/assets/coastal-light.gz')
path.write_bytes(lab_gzip(packed,path,False,lambda data:gzip.compress(data,mtime=0)))
print(path,path.stat().st_size)
