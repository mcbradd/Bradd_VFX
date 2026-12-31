"""Read-only check for Ashfall glove supports on the delivered palette.
python check_support.py studies/ashfall
Pass --report-only for the baseline. Tests native frame samples only.
"""

from pathlib import Path
import sys, itertools, json, struct
import numpy as np
from scipy.spatial import cKDTree
from numba import njit


@njit(cache=False)
def hits(F, G):
    hit = 0
    for a in F:
        for b in G:
            skip = False
            for k in range(3):
                if min(a[0, k], a[1, k], a[2, k]) > max(
                    b[0, k], b[1, k], b[2, k]
                ) or max(a[0, k], a[1, k], a[2, k]) < min(b[0, k], b[1, k], b[2, k]):
                    skip = True
                    break
            if skip:
                continue
            e1 = b[1] - b[0]
            e2 = b[2] - b[0]
            for k in range(3):
                ray = a[(k + 1) % 3] - a[k]
                h = np.cross(ray, e2)
                det = np.dot(e1, h)
                if abs(det) < 1e-8:
                    continue
                t = a[k] - b[0]
                u = np.dot(t, h) / det
                if u < 0 or u > 1:
                    continue
                q = np.cross(t, e1)
                v = np.dot(ray, q) / det
                if v < 0 or u + v > 1:
                    continue
                r = np.dot(e2, q) / det
                if r > 0 and r < 1:
                    hit += 1
    return hit


def main(folder, stream):
    glb = (folder / "astronaut.glb").read_bytes()
    n = struct.unpack_from("<I", glb, 12)[0]
    doc = json.loads(glb[20 : 20 + n])

    def read(k):
        a = doc["accessors"][k]
        v = doc["bufferViews"][a["bufferView"]]
        assert "byteStride" not in v
        count = {"VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16, "SCALAR": 1}[a["type"]]
        dtype = {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}[a["componentType"]]
        return np.frombuffer(
            glb,
            dtype,
            a["count"] * count,
            28 + n + v.get("byteOffset", 0) + a.get("byteOffset", 0),
        ).reshape(a["count"], count)

    (skin,) = doc["skins"]
    names = np.array([doc["nodes"][i]["name"].split(":")[-1] for i in skin["joints"]])
    m = (
        np.fromfile(stream, "<f4")
        .reshape(361, len(names), 4, 4)
        .transpose(0, 1, 3, 2)
        .astype(float)
    )
    b = np.linalg.inv(
        read(skin["inverseBindMatrices"])
        .reshape(-1, 4, 4)
        .transpose(0, 2, 1)
        .astype(float)
    )[:, :, 3]
    axis = np.diag([1, -1, -1, 1])
    m = axis @ m @ axis
    (prim,) = doc["meshes"][0]["primitives"]
    attr = {k: read(v) for k, v in prim["attributes"].items()}
    xyz = attr["POSITION"]
    ids = attr["JOINTS_0"]
    w = attr["WEIGHTS_0"]
    tri = read(prim["indices"]).reshape(-1, 3)
    j = names[ids[:, 0]]
    body = np.array(
        [
            not any(k in name for k in ("Hand", "Arm", "Elbow", "Shoulder", "Breather"))
            for name in j
        ]
    )
    bodytri = tri[body[tri].all(1)]

    def at(f, k):
        i = list(names).index(k)
        return (m[f, i] @ b[i])[:3] * 1000

    first = {}
    for s in ("Left", "Right"):
        wg = np.char.startswith(j, s + "Hand")
        glove = tri[wg[tri].any(1)]
        leg = j == s + "UpLeg"
        digits = ["Thumb", "Index", "Middle", "Ring", "Pinky"]
        masks = [np.char.startswith(j, s + "Hand" + dg) for dg in digits]
        digitfaces = [tri[mask[tri].all(1)] for mask in masks]
        rows = []
        between = []
        # Check finger pairs on the entire animation. Only the closing
        # brace is scored against thigh and torso distances below.
        v = np.empty((len(xyz), 3))
        for f in range(361):
            active = wg if f < 305 else slice(None)
            mat = np.einsum("ij,ijkl->ikl", w[active], m[f, ids[active]])
            v[active] = 1000 * (
                np.einsum("ijk,ik->ij", mat[:, :3, :3], xyz[active]) + mat[:, :3, 3]
            )
            between.append(
                [
                    hits(v[x], v[y]) + hits(v[y], v[x])
                    for x, y in itertools.combinations(digitfaces, 2)
                ]
            )
            if f < 305:
                continue
            g = v[wg]
            a = v[leg]
            q = v[body & ~leg]
            dists = cKDTree(a).query(g)[0]
            hand = v[glove]
            test = v[bodytri]
            test = test[
                (
                    (test.min(1) < hand.max((0, 1))) & (test.max(1) > hand.min((0, 1)))
                ).all(1)
            ]
            count = hits(hand, test) + hits(test, hand)
            gaps = np.array([dists[mask[wg]].min() for mask in masks])
            arm, fore, hand, middle = [
                at(f, s + n) for n in ("Arm", "ForeArm", "Hand", "HandMiddle1")
            ]

            def deg(a, b):
                return np.degrees(
                    np.arccos(
                        np.clip(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)), -1, 1)
                    )
                )

            rows.append(
                [
                    f,
                    dists.min(),
                    sum(dists < 7),
                    count,
                    cKDTree(q).query(g)[0].min(),
                    deg(hand - fore, middle - hand),
                    deg(fore - arm, hand - fore),
                    *gaps,
                ]
            )
        rows = np.array(rows)
        close = rows[rows[:, 0] >= 334]
        first[s] = next((int(row[0]) for row in rows if row[1] < 5), None)
        print(
            "digit crossings by frame",
            [(i, int(max(y))) for i, y in enumerate(between) if any(y)],
        )
        print(
            s,
            "first gap <5 mm",
            first[s],
            "max glove vs body edge crossings",
            int(rows[:, 3].max()),
            "max finger crossings",
            np.max(between),
        )
        print(
            "min body clearance",
            round(rows[:, 4].min(), 2),
            "max wrist bend",
            round(rows[:, 5].max(), 2),
            "elbow range",
            rows[:, 6].min().round(2),
            rows[:, 6].max().round(2),
        )
        print(
            "f334-360 nearest vertex mm range",
            close[:, 1].min().round(2),
            close[:, 1].max().round(2),
            "min samples under 7 mm",
            int(close[:, 2].min()),
            "peak digit gaps thumb to pinky",
            close[:, 7:].max(0).round(2),
        )
        if "--report-only" not in sys.argv:
            assert np.max(between) == 0
            assert (
                rows[:, 3].max() == 0
                and rows[:, 4].min() > 20
                and rows[:, 5].max() < 45
                and close[:, 1].max() < 5
            )
            assert (close[:, 7:] < 7).sum(1).min() >= (3 if s == "Left" else 4)
    if "--report-only" not in sys.argv:
        assert first["Right"] < first["Left"]


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    stream = folder / "take.bin"
    if "--stream" in sys.argv:
        stream = Path(sys.argv[sys.argv.index("--stream") + 1])
    main(folder, stream)
