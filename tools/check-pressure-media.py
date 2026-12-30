"""Check the Pressure master locally or against a downloaded release candidate."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

import numpy as np
from pressure_audio import analyse

lab = Path(__file__).resolve().parents[1] / 'studies/lab'
source = Path(sys.argv[1]) if len(sys.argv)>1 else lab / 'smoke.mp4'
streams = json.loads(subprocess.check_output([
    'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(source)]))['streams']
video, audio = streams
assert (video['codec_name'], video['width'], video['height']) == ('h264', 1888, 1072)
assert (video['avg_frame_rate'], video['nb_frames']) == ('24/1', '361')
assert all(video[tag]=='bt709' for tag in ['color_space','color_primaries','color_transfer'])
assert (audio['codec_name'], audio['sample_rate'], audio['channels']) == ('aac','32000',2)
for stream in streams:
    assert float(stream['start_time']) == 0
    assert abs(float(stream['duration']) - 361/24) < 1/32000


def extract(*args):
    return subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(source), *args, '-'])


# Compare compressed packet payloads directly. The curves also test decoding,
# priming and the sample origin without requiring the private source movie.
digest = hashlib.sha256(extract('-map','0:a:0','-c','copy','-f','data')).hexdigest()
assert digest == '5277b047302580d2ea84500b08c99165521035067d8455d6f98e733dcaa3ad81', digest
with TemporaryDirectory() as temp:
    path = Path(temp) / 'drive.json'
    analyse(source, path)
    assert json.loads(path.read_text()) == json.loads((lab / 'assets/boiler-drive.json').read_text())

raw = extract('-map','0:v:0','-vf','scale=160:90,format=gray','-f','rawvideo')
levels = np.frombuffer(raw,'u1').reshape(361,90,160).mean(axis=(1,2))
onset = int(np.argmax(levels > 68))
peak = int(levels.argmax())
assert onset == 334 and 339 <= peak <= 341, (onset, peak)
assert levels[peak] > 2.7*levels[333] and levels[360] < levels[peak]*.9
print('361 frames, 32 kHz stereo AAC and both cue tracks match. Flash onset', onset, 'peak', peak)
