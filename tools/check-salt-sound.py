"""Check the stereo print, the spatial Foley node, seeking and mute in Chrome."""
from pathlib import Path
import subprocess
import sys
import numpy as np
from playwright.sync_api import sync_playwright

base = Path(__file__).resolve().parents[1] / 'studies/realtime/audio'
master = subprocess.check_output(['ffmpeg','-loglevel','error','-i',sys.argv[1],'-f','f32le','-'])
mix = (base / 'salt-circuit.f32').read_bytes()
assert len(mix)==891840*8 and mix == master[:len(mix)]
stereo = np.zeros((894000,2))
stereo[:891840] = np.frombuffer(mix,'<f4').reshape(-1,2)
bed = np.fromfile(base / 'salt-motion.pcm','<i2') / 32767
assert np.max(abs(stereo)+.32*abs(bed[:,None])) < 1
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(sys.argv[2])
    page.wait_for_function('window.atelierPlayer?.state.ready',timeout=90000)
    result=page.evaluate("""async () => {
      const script=document.querySelector('link[href*="/salt/foley.js"]').href
      const {motionSound}=await import(script)
      const audio=new OfflineAudioContext(2,894000,48000)
      const f=motionSound()
      await f.prepare(audio,name=>new URL('../realtime/'+name,location.href),new AbortController().signal)
      f.start(audio,0,0,1,{yaw:Math.PI/2,pitch:0})
      const buffer=await audio.startRendering()
      const l=buffer.getChannelData(0), r=buffer.getChannelData(1)
      return [[0,4.8],[5.6,8.6],[9.55,16.62],[16.63,18.625]].map(([a,b])=>{
        let peak=0
        for(let i=Math.round(a*48000);i<Math.round(b*48000);i++){
          if(l[i]+r[i]!==0) throw Error('Mid component changed')
          peak=Math.max(peak,Math.abs(l[i]))
        }
        return peak
      })
    }""")
    print('Foley side peaks',result)
    assert min(result[:3])>0 and result[3]==0
    page.evaluate('async()=>{const a=atelierPlayer;if(!a.state.sound)await a.sound();a.seek(221);a.play();a.orbit(1.1,0)}')
    page.wait_for_function('atelierPlayer.state.sound && atelierPlayer.state.frame>=240',timeout=12000)
    page.evaluate('atelierPlayer.reset();atelierPlayer.seek(441)')
    page.wait_for_function('atelierPlayer.state.frame<45',timeout=4500)
    page.evaluate('atelierPlayer.sound()')
    assert page.evaluate('!atelierPlayer.state.sound && atelierPlayer.state.playing')
    page.evaluate('atelierPlayer.pause();atelierPlayer.release()')
    assert not errors, errors
    browser.close()
