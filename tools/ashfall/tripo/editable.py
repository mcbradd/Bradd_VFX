"""Build the editable astronaut and check the saved deformation against the GLB.

Run with Blender 5.2 from the repository root:
blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/ashfall/tripo/editable.py
Pass a temporary output after -- to stage the file outside the repository.
Use -- --verify-only [path] to compare a saved file without rebuilding it.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import sys

import bpy
import numpy as np
from mathutils import Matrix, Quaternion


ASSETS = Path(__file__).resolve().parents[3] / "studies" / "ashfall"
SOURCE = ASSETS / "astronaut.glb"
# glTF is Y-up. Blender maps +Y to +Z and +Z to -Y.
AXES = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]])


def read_glb():
    raw = SOURCE.read_bytes()
    assert struct.unpack_from("<4sII", raw) == (b"glTF", 2, len(raw))
    size, kind = struct.unpack_from("<I4s", raw, 12)
    assert kind == b"JSON"
    doc = json.loads(raw[20:20 + size])
    data_size, kind = struct.unpack_from("<I4s", raw, 20 + size)
    assert kind == b"BIN\0" and len(raw) == 28 + size + data_size
    data = memoryview(raw)[28 + size:]

    def read(index):
        a = doc["accessors"][index]
        view = doc["bufferViews"][a["bufferView"]]
        dtype = np.dtype({5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]])
        width = {"SCALAR": 1, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        start = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = view.get("byteStride", width * dtype.itemsize)
        values = np.ndarray((a["count"], width), dtype, data, start, (stride, dtype.itemsize))
        if a.get("normalized"):
            values = values / np.iinfo(dtype).max
        return values

    image_hashes = []
    for image in doc["images"]:
        view = doc["bufferViews"][image["bufferView"]]
        start = view.get("byteOffset", 0)
        image_hashes.append(hashlib.sha256(data[start:start + view["byteLength"]]).hexdigest())
    return doc, read, hashlib.sha256(raw).hexdigest(), image_hashes


def build(output, digest):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Ashfall"
    scene.render.fps = 24
    scene.render.fps_base = 1
    scene.frame_start, scene.frame_end = 0, 360
    scene.unit_settings.system = "METRIC"
    result = bpy.ops.import_scene.gltf(filepath=str(SOURCE), import_pack_images=True,
                                       merge_vertices=False, bone_heuristic="TEMPERANCE")
    assert result == {"FINISHED"}
    rig, = [obj for obj in scene.objects if obj.type == "ARMATURE"]
    suit, = [obj for obj in scene.objects if obj.type == "MESH"]
    rig.name = "Operator Rig"
    rig.data.name = "Operator Rig"
    suit.name = "Pressure Suit"
    suit.data.name = "Pressure Suit"
    rig["Source GLB SHA256"] = digest
    rig.show_in_front = True
    rig.data.display_type = "STICK"
    rig.data.show_names = False
    action = rig.animation_data.action
    action.name = "Ashfall | Window installation and recoil"
    action.use_fake_user = True
    # Round glTF float seconds back to exact authored frame boundaries.
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    keys = curve.keyframe_points
                    coords = np.empty(len(keys) * 2, np.float32)
                    keys.foreach_get("co", coords)
                    assert np.max(abs(coords[::2] - np.rint(coords[::2]))) < .001
                    coords[::2] = np.rint(coords[::2])
                    keys.foreach_set("co", coords)
                    curve.update()
    # Keep one editable action, without the importer's duplicate muted strip.
    for track in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(track)
    for collection in list(rig.data.collections):
        rig.data.collections.remove(collection)
    groups = {}
    for bone in rig.data.bones:
        name = bone.name.split(":")[-1]
        if name.startswith("Breather"):
            group = "Breather"
        elif name.startswith(("Left", "Right")):
            side = "Left" if name.startswith("Left") else "Right"
            if "Hand" in name and name != side + "Hand":
                group = side + " fingers"
            elif any(part in name for part in ("Leg", "Foot", "Toe", "Knee")):
                group = side + " leg"
            else:
                group = side + " arm"
        else:
            group = "Body"
        if group not in groups:
            groups[group] = rig.data.collections.new(group)
        groups[group].assign(bone)
    for name, collection in groups.items():
        collection.is_visible = name != "Breather" and not name.endswith("fingers")
    for frame, name in [(0, "Seal"), (36, "Release"), (111, "Launch"),
                        (181, "Impact"), (275, "Bow"), (331, "Second eruption")]:
        scene.timeline_markers.new(name, frame=frame)
    scene.frame_set(0)
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    # Open on the whole animated figure. Toggle overlays for the rig.
    center = rig.pose.bones["mixamorig:Hips"].head
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                view = area.spaces.active
                view.shading.type = "SOLID"
                view.shading.color_type = "TEXTURE"
                view.overlay.show_overlays = False
                view.region_3d.view_location = center
                view.region_3d.view_distance = 3.4
                # Look towards the visor from the front left of the lab.
                view.region_3d.view_rotation = Quaternion((0.70, 0.63, -0.22, -0.25)).normalized()
                view.region_3d.view_perspective = "PERSP"
    assert bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True) == {"FINISHED"}


def transforms(doc, read, frame):
    animation, = doc["animations"]
    nodes = doc["nodes"]
    channels = {}
    for channel in animation["channels"]:
        target = channel["target"]
        sampler = animation["samplers"][channel["sampler"]]
        times = read(sampler["input"])[:, 0] * 24
        key = np.argmin(abs(times - frame))
        assert abs(times[key] - frame) < .001
        channels[target["node"], target["path"]] = read(sampler["output"])[key]
    parents = {child: i for i, node in enumerate(nodes) for child in node.get("children", [])}

    def world(i):
        node = nodes[i]
        if "matrix" in node:
            local = np.array(node["matrix"]).reshape(4, 4).T
        else:
            q = channels.get((i, "rotation"), node.get("rotation", [0, 0, 0, 1]))
            t = channels.get((i, "translation"), node.get("translation", [0, 0, 0]))
            scale = channels.get((i, "scale"), node.get("scale", [1, 1, 1]))
            local = np.array(Matrix.LocRotScale(tuple(t), Quaternion((q[3], *q[:3])).normalized(), tuple(scale)))
        return world(parents[i]) @ local if i in parents else local

    skin, = doc["skins"]
    bind = read(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
    return np.array([world(i) for i in skin["joints"]]) @ bind


def verify(output, doc, read, digest, image_hashes):
    bpy.ops.wm.open_mainfile(filepath=str(output), load_ui=False)
    scene = bpy.context.scene
    assert (scene.frame_start, scene.frame_end, scene.render.fps) == (0, 360, 24)
    rig = bpy.data.objects["Operator Rig"]
    suit = bpy.data.objects["Pressure Suit"]
    assert rig["Source GLB SHA256"] == digest
    assert len(rig.data.bones) == len(doc["skins"][0]["joints"]) == 76
    assert tuple(rig.animation_data.action.frame_range) == (0, 360)
    assert len(rig.data.collections) == 8
    images = [img for img in bpy.data.images if img.source == "FILE"]
    assert len(images) == len(doc["images"]) and all(img.packed_file for img in images)
    assert sorted(hashlib.sha256(img.packed_file.data).hexdigest() for img in images) == sorted(image_hashes)
    assert len(suit.data.materials) and suit.data.uv_layers.active
    assert all(img.size[0] > 8 and img.size[1] > 8 for img in images)
    primitive, = doc["meshes"][0]["primitives"]
    attrs = primitive["attributes"]
    indices = read(primitive["indices"]).ravel()
    used = np.unique(indices)
    points = read(attrs["POSITION"])[used]
    weights = read(attrs["WEIGHTS_0"])[used]
    joints = read(attrs["JOINTS_0"])[used]
    assert len(suit.data.vertices) == len(points)
    assert len(suit.data.polygons) == len(indices) // 3
    print("Packed images:", [(im.name, tuple(im.size)) for im in images])
    print("Vertices:", len(points), "Triangles:", len(indices) // 3)
    worst = (0., 0)
    for frame in range(361):
        scene.frame_set(frame)
        posed = suit.evaluated_get(bpy.context.evaluated_depsgraph_get())
        coords = np.empty_like(points)
        posed.data.vertices.foreach_get("co", coords.ravel())
        matrix = np.array(posed.matrix_world)
        actual = coords @ matrix[:3, :3].T + matrix[:3, 3]
        skin = transforms(doc, read, frame)
        expected = np.zeros_like(actual)
        for column in range(4):
            m = skin[joints[:, column]]
            moved = np.einsum("ijk,ik->ij", m[:, :3, :3], points) + m[:, :3, 3]
            expected += moved * weights[:, column, None]
        error = np.linalg.norm(actual - expected @ AXES.T, axis=1) * 1000
        peak = float(error.max())
        if not np.isfinite(peak) or peak >= .05:
            raise ValueError(f"Frame {frame}, vertex {error.argmax()} differs from GLB by {peak} mm")
        worst = max(worst, (peak, frame))
    print(f"Verified {len(points):,} vertices in 361 poses. Maximum error {worst[0]:.8f} mm at frame {worst[1]}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true", help="Read the existing Blender file without saving.")
    parser.add_argument("output", nargs="?", type=Path, default=ASSETS / "operator.blend")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    output = args.output.resolve()
    doc, read, digest, image_hashes = read_glb()
    if not args.verify_only:
        build(output, digest)
    verify(output, doc, read, digest, image_hashes)
