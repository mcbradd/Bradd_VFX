"""Split Pressure's original streams without re-encoding either track."""
from hashlib import sha256
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

root = Path(__file__).resolve().parents[1]
master = root / 'studies/lab/smoke.mp4'


def digest(source, stream, *options):
    return subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', source, '-map', '0:' + stream,
        *options, '-f', 'hash', '-hash', 'sha256', '-'
    ])


def split(data):
    cuts, offset, first = [0], 0, True
    while offset < len(data):
        size = int.from_bytes(data[offset:offset + 4], 'big')
        if size < 8 or offset + size > len(data):
            raise ValueError('Invalid MP4 box')
        if data[offset + 4:offset + 8] == b'moof':
            if not first:
                cuts.append(offset)
            first = False
        offset += size
    cuts.append(offset)
    return [data[a:b] for a, b in zip(cuts, cuts[1:])]


with TemporaryDirectory() as temp:
    video, audio = Path(temp) / 'video.mp4', Path(temp) / 'audio.mp4'
    for target, track, extra in [(video, '-an', ['-frag_duration', '500000']), (audio, '-vn', [])]:
        subprocess.run([
            'ffmpeg', '-v', 'error', '-i', master, track, '-c', 'copy',
            '-movflags', '+empty_moov+frag_keyframe+default_base_moof', *extra, target
        ], check=True)
    # The fragmented AAC timeline starts with one 1024-sample priming packet.
    if digest(master, 'a') != digest(audio, 'a', '-af', 'atrim=start_sample=1024'):
        raise ValueError('Decoded PCM changed')
    for source, stream in [(video, 'v'), (audio, 'a')]:
        if digest(master, stream, '-c', 'copy') != digest(source, stream, '-c', 'copy'):
            raise ValueError('Compressed packets changed')
    if digest(master, 'v') != digest(video, 'v'):
        raise ValueError('Decoded frames changed')
    movie, sound = video.read_bytes(), audio.read_bytes()
    parts = split(movie)
    if b''.join(parts) != movie:
        raise ValueError('Incomplete movie')
    folder = root / 'assets' / ('pressure-' + sha256(movie + sound).hexdigest()[:8])
    folder.mkdir(exist_ok=True)
    (folder / 'audio.m4s').write_bytes(sound)
    for i, part in enumerate(parts):
        (folder / f'{i}.m4s').write_bytes(part)
    print(folder.name, len(parts), 'video fragments', len(sound), 'audio bytes')
