"""Verify the Ashfall operator export at every 24 fps exposure.

Run from the repository root with Python, NumPy and SciPy installed.
"""
import json
import sys
from pathlib import Path
from time import perf_counter

import numpy as np
from scipy.spatial.transform import Rotation

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "arm"))
from verify import read_glb

ROOT = Path("studies/ashfall")
FRAMES = 361


def motion(doc, read):
    skin, = doc["skins"]
    nodes = doc["nodes"]
    names = [nodes[i]["name"] for i in skin["joints"]]
    joints = doc["extras"]["joints"]
    assert names == list(joints) and len(set(names)) == len(names)
    assert skin["joints"] == list(range(len(names)))
    assert nodes[-1] == dict(name="Operator", mesh=0, skin=0)
    assert doc["scenes"][doc["scene"]]["nodes"] == [0, len(names)]
    layout = json.loads((ROOT / "operator-buffer.js").read_text().splitlines()[0].split("=", 1)[1])
    assert names == layout["palette"], "Runtime joint order differs from GLB"
    assert doc["extras"]["poses"] == dict(frames=FRAMES, fps=24)
    animation, = doc["animations"]
    tracks = {}
    for channel in animation["channels"]:
        target = channel["target"]
        key = target["node"], target["path"]
        assert key not in tracks and key[0] in skin["joints"] and key[1] in ("translation", "rotation")
        sampler = animation["samplers"][channel["sampler"]]
        assert sampler.get("interpolation", "LINEAR") == "LINEAR"
        np.testing.assert_allclose(read(sampler["input"]), np.arange(FRAMES) / 24, atol=1e-6, rtol=0)
        tracks[key] = read(sampler["output"])
        assert len(tracks[key]) == FRAMES

    world = np.tile(np.eye(4), (FRAMES, len(names), 1, 1))
    parents = {}
    for i, name in enumerate(names):
        node = nodes[i]
        assert "matrix" not in node and np.allclose(node.get("scale", 1), 1)
        for child in node.get("children", []):
            assert child not in parents and i < child < len(names)
            parents[child] = i
        assert joints[name]["parent"] == (names[parents[i]] if i in parents else None)
        q = np.broadcast_to(tracks.get((i, "rotation"), node.get("rotation", [0, 0, 0, 1])), (FRAMES, 4))
        assert np.max(abs(np.linalg.norm(q, axis=1) - 1)) < 1e-6
        assert np.all((q[1:] * q[:-1]).sum(1) >= 0)
        world[:, i, :3, :3] = Rotation.from_quat(q).as_matrix()
        world[:, i, :3, 3] = tracks.get((i, "translation"), node["translation"])
        if i in parents:
            world[:, i] = world[:, parents[i]] @ world[:, i]

    bind = read(skin["inverseBindMatrices"]).reshape(-1, 4, 4).swapaxes(-1, -2)
    expected = np.tile(np.eye(4), (len(names), 1, 1))
    expected[:, :3, 3] = -np.array([joints[k]["origin"] for k in names]) / 1000
    np.testing.assert_allclose(bind, expected, atol=1e-7, rtol=0)
    axis = np.diag([1, -1, -1, 1])
    take = np.fromfile(ROOT / "take.bin", "<f4").reshape(world.shape).swapaxes(-1, -2)
    error = abs(axis @ world @ bind @ axis - take).max()
    r = take[..., :3, :3].astype(float)
    orthogonal = abs(r.swapaxes(-1, -2) @ r - np.eye(3)).max()
    determinant = abs(np.linalg.det(r) - 1).max()
    print(f"{len(names)} joints, {FRAMES} frames, {len(tracks)} tracks, max matrix error {error:.3g}, "
          f"orthogonality {orthogonal:.3g}, determinant error {determinant:.3g}")
    assert max(error, orthogonal, determinant) < 1e-6
    step = np.linalg.norm(np.diff(world[..., :3, 3], axis=0), axis=-1) * 1000
    turn = Rotation.from_matrix((r[1:] @ r[:-1].swapaxes(-1, -2)).reshape(-1, 3, 3))
    for unit, values in [("mm", step), ("degrees", np.degrees(turn.magnitude()).reshape(step.shape))]:
        f, j = np.unravel_index(values.argmax(), values.shape)
        print(f"Peak joint step {values[f, j]:.3f} {unit}, {names[j]} at {f}->{f+1}")
    return names, axis @ take @ axis


