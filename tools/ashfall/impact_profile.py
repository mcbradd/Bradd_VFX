"""Compare bright wake position, visible ash and glass cues in private frame sets.

Run alongside compare.py and landmarks.py. These observations are affected by
lighting, occlusion and the chosen lens. No image data is returned.
"""
import argparse
import json
from pathlib import Path

import cv2 as cv
import numpy as np

from compare import FLIGHT
from landmarks import image, summary, tip


def specks(im):
    """Small bright features in the same patch of sky, including stray sparks."""
    sky = cv.cvtColor(im[10:180, 330:680], cv.COLOR_BGR2GRAY)
    contrast = cv.subtract(sky, cv.medianBlur(sky, 15))
    _, _, stats, _ = cv.connectedComponentsWithStats(np.uint8(contrast > 28))
    return sum(1 for x, y, w, h, area in stats[1:]
               if max(w, h) <= 16 and 3 <= area <= 90)


def profile(reference, captures):
    offsets, missing, sky, glass = [], [], [], []
    for f in [8, 44, *range(120, 200), 203, 213]:
        a, b = image(reference, f), image(captures, f)
        if f in (8, 44, 176, 181, 187, 203, 213):
            sky.append([f, specks(a), specks(b)])
        if 165 <= f <= 199:
            # Same glass probe as landmarks.events. The entire curve exposes
            # excess spray or a missing tail even when the onset is correct.
            glass.append([f, *[int(np.count_nonzero(im[328:406, 153:229, 1] > 148))
                                for im in (a, b)]])
        if 120 <= f <= 180:
            p, q = tip(a, f), tip(b, f)
            if p is None or q is None:
                missing.append(f)
                continue
            # Normalize after independent detection. The size calibration is
            # approximate, especially during the final foreshortened approach.
            diameter = 2 * float(FLIGHT[f][2])
            dx, dy = (q[:2] - p[:2]).tolist()
            offsets.append([f, dx, dy, 100 * np.hypot(dx, dy) / diameter])
    return {
        "offset_columns": ["frame", "dx_px", "dy_px", "percent_of_reference_rock_diameter"],
        "wake_tip_error": summary([(f, pct) for f, _, _, pct in offsets]),
        "missing_tips": missing,
        "offsets": offsets,
        "count_columns": ["frame", "reference", "render"],
        "bright_sky_components": sky,
        "glass_probe_pixels": glass,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("captures", type=Path)
    args = parser.parse_args()
    cv.setNumThreads(1)
    report = profile(args.reference, args.captures)
    print(json.dumps(report, indent=2, allow_nan=False))
    if report["missing_tips"] or report["wake_tip_error"]["mean"] >= 8:
        raise SystemExit(1)
