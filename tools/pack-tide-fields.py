"""Pack Tide Pools' full simulation caches. Run with --check to verify release files."""
import argparse
import gzip
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from lab_gzip import lab_gzip

import numpy as np

LAB = Path(__file__).resolve().parents[1] / "studies" / "lab"
SOURCES = {
    "reef": "68f0dc5a78ba7b9d5151bb01727e364e6e3801bec66ed39edc66c65725ac5f19",
    "drift": "d9fed16229a33cc54866cebadbc37e5f225a607ebe775c5288fdb2660731d438",
}
PACKED = {
    "reef": "a4e91d5150f558a5c2dc0e464ee18990bb0770154fa1a3de39d1e755ae0a58cd",
    "drift": "c0c3666e15dfcdcc79598bbdbdf079e5921497cc4fccbdbb82f53ccc98c6dd9c",
}


def source(name):
    raw = gzip.decompress((LAB / f"{name}-delta.gz").read_bytes())
    if sha256(raw).hexdigest() != SOURCES[name]:
        raise ValueError(f"Unexpected {name} revision. Review the bake and update the codec together.")
    return np.frombuffer(raw, dtype=np.uint8)


def sparse(plane):
    # Zero temporal residuals at every frame are implicit for excluded cells.
    active = np.any(plane != 0, axis=0)
    mask = np.packbits(active.ravel(), bitorder="little").tobytes()
    packed = plane[:, active].tobytes()
    restored = np.zeros_like(plane)
    restored[:, active] = np.frombuffer(packed, dtype=np.uint8).reshape(216, -1)
    if not np.array_equal(restored, plane):
        raise ValueError("Sparse plane changed a field value")
    return mask + packed


def encode_uv(uv, velocity):
    residuals = []
    for frame in range(216):
        for layer in range(2):
            value = uv[frame, layer]
            if (frame + layer * 9) % 18 == 0:
                if value.any():
                    raise ValueError("UV reset must be zero")
                continue
            # The nonzero layer at frame zero is absolute. Later frames use
            # both signed flow components, with byte wrapping on reconstruction.
            predictor = 0
            if frame:
                step = (38 * velocity[frame] + 67) // 135
                predictor = uv[frame - 1, layer].astype(np.int16) - step
            residuals.append((value - predictor).astype(np.uint8).tobytes())
    if len(residuals) != 408:
        raise ValueError("Unexpected number of UV maps")
    return b"".join(residuals)


def payloads():
    reef, drift = source("reef"), source("drift")
    flow = reef[:216 * 32768].reshape(216, 128, 128, 2)
    pulses = reef[216 * 32768:-432 * 8192]
    uv_delta = reef[-432 * 8192:].reshape(216, 2, 64, 64, 2)
    uv = np.cumsum(uv_delta, axis=2, dtype=np.uint8)
    column = drift.reshape(216, 64, 64, 4)
    velocity = np.cumsum(column, axis=0, dtype=np.uint8)[..., :2].astype(np.int16) - 128
    parts = {
        "reef": [flow[..., 0].tobytes(), sparse(flow[..., 1]), pulses.tobytes(), encode_uv(uv, velocity)],
        "drift": [column[..., :2].tobytes(), sparse(column[..., 2]), sparse(column[..., 3])],
    }
    sizes = {"reef": [3538944, 1515560, 2048000, 3342336], "drift": [1769472, 723680, 569024]}
    for name, sections in parts.items():
        if [len(part) for part in sections] != sizes[name]:
            raise ValueError(f"Unexpected {name} section sizes")
        raw = b"".join(sections)
        if sha256(raw).hexdigest() != PACKED[name]:
            raise ValueError(f"Unexpected {name} payload digest")
        yield name, raw


def compress(raw):
    # Fix the timestamp, filename and OS byte across Python and platform versions.
    buffer = BytesIO()
    with gzip.GzipFile(filename="", mode="wb", compresslevel=9, fileobj=buffer, mtime=0) as writer:
        writer.write(raw)
    result = buffer.getvalue()
    if result[:10] != bytes.fromhex("1f8b08000000000002ff") or gzip.decompress(result) != raw:
        raise ValueError("Invalid gzip header or payload")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Compare the existing compressed files without writing")
    args = parser.parse_args()
    files = {}
    for name, data in payloads():
        path = LAB / f"{name}-fields-{PACKED[name][:12]}.gz"
        files[path] = lab_gzip(data, path, args.check, compress)
    for path, encoded in files.items():
        if args.check:
            if path.read_bytes() != encoded:
                raise ValueError(f"Compressed file mismatch in {path.name}")
        else:
            path.write_bytes(encoded)
        print(path.name, len(encoded))


if __name__ == "__main__":
    main()
