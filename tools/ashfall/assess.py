"""Measure an Ashfall proof offline. Exit 1 for unmet shot targets, 2 for invalid input."""
import argparse
import json
from pathlib import Path

import cv2 as cv

from compare import compare
from landmarks import evaluate
from validation import ROOT, build


def assess(metrics, events, profile):
    if (metrics['frame_count'], list(metrics['size']), metrics['fps']) != (361, [1280, 704], 24):
        raise ValueError('Expected a full, native Ashfall comparison')
    failures = list(events['failures'])
    regions = {}
    for name, row in metrics['regions'].items():
        numbers = {key: row['mean'][key] for key in
                   ('rgb_mae', 'luma_mae', 'ssim_loss', 'temporal_mae', 'edges_mae', 'heat_mae')}
        regions[name] = numbers
        failures.extend(name + '.' + k for k, v in numbers.items() if not 0 <= v < 8)
    if profile['errors'] or profile['over41ms'] or profile['synchronous_ms']['max'] > 1000/24:
        failures.append('workstation_draw')
    return dict(status='REVIEW' if failures else 'MEASURED TARGETS PASSED', failures=failures,
                event_checks=events, regions=regions, profile=profile,
                unverified=['physical phone, tablet and laptop', 'full silhouette and likeness',
                            'audio and perceptual equivalence', 'off-camera surfaces'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ('frames', 'depth', 'captures', 'private_output'):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    out = args.private_output.resolve()
    if out.is_relative_to(args.depth.resolve()) or out.is_relative_to(ROOT):
        parser.error('Choose a private output separate from the inputs')
    cav = args.captures / 'capture.json'
    if not cav.exists() or 'synchronous_ms' not in json.loads(cav.read_text()):
        parser.error('Run capture.py with --profile')
    build(args.frames, args.captures, out)
    cv.setNumThreads(2)
    metrics = compare(args.captures, args.frames, args.depth)
    events = evaluate(args.frames, args.captures)
    report = assess(metrics, events, json.loads(cav.read_text()))
    for name, data in [('metrics', metrics), ('assessment', report)]:
        path = out/(name+'.json')
        tmp = path.with_suffix('.tmp')
        tmp.write_text(json.dumps(data, indent=2, allow_nan=False), encoding='utf8')
        tmp.replace(path)
    print(report['status'], len(report['failures']), 'failed checks')
    return int(bool(report['failures']))


if __name__ == '__main__':
    raise SystemExit(main())
