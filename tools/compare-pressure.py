"""Compare two 361-frame masters. Reads local movies only and writes no images."""
import argparse
import json
import subprocess
from pathlib import Path

import cv2
import numpy as np

# Frame indices inclusive, normalized picture bounds. Use the same view for both.
REGIONS = {
    'whole take': (0, 360, 0, 0, 1, 1),
    'first gauge': (0, 34, .065, .105, .405, .719),
    'receding gauges': (0, 38, .46, .185, .835, .695),
    'focus pull': (36, 78, .12, .16, .667, .77),
    'relief stream': (76, 175, .245, .04, .73, .408),
    'furnace surges': (95, 220, .21, .555, .814, .946),
    'drum and fittings': (137, 187, .50, .11, .993, .956),
    'chimney plume': (222, 333, .423, 0, .633, .268),
    'ceiling bank': (232, 333, .153, 0, .886, .254),
    'rising exhaust': (235, 332, .222, .245, .474, .86),
    'jacket and seam': (255, 333, .493, .397, .791, .844),
    'lit rear wall': (268, 333, .76, .268, .932, .903),
    'base and floor': (295, 333, .14, .841, .928, 1),
    'flash and lobes': (334, 342, .117, .097, .948, .971),
    'airborne debris': (340, 350, .272, .189, .782, .851),
    'cooling rolls': (345, 360, 0, 0, 1, 1),
}

def decode(path):
    args = ['ffmpeg', '-v', 'error', '-i', str(path), '-map', '0:v:0', '-vf',
            'scale=472:268:in_color_matrix=bt709:flags=area', '-fps_mode', 'passthrough',
            '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']
    return np.frombuffer(subprocess.check_output(args), np.uint8).reshape(361, 268, 472, 3)

def features(frames):
    # Rec.709 luma, in RGB code space. Preserve small features at this scale.
    y = np.array([cv2.transform(f, np.array([[.2126, .7152, .0722]])) for f in frames])
    edge = np.array([cv2.magnitude(cv2.Sobel(f, cv2.CV_32F, 1, 0, scale=.25),
                                   cv2.Sobel(f, cv2.CV_32F, 0, 1, scale=.25)).mean() for f in y])
    change = [cv2.absdiff(a, b).mean() for a, b in zip(y, y[1:])]
    return dict(color=frames.mean(axis=(1, 2)), contrast=y.std(axis=(1, 2)),
                edge=edge, temporal=np.array(change))

def compare(ref, test):
    results = {}
    for name, (start, end, left, top, right, bottom) in REGIONS.items():
        crop = np.s_[start:end+1, round(top*268):round(bottom*268), round(left*472):round(right*472)]
        a, b = ref[crop], test[crop]
        diffs = np.array([cv2.absdiff(x, y).mean() for x, y in zip(a, b)]) / 2.55
        fa, fb = features(a), features(b)
        stats = {k: float(np.sqrt(np.mean(np.square(fa[k]-fb[k])))/2.55) for k in fa}
        results[name] = dict(pixel=float(diffs.mean()), worst=float(diffs.max()),
                             frame=int(start+diffs.argmax()), **stats)
    def flash(frames):
        lum = np.array([cv2.transform(f, np.array([[.2126, .7152, .0722]])) for f in frames])
        levels = lum.mean(axis=(1, 2))
        onset = np.flatnonzero(levels > 68)
        return dict(onset=int(onset[0]) if len(onset) else None, peak=int(levels.argmax()),
                    bright=(lum[334:] > 192).mean(axis=(1, 2))*100)
    a, b = flash(ref), flash(test)
    return dict(regions=results, reference=[a['onset'], a['peak']], candidate=[b['onset'], b['peak']],
                bright_area_rms=float(np.sqrt(np.mean((a['bright']-b['bright'])**2))),
                bright_area_worst=float(np.max(np.abs(a['bright']-b['bright']))))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference', type=Path)
    parser.add_argument('candidate', type=Path, nargs='?', default=Path('studies/lab/smoke.mp4'))
    parser.add_argument('--json', type=Path)
    parser.add_argument('--strict', action='store_true', help='exit 1 on any image miss or wrong flash frame')
    args = parser.parse_args()
    summary = compare(decode(args.reference), decode(args.candidate))
    if args.json:
        args.json.write_text(json.dumps(summary, indent=2)+'\n', encoding='utf8')
    print('Region                 pixel   worst frame   color  contrast    edge  temporal')
    misses = []
    for name, row in summary['regions'].items():
        print(f"{name:21} {row['pixel']:6.2f} {row['worst']:7.2f} {row['frame']:4} "
              f"{row['color']:7.2f} {row['contrast']:9.2f} {row['edge']:7.2f} {row['temporal']:9.2f}")
        if any(v >= 5 for k, v in row.items() if k != 'frame'):
            misses.append(name)
    print('Flash onset and peak', summary['reference'], 'vs', summary['candidate'])
    print('Bright area RMS / worst (percentage points)',
          round(summary['bright_area_rms'], 2), round(summary['bright_area_worst'], 2))
    fail = (len(misses) > 0 or summary['bright_area_worst'] >= 5 or
            summary['candidate'] != summary['reference'])
    print('Image gate', 'FAIL' if fail else 'PASS', f'({len(misses)}/{len(REGIONS)} regions outside tolerance)')
    if args.strict and fail:
        raise SystemExit(1)
