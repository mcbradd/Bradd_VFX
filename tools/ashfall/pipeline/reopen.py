"""Check a clean Blender import against the actual WebGL animation palette."""
from pathlib import Path
import json
import struct
import sys

import bpy
import numpy as np


def check(folder):
    path = (folder / 'astronaut.glb').resolve()
    with path.open('rb') as src:
        src.seek(12)
        length, kind = struct.unpack('<I4s', src.read(8))
        if kind != b'JSON':
            raise ValueError('Missing glTF JSON')
        doc = json.loads(src.read(length))
    nodes = doc['nodes']
    names = [nodes[i]['name'] for i in doc['skins'][0]['joints']]
    frames = doc['extras']['poses']['frames']
    take = np.fromfile(folder/'take.bin', '<f4').reshape(frames, len(names), 4, 4).swapaxes(-1, -2)
    primitive, = doc['meshes'][0]['primitives']
    count = doc['accessors'][primitive['attributes']['POSITION']]['count']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24
    status = bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=False, import_pack_images=True)
    if 'FINISHED' not in status:
        raise RuntimeError(status)
    print('Imported meshes', [(o.name,len(o.data.vertices),o.hide_get(),o.hide_render) for o in scene.objects if o.type == 'MESH'])
    obj, = [o for o in scene.objects if o.type == 'MESH' and o.find_armature() is not None]
    rig, = [o for o in scene.objects if o.type == 'ARMATURE']
    assert rig.animation_data.action
    assert count == len(obj.data.vertices)
    assert len(rig.data.bones) == len(names) and all(k in rig.data.bones for k in names)
    assert len(obj.data.uv_layers) and len(obj.data.materials)
    # Blender reads glTF in Z-up. The WebGL palette has flipped Y and Z.
    convert = np.array([[1,0,0],[0,0,-1],[0,1,0]], dtype=float)
    def coords(ob):
        points = np.empty(3*count, 'f')
        ob.data.vertices.foreach_get('co', points)
        mat = np.array(ob.matrix_world)
        return (points.reshape(-1, 3) @ mat[:3,:3].T + mat[:3,3]) @ convert.T
    rest = np.column_stack((coords(obj), np.ones(count)))
    table = np.array([names.index(g.name) for g in obj.vertex_groups])
    ids = np.zeros((count,4), 'i')
    weights = np.zeros((count,4))
    for i, vertex in enumerate(obj.data.vertices):
        for j, group in enumerate(vertex.groups):
            ids[i,j] = table[group.group]
            weights[i,j] = group.weight
    assert np.abs(weights.sum(axis=1)-1).max() < 1e-6
    samples = [0,8,11,16,19,21,41,83,103,181,192,275,320,360]
    errors = {}
    print('Import', count, len(names), len(obj.data.materials), list(rig.animation_data.action.frame_range))
    for f in samples:
        scene.frame_set(f)
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        actual = coords(evaluated)
        predicted = np.zeros_like(actual)
        for j in range(4):
            transform = take[f, ids[:,j], :3]
            predicted += weights[:,j,None] * np.einsum('ijk,ik->ij', transform, rest)
        errors[f] = float(np.max(np.linalg.norm(predicted-actual, axis=1))*1000)
    print('Maximum position difference in mm', errors, flush=True)
    if not np.isfinite(list(errors.values())).all() or max(errors.values()) >= .01:
        raise ValueError('Blender evaluated positions differ from the take by at least 0.01 mm')


if __name__ == '__main__':
    check(Path(sys.argv[sys.argv.index('--')+1]))
