"""Pack and verify both lossless encodings of the Ashfall suit."""
import argparse
import gzip
from hashlib import sha256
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


# Recover the exact indexed records. Each vertex appears in index order at
# its first use. A new vertex has distance zero from the next unused index.
records = bytearray(source[8:8 + 12 * vertices])
for i in range(12, len(records)):
    records[i] = (records[i] + records[i - 12]) & 255
indices = []
distances = bytearray()
index = frontier = 0
for (delta,) in struct.iter_unpack("<i", source[8 + 12 * vertices:]):
    index += delta
    if not 0 <= index <= frontier or frontier - index > 65535:
        raise ValueError("Out-of-order vertex or distance overflow")
    distances.extend(struct.pack("<H", frontier - index))
    if index == frontier:
        frontier += 1
    indices.append(index)
if frontier != vertices:
    raise ValueError("Unreferenced vertices")
digest = sha256(records + b"".join(struct.pack("<I", i) for i in indices)).digest()
print("Decoded SHA-256", digest.hex())

def predict(src, corners, decode=False):
    """Use an earlier corner of each first triangle as the predictor."""
    out = bytearray(src)
    frontier = 0
    reference = out if decode else src
    for start in range(0, len(corners), 3):
        tri = corners[start:start + 3]
        highest = max(tri)
        if highest < frontier:
            continue
        first = min(tri)
        while frontier <= highest:
            prior = first if first < frontier else frontier - 1
            base = frontier * 12
            for offset in (0, 2, 4, 6, 7, 8, 9, 10, 11):
                size = 2 if offset < 6 else 1
                width = size * 8
                mask = (1 << width) - 1
                p = base + offset
                q = prior * 12 + offset
                value = int.from_bytes(src[p:p + size], "little")
                previous = int.from_bytes(reference[q:q + size], "little") if prior >= 0 else 0
                if decode:
                    restored = previous + ((value >> 1) ^ -(value & 1))
                else:
                    delta = (value - previous) & mask
                    if delta >= 1 << (width - 1):
                        delta -= 1 << width
                    restored = (delta << 1) ^ (delta >> (width - 1))
                out[p:p + size] = (restored & mask).to_bytes(size, "little")
            frontier += 1
    return out

residuals = predict(records, indices)
restored_records = bytearray()
for part in range(4):
    if part == 3:
        raw, stride = distances, 2
    else:
        start = 12 * (part * vertices // 3)
        end = 12 * ((part + 1) * vertices // 3)
        raw, stride = residuals[start:end], 12
    lanes = b"".join(raw[i::stride] for i in range(stride))
    prefix = source[:8] + bytes([1, part]) + digest[:8]
    path = root / f"pressure-{part}.pred"
    if not args.check:
        path.write_bytes(gzip.compress(prefix + lanes, mtime=0, compresslevel=9))
    payload = gzip.decompress(path.read_bytes())
    if payload[:len(prefix)] != prefix or len(payload) != len(prefix) + len(lanes):
        raise ValueError(f"Invalid header or length in {path}")
    data = payload[len(prefix):]
    count = len(raw) // stride
    decoded = bytearray(len(raw))
    for lane in range(stride):
        decoded[lane::stride] = data[lane * count:(lane + 1) * count]
    if part == 3:
        restored_indices = []
        frontier = 0
        for (distance,) in struct.iter_unpack("<H", decoded):
            if distance > frontier or (not distance and frontier >= vertices):
                raise ValueError("Invalid predicted index")
            restored_indices.append(frontier - distance)
            frontier += distance == 0
    else:
        restored_records.extend(decoded)
    print(path.name, path.stat().st_size)
assert restored_indices == indices
assert predict(restored_records, restored_indices, decode=True) == records
