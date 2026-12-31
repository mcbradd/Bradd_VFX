"""Extract the adult male left hand from MakeHuman's CC0 mesh, targets and weights.

Source: https://github.com/makehumancommunity/mpfb2
Run with Python and NumPy:
    python import_hand.py PATH_TO_MPFB2_CHECKOUT OUTPUT.npz

P holds vertices in millimetres, J holds four landmarks per digit (thumb
through little finger), F indexes quads into P, and W follows BONES.
"""

import argparse
from collections import defaultdict
from hashlib import sha1
import json
from pathlib import Path

import numpy as np


# Git blob IDs from mpfb2 commit 894957c40086d0751655c05fd75554014d186503.
# Check the actual files so a sparse checkout or local edits cannot silently
# change the mesh, target deltas or weight indices.
SOURCE_FILES = {
    "3dobjs/base.obj": "d26635e9326e3cca30778fd7b9c00062b03cce09",
    "rigs/standard/weights.default.json": "1328020289b65b019f0881841bf40418c315fef7",
    "targets/macrodetails/african-male-young.target.gz": "9766ea5744d25cbe5fac564ec5c2a67c2020d78e",
    "targets/macrodetails/asian-male-young.target.gz": "bdf5b7e7c91df84ef277e312d9809ee62475f2c4",
    "targets/macrodetails/caucasian-male-young.target.gz": "a422546d7026c93e17f04679249f5c7e2d3b7800",
}
BONES = (
    "finger1-1.L", "finger1-2.L", "finger1-3.L",
    "finger2-1.L", "finger2-2.L", "finger2-3.L",
    "finger3-1.L", "finger3-2.L", "finger3-3.L",
    "finger4-1.L", "finger4-2.L", "finger4-3.L",
    "finger5-1.L", "finger5-2.L", "finger5-3.L",
    "metacarpal1.L", "metacarpal2.L", "metacarpal3.L", "metacarpal4.L",
    "wrist.L",
)


def read_mesh(data):
    groups = defaultdict(list)
    vertices = []
    for line in (data / "3dobjs/base.obj").read_text(encoding="utf-8").splitlines():
        if line.startswith("v "):
            vertices.append(list(map(float, line.split()[1:])))
        elif line.startswith("g "):
            group = line[2:].strip()
        elif line.startswith("f "):
            groups[group].append([int(item.split("/")[0]) - 1 for item in line.split()[1:]])

    points = np.array(vertices)
    # Blend the three young adult male targets equally, in source order.
    for ancestry in ("african", "asian", "caucasian"):
        target = np.loadtxt(data / f"targets/macrodetails/{ancestry}-male-young.target.gz")
        points[target[:, 0].astype(int)] += target[:, 1:] / 3
    return points * 100, groups  # Decimetres to millimetres.


def unit(vector):
    return vector / np.linalg.norm(vector)


def wrist_space(points, groups):
    def center(name):
        return points[np.unique(groups["joint-l-" + name])].mean(0)

    wrist = center("hand")
    joints = np.array([
        [center(f"finger-{digit}-{joint}") for joint in range(1, 5)]
        for digit in range(1, 6)
    ])
    # Positive Y points toward the wrist. Orthogonalize the index-to-little
    # finger axis against Y to keep the original right-handed basis.
    y = unit(wrist - joints[1:, 0].mean(0))
    x = unit(joints[4, 0] - joints[1, 0])
    z = unit(np.cross(x, y))
    basis = np.stack([np.cross(y, z), y, z], axis=1)
    return (points - wrist) @ basis, (joints - wrist) @ basis


def extract_hand(checkout):
    data = checkout / "src/mpfb/data"
    for relative, expected in SOURCE_FILES.items():
        path = data / relative
        content = path.read_bytes()
        header = f"blob {len(content)}\0".encode("ascii")
        if sha1(header + content).hexdigest() != expected:
            raise ValueError(f"File differs from pinned MPFB2 revision: {path}")

    points, groups = read_mesh(data)
    local, joints = wrist_space(points, groups)
    weights_path = data / "rigs/standard/weights.default.json"
    weights = json.loads(weights_path.read_text(encoding="utf-8"))["weights"]
    body = np.asarray(groups["body"])
    hand_ids = np.unique([index for bone in BONES for index, _ in weights[bone]])
    # Retain complete skin quads within 230 mm of the wrist. Sorted source
    # indices preserve the vertex order used by the glove construction.
    inside = np.linalg.norm(local[body].mean(1), axis=-1) < 230
    faces = body[np.isin(body, hand_ids).all(1) & inside]
    indices = np.unique(faces)
    skin = np.zeros((len(indices), len(BONES)))
    for column, bone in enumerate(BONES):
        entries = np.array(weights[bone])
        selected = entries[np.isin(entries[:, 0], indices)]
        skin[np.searchsorted(indices, selected[:, 0]), column] = selected[:, 1]
    skin /= np.maximum(skin.sum(1)[:, None], 1e-6)
    return dict(P=local[indices], J=joints, F=np.searchsorted(indices, faces), W=skin)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("checkout", type=Path, help="MPFB2 checkout root")
    parser.add_argument("output", type=Path, help="Destination .npz file")
    args = parser.parse_args()
    np.savez(args.output, **extract_hand(args.checkout))
