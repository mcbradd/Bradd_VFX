"""Fit a two-channel cloud bank from an authorized BT.709 RGB frame 351.

Usage: python tools/salt-storm.py path/to/351.png
R stores normalized extinction coverage, G the fraction of illuminated edges.
The volume shader supplies all radiance and varies illumination with the light.
"""
import sys
from pathlib import Path

import cv2
import numpy as np


def fit(rgb):
    y, x = np.mgrid[:362, :1280]
    u, v = (x - 700.) / 1000., (362. - y) / 1000.
    d = np.hypot(u, v - .076)
    air = 1 / (1 + np.exp(-(u + .18) * 12))
    horizon = np.stack([.18 + .58 * air, .24 + .30 * air, .34 + .10 * air], -1)
    blue = np.array([.26, .47, .63])
    sun = np.exp(-8 * d)[..., None]
    clear = blue + (horizon - blue) * np.exp(-4 * v)[..., None]
    clear += sun * [.49, .32, .12] + np.exp(-35 * d)[..., None] * [.48, .39, .31]
    high = np.clip((v - .09) / .22, 0, 1)[..., None]
    high = high * high * (3 - 2 * high)
    clear += (1 - high) * [.027, -.014, -.028]
    shadow = [.046, .142, .229] + sun * [.47, .19, .09] + high * [-.018, .006, .038]
    rim = np.array([1.09, .88, .72])
    # Project onto the triangle spanned by clear sky, cloud interior and lit rim.
    # Check each edge as well as the interior to enforce nonnegative mixtures.
    a, b, c = shadow - clear, rim - clear, rgb - clear
    def dot(p, q):
        return (p * q).sum(-1)
    aa, ab, bb = dot(a, a), dot(a, b), dot(b, b)
    ac, bc = dot(a, c), dot(b, c)
    det = np.maximum(aa * bb - ab * ab, 1e-12)
    t, g = (bb * ac - ab * bc) / det, (aa * bc - ab * ac) / det
    edge = np.clip(dot(a - b, c - b) / dot(a - b, a - b), 0, 1)
    zero = np.zeros_like(t)
    best = np.full_like(t, np.inf)
    result = np.zeros(t.shape + (2,))
    for depth, light in [(t, g), (np.clip(ac / aa, 0, 1), zero),
                         (zero, np.clip(bc / bb, 0, 1)), (edge, 1 - edge)]:
        residual = depth[..., None] * a + light[..., None] * b - c
        cost = dot(residual, residual)
        mask = (depth >= 0) & (light >= 0) & (depth + light <= 1) & (cost < best)
        result[mask] = np.stack([depth, light], -1)[mask]
        best[mask] = cost[mask]
    return np.rint(255 * result).astype(np.uint8)


if __name__ == '__main__':
    frame = cv2.imread(sys.argv[1])
    if frame is None or frame.shape != (720, 1280, 3):
        raise ValueError('Supply a native 1280 x 720 RGB reference')
    output = Path(__file__).resolve().parents[1] / 'studies/realtime/data/salt-circuit/rally/storm-ridge.bin'
    fit(frame[:362, :, ::-1] / 255.).tofile(output)
