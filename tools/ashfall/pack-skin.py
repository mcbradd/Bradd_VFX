"""Build and check the lossless Ashfall skin transport from pressure.bin."""
from argparse import ArgumentParser
from pathlib import Path
import gzip
import hashlib
import struct

import numpy as np

ROOT = Path(__file__).resolve().parents[2] / 'studies' / 'ashfall'
parser = ArgumentParser(description=__doc__)
parser.add_argument('--source', type=Path, default=ROOT / 'pressure.bin')
parser.add_argument('--check', action='store_true')
args = parser.parse_args()

original = gzip.decompress(args.source.read_bytes())
magic, points, count, colors = struct.unpack_from('<4I', original)
offset = 16 + 16 * colors
end = offset + points * 16
if (magic != 0x53554954 or not points or not count or count % 3 or
        not 0 < colors <= 16 or end + count * 4 != len(original)):
    raise ValueError('Unexpected pressure.bin format')
vertices = np.frombuffer(original, dtype=np.uint8, count=points * 16, offset=offset).reshape(points, 16)
indices = np.frombuffer(original, dtype='<u4', count=count, offset=end)
if indices.max() >= points:
    raise ValueError('Out-of-range original index')

# Number vertices by first use. Preserve every triangle corner in its original
# position, including the provoking vertex for flat material interpolation.
first = np.full(points, count, dtype=np.int64)
np.minimum.at(first, indices, np.arange(count, dtype=np.int64))
if np.any(first == count):
    raise ValueError('Unreferenced vertices cannot be represented by this format')
order = np.argsort(first)
inverse = np.empty(points, dtype=np.int64)
inverse[order] = np.arange(points)
renumbered = inverse[indices]
frontier = np.maximum.accumulate(renumbered + 1)
distances = np.r_[0, frontier[:-1]] - renumbered
if distances.min() < 0 or distances.max() > 65535:
    raise ValueError('Distance outside unsigned 16-bit range')
planes = vertices[order].T.tobytes()
lanes = distances.astype('<u2').view(np.uint8).reshape(count, 2).T.tobytes()
payload = b'SKP1' + original[4:offset] + planes + lanes
compressed = bytearray(gzip.compress(payload, compresslevel=8, mtime=0))
compressed[9] = 255
file = ROOT / 'pressure.skp'
if args.check:
    if file.read_bytes() != compressed:
        raise ValueError('Rebuild pressure.skp from current pressure.bin')
decoded = gzip.decompress(compressed)
if decoded[:offset] != b'SKP1' + original[4:offset] or len(decoded) != end + count * 2:
    raise ValueError('Incorrect packed header or length')
restored = np.frombuffer(decoded, dtype=np.uint8, count=16 * points, offset=offset).reshape(16, points).T
lanes = np.frombuffer(decoded, dtype=np.uint8, offset=end).reshape(2, count)
codes = lanes[0].astype(np.uint16) | (lanes[1].astype(np.uint16) << 8)
seen = np.cumsum(codes == 0, dtype=np.int64)
rebuilt = seen - (codes == 0) - codes
if seen[-1] != points or np.any(rebuilt < 0) or not np.array_equal(order[rebuilt], indices):
    raise ValueError('Corner sequence changed')
if not np.array_equal(restored[rebuilt], vertices[indices]):
    raise ValueError('A corner record changed')
reference = original[:offset] + restored.tobytes() + rebuilt.astype('<u4').tobytes()
digests = {
    'packedDigest': hashlib.sha256(reference).hexdigest(),
    'originalDigest': hashlib.sha256(original).hexdigest(),
}
print('Source',args.source.stat().st_size,'packed',len(compressed),'maximum distance',distances.max())
print('Points',points,'corners',count,'colors',colors,'payload',len(payload),'restored',len(reference))
print(digests)
if args.check:
    script = (ROOT / 'skin-buffer.js').read_text(encoding='utf8')
    if f'pointCount={points},cornerCount={count},colorCount={colors}' not in script:
        raise ValueError('Update skin-buffer.js record counts')
    for key,value in digests.items():
        if "const "+key+"='"+value+"'" not in script:
            raise ValueError('Update skin-buffer.js digest and versioned imports for '+key)
else:
    file.write_bytes(compressed)