def geometry(doc, read, names, matrices):
    primitive, = doc["meshes"][0]["primitives"]
    attrs = {k: read(i) for k, i in primitive["attributes"].items()}
    points = attrs["POSITION"] * 1000
    bones, weights = attrs["JOINTS_0"], attrs["WEIGHTS_0"]
    indices = read(primitive["indices"])
    assert bones.shape == weights.shape == (len(points), 4)
    assert bones.max() < len(names) and weights.min() >= 0
    assert abs(weights.sum(1) - 1).max() < 1e-6
    for i in range(1, 4):
        assert not np.any((weights[:, i:i+1] > 0) & (weights[:, :i] > 0) &
                          (bones[:, i:i+1] == bones[:, :i]))
    parts = doc["extras"]["parts"]
    assert len({part[0] for part in parts}) == len(parts)
    labels = np.empty(len(points), dtype=int)
    rigid = np.zeros(len(points), dtype=bool)
    corner = vertex = 0
    for i, (name, material, first, count, start, size, owner) in enumerate(parts):
        assert (first, start) == (corner, vertex) and material and count % 3 == 0
        corner += count
        vertex += size
        assert np.array_equal(np.unique(indices[first:corner]), np.arange(start, vertex)), name
        labels[start:vertex] = i
        if owner:
            rigid[start:vertex] = True
            assert np.all(weights[start:vertex] == [1, 0, 0, 0]), name
            assert np.all(bones[start:vertex, 0] == names.index(owner)), name
    assert (corner, vertex) == (len(indices), len(points))
    print(f"{len(parts)} parts, {sum(bool(p[-1]) for p in parts)} rigid, {vertex} vertices, "
          f"{corner//3} triangles, {rigid.sum()} rigid vertices, {(weights[:, 1:] > 0).any(1).sum()} blended")

    tris = indices.reshape(-1, 3)
    edges = np.unique(np.sort(np.concatenate([tris[:, [i, (i+1)%3]] for i in range(3)]), axis=1), axis=0)
    a, b = edges.T
    rest = np.linalg.norm(points[a] - points[b], axis=1)
    assert rest.min() > 0
    low, high, speed, spike = (float("inf"),), (0,), (0,), (0,)
    drift = edge_drift = 0
    previous = velocity = None
    # Precompute the homogeneous points in millimetres for each active influence.
    homogeneous = np.column_stack((points, np.full(len(points), 1000)))
    influences = []
    for k in range(4):
        ids = np.flatnonzero(weights[:, k])
        if len(ids):
            influences.append((ids, bones[ids, k], weights[ids, k, None] * homogeneous[ids]))
    rigid_points = points[rigid]
    owners = bones[rigid, 0]
    for f, palette in enumerate(matrices):
        posed = np.zeros_like(points, dtype=float)
        for ids, joint, vec in influences:
            posed[ids] += (palette[joint, :3] @ vec[..., None])[..., 0]
        lengths = np.linalg.norm(posed[a] - posed[b], axis=1)
        ratios = lengths / rest
        # Undo only translation and rotation, so scaling cannot cancel itself out.
        local = posed[rigid] - 1000 * palette[owners, :3, 3]
        restored = np.einsum("nji,nj->ni", palette[owners, :3, :3], local)
        drift = max(drift, np.linalg.norm(restored - rigid_points, axis=1).max())
        for mode in ("min", "max"):
            i = ratios.argmin() if mode == "min" else ratios.argmax()
            record = (float(ratios[i]), f, parts[labels[a[i]]][0])
            if mode == "min":
                low = min(low, record)
            else:
                high = max(high, record)
        edge_drift = max(edge_drift, abs(lengths[rigid[a]] - rest[rigid[a]]).max())
        if previous is not None:
            delta = posed - previous
            for values in [delta] if velocity is None else [delta, delta - velocity]:
                length = np.linalg.norm(values, axis=1)
                i = length.argmax()
                record = (float(length[i]), f, parts[labels[i]][0])
                if values is delta:
                    speed = max(speed, record)
                else:
                    spike = max(spike, record)
            velocity = delta
        previous = posed
    print(f"Edge ratios {low} to {high}, rigid edge drift {edge_drift:.6f} mm, vertex drift {drift:.6f} mm")
    print(f"Peak vertex step (mm, frame, part) {speed}, second difference {spike}")
    assert max(edge_drift, drift) <= .1 and low[0] > 0


if __name__ == "__main__":
    start = perf_counter()
    doc, read, digest = read_glb(ROOT / "astronaut.glb")
    print("GLB", digest)

    geometry(doc, read, *motion(doc, read))
    print(f"Elapsed {perf_counter() - start:.2f}s")
