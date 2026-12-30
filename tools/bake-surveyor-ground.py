"""Bake a seamless 3.2 m regolith tile with NumPy, SciPy and Pillow.
Run from any directory with python tools/bake-surveyor-ground.py.
The linear surface height drives both the tangent normal and local cavity tint.
"""

from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image

rng = np.random.default_rng(52)
n = 1024
y, x = np.mgrid[:n, :n] / n


def field(size):
    return map_coordinates(
        rng.normal(size=(size, size)), [y * size, x * size], order=3, mode="grid-wrap"
    ).astype("f")


def noise(size):
    return rng.normal(size=(size, size)).astype("f")


def unit(a):
    return (a - a.mean()) / a.std()


base = unit(field(6) + field(13) * 0.67 + field(36) * 0.5 + field(79) * 0.35)
sand = unit(field(115) + field(263) + noise(n) * 1.6)
depth = base * 1.3 + sand * 0.56 + field(38) * 0.72
dust = unit(field(9) + field(21) * 0.6 + field(46) * 0.4)
gravel = np.zeros_like(depth)
for i in range(26500):
    a, b = rng.integers(n, size=2)
    r = rng.uniform(0.58, 1.84) + rng.exponential(0.98)
    if i < 225:
        r *= 4.2
    if dust[a, b] < -0.8 and i > 225:
        continue
    t = int(r * 1.35 + 1)
    j, k = np.mgrid[-t : t + 1, -t : t + 1]
    s = rng.uniform(0.5, 1.1)
    theta = rng.uniform(0, 6.28)
    q = ((j * np.cos(theta) + k * np.sin(theta)) / r) ** 2 + (
        (k * np.cos(theta) - j * np.sin(theta)) / (r * s)
    ) ** 2
    v = np.maximum(0, 1 - q + noise(t * 2 + 1) * 0.09)
    h = v**0.55 * r * rng.uniform(0.3, 0.76)
    u = (j + a) % n
    w = (k + b) % n
    gravel[u, w] = np.maximum(gravel[u, w], h)
depth += gravel
depth = gaussian_filter(depth, 0.54, mode="wrap")


def slope(axis):
    return (np.roll(depth, 1, axis) - np.roll(depth, -1, axis)) * 0.5


normal = np.stack([slope(1), -slope(0), np.ones_like(depth)], 2)
normal /= np.linalg.norm(normal, axis=2, keepdims=True)
occlusion = np.clip(
    (gaussian_filter(depth, 2, mode="wrap") - depth) * 0.14
    + (gaussian_filter(depth, 6, mode="wrap") - depth) * 0.1,
    0,
    0.68,
)
tone = (
    135
    + base * 10
    + dust * 6
    + sand * 21
    + noise(n) * 13
    + np.clip(gravel, 0, 2) * rng.uniform(-9, 8, size=(n, n))
)
tone *= 1 - occlusion * 1.38
albedo = np.stack([tone * 1.026, tone * 1.01, tone * 0.98], 2)
for name, a in [("diff", albedo), ("normal", (normal * 0.5 + 0.5) * 255)]:
    output = (
        Path(__file__).resolve().parents[1]
        / "studies/lab/assets"
        / ("surveyor-" + name + ".webp")
    )
    Image.fromarray(np.clip(a, 0, 255).astype("uint8")).save(
        output, quality=91, method=5
    )
