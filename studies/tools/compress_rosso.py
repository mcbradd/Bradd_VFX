"""Build the lossless browser stream from the original Rosso mesh."""
from pathlib import Path
import gzip
import hashlib
import struct
import sys
import numpy as np


def lanes(data):
    # Reversible modular differences, zigzag signed values, group like bytes.
    diff = np.diff(data, axis=0, prepend=np.zeros_like(data[:1]))
    codes = (diff << 1) ^ (diff >> (8 * diff.itemsize - 1))
    return codes.view('u1').reshape(len(data), -1).T.tobytes()


def compress(path):
    raw = path.read_bytes()
    vertices, indices = struct.unpack_from('<II', raw)
    elements = np.frombuffer(raw, '<i4', indices, 8)
    attributes = np.frombuffer(raw, '<i2', offset=8 + indices * 4).reshape(vertices, 7)
    packed = raw[:8] + lanes(elements) + lanes(attributes)
    result = gzip.compress(packed, compresslevel=9, mtime=0)
    path.with_suffix('.bfx').write_bytes(result)
    print(len(raw), 'to', len(result), 'bytes. Set meshDigest in redline-car.js to', hashlib.sha256(raw).hexdigest())


if __name__ == '__main__':
    compress(Path(sys.argv[1]))
