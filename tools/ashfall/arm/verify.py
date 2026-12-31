"""Audit the delivered arm GLB at each authored 24 fps sample against the source.

Run from the repository root: python tools/ashfall/arm/verify.py --work ../AshEvidence/arm
The split mapping is a trusted local build artifact. All measurements are in mm.
"""
import argparse
import hashlib
import json
import pickle
import struct
import time
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation

import glove
import model


def read_glb(path):
    raw = path.read_bytes()
    assert struct.unpack_from("<4sII", raw) == (b"glTF", 2, len(raw))
    length, kind = struct.unpack_from("<I4s", raw, 12)
    assert kind == b"JSON"
    doc = json.loads(raw[20:20 + length])
    length, kind = struct.unpack_from("<I4s", raw, 20 + length)
    assert kind == b"BIN\0"
    data = memoryview(raw)[len(raw) - length:]

    def read(index):
        accessor = doc["accessors"][index]
        view = doc["bufferViews"][accessor["bufferView"]]
        assert view["buffer"] == 0 and "sparse" not in accessor
        dtype = np.dtype({5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[
            accessor["componentType"]])
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[accessor["type"]]
        stride = view.get("byteStride", width * dtype.itemsize)
        start = accessor.get("byteOffset", 0)
        count = accessor["count"]
        assert start + stride * (count - 1) + width * dtype.itemsize <= view["byteLength"]
        result = np.ndarray((count, width), dtype, data, view.get("byteOffset", 0) + start,
                            (stride, dtype.itemsize))
        if accessor.get("normalized"):
            result = result / np.iinfo(dtype).max
        assert np.isfinite(result).all()
        return result[:, 0] if width == 1 else result

    return doc, read, hashlib.sha256(raw).hexdigest()


def decode_motion(doc, read):
    """Evaluate the GLB hierarchy and column-major inverse binds independently."""
    nodes = doc["nodes"]
    skin, = doc["skins"]
    joints = skin["joints"]
    names = [nodes[i]["name"] for i in joints]
    assert set(names) == set(model.joints) and len(names) == len(model.joints)
    parent = {}
    for i, node in enumerate(nodes):
        assert "matrix" not in node
        for child in node.get("children", []):
            assert child not in parent
            parent[child] = i
    for i in joints:
        expected = model.joints[nodes[i]["name"]]["parent"]
        assert (nodes[parent[i]]["name"] if i in parent else None) == expected
    mesh, = [i for i, node in enumerate(nodes) if node.get("skin") == 0]
    assert nodes[mesh]["mesh"] == 0 and mesh not in parent
    assert set(doc["scenes"][doc["scene"]]["nodes"]) == {skin["skeleton"], mesh}
    animation, = doc["animations"]
    frames = np.arange(201) / 24
    tracks = {}
    for channel in animation["channels"]:
        target = channel["target"]
        key = target["node"], target["path"]
        assert key not in tracks and key[0] in joints and key[1] in ("translation", "rotation", "scale")
        sample = animation["samplers"][channel["sampler"]]
        assert sample.get("interpolation", "LINEAR") == "LINEAR"
        assert np.allclose(read(sample["input"]), frames, atol=1e-6, rtol=0)
        tracks[key] = read(sample["output"])
    bind = read(skin["inverseBindMatrices"]).astype(float).reshape(-1, 4, 4).transpose(0, 2, 1)
    bind[:, :3, 3] *= 1000
    assert len(bind) == len(joints)
    assert np.allclose(bind[:, 3], [0, 0, 0, 1])

    def evaluate(animated):
        world = {}
        def transform(i):
            if i in world:
                return world[i]
            def field(key, default):
                if animated and (i, key) in tracks:
                    return tracks[i, key].astype(float)
                return np.tile(nodes[i].get(key, default), (len(frames) if animated else 1, 1))
            rotation = field("rotation", [0, 0, 0, 1])
            assert np.max(np.abs(np.linalg.norm(rotation, axis=1) - 1)) < 1e-6
            local = np.tile(np.eye(4), (len(rotation), 1, 1))
            local[:, :3, :3] = Rotation.from_quat(rotation).as_matrix() * field("scale", [1, 1, 1])[:, None]
            local[:, :3, 3] = field("translation", [0, 0, 0]) * 1000
            world[i] = transform(parent[i]) @ local if i in parent else local
            return world[i]
        assert np.allclose(transform(mesh), np.eye(4))
        return np.stack([transform(i) for i in joints], axis=1) @ bind

    rest_error = np.abs(evaluate(False) - np.eye(4)).max()
    assert rest_error < .001
    return names, evaluate(True), float(rest_error)


def geometry(doc, read, split, names):
    primitive, = doc["meshes"][0]["primitives"]
    assert primitive.get("mode", 4) == 4
    attrs = {key: read(index) for key, index in primitive["attributes"].items()}
    xyz = attrs["POSITION"].astype(float) * 1000
    weights = attrs["WEIGHTS_0"].astype(float)
    bones = attrs["JOINTS_0"]
    indices = read(primitive["indices"])
    assert all(len(array) == len(xyz) for array in attrs.values())
    assert bones.max() < len(names) and weights.min() >= 0 and weights.max() <= 1
    weight_error = np.abs(weights.sum(axis=1) - 1).max()
    assert weight_error < 1e-6
    assert np.max(np.abs(np.linalg.norm(attrs["NORMAL"], axis=1) - 1)) < 1e-6
    assert np.all(np.abs(attrs["TANGENT"][:, 3]) == 1)
    assert np.all((attrs["TEXCOORD_0"] >= 0) & (attrs["TEXCOORD_0"] <= 1))
    source = {key: np.concatenate([p[key] for p in model.parts])
              for key in ("verts", "weights", "bones")}
    joint_order = np.array([list(model.joints).index(name) for name in names])
    ranges = {}
    mapping = []
    vertex = triangle = original = 0
    for part, item, meta in zip(model.parts, split, doc["extras"]["parts"], strict=True):
        name, material, first, count, start, length, owner = meta
        assert (name, material, owner) == (part["name"], part["material"], part["rigid"])
        assert name == item["name"] and name not in ranges
        assert (first, start, length, count) == (triangle, vertex, len(item["source"]), part["triangles"].size)
        section = slice(start, start + length)
        local = indices[first:first + count].astype(int) - start
        assert local.min() >= 0 and local.max() < length
        lookup = np.asarray(item["source"], int)
        assert np.array_equal(lookup[local], part["triangles"].ravel())
        assert np.array_equal(joint_order[bones[section]], part["bones"][lookup])
        assert np.allclose(weights[section], part["weights"][lookup], atol=1e-7, rtol=0)
        if owner:
            assert np.all(weights[section, 0] == 1) and np.all(bones[section, 0] == names.index(owner))
        ranges[name] = (section, owner)
        mapping.append(lookup + original)
        original += len(part["verts"])
        vertex += length
        triangle += count
    assert vertex == len(xyz) and triangle == len(indices)
    mapping = np.concatenate(mapping)
    rest = np.linalg.norm(xyz - source["verts"][mapping], axis=1).max()
    assert rest < .001
    return xyz, bones, weights, source, mapping, ranges, float(weight_error), float(rest)


def section_areas(sleeve):
    """Projected material-ring area, using the ring's own vector-area normal."""
    rings = sleeve.reshape(-1, 40, 3)
    centered = rings - rings.mean(axis=1, keepdims=True)
    return np.linalg.norm(np.cross(centered, np.roll(centered, 1, axis=1)).sum(axis=1), axis=1) / 2


def contacts(loaded, ranges, hand):
    # Fixed world cylinder established by the initial hand palette, not by
    # the moving hand at each subsequent frame.
    center = hand[:3, :3] @ glove.JAMB + hand[:3, 3]
    axis = hand[:3, 0]
    report = {}
    for name, (section, _) in ranges.items():
        if not name.startswith("Glove_") or not name.endswith("Pad"):
            continue
        points = loaded[:, section] - center
        radial = points - (points @ axis)[..., None] * axis
        gaps = np.linalg.norm(radial, axis=2) - glove.JAMB_RADIUS
        sample = int(np.argmin(gaps[0]))
        direction = radial[0, sample] / np.linalg.norm(radial[0, sample])
        motion = points[:, sample] - points[0, sample]
        tangent = motion - (motion @ direction)[:, None] * direction
        report[name] = dict(vertex=section.start + sample, loaded=name != "Glove_HeelPad",
                            initial_gap_mm=float(gaps[0, sample]), min_gap_mm=float(gaps[:, sample].min()),
                            max_gap_mm=float(gaps[:, sample].max()),
                            max_tangent_slide_mm=float(np.linalg.norm(tangent, axis=1).max()))
    assert len(report) == 7
    return dict(frames=[0, 15], cylinder_center_mm=center.tolist(), axis=axis.tolist(),
                radius_mm=glove.JAMB_RADIUS, samples=report)


def verify(path, work, split=None):
    start = time.perf_counter()
    model.build()
    doc, read, digest = read_glb(path)
    names, animation, bind_error = decode_motion(doc, read)
    if split is None:
        split = pickle.loads((work / "split.pkl").read_bytes())
    xyz, bones, weights, source, mapping, ranges, weight_error, rest = geometry(doc, read, split, names)
    # Verify the inspector uses the corresponding male fitting point
    # at every UV split, in the exact order of the animated outer shell.
    liner = next(p for p in split if p['name']=='Glove_Liner')
    fitted = np.array(doc['extras']['fittedHand']).reshape(-1,3)*1000
    np.testing.assert_allclose(fitted,glove.fit()[0][liner['source']],rtol=0,atol=.000051)
    rigid = np.zeros(len(xyz), bool)
    for section, owner in ranges.values():
        if owner:
            rigid[section] = True
    owners = bones[rigid, 0]
    rotations = animation[:, :, :3, :3]
    singular = np.linalg.svd(rotations[:, np.unique(owners)], compute_uv=False)
    assert np.all(np.linalg.det(rotations) > 0)
    max_scale = float(np.abs(singular - 1).max())
    loaded, areas, frames = [], {}, []
    max_drift = max_error = total = 0.
    jamb = animation[0,names.index("hand")]
    center = jamb[:3,:3] @ glove.JAMB + jamb[:3,3]
    axis = jamb[:3,0]
    hand_indices = np.concatenate([np.arange(s.start,s.stop) for name,(s,_) in ranges.items() if name.startswith("Glove_")])
    sleeve = ranges["Pressure_Sleeve"][0]
    ring_order = np.unique(mapping[sleeve], return_index=True)[1] + sleeve.start
    for frame, palette in enumerate(animation):
        reference = model.skin(source, model.palette(model.pose(model.control(frame))))
        # Evaluate linear blend skinning directly from each binary influence.
        actual = np.zeros_like(xyz)
        for slot in range(4):
            active = weights[:, slot] > 0
            matrices = palette[bones[active, slot]]
            transformed = np.einsum("nij,nj->ni", matrices[:, :3, :3], xyz[active]) + matrices[:, :3, 3]
            actual[active] += transformed * weights[active, slot, None]
        errors = np.linalg.norm(actual - reference[mapping], axis=1)
        total += errors @ errors
        max_error = max(max_error, float(errors.max()))
        local = np.einsum("nji,nj->ni", palette[owners, :3, :3], actual[rigid] - palette[owners, :3, 3])
        drift = float(np.linalg.norm(local - xyz[rigid], axis=1).max())
        max_drift = max(max_drift, drift)
        frames.append(dict(frame=frame, max_mm=float(errors.max()), rms_mm=float(np.sqrt(np.mean(errors**2))),
                           rigid_drift_mm=drift))
        rel=actual[hand_indices]-center
        along=rel @ axis
        radial=np.linalg.norm(rel-along[:,None]*axis,axis=1)
        distance=np.column_stack((radial-glove.JAMB_RADIUS, np.abs(along-15)-64))
        sdf=np.linalg.norm(np.maximum(distance,0),axis=1)+np.minimum(np.max(distance,axis=1),0)
        frames[-1]['jamb_vertex_gap_mm']=float(sdf.min())
        if frame <= 15:
            loaded.append(actual)
        if frame in (90, 130, 148):
            areas[frame] = section_areas(actual[ring_order])
    sections = {}
    for frame in (130, 148):
        delta = 100 * (areas[frame] / areas[90] - 1)
        sections[str(frame)] = dict(twist_degrees=float(model.control(frame)[2]),
                                    worst_loss_percent=float(max(0, -delta.min())),
                                    worst_ring=int(delta.argmin()), delta_percent=delta.tolist())
    contact = contacts(np.asarray(loaded), ranges, animation[0, names.index("hand")])
    report = dict(sha256=digest, vertices=len(xyz), parts=len(ranges), joints=len(names),
                  max_weight_sum_error=float(weight_error), max_inverse_bind_error=bind_error,
                  rest_max_mm=rest, animated_max_mm=max_error, animated_rms_mm=float(np.sqrt(total / (len(xyz) * len(animation)))),
                  rigid_parts=sum(bool(owner) for _, owner in ranges.values()),
                  rigid_max_scale_error=max_scale, rigid_max_drift_mm=max_drift,
                  sleeve=dict(reference_frame=90, reference_area_mm2=areas[90].tolist(), comparisons=sections),
                  contact=contact, frames=frames, elapsed_seconds=round(time.perf_counter() - start, 3))
    (work / "verify.json").write_text(json.dumps(report, indent=2, allow_nan=False), encoding="utf-8")
    print(f"201 samples: max {max_error:.6f} mm, RMS {report['animated_rms_mm']:.6f} mm, "
          f"rigid drift {max_drift:.6f} mm, scale error {max_scale:.2e}, {report['elapsed_seconds']} s")
    print("Section losses (%):", {key: value["worst_loss_percent"] for key, value in sections.items()})
    print("Pad gaps (mm):", {key: round(value["initial_gap_mm"], 3) for key, value in contact["samples"].items()})
    closest=min(frames,key=lambda f:f['jamb_vertex_gap_mm'])
    print('Closest glove vertex to jamb', closest['jamb_vertex_gap_mm'],'at',closest['frame'])
    assert max_error<.01 and max_scale<1e-5 and max_drift<.1
    assert all(section['worst_loss_percent'] < 5 for section in sections.values())
    assert all(v['max_gap_mm']<=2 and v['min_gap_mm']>=-2 and v['max_tangent_slide_mm']<=2 for v in contact['samples'].values() if v['loaded'])
    assert closest['jamb_vertex_gap_mm']>=-.05
    print(work / "verify.json")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--work", type=Path, required=True)
    parser.add_argument("--glb", type=Path, default=Path(__file__).resolve().parents[3] / "studies/ashfall/arm.glb")
    args = parser.parse_args()
    verify(args.glb, args.work)
