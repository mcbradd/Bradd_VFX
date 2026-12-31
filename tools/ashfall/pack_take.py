"""Pack the current Ashfall matrix words without performing float arithmetic."""
import gzip
import hashlib
import struct
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
FRAMES = 361
BLOCK, ORDER = 64, 4


def digest(data):
    return hashlib.sha256(data).hexdigest()


def compact(raw):
    STRIDE = len(raw) // (FRAMES * 4)
    if not 16 <= STRIDE <= 4096 or STRIDE % 16 or len(raw) != FRAMES * STRIDE * 4:
        raise ValueError("Expected 361 frames of float32 matrices")
    words = np.frombuffer(raw, dtype="<u4").reshape(FRAMES, STRIDE)
    # First use fixes dictionary order, including duplicate leading exposures.
    def dictionary(data):
        _, starts, mapping = np.unique(data, axis=0, return_index=True, return_inverse=True)
        order = np.argsort(starts)
        return starts[order], np.argsort(order)[mapping.ravel()].astype("<u2")

    frames, frame_ids = dictionary(words)
    columns, column_ids = dictionary(words.T)
    values = words[np.ix_(frames, columns)].T.copy()
    assert np.array_equal(values[column_ids][:, frame_ids].T, words)
    for _ in range(ORDER):
        values[:, 1:] -= values[:, :-1]
    values = (values << 1) ^ -(values >> 31)
    payload = bytearray(struct.pack("<4s6H", b"ATK1", FRAMES, STRIDE, len(frames),
                                    len(columns), BLOCK, ORDER))
    payload.extend(frame_ids.tobytes())
    payload.extend(column_ids.tobytes())
    for i in range(0, len(frames), BLOCK):
        part = values[:, i:i+BLOCK].copy()
        planes = part.view("u1").reshape(*part.shape, 4).transpose(2, 0, 1)
        payload.extend(planes.tobytes())
    return bytes(payload), len(frames), len(columns)


def build(root):
    folder = root / "studies/ashfall"
    raw = (folder / "take.bin").read_bytes()
    payload, frames, columns = compact(raw)
    packed = gzip.compress(payload, compresslevel=9, mtime=0)
    source = (folder / "performer.js").read_text()
    script = folder / 'performer.js'
    source = script.read_text('utf8')
    start = source.index('const takeSHA=')
    end = source.index('function restoreTake', start)
    header = (
        f"const takeSHA='{digest(raw)}',takePackedSHA='{digest(packed)}'\n"
        f"const takeBytes={len(raw)},takePayload={len(payload)},takeWire={len(packed)}\n"
        f"const takeRows={frames},takeColumns={columns}\n"
        "const takeURL='./take.atk?v='+takePackedSHA,takeMasterURL='./take.bin?v='+takeSHA\n\n"
    )
    (folder / 'take.atk').write_bytes(packed)
    script.write_text(source[:start]+header+source[end:], encoding='utf8', newline='\r\n' if b'\r\n' in script.read_bytes() else '\n')
    print(f'Ashfall {len(raw)} -> {len(packed)} bytes, {digest(raw)}')


if __name__ == '__main__':
    build(HERE.parents[1])
