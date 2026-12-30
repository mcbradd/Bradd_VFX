"""Compare the 361-frame film with a local master or WebGL player. Writes no images."""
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

def interactive(site, width):
    """Measure the normal player at review times, with no capture-mode render flags."""
    import base64
    from playwright.sync_api import sync_playwright

    viewport = dict(width=width, height=812 if width < 600 else 930)
    samples = np.empty((361, 268, 472, 3), np.uint8)
    motion = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport=viewport, reduced_motion='reduce', has_touch=width < 600)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(site.rstrip('/')+'/studies/lab/?study=smoke', wait_until='domcontentloaded')
        page.wait_for_selector('#status:text("orbit")', timeout=80000)
        info = page.evaluate("""() => {
            const el = document.querySelector('#time'), c = document.querySelector('canvas')
            // Remove slider rounding only. Keep the default canvas, lens, gas
            // resolution, lighting, material variants, camera and player paths.
            el.step = 'any'
            window.reviewFrame = i => new Promise(resolve => {
                el.value = i*100/24
                el.dispatchEvent(new Event('input'))
                requestAnimationFrame(() => resolve(c.toDataURL('image/png').split(',')[1]))
            })
            return [c.width, c.height]
        }""")
        print('Player viewport', viewport, 'drawing buffer', info, flush=True)
        for n in range(361):
            buf = base64.b64decode(page.evaluate('i=>reviewFrame(i)', n))
            bgr = cv2.imdecode(np.frombuffer(buf, np.uint8), cv2.IMREAD_COLOR)
            if bgr is None or list(bgr.shape[:2][::-1]) != info:
                raise RuntimeError(f'Player surface changed on frame {n}')
            small = cv2.resize(bgr, (472, 268), interpolation=cv2.INTER_AREA)
            samples[n] = cv2.cvtColor(small, cv2.COLOR_BGR2RGB)
            if 318 <= n <= 333:
                gray = cv2.resize(bgr, (944, 536), interpolation=cv2.INTER_AREA)
                motion.append(cv2.cvtColor(gray, cv2.COLOR_BGR2GRAY))
        browser.close()
        if errors:
            raise RuntimeError(errors)
    return samples, motion, dict(viewport=viewport, buffer=info)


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

# Mark the two lamps, front and crown wheels, both stack edges, low and rear
# wheels on frame 333. These points are specific to the two directed cameras.
FILM_MARKS = [(293,208), (679,169), (402,259), (419,163), (465,88), (505,88), (527,417), (634,227)]
# Reprojected for the instrument-bank rail at the same 944 x 536 gate.
# The two lamps are fixed. Track both flue edges just below the lip.
RENDER_MARKS = [(307,209), (697,142), (398,251), (426,161), (473,98), (524,98), (533,412), (645,220)]


def track_recoil(path, marks):
    video = cv2.VideoCapture(str(path))
    try:
        video.set(cv2.CAP_PROP_POS_FRAMES, 318)
        gray = []
        for _ in range(16):
            ok, frame = video.read()
            if not ok:
                raise RuntimeError(f'Cannot decode the recoil in {path}')
            small = cv2.resize(frame, (944, 536), interpolation=cv2.INTER_AREA)
            gray.append(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY))
    finally:
        video.release()
    return track_marks(gray, marks)


def track_marks(gray, marks):
    pts = np.float32([(x+dx, y+dy) for x, y in marks
                      for dx in (-6, 0, 6) for dy in (-6, 0, 6)])
    seen = np.ones(len(pts), dtype=bool)
    tracks = [pts[:, 0].copy()]
    for i in range(15, 0, -1):
        pts, status, _ = cv2.calcOpticalFlowPyrLK(
            gray[i], gray[i-1], pts, None, winSize=(31, 31), maxLevel=2)
        seen &= status.ravel().astype(bool)
        tracks.append(pts[:, 0].copy())
    if seen.reshape(-1, 9).sum(axis=1).min() < 5:
        raise RuntimeError('Too few stable tracks. Check the frame 333 landmarks.')
    x = np.stack(tracks[::-1])
    x -= x[-1].copy()
    x[:, ~seen] = np.nan
    x = np.nanmedian(x.reshape(16, -1, 9), axis=2)
    q = (np.array(marks)[:, 0]-marks[0][0]) / (marks[1][0]-marks[0][0])
    relative = x - (1-q)*x[:, :1] - q*x[:, 1:2]
    t = np.arange(len(x))
    motion = relative - np.column_stack([np.polyval(np.polyfit(t, y, 1), t) for y in relative.T])
    strokes = [motion[:, 2], motion[:, 3], motion[:, 4:6].mean(axis=1), motion[:, 6], motion[:, 7]]
    return np.ptp(strokes, axis=1)


def compare_recoil(reference, candidate, frames=None):
    a = track_recoil(reference, FILM_MARKS)
    b = track_marks(frames, RENDER_MARKS) if frames is not None else track_recoil(candidate, RENDER_MARKS)
    labels = ['front wheel', 'crown wheel', 'flue', 'low wheel', 'rear wheel']
    return {label: dict(film=float(x), render=float(y), error=float(abs(y-x)*100/x))
            for label, x, y in zip(labels, a, b)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference', type=Path)
    parser.add_argument('candidate', type=Path, nargs='?')
    parser.add_argument('--site', help='measure the interactive WebGL player at this site root')
    parser.add_argument('--width', type=int, default=1360, help='viewport width for --site')
    parser.add_argument('--json', type=Path)
    parser.add_argument('--recoil', action='store_true',
                        help='also track the current frame 333 landmarks in both sequences')
    parser.add_argument('--strict', action='store_true', help='exit 1 on any image miss or wrong flash frame')
    args = parser.parse_args()
    if args.site and args.candidate:
        parser.error('Specify either a rendered movie or --site.')
    reference = decode(args.reference)
    frames = None
    if args.site:
        candidate, frames, info = interactive(args.site, args.width)
        summary = compare(reference, candidate)
        summary['player'] = info
    else:
        args.candidate = args.candidate or Path('studies/lab/smoke.mp4')
        summary = compare(reference, decode(args.candidate))
    if args.recoil:
        summary['rocking'] = compare_recoil(args.reference, args.candidate, frames)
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
    if args.recoil:
        print('Peak-to-peak motion       film  render  error %')
        for name, row in summary['rocking'].items():
            print(f"{name:21} {row['film']:7.3f} {row['render']:7.3f} {row['error']:7.2f}")
        outside = [k for k, row in summary['rocking'].items() if row['error'] >= 5]
        print('Rocking gate', 'FAIL' if outside else 'PASS', outside)
        fail = fail or bool(outside)
    if args.strict and fail:
        raise SystemExit(1)
