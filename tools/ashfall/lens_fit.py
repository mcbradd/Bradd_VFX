"""Estimate small physical camera corrections from matching private captures.

Use capture.py --lens-depth for the same frames and build as the RGB take.
Output is a guide for sparse lens keys. No scene geometry, color or reference
frames are exported. The independent validation run must render the full shot.
"""

import argparse
import json
from pathlib import Path

import cv2 as cv
import numpy as np

from compare import load


def jacobian(x, y, depth, pivot):
    """Projection derivatives in px per mm and px per milliradian.

    Translation is in camera space, applied to the set. Pan and tilt rotate
    around the lens pivot in stage-space.js. Positive Y points down. This
    first-order model omits pitch/yaw cross terms and disoccluded surfaces.
    """
    rx, ry = (x + .5 - 640) / 1152, (y + .5 - 352) / 1152
    inv = 1 / depth
    jx = np.stack([inv, 0*inv, -inv*rx, 1 - pivot*inv + rx**2, -rx*ry], axis=-1)
    jy = np.stack([0*inv, inv, -inv*ry, rx*ry, pivot*inv - 1 - ry**2], axis=-1)
    return 1.152 * jx.astype('f'), 1.152 * jy.astype('f')


def fit(frame, reference, take, packed):
    if packed[:, :, 0].any():
        raise ValueError(f"Unexpected blue channel in depth capture at {frame}")
    z = (packed[:, :, 2]*256. + packed[:, :, 1]) * .001
    if z.min() < .029:
        raise ValueError(f"Missing camera depth at {frame}")
    swing = np.clip((frame - 36)/86, 0., 1.)
    pivot = 1.59 + 2.32*swing*swing*(3. - 2.*swing)
    guide = cv.cvtColor(reference, cv.COLOR_BGR2GRAY)
    render = cv.cvtColor(take, cv.COLOR_BGR2GRAY)
    best = np.zeros(5)
    for stride, sigma, iterations in [(12, 13., 15), (9, 6., 13), (6, 2.2, 13)]:
        sub = np.s_[stride//2:-stride//2:stride, stride//2:-stride//2:stride]
        y, x = np.mgrid[:704, :1280].astype('f')[:, sub[0], sub[1]]
        depth = z[sub].astype('f')
        jx, jy = jacobian(x, y, depth, pivot)
        target = cv.GaussianBlur(render, (0, 0), sigma)[sub].astype('f')
        r = cv.GaussianBlur(guide, (0, 0), sigma).astype('f')
        dx = cv.Sobel(r, -1, 1, 0, scale=.125)
        dy = cv.Sobel(r, -1, 0, 1, scale=.125)
        # Give bright features and near surfaces slightly more influence.
        # Damping limits excessive camera moves in low-detail regions.
        weight = np.where(depth < 4, 1.25, .92) * np.where(target > 91, 1.42, 1.)
        damp = np.diag(1. / np.array([45, 42, 99, 19, 17])**2) * x.size * 21
        for _ in range(iterations):
            sx = x + jx @ best.astype('f')
            sy = y + jy @ best.astype('f')

            def sample(g):
                return cv.remap(g, sx, sy, cv.INTER_LINEAR, borderMode=cv.BORDER_REPLICATE)

            error = target - sample(r)
            w = weight / (.25 + np.abs(error)/19.)
            a = (jx*sample(dx)[:, :, None] + jy*sample(dy)[:, :, None]).reshape(-1, 5)
            atw = a.T * w.ravel()
            update = np.linalg.solve(atw @ a + damp, atw @ error.ravel() - damp @ best)
            best += .92 * update
            if np.linalg.norm(update) < .06:
                break
    return [frame, *best.round(3).tolist()]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference', type=Path)
    parser.add_argument('take', type=Path)
    parser.add_argument('depth', type=Path)
    args = parser.parse_args()
    meta = json.loads((args.depth / 'capture.json').read_bytes())
    if meta.get('map') != 'camera-z-mm-v1' or meta.get('errors'):
        parser.error('Expected a successful --lens-depth capture')
    files = sorted(args.depth.glob('[0-9][0-9][0-9].png'))
    if not files or int(files[-1].stem) > 360:
        parser.error('Expected depth frames between 000 and 360')
    cv.setNumThreads(1)
    rows = [fit(int(f.stem), load(args.reference / f.name), load(args.take / f.name), load(f))
            for f in files]
    print(json.dumps(dict(columns=['frame', 'x_mm', 'y_mm', 'z_mm', 'yaw_mrad', 'pitch_mrad'],
                          offsets=rows), indent=2, allow_nan=False))


if __name__ == '__main__':
    main()
