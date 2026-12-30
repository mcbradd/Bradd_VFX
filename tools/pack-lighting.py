"""Rebuild lossless transport data from the unchanged scene originals."""

from pathlib import Path
from lab_gzip import lab_gzip
import gzip
import hashlib
import sys

import numpy as np


def raw(p):
    with p.open("rb") as f:
        while not (line := f.readline()).startswith(b"-Y "):
            if not line:
                raise ValueError(p)
        _, h, _, w = line.split()
        w, h = int(w), int(h)
        im = np.empty((h, 4, w), dtype=np.uint8)
        for y in range(h):
            assert f.read(4) == b"\x02\x02" + w.to_bytes(2, "big")
            for ch in range(4):
                row = bytearray()
                while len(row) < w:
                    k = f.read(1)[0]
                    assert k > 0
                    row += f.read(1) * (k - 128) if k > 128 else f.read(k)
                im[y, ch, :] = np.frombuffer(row, dtype=np.uint8)
        assert not f.read()
        return im.transpose(0, 2, 1).copy()


base = Path(__file__).resolve().parents[1] / "studies/lab/assets"
header = b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 512 +X 1024\n"
for name in [
    "industrial_workshop_foundry.hdr",
    "coastal_rocks.hdr",
    "boiler-flow.rgba",
]:
    p = base / name
    hdr = p.suffix == ".hdr"
    if hdr:
        assert p.read_bytes().startswith(header)
        a = raw(p)
        assert a.shape == (512, 1024, 4)
        assert not (a[0, 0, 0] == a[0, 0, 1] == 2 and a[0, 0, 2] < 128)
    else:
        a = np.fromfile(p, dtype=np.uint8).reshape(4096, 64, 4)
    original = (header if hdr else b"") + a.tobytes()
    if hdr:
        # Planar differences preserve eight-bit mantissas and exponent exactly.
        a[:, :, 0] -= a[:, :, 1]
        a[:, :, 2] -= a[:, :, 1]
        a[:, 1:] = a[:, 1:] - a[:, :-1]
        a = a.transpose(2, 0, 1)
    else:
        # Subtract the preceding 64-texel row, including at slice boundaries.
        a = a.ravel()
        a[256:] = a[256:] - a[:-256]
    dest = p.with_suffix(".delta.gz")
    packed = lab_gzip(a.tobytes(), dest, "--check" in sys.argv,
                      lambda data: gzip.compress(data, compresslevel=6, mtime=0))
    digest = hashlib.sha256(original).hexdigest()
    print(name, len(packed), digest)
    if "--check" in sys.argv:
        assert gzip.decompress(dest.read_bytes()) == gzip.decompress(packed)
        assert digest in (base.parent / "common.js").read_text(encoding="utf8")
    else:
        dest.write_bytes(packed)
