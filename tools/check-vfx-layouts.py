"""Check GLB layouts consumed directly by the Ashfall and Salt Circuit viewers."""
import argparse
import base64
import json
import math
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARM = ROOT / "studies/ashfall/arm.glb"
HEAD = ROOT / "studies/realtime/data/salt-circuit/station/pilot/head.glb"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_glb(path):
    data = path.read_bytes()
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", data)
    require((magic, version, size, kind) == (b"glTF", 2, len(data), b"JSON"),
            "invalid GLB header")
    doc = json.loads(data[20:20 + length])
    size, kind = struct.unpack_from("<I4s", data, 20 + length)
    require(kind == b"BIN\0" and 28 + length + size == len(data), "invalid BIN chunk")
    return doc, memoryview(data)[28 + length:]


def packed(doc, binary, index, name, shape, components):
    """The viewers use flat typed arrays and do not advance by byteStride."""
    accessor = doc["accessors"][index]
    view = doc["bufferViews"][accessor["bufferView"]]
    component = accessor["componentType"]
    require(accessor["type"] == shape and component in components,
            f"{name}: unexpected accessor type or component")
    require("sparse" not in accessor and not accessor.get("normalized"),
            f"{name}: expected dense, unnormalized values")
    width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[shape]
    size = {5121: 1, 5123: 2, 5125: 4, 5126: 4}[component]
    stride = width * size
    actual = view.get("byteStride", stride)
    require(actual == stride,
            f"{name}: expected contiguous {stride}-byte elements, got stride {actual}")
    offset = accessor.get("byteOffset", 0)
    start = view.get("byteOffset", 0) + offset
    count = accessor["count"]
    length = count * stride
    require(view["buffer"] == 0 and count > 0 and offset >= 0 and start >= 0
            and start % size == 0 and offset + length <= view["byteLength"]
            and start + length <= len(binary), f"{name}: invalid buffer range")
    return count, binary[start:start + length]


def check_geometry(doc, binary, fields, index_types=(5123, 5125)):
    primitive = doc["meshes"][0]["primitives"][0]
    require(primitive.get("mode", 4) == 4, "expected triangles")
    vertices = None
    for name, shape, types in fields:
        count, _ = packed(doc, binary, primitive["attributes"][name], name, shape, types)
        if vertices is None:
            vertices = count
        require(count == vertices, f"{name}: vertex count differs from POSITION")
    index = primitive["indices"]
    count, data = packed(doc, binary, index, "indices", "SCALAR", index_types)
    require(count % 3 == 0, "incomplete triangle")
    component = doc["accessors"][index]["componentType"]
    indices = data.cast({5121: "B", 5123: "H", 5125: "I"}[component])
    require(max(indices) < vertices, "index outside vertex range")
    return vertices, indices


def check_arm(doc, binary):
    vertices, indices = check_geometry(doc, binary, [
        ("POSITION", "VEC3", (5126,)),
        ("JOINTS_0", "VEC4", (5121, 5123)),
        ("WEIGHTS_0", "VEC4", (5126,)),
    ], index_types=(5121, 5123, 5125))
    extras = doc["extras"]
    flags = base64.b64decode(extras["edges"], validate=True)
    require(len(flags) == len(indices) // 3 and all(flag <= 7 for flag in flags),
            "expected one three-bit edge mask per triangle")
    liner = None
    for name, _, first, count, start, size, _ in extras["parts"]:
        require(all(type(n) is int for n in (first, count, start, size))
                and first >= 0 and count > 0 and first % 3 == count % 3 == 0
                and first + count <= len(indices) and start >= 0 and size > 0
                and start + size <= vertices, f"{name}: invalid part range")
        selected = indices[first:first + count]
        require(min(selected) >= start and max(selected) < start + size,
                f"{name}: indices outside part vertices")
        if name == "Glove_Liner":
            require(liner is None, "duplicate Glove_Liner")
            liner = size
    require(liner is not None, "missing Glove_Liner")
    hand = extras["fittedHand"]
    require(isinstance(hand, list) and len(hand) == 3 * liner
            and all(type(x) in (int, float) and math.isfinite(x) for x in hand),
            "fittedHand must contain one finite XYZ per Glove_Liner vertex")
    return f"{len(extras['parts'])} parts, {len(flags)} edge masks, {liner} fitted vertices"


def check_head(doc, binary):
    vertices, indices = check_geometry(doc, binary, [
        ("POSITION", "VEC3", (5126,)),
        ("TEXCOORD_0", "VEC2", (5126,)),
        ("NORMAL", "VEC3", (5126,)),
        ("_SHALLOW", "VEC3", (5126,)),
        ("_DEEP", "VEC3", (5126,)),
    ])
    return f"{vertices} vertices, {len(indices) // 3} triangles, both diffusion attributes"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arm", type=Path, default=ARM, help="override the Ashfall GLB")
    parser.add_argument("--head", type=Path, default=HEAD, help="override the Salt Circuit GLB")
    args = parser.parse_args()
    for path, check in [(args.arm, check_arm), (args.head, check_head)]:
        try:
            summary = check(*read_glb(path))
        except (OSError, ValueError, KeyError, IndexError, TypeError, struct.error) as error:
            parser.exit(1, f"{path}: {error}\n")
        print(f"{path.name}: {summary}")


if __name__ == "__main__":
    main()
