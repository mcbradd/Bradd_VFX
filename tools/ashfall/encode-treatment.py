"""Encode the alternate cut after capture.py FOLDER --treatment --double."""
import json
import sys
from pathlib import Path
from subprocess import run

frames = Path(sys.argv[1])
dest = Path(__file__).resolve().parents[2] / 'studies' / 'ashfall'
if json.loads((frames / 'capture.json').read_text())['errors']:
    raise SystemExit('Resolve WebGL capture errors before encoding')
for f in range(361):
    if not (frames / f'{f:03}.png').is_file():
        raise SystemExit(f'Missing exposure {f}')

def encode(*args):
    run(['ffmpeg', '-loglevel', 'error', '-y', *args], check=True)

encode('-framerate', '24', '-i', frames / '%03d.png', '-i', dest / 'ashfall.mp4',
       '-map', '0:v', '-map', '1:a', '-frames:v', '361',
       '-vf', 'scale=1920:1056:flags=lanczos:out_color_matrix=bt709,format=yuv420p',
       '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
       '-c:v', 'libx264', '-crf', '16', '-preset', 'medium',
       '-force_key_frames', 'expr:eq(n,191)+eq(n,225)+eq(n,277)',
       '-movflags', '+faststart', '-c:a', 'copy', dest / 'treatment.mp4')
for i, f in enumerate((34, 194, 243, 354), 1):
    encode('-i', frames / f'{f:03}.png', '-vf', 'scale=1200:660:flags=lanczos',
           '-quality', '88', dest / f'dp-{i}.webp')
