"""Extract Pressure's two modulation curves from its original stereo mix."""
import json
import subprocess
from pathlib import Path

import numpy as np


def analyse(source, dest):
    # FFmpeg trims priming. Center a 64 ms Hann window on each frame, with
    # zeros outside the shot so the explosion cannot bleed into the opening.
    samples = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(source), '-map', '0:a:0',
        '-ac', '1', '-ar', '32000', '-f', 'f32le', '-'])
    mono = np.frombuffer(samples, '<f4')
    assert len(mono) >= round(361 * 32000 / 24)
    padded = np.pad(mono[:round(361 * 32000 / 24)], 1024)
    frames = np.rint(np.arange(361) * 32000 / 24).astype(int)
    spec = abs(np.fft.rfft(padded[frames[:, None] + np.arange(2048)] * np.hanning(2048))) ** 2
    freq = np.fft.rfftfreq(2048, 1/32000)

    def energy(lo, hi):
        power = spec[:, (freq >= lo) & (freq < hi)].sum(axis=1)
        db = 10*np.log10(np.maximum(power, 1e-10))
        a, b = np.percentile(db, [12, 97])
        assert b - a > 6
        return np.rint(255*np.clip((db-a)/(b-a), 0, 1)).astype(int).tolist()

    result = dict(thump=energy(40, 240), hiss=energy(3200, 12000))
    Path(dest).write_text(json.dumps(result, separators=(',', ':'))+'\n', encoding='ascii')


if __name__ == '__main__':
    import sys
    analyse(sys.argv[1], Path(__file__).resolve().parents[1]/'studies/lab/assets/boiler-drive.json')
