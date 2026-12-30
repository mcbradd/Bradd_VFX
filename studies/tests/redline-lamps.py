"""Check that both recessed LED strips meet their bezels and clear the body."""
from collections import Counter
from pathlib import Path
import numpy as np

raw = (Path(__file__).resolve().parents[1] / 'rosso.mesh').read_bytes()
nv, ni = map(int, np.frombuffer(raw, '<u4', 2))
faces = np.frombuffer(raw, '<u4', ni, 8).reshape(-1, 3)
vertices = np.frombuffer(raw, '<i2', nv*7, 8+4*ni).reshape(-1, 7)
tags = vertices[faces[:, 0], 6]
triangles = vertices[faces, :3].astype(float)
lamps = triangles[tags == 5]
assert len(lamps) and (lamps[:, 0, 0] > 0).sum()*2 == len(lamps)

# The original shallow sweep rises continuously without turning up at
# the outer corner. Check each side independently in packed 0.1 mm units.
for sign in (-1, 1):
    strip = np.unique(lamps[lamps[:, 0, 0]*sign > 0].reshape(-1, 3), axis=0)
    strip[:, 0] *= sign
    stations = np.unique(strip[:, 0])
    assert (stations[0], stations[-1]) == (4670, 10200)
    centers = np.array([strip[strip[:, 0] == x, 1:].mean(0) for x in stations])
    u = (stations-4670)/5530
    assert np.max(abs(centers[:, 0]-(3490+850*u+260*u*(1-u)))) < 1
    assert np.all(np.diff(centers[:, 1]) < 0), 'Lamp doubles back'

# At a material split the packed vertices are duplicated. Compare positions.
def edges(mesh):
    return Counter(tuple(sorted((tuple(t[j-1]), tuple(t[j]))))
                   for t in mesh for j in range(3))

boundary = [e for e, n in edges(lamps).items() if n == 1]
bezel = edges(triangles[tags == 3])
assert boundary and all(bezel[e] == 1 for e in boundary), 'Open LED perimeter'

# Separate triangles on the two face normals or an edge cross product.
# Exclude the graphite bezel itself, which intentionally shares the perimeter.
body = triangles[(tags != 5) & (tags != 3)]
lo, hi = body.min(1), body.max(1)
for led in lamps:
    nearby = ((hi >= led.min(0)) & (lo <= led.max(0))).all(1)
    for panel in body[nearby]:
        a = np.roll(led, 1, axis=0) - led
        b = np.roll(panel, 1, axis=0) - panel
        axes = np.vstack([np.cross(a[0], a[1]), np.cross(b[0], b[1]),
                          np.cross(a[:, None], b).reshape(-1, 3)])
        u, w = led @ axes.T, panel @ axes.T
        assert ((u.max(0) < w.min(0)) | (w.max(0) < u.min(0))).any(), (led, panel)
print(f'{len(lamps)} LED triangles clear, {len(boundary)} perimeter edges seated')
