"""Numeric UV checkpoints. Geometry, normals, tangents and skin are regenerated."""
from hashlib import sha256
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent


def digest(path):
    with path.open("rb") as f:
        from hashlib import file_digest
        return file_digest(f, "sha256").hexdigest()


def cage(parts):
    """Fingerprint the ordered unwrap inputs at their actual xatlas precision."""
    h = sha256()
    for p in parts:
        h.update(p["name"].encode() + b"\0")
        for k, dtype in (("verts", "<f4"), ("triangles", "<u4"), ("normals", "<f4")):
            h.update(len(p[k]).to_bytes(4, "little"))
            h.update(np.asarray(p[k], dtype).tobytes())
    return h.hexdigest()


def freeze(items, path):
    # Keep the chart cuts after normal fan splitting, without any pickle data.
    np.savez_compressed(path, **{
        k: np.concatenate([p[k] for p in items]) for k in ("source", "triangles", "uv")
    }, counts=np.array([len(p["source"]) for p in items], dtype="<i4"))


def restore(model, name, lock, folder=HERE):
    path = folder / lock["file"]
    if digest(path) != lock["sha256"]:
        raise ValueError(f"{name} UV checkpoint hash mismatch")
    if cage(model.parts) != lock["cage"]:
        raise ValueError(f"{name} cage changed. Generate and review a new UV checkpoint first.")
    with np.load(path, allow_pickle=False) as data:
        source, triangles, uv, counts = (data[k] for k in ("source", "triangles", "uv", "counts"))
    if not (source.dtype == triangles.dtype == np.uint32 and counts.dtype == np.int32
            and uv.dtype == np.float32 and uv.shape == (len(source), 2)
            and np.all((uv >= 0) & (uv <= 1)) and np.all(counts > 0)
            and counts.sum() == len(source)):
        raise ValueError(f"{name} invalid UV arrays")
    atlas = []
    v = f = 0
    for p, n in zip(model.parts, counts.tolist(), strict=True):
        m = len(p["triangles"])
        ids, faces = source[v:v+n], triangles[f:f+m]
        if faces.max() >= n or not np.array_equal(ids[faces], p["triangles"]):
            raise ValueError(f"UV triangle mismatch for {p['name']}")
        atlas.append((ids, faces, uv[v:v+n]))
        v += n
        f += m
    if f != len(triangles):
        raise ValueError(f"{name} trailing triangles")
    return model.split(atlas)
