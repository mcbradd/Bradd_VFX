"""Check the four Atelier short-film exports. Use --live to compare Still Water."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from urllib.request import urlopen


ATELIER = Path(__file__).resolve().parents[1] / 'atelier'
FILMS = ('contour', 'forest-delivery', 'last-orders', 'still-water')
PUBLIC_FILM = 'https://mcbradd.github.io/Bradd_VFX/atelier/still-water/film.mp4'


def check_film(path, size):
    result = subprocess.run([
        'ffprobe', '-v', 'error', '-count_frames', '-show_streams',
        '-of', 'json', str(path),
    ], capture_output=True, text=True)
    if result.returncode or result.stderr:
        raise SystemExit(f'{path}: ffprobe failed: {result.stderr.strip()}')
    streams = json.loads(result.stdout)['streams']

    def require(field, actual, expected):
        if actual != expected:
            raise SystemExit(f'{path}: {field} expected {expected}, got {actual}')

    def stream(kind):
        matches = [s for s in streams if s['codec_type'] == kind]
        require(f'{kind} stream count', len(matches), 1)
        return matches[0]

    video = stream('video')
    audio = stream('audio')
    require('video codec', video.get('codec_name'), 'h264')
    require('dimensions', [video.get('width'), video.get('height')], size)
    require('average frame rate', video.get('avg_frame_rate'), '16/1')
    require('decoded frames', video.get('nb_read_frames'), '240')
    require('video duration', float(video.get('duration', -1)), 15)
    require('audio codec', audio.get('codec_name'), 'aac')
    duration = float(audio.get('duration', -1))
    if abs(duration - 15) > 1 / 16:
        raise SystemExit(f'{path}: audio duration expected 15 s ± 1 frame, got {duration} s')
    print(f'{path.parent.name}: {size[0]}x{size[1]}, 240 decoded frames, AAC {duration:g} s')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', help='check Still Water on GitHub Pages')
    args = parser.parse_args()
    sizes = {}
    for name in FILMS:
        folder = ATELIER / name
        sizes[name] = json.loads((folder / 'study.json').read_text(encoding='utf8'))['size']
        check_film(folder / 'film.mp4', sizes[name])
    if args.live:
        local = (ATELIER / 'still-water/film.mp4').read_bytes()
        with urlopen(PUBLIC_FILM, timeout=30) as response:
            public = response.read()
        with TemporaryDirectory() as temp:
            sample = Path(temp) / 'public-still-water' / 'film.mp4'
            sample.parent.mkdir()
            sample.write_bytes(public)
            check_film(sample, sizes['still-water'])
        local_hash = hashlib.sha256(local).hexdigest()
        public_hash = hashlib.sha256(public).hexdigest()
        if public_hash != local_hash:
            raise SystemExit(f'{PUBLIC_FILM}: SHA-256 expected {local_hash}, got {public_hash}')
        print(f'Still Water matches GitHub Pages. SHA-256 {public_hash}')


if __name__ == '__main__':
    main()
