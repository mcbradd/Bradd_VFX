"""Rebuild the lossless film transport copies using Python and NumPy.

Run with --check to validate all headers and payloads without writing.
The unchanged .bin sources are also the browser compatibility path.
"""
import argparse
import gzip
import hashlib
import struct
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / "studies/realtime/data"
INPUTS = {
    "salt-circuit/station/*/surface.bin": 3,
    "forest-delivery/*/mesh.bin": 3,
    "contour/articulated-hand.bin": 0,
    "salt-circuit/rally/*-visibility.bin": 1,
}


def pack(raw, stride):
    words = np.frombuffer(raw, dtype="<u4").copy()
    if stride:
        words[stride:] -= words[:-stride]
    # Group bytes of equal significance before deflate. The delta runs over
    # unsigned bit patterns, preserving even signed zero and NaN payloads.
    planes = words.view("u1").reshape(-1, 4).T.tobytes()
    header = struct.pack("<4sII", b"BFX1", stride, len(raw)) + hashlib.sha256(raw).digest()
    return header, planes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    jobs = [(p, stride) for pattern, stride in INPUTS.items() for p in sorted(ROOT.glob(pattern))]
    if len(jobs) != 8:
        raise ValueError("Expected eight film buffers")
    for path, stride in jobs:
        header, planes = pack(path.read_bytes(), stride)
        target = path.with_suffix(".bfx")
        if args.check:
            buf = target.read_bytes()
            if buf[:44] != header or gzip.decompress(buf[44:]) != planes:
                raise ValueError(f"Stale transport copy {target}")
        else:
            target.write_bytes(header + gzip.compress(planes, compresslevel=6, mtime=0))
        print(target.relative_to(ROOT), target.stat().st_size)


if __name__ == "__main__":
    main()
