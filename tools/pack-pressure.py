"""Pack Ashfall's original delta mesh by byte lane without changing any records."""
import argparse
import gzip
import struct
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true", help="Verify existing lanes without writing")
args = parser.parse_args()

root = Path(__file__).resolve().parents[1] / "studies" / "models"
source = gzip.decompress((root / "pressure.mesh").read_bytes())
header, triangles = struct.unpack_from("<II", source)
vertices = header & 0x7fffffff
assert header >> 31 and len(source) == 8 + 12 * (vertices + triangles)
# Both beauty and wireframe split the index buffer at the first non-glass
# triangle. Verify every corner, including triangles after that boundary.
parts = bytearray(vertices)
part = 0
for i in range(vertices):
    part = (part + source[8 + 12 * i + 9]) & 15
    parts[i] = part
index = glass_count = 0
for corner, (delta,) in enumerate(struct.iter_unpack("<i", source[8 + 12 * vertices:])):
    index += delta
    if not 0 <= index < vertices:
        raise ValueError(f"Invalid vertex at corner {corner}")
    if parts[index] == 1:
        if glass_count != corner:
            raise ValueError("Visor must precede the rest of the pressure suit")
        glass_count += 1
if not 0 < glass_count < triangles * 3 or glass_count % 3:
    raise ValueError("Expected a separate visor with whole triangles")
print("Visor triangles", glass_count // 3)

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
    if not args.check:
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
