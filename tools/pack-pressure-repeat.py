"""Generate and verify Ashfall's four repeat streams from pressure.mesh alone."""
import argparse
import gzip
import hashlib
from pathlib import Path
import struct
import sys
from array import array

COUNT, TRIANGLES = 368417, 531414
CUTS = (0, 117100, 208000, 297500, COUNT)
HEADER = struct.pack('<II', COUNT | 0x80000000, TRIANGLES)
DIGEST = bytes.fromhex('14729c233290229173b42570702e0451e4452f81e34e80f8995b1f588c5a6d06')
STEMS = [f'pressure-{i}.repeat' for i in range(4)]


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def digest(vertices, indices):
    check = hashlib.sha256(vertices)
    check.update(indices)
    return check.digest()


def source_mesh(source):
    raw = gzip.decompress(source.read_bytes())
    require(raw[:8] == HEADER and len(raw) == 8 + 12 * (COUNT + TRIANGLES),
            'Wrong source header or length')
    end = 8 + 12 * COUNT
    vertices = bytearray(raw[8:end])
    for i in range(12, len(vertices)):
        vertices[i] = (vertices[i] + vertices[i - 12]) & 255
    indices = array('I')
    require(indices.itemsize == 4, 'Expected 32-bit index words')
    value = 0
    for (delta,) in struct.iter_unpack('<i', raw[end:]):
        value += delta
        require(0 <= value < COUNT, 'Source index outside mesh')
        indices.append(value)
    require(digest(vertices, little_endian(indices)) == DIGEST,
            'Unexpected source digest')
    return vertices, indices


def little_endian(words):
    if sys.byteorder == 'little':
        return words.tobytes()
    result = words[:]
    result.byteswap()
    return result.tobytes()


def predictors(indices):
    frontier = 0
    for i in range(0, len(indices), 3):
        a, b, c = indices[i:i + 3]
        end = max(a, b, c)
        first = min(a, b, c)
        while frontier <= end:
            prior = first if first < frontier else frontier - 1
            yield frontier, prior
            frontier += 1
    require(frontier == COUNT, 'Unreferenced vertices')


def transform(vertices, indices, decode):
    result = bytearray(vertices)
    reference = result if decode else vertices
    seen = {}
    repeats = 0
    xyz = struct.Struct('<HHH')
    for i, prior in predictors(indices):
        offset = i * 12
        pos = vertices[offset:offset + 6]
        previous = seen.get(bytes(pos)) if not decode else None
        if not decode:
            seen[bytes(pos)] = i
        values = xyz.unpack_from(vertices, offset)
        if decode and values[2] == 0x8000:
            x, y, _ = values
            distance = (x & 255) | (y << 8) | ((x >> 8) << 16)
            require(y <= 255 and 0 < distance <= i, 'Bad repeat distance')
            start = (i - distance) * 12
            result[offset:offset + 6] = result[start:start + 6]
            repeats += 1
        elif previous is not None:
            distance = i - previous
            require(0 < distance < (1 << 24), 'Repeat distance overflow')
            xyz.pack_into(result, offset, (distance & 255) | ((distance >> 16) << 8),
                          (distance >> 8) & 255, 0x8000)
            repeats += 1
        else:
            require(not decode or values[2] < 0x8000, 'Invalid position marker')
            prev = xyz.unpack_from(reference, prior * 12) if prior >= 0 else (0, 0, 0)
            codes = []
            for value, base in zip(values, prev):
                if decode:
                    decoded = base + ((value >> 1) ^ -(value & 1))
                    codes.append(decoded & 65535)
                else:
                    delta = ((value - base + 32768) & 65535) - 32768
                    codes.append((delta << 1) ^ (delta >> 15))
            require(decode or codes[2] < 0x8000, 'Position marker collision')
            xyz.pack_into(result, offset, *codes)
        for k in range(offset + 6, offset + 12):
            base = reference[prior * 12 + k - offset] if prior >= 0 else 0
            value = vertices[k]
            if decode:
                result[k] = (base + ((value >> 1) ^ -(value & 1))) & 255
            else:
                delta = ((value - base + 128) & 255) - 128
                result[k] = (delta << 1) ^ (delta >> 7)
    return result, repeats


