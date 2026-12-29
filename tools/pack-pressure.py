"""Pack Ashfall's original delta mesh by byte lane without changing any records."""
import gzip
import struct
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "studies" / "models"
source = gzip.decompress((root / "pressure.mesh").read_bytes())
header, triangles = struct.unpack_from("<II", source)
vertices = header & 0x7fffffff
assert header >> 31 and len(source) == 8 + 12 * (vertices + triangles)
restored = bytearray(source[:8])
for part in range(4):
    if part < 3:
        start = 8 + 12 * (part * vertices // 3)
        end = 8 + 12 * ((part + 1) * vertices // 3)
        stride = 12
    else:
        start, end, stride = 8 + 12 * vertices, len(source), 4
    raw = source[start:end]
    lanes = b"".join(raw[i::stride] for i in range(stride))
    path = root / f"pressure-{part}.lanes"
    path.write_bytes(gzip.compress(source[:8] + bytes([part]) + lanes, mtime=0, compresslevel=9))
    data = gzip.decompress(path.read_bytes())
    assert data[:9] == source[:8] + bytes([part])
    count = len(raw) // stride
    decoded = bytearray(len(raw))
    for lane in range(stride):
        decoded[lane::stride] = data[9 + lane * count:9 + (lane + 1) * count]
    restored.extend(decoded)
    print(path.name, path.stat().st_size)
assert restored == source
