"""Independent image-space checks for the supplied Ashfall take.

Usage: python tools/ashfall/landmarks.py PATH_TO_FRAMES PATH_TO_CAPTURES
Both folders contain 000.png through 360.png. Needs NumPy and OpenCV.
No renderer, tracking tables, depth maps or reference-specific asset imports.
Fixed windows and color thresholds were chosen by inspecting this take.
They are proxies, not a blind test, a 3D reconstruction test or a playback test.
"""
import argparse
import json
from pathlib import Path

import cv2 as cv
import numpy as np

COUNT = 361
LIMIT = 8.0


def image(folder, f):
    path = folder / f"{f:03d}.png"
    im = cv.imread(str(path), cv.IMREAD_UNCHANGED)
    if im is None or im.dtype != np.uint8 or im.shape not in ((704,1280,3), (704,1280,4)):
        raise ValueError(f"Expected a 1280 x 704 8-bit capture at {path}")
    if im.shape[2] == 4 and im[:, :, 3].min() != 255:
        raise ValueError(f"Nonopaque capture at {path}")
    return im[:, :, :3]


def largest(mask, dilation=1):
    src = mask.astype(np.uint8)
    if dilation > 1:
        src = cv.dilate(src, np.ones((dilation,dilation), np.uint8))
    count, labels, stats, _ = cv.connectedComponentsWithStats(src)
    if count < 2:
        return np.zeros_like(mask)
    label = 1 + np.argmax(stats[1:, cv.CC_STAT_AREA])
    return mask & (labels == label)


def tip(im, f):
    # Leading hot end of the trail behind the stone. Three broad search
    # sectors exclude the bright crater, lava river and foreground armor.
    # Neither the predicted path nor the opposite image seeds the search.
    if f <= 150:
        x, y, right, bottom = 760, 0, 1135, 225
    elif f <= 170:
        x, y, right, bottom = 350, 0, 1000, 245
    else:
        x, y, right, bottom = 165, 54, 798, 484
    b, g, r = cv.split(im[y:bottom, x:right])
    yy, xx = np.where(largest((r > 226) & (g > 133) & (g > 2.10*b), 5))
    if len(xx) < 35:
        return None
    return np.array([x+xx.mean(), y+yy.mean(), len(xx)])


def glove(im):
    # Near fingertips only. This dark, low-chroma patch moves out of the
    # probe before the wrist. Use int16 to avoid unsigned subtraction.
    _, g, r = cv.split(im[330:505, 251:300].astype(np.int16))
    return (r < 95) & (r-g < 24)


def opening(im):
    # Black recess after recoil. Ignore detached dark pixels and the rail.
    return largest(im[285:555, 130:237, 2] < 57)


def events(im, f):
    # These events measure visible threshold crossings, not ignition or
    # contact in the physics model. Windows are inclusive and zero based.
    if 0 <= f <= 30:
        yield "fingertips_clear", glove(im).mean() < .03
    if 95 <= f <= 125:
        yield "first_hot_core", np.count_nonzero(im[215:310,1080:1205,1] > 210) >= 64
    if 165 <= f <= 199:
        yield "fracture_glints", np.count_nonzero(im[328:406,153:229,1] > 148) >= 24
    if 310 <= f <= 360:
        yield "second_hot_core", np.count_nonzero(im[305:403,1040:1200,1] > 210) >= 64


def shape_error(a, b):
    if not a.any() or not b.any():
        return 100.0
    return 100 * (1 - np.count_nonzero(a & b) / np.count_nonzero(a | b))


def summary(rows):
    if not rows:
        return None
    frames, values = np.array(rows).T
    return dict(n=len(rows), mean=round(float(values.mean()), 3),
                p95=round(float(np.percentile(values, 95)), 3),
                worst=round(float(values.max()), 3),
                worst_frame=int(frames[values.argmax()]))


def evaluate(reference, captures):
    onset = {}
    previous = {}
    errors = {k: [] for k in ("glove_mask", "settled_hole", "tip_area")}
    distances = []
    absent = []
    for f in range(COUNT):
        a, b = image(reference, f), image(captures, f)
        for side, im in enumerate((a, b)):
            for event, visible in events(im, f):
                times = onset.setdefault(event, [None, None])
                key = (side, event)
                # Require two consecutive exposures to reject single sparks.
                if visible and previous.get(key) == f-1 and times[side] is None:
                    times[side] = f-1
                if visible:
                    previous[key] = f
        if f <= 19:
            errors["glove_mask"].append((f, shape_error(glove(a), glove(b))))
        if f >= 225:
            errors["settled_hole"].append((f, shape_error(opening(a), opening(b))))
        if 120 <= f <= 180:
            p, q = tip(a, f), tip(b, f)
            if p is None or q is None:
                absent.append(dict(frame=f, missing_reference=p is None, missing_capture=q is None))
                continue
            distances.append((f, np.linalg.norm(q[:2]-p[:2])))
            errors["tip_area"].append((f, 100*abs(q[2]-p[2])/p[2]))
    timings = {k: dict(reference=x, capture=y, delta_frames=None if None in (x,y) else y-x)
               for k, (x,y) in onset.items()}
    failures = [k for k,v in timings.items() if v["delta_frames"] != 0]
    if absent:
        failures.append("tip_missing")
    for k, rows in errors.items():
        if not rows or np.mean([v for _,v in rows]) >= LIMIT:
            failures.append(k)
    return dict(frame_pairs=COUNT, fps=24, events=timings,
                percentages={k: summary(v) for k,v in errors.items()},
                tip_centroid_distance_px=summary(distances), missing_detections=absent,
                definitions=dict(mask="100 times one minus intersection over union",
                                 tip_area="absolute percent difference relative to reference hot-pixel count",
                                 tip="bright leading wake, not projectile center or radius",
                                 glove="near dark fingertip patch, not whole glove"),
                checks="Exact two-exposure onset, all tip detections, each mean percentage below 8. Pixel distances descriptive.",
                failures=failures)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("captures", type=Path)
    parser.add_argument("--report-only", action="store_true", help="do not exit 1 for metric failures")
    args = parser.parse_args()
    cv.setNumThreads(1)
    result = evaluate(args.reference, args.captures)
    print(json.dumps(result, indent=2, allow_nan=False))
    if result["failures"] and not args.report_only:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
