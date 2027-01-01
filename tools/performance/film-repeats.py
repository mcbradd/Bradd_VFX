"""Summarize the two films' repeated cold starts without replacing the matrix sample."""
import argparse
import csv
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path)
parser.add_argument('runs', type=Path, nargs=5, help='Playback directories in order, 20, 46, 1, 1 and 1 seconds')
args = parser.parse_args()


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def require(valid, label):
    if not valid:
        raise ValueError(f'Inconsistent playback evidence in {label}')


metadata = [read(folder / 'run.txt') for folder in args.runs]
reference = metadata[0]
require(reference['network'] == 'host' and reference['revision'] != 'unspecified', args.runs[0])
for folder, meta, ms in zip(args.runs, metadata, [20000, 46000, 1000, 1000, 1000]):
    require({**reference, 'windowMs': ms} == meta, folder)

rows = []
for film, buffer in [('still-water', '960x544'), ('last-orders', '912x608')]:
    for profile in ['mobile', 'tablet', 'laptop', 'desktop', 'workstation']:
        case = film + '-' + profile
        timestamps = set()
        for folder, meta, run in zip(args.runs, metadata, ['matrix', 'three-loops', 'A', 'B', 'C']):
            path = folder / (case + '.json')
            r = read(path)
            ms = meta['windowMs']
            require(r['revision'] == meta['revision'] and r['network'] == meta['network']
                    and r['windowMs'] == ms and r['id'] == case and r['device'] == profile
                    and r['name'] == film and r['url'] == meta['base'] + meta['routes'][film]
                    and r['at'] not in timestamps, path)
            timestamps.add(r['at'])
            require(not (r['bad'] or r['errors'] or r.get('lost')) and r['mode'] == 'webgl2'
                    and [size for _, size in r['sizes']] == [buffer], path)
            start = r['first'] + 250
            frames = [t for t in r['frames'] if start <= t < start + ms]
            windows = [sum(start + i <= t < start + i + 1000 for t in frames)
                       for i in range(0, ms, 1000)]
            require(len(frames) > 1 and windows == r['windows'] and sum(windows) == len(frames)
                    and len(frames) * 1000 / ms == r['fps'], path)
            rows.append(dict(film=film, profile=profile, run=run, revision=r['revision'], utc=r['at'],
                             chrome=r['chrome'], renderer=r['renderer'], buffer=buffer,
                             first_ms=round(r['first'], 3), second_ms=round(r['firstMotion'], 3),
                             seconds=ms // 1000, mean_fps=round(r['fps'], 3), min_fps=min(windows),
                             interval_p50_ms=round(r['p50'], 3), interval_p95_ms=round(r['p95'], 3),
                             max_gap_ms=round(r['maxGap'], 3), gaps_over_100ms=r['stalls100'],
                             draws_per_second=' '.join(map(str, windows))))

with args.output.open('w', encoding='utf8', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
print(f'Verified {len(rows)} playback samples at {reference["revision"]}.')
