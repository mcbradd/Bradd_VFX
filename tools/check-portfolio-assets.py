"""Inspect selected portfolio GLBs and optionally test glTF Transform in a temporary directory.

Run from the Pages checkout with Python 3.10+. For the optional trial pass
--transform-dir pointing to a separate Node project containing @gltf-transform
core, extensions and functions at 4.5.1. The utility never writes to an input.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SALT = Path("studies/realtime/data/salt-circuit")
CANOPY = Path("terrain/data/entities/ent_canopy_shade_a")
SAMPLES = [
    *(p.relative_to(ROOT) for p in sorted((ROOT / "atelier/salt-circuit/media").glob("*.glb"))),
    *(p.relative_to(ROOT) for p in sorted((ROOT / SALT).rglob("*.glb"))),
    *(Path("terrain/data") / area / name for area in ("anza_borrego_01", "st_helens_01")
      for name in ("startup_quadrant_0.glb", "terrain_c0_0_lod0.glb", "terrain_c0_0_lod4.glb")),
    *(CANOPY / f"ent_canopy_shade_a_LOD{level}.glb" for level in range(3)),
]
COMPONENT_BYTES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inspect(path):
    raw = path.read_bytes()
    magic, version, size, json_size, kind = struct.unpack_from("<4sIII4s", raw)
    if (magic, version, size, kind) != (b"glTF", 2, len(raw), b"JSON"):
        raise ValueError(f"Invalid GLB header in {path}")
    doc = json.loads(raw[20:20 + json_size])
    binary_size, kind = struct.unpack_from("<I4s", raw, 20 + json_size)
    data = memoryview(raw)[28 + json_size:]
    if kind != b"BIN\0" or len(data) != binary_size or len(doc["buffers"]) != 1:
        raise ValueError(f"Expected a single embedded buffer in {path}")
    views = []
    for view in doc["bufferViews"]:
        start = view.get("byteOffset", 0)
        end = start + view["byteLength"]
        if view["buffer"] != 0 or start < 0 or end > len(data):
            raise ValueError(f"Invalid buffer view in {path}")
        views.append(data[start:end])
    hashes = [digest(view) for view in views]
    accessors = []
    for accessor in doc["accessors"]:
        if "sparse" in accessor:
            raise ValueError(f"Sparse accessor in {path}")
        view = doc["bufferViews"][accessor["bufferView"]]
        payload = views[accessor["bufferView"]]
        offset = accessor.get("byteOffset", 0)
        width = WIDTH[accessor["type"]] * COMPONENT_BYTES[accessor["componentType"]]
        stride = view.get("byteStride", width)
        count = accessor["count"]
        if offset < 0 or stride < width or offset + (count - 1) * stride + width > len(payload):
            raise ValueError(f"Invalid accessor bounds in {path}")
        if stride == width:
            values = payload[offset:offset + count * width]
        else:
            values = b"".join(payload[i:i + width] for i in range(offset, offset + stride * count, stride))
        accessors.append((accessor["type"], accessor["componentType"], count,
                          accessor.get("normalized", False), digest(values)))
    geometry = []
    attributes = set()
    triangles = 0
    for mesh in doc["meshes"]:
        for primitive in mesh["primitives"]:
            attrs = primitive["attributes"]
            attributes.update(attrs)
            indices = accessors[primitive["indices"]] if "indices" in primitive else None
            mode = primitive.get("mode", 4)
            if mode == 4:
                triangles += (indices or accessors[attrs["POSITION"]])[2] // 3
            geometry.append((mode, indices, {k: accessors[v] for k, v in attrs.items()},
                             primitive.get("material"), primitive.get("targets")))
    images = [(i["mimeType"], hashes[i["bufferView"]]) for i in doc.get("images", [])]
    # Compare material and texture bindings conservatively, retaining sampler choices.
    bindings = [doc.get(key, []) for key in ("materials", "textures", "samplers")]
    scene = [doc.get(key) for key in ("scene", "scenes", "nodes", "skins", "animations", "extras")]
    extensions = [sorted(doc.get(key, [])) for key in ("extensionsUsed", "extensionsRequired")]
    stats = dict(bytes=len(raw), sha256=digest(raw), triangles=triangles, views=len(views),
                 duplicates=len(views) - len(set(hashes)), attributes=sorted(attributes),
                 images=[i[0] for i in images], extensions=extensions[0])
    # The Salt Circuit reader uses typed arrays directly and cannot decode interleaved data.
    stats["strides"] = {name: doc["bufferViews"][doc["accessors"][index]["bufferView"]].get("byteStride")
                        for mesh in doc["meshes"] for primitive in mesh["primitives"]
                        for name, index in primitive["attributes"].items()}
    stats["packed"] = all(stride is None for stride in stats["strides"].values())
    return stats, dict(geometry=geometry, images=images, bindings=bindings, scene=scene,
                       extensions=extensions)


TRANSFORM = """
import {NodeIO, VertexLayout} from '@gltf-transform/core'
import {EXTTextureWebP, KHRMaterialsUnlit, KHRMaterialsVolume, KHRTextureTransform} from '@gltf-transform/extensions'
import {dedup, prune} from '@gltf-transform/functions'
import {readFileSync} from 'node:fs'
const io = new NodeIO().registerExtensions([EXTTextureWebP, KHRMaterialsUnlit, KHRMaterialsVolume, KHRTextureTransform])
const {files, separate} = JSON.parse(readFileSync(0, 'utf8'))
if (separate) io.setVertexLayout(VertexLayout.SEPARATE)
for (const {source, destination} of files) {
  for (const [name, operation] of [['dedup', dedup], ['prune', prune]]) {
    const doc = await io.read(source)
    await doc.transform(operation())
    await io.write(destination + '-' + name + '.glb', doc)
  }
}
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--transform-dir", type=Path)
    parser.add_argument("--separate", action="store_true", help="Write each vertex attribute to a separate buffer view")
    parser.add_argument("files", type=Path, nargs="*")
    args = parser.parse_args()
    files = args.files or SAMPLES
    with tempfile.TemporaryDirectory() as tmp:
        work = [dict(source=str((ROOT / path).resolve()), destination=str(Path(tmp) / str(i)))
                for i, path in enumerate(files)]
        originals = [inspect(Path(item["source"])) for item in work]
        if args.transform_dir:
            subprocess.run(["node", "--input-type=module", "-e", TRANSFORM],
                           input=json.dumps(dict(files=work, separate=args.separate)),
                           text=True, cwd=args.transform_dir, check=True)
        for path, item, (stats, original) in zip(files, work, originals):
            result = dict(path=path.as_posix(), original=stats)
            if args.transform_dir:
                for name in ("dedup", "prune"):
                    candidate, semantics = inspect(Path(item["destination"] + f"-{name}.glb"))
                    changed = [key for key in original if original[key] != semantics[key]]
                    if stats["strides"] != candidate["strides"]:
                        changed.append("packing")
                    result[name] = dict(bytes=candidate["bytes"], saved=stats["bytes"] - candidate["bytes"],
                                        changed=changed, strides=candidate["strides"])
                if digest(Path(item["source"]).read_bytes()) != stats["sha256"]:
                    raise RuntimeError(f"Source changed during trial: {path}")
            print(json.dumps(result))


if __name__ == "__main__":
    main()
