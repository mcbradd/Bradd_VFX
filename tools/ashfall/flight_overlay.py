"""Compare fixed-camera Ashfall crops without registering away position errors.

python tools/ashfall/flight_overlay.py REFERENCE CAPTURE OUTPUT
Keep the output directory local, outside the public site.
"""

import argparse
import csv
from pathlib import Path

import cv2 as cv
import numpy as np

from landmarks import image, opening, tip


def comparison(reference, capture, output):
    output.mkdir(parents=True, exist_ok=True)
    sheet = []
    with (output / "flight.csv").open("w", newline="") as stream:
        report = csv.writer(stream)
        report.writerow(["frame", "offset_x_px", "offset_y_px", "source_pixels",
                         "capture_pixels", "suggested_radius_multiplier"])
        for frame in range(120, 181):
            a, b = (image(folder, frame) for folder in (reference, capture))
            src, dst = tip(a, frame), tip(b, frame)
            if src is None or dst is None:
                raise ValueError(f"Missing hot tip at frame {frame}")
            # Damped area compensation. Re-render before applying another step.
            scale = np.clip((src[2] / dst[2]) ** .35, .7, 1.38)
            report.writerow([frame, *(dst[:2] - src[:2]), src[2], dst[2], scale])
            if frame not in (126, 140, 148, 156, 164, 172, 178):
                continue
            x, y = np.clip(np.rint(src[:2]).astype(int) - [140, 80], 0, [1000, 544])
            left, right = (im[y:y+160, x:x+280] for im in (a, b))
            row = np.hstack([left, right, cv.addWeighted(left, .5, right, .5, 0)])
            cv.putText(row, str(frame), (6, 19), cv.FONT_HERSHEY_SIMPLEX,
                       .52, (255, 255, 255), 1, cv.LINE_AA)
            sheet.append(row)
    gaps = []
    for frame in (236, 270, 315, 350):
        a, b = (image(folder, frame) for folder in (reference, capture))
        x, y = opening(a), opening(b)
        # White overlap, blue reference only, green capture only (OpenCV BGR).
        mask = np.dstack([x, y, x & y]).astype(np.uint8) * 255
        gaps.append(np.hstack([a[285:555, 130:237], b[285:555, 130:237], mask]))
    for name, pixels in (("flight", np.vstack(sheet)), ("glass", np.hstack(gaps))):
        if not cv.imwrite(str(output / (name + ".png")), pixels):
            raise OSError(name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("reference", "capture", "output"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    comparison(args.reference, args.capture, args.output)
