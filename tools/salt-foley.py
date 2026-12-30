"""Extract the mono movement component of the existing Salt Circuit Foley stems."""
from pathlib import Path
import subprocess
import numpy as np

root = Path(__file__).resolve().parents[1]
media = root / 'atelier/salt-circuit/media'
# The original mix uses a 5 ms lookahead limiter (239 samples of latency).
# Keep that delay so side-channel cues align with the decoded stereo master.
out = np.zeros(447 * 2000, dtype=np.float32)
for name, start, length, gain in [('wind', 0, 4.8, .22), ('servo', 5.6, 3, .42),
                                  ('ignition', 9.55, 7.06, .52)]:
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(media / (name + '.mp3')),
                                    '-ar', '48000', '-ac', '2', '-f', 'f32le', '-'])
    mid = np.frombuffer(data, '<f4').reshape(-1, 2)[:round(length*48000)].mean(axis=1)
    if name == 'wind':
        mid *= np.clip((4.8 - np.arange(len(mid))/48000)/1.8, 0, 1)
    offset = round(start * 48000) + 239
    out[offset:offset + len(mid)] += gain * mid
assert np.isfinite(out).all() and .25 < abs(out).max() < 1
np.rint(out * 32767).astype('<i2').tofile(root / 'studies/realtime/audio/salt-motion.pcm')
