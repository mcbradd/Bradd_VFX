"""Render the actual Pilot shot under a calibrated inspection camera.

Provide the film page URL and a review directory. With --video, FFmpeg
encodes one seamless 10-second turn around the frame 100 pose.
"""
import argparse
import base64
import math
from pathlib import Path
import subprocess

import cv2
import numpy as np
from playwright.sync_api import sync_playwright


START = """async () => {
  const T=await import('three')
  const entry=document.querySelector('link[rel=modulepreload][href*="/salt/pilot.js?"]').href
  const {createShot}=await import(entry)
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(1920,1080,false)
  const assetURL=path=>new URL('../realtime/'+path,location.href).href
  const shot=await createShot({THREE:T,renderer,assetURL,signal:new AbortController().signal})
  shot.update({frame:100,time:100/24,intensity:1,light:0,pass:'final'})
  shot.scene.updateMatrixWorld(true)
  const mount=shot.scene.getObjectByName('Pilot and flight equipment')
  const camera=shot.camera.clone()
  camera.up.set(0,1,0).transformDirection(mount.matrixWorld)
  const centre=new T.Vector3(0,-.035,0).applyMatrix4(mount.matrixWorld)
  const dir=new T.Vector3()
  window.turn=([yaw,pitch])=>{
    dir.setFromSphericalCoords(1,Math.PI/2-pitch,yaw).transformDirection(mount.matrixWorld)
    camera.position.copy(dir).multiplyScalar(1.12).add(centre)
    camera.lookAt(centre)
    renderer.render(shot.scene,camera)
    if(renderer.getContext().getError())throw Error('Render failed')
    return renderer.domElement.toDataURL('image/png')
  }
  window.disposeOrbit=()=>{shot.dispose();renderer.dispose()}
}"""


def inspect(page, out, video):
    def view(yaw, pitch):
        uri = page.evaluate('angles=>turn(angles)', [yaw, pitch])
        raw = np.frombuffer(base64.b64decode(uri.split(',')[1]), np.uint8)
        frame = cv2.imdecode(raw, cv2.IMREAD_COLOR)
        if frame.shape != (1080, 1920, 3) or frame.std() < 5:
            raise ValueError(f'Invalid frame at {yaw}, {pitch}')
        return frame

    rows = []
    for pitch in (0, 35, -35):
        for angle in range(0, 360, 15):
            frame = view(math.radians(angle), math.radians(pitch))
            if angle % 45 == 0 and pitch == 0:
                cv2.imwrite(str(out / f'pilot-{angle:03d}.png'), frame)
            small = cv2.resize(frame[:, 420:1500], (300, 300), interpolation=cv2.INTER_AREA)
            rows.append(small)
    grid = np.vstack([np.hstack(rows[i:i+8]) for i in range(0, 72, 8)])
    cv2.imwrite(str(out / 'angles.jpg'), grid, [cv2.IMWRITE_JPEG_QUALITY, 94])
    print('72 views', out / 'angles.jpg', flush=True)
    if not video:
        return

    movie = out / 'pilot-orbit.mp4'
    command = ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24',
               '-s', '1920x1080', '-r', '30', '-i', '-', '-an', '-c:v', 'libx264',
               '-vf', 'scale=out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709',
               '-color_primaries', 'bt709', '-color_trc', 'bt709', '-crf', '15',
               '-movflags', '+faststart', str(movie)]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for i in range(300):
            yaw = 2*math.pi*i/300
            pitch = .155*(1-math.cos(yaw))-.105*math.sin(2*yaw)
            encoder.stdin.write(view(yaw, pitch).tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError('FFmpeg failed')
    print('300 frames', movie)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('--video', action='store_true')
    args = parser.parse_args()
    args.output.mkdir(exist_ok=True, parents=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11'])
        page = browser.new_page(reduced_motion='reduce')
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(args.url, timeout=90000)
        page.wait_for_function('window.atelierPlayer?.state.ready', timeout=90000)
        page.evaluate('atelierPlayer.release()')
        page.evaluate(START)
        try:
            inspect(page, args.output, args.video)
        finally:
            page.evaluate('disposeOrbit()')
            browser.close()
    if errors:
        raise RuntimeError(errors[:10])


if __name__ == '__main__':
    main()