def distances(indices):
    result = array('H')
    require(result.itemsize == 2, 'Expected 16-bit distances')
    frontier = 0
    for value in indices:
        distance = frontier - value
        require(0 <= distance <= 65535, 'Bad source frontier or distance')
        result.append(distance)
        frontier += distance == 0
    require(frontier == COUNT, 'Missing vertices')
    return little_endian(result)


def lanes(data, width):
    return b''.join(data[i::width] for i in range(width))


def unlanes(payload, width):
    require(len(payload) % width == 0, 'Invalid lane size')
    result = bytearray(len(payload))
    count = len(payload) // width
    for i in range(width):
        result[i::width] = payload[i * count:(i + 1) * count]
    return result


def prefix(i):
    return HEADER + bytes([2, i]) + DIGEST[:8]


def encode(vertices, indices):
    residual, repeats = transform(vertices, indices, False)
    topology = lanes(distances(indices), 2)
    parts = []
    for i, (start, end) in enumerate(zip(CUTS, CUTS[1:])):
        payload = prefix(i) + lanes(residual[12 * start:12 * end], 12)
        if i == 3:
            payload += topology
        compressed = bytearray(gzip.compress(payload, compresslevel=9, mtime=0))
        compressed[9] = 255  # OS-independent gzip header, including Python 3.11/3.12.
        parts.append(bytes(compressed))
    return parts, repeats


def verify(parts, vertices, indices, repeats):
    residual = bytearray()
    restored = array('I')
    require(len(parts) == 4, 'Expected four streams')
    for i, (start, end) in enumerate(zip(CUTS, CUTS[1:])):
        raw = gzip.decompress(parts[i])
        require(raw[:18] == prefix(i), f'Bad header in part {i}')
        stop = 18 + 12 * (end - start)
        require(len(raw) == stop + (6 * TRIANGLES if i == 3 else 0),
                f'Incorrect length in part {i}')
        residual.extend(unlanes(raw[18:stop], 12))
        if i == 3:
            frontier = 0
            for (distance,) in struct.iter_unpack('<H', unlanes(raw[stop:], 2)):
                require(distance <= frontier and (distance or frontier < COUNT),
                        'Invalid index reference')
                restored.append(frontier - distance)
                frontier += distance == 0
            require(frontier == COUNT, 'Missing vertices')
    require(restored == indices, 'Changed index or triangle order')
    decoded, total = transform(residual, restored, True)
    require(total == repeats and decoded == vertices, 'Changed vertex bytes')
    require(digest(decoded, little_endian(restored)) == DIGEST, 'Wrong decoded digest')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    default = Path(__file__).resolve().parents[1] / 'studies' / 'models'
    parser.add_argument('--source', type=Path, default=default / 'pressure.mesh')
    parser.add_argument('--output', type=Path, default=default)
    parser.add_argument('--check', action='store_true', help='Verify existing streams without writing')
    args = parser.parse_args()
    vertices, indices = source_mesh(args.source)
    parts, repeats = encode(vertices, indices)
    verify(parts, vertices, indices, repeats)
    paths = [args.output / name for name in STEMS]
    if args.check:
        actual = [p.read_bytes() for p in paths]
        if actual != parts:
            verify(actual, vertices, indices, repeats)
            raise ValueError('Rebuilt gzip bytes differ despite identical geometry')
    else:
        args.output.mkdir(parents=True, exist_ok=True)
        for path, data in zip(paths, parts):
            path.write_bytes(data)
    for path, data in zip(paths, parts):
        print(path.name, len(data), hashlib.sha256(data).hexdigest())
    print('Verified', repeats, 'repeated positions and', len(indices), 'corners')


if __name__ == '__main__':
    main()
