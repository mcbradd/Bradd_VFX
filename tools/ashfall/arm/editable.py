"""Rebuild the editable left-arm source from the assembly interchange.

blender --background --factory-startup --python editable.py -- workdir Arm.blend
"""
import json
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector
import numpy as np


# Right-handed conversion from Y up, +Z outside to Blender Z up, -Y outside.
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
PALETTE = {
    'ceramic': (191, 180, 161, .58, 0), 'ivory': (212, 201, 183, .55, 0),
    'red': (148, 51, 30, .58, 0), 'graphite': (61, 58, 53, .52, 0),
    'edge': (76, 71, 64, .49, .62), 'steel': (126, 119, 107, .42, .86),
    'fabric': (49, 47, 44, .83, 0), 'leather': (62, 53, 46, .69, 0),
    'hood': (28, 26, 24, .87, 0),
    'rubber': (37, 35, 32, .65, 0), 'stitch': (113, 105, 92, .82, 0),
    'slot': (25, 23, 21, .87, 0), 'visor': (18, 23, 29, .13, .52),
}


def collection(parent, name):
    group = bpy.data.collections.new(name)
    parent.children.link(group)
    return group


def images(directory):
    result = {}
    for name in ('base', 'normal', 'orm'):
        path = directory / (name + '.png')
        if not path.is_file():
            continue
        image = bpy.data.images.load(str(path))
        image.colorspace_settings.name = 'sRGB' if name == 'base' else 'Non-Color'
        image.pack()
        image.filepath_raw='//textures/'+name+'.png'
        for packed in image.packed_files:
            packed.filepath='//textures/'+name+'.png'
        result[name] = image
    return result


def material(name, maps):
    m = bpy.data.materials.new(name)
    tree = m.node_tree
    shader = tree.nodes.get('Principled BSDF')
    r, g, b, roughness, metallic = PALETTE[name]
    color = tuple(((v / 255 + .055) / 1.055)**2.4 for v in (r, g, b)) + (1,)
    m.diffuse_color = color
    m.roughness, m.metallic = roughness, metallic
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic

    for key, y in [('base', 380), ('orm', 30), ('normal', -350)]:
        if key not in maps:
            continue
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.location = (-720, y)
        tex.image = maps[key]
        tex.label = key
        if key == 'base':
            tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
        elif key == 'normal':
            normal = tree.nodes.new('ShaderNodeNormalMap')
            normal.location = (-330, y)
            tree.links.new(tex.outputs['Color'], normal.inputs['Color'])
            tree.links.new(normal.outputs['Normal'], shader.inputs['Normal'])
        else:
            channels = tree.nodes.new('ShaderNodeSeparateColor')
            channels.location = (-330, y)
            channels.label = 'Occlusion Â· Roughness Â· Metallic'
            tree.links.new(tex.outputs['Color'], channels.inputs[0])
            tree.links.new(channels.outputs['Green'], shader.inputs['Roughness'])
            tree.links.new(channels.outputs['Blue'], shader.inputs['Metallic'])
    return m


def armature(group, joints):
    label = 'Operator' if 'hips' in joints else 'Left arm'
    data = bpy.data.armatures.new(label)
    rig = bpy.data.objects.new(label, data)
    group.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    origins = {k: C @ Vector(j['origin']) / 1000 for k, j in joints.items()}
    tips = {'clavicle': 'upper', 'upper': 'fore', 'fore': 'hand'}
    if 'hips' in joints:
        tips.update(hips='waist', waist='chest', chest='neck', neck='head')
        for side in 'LR':
            tips.update({side+a:side+b for a,b in [('clavicle','upper'),('upper','fore'),('fore','hand')]})
            tips['thigh'+side] = 'shin'+side
            tips['shin'+side] = 'foot'+side
    for k in joints:
        bone = data.edit_bones.new(k)
        bone.head = origins[k]
        parent = joints[k]['parent']
        if parent:
            bone.parent = data.edit_bones[parent]
        if k in tips:
            bone.tail = origins[tips[k]]
        elif 'hips' in joints:
            next_bone = next((n for n in joints if joints[n]['parent']==k
                              and (origins[n]-bone.head).length > .005), None)
            if next_bone:
                bone.tail = origins[next_bone]
            elif k.startswith('foot'):
                bone.tail = bone.head + Vector((0, -.14, -.04))
            elif k=='head':
                bone.tail = bone.head + Vector((0, 0, .145))
            elif k[1:] in ('hand','guard') or 'twist' in k:
                bone.tail = bone.head + Vector((0, 0, -.05))
            elif k.endswith('3') and (bone.head-origins[parent]).length > .002:
                bone.tail = bone.head + (bone.head-origins[parent])*.8
            else:
                bone.tail = bone.head + Vector((.018,0,.003))
        elif k.startswith('palm_'):
            bone.tail = origins[k[5:]+'1']
        elif k.startswith('fold_'):
            # Separate the coincident bend controls in the rest display.
            _, i, side = k.split('_')
            bone.tail = bone.head + Vector((.025 if side == '1' else -.025,
                                            0, .004 * (int(i) - 6)))
        elif k == 'cup':
            bone.tail = bone.head + Vector((.067, 0, 0))
        elif k == 'hand':
            bone.tail = bone.head + Vector((0, 0, -.09))
        elif k == 'guard' or k.startswith('twist'):
            bone.tail = bone.head + Vector((0, 0, -.035))
        elif k.endswith('3'):
            bone.tail = bone.head + (bone.head - origins[parent]) * .85
        else:
            bone.tail = origins[k[:-1] + str(int(k[-1]) + 1)]
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.display_type = 'WIRE'
    data.display_type = 'STICK'
    return rig, origins


def animate(rig, origins, joints, tracks):
    for k, j in joints.items():
        bone = rig.pose.bones[k]
        bone.rotation_mode = 'QUATERNION'
        rest = origins[k] - origins[j['parent']] if j['parent'] else origins[k]
        # Parent coordinates in the interchange have identity rest rotation.
        # Conjugate by this bone's rest basis for Blender's pose channels.
        inverse = bone.bone.matrix_local.to_3x3().transposed()
        basis = inverse @ C
        rest_local = inverse @ rest
        last = None
        for frame, pose in enumerate(tracks):
            p, (x, y, z, w) = pose[k]
            bone.location = basis @ Vector(p) - rest_local
            q = (basis @ Quaternion((w, x, y, z)).to_matrix() @ basis.transposed()).to_quaternion()
            if last is not None:
                q.make_compatible(last)
            last = q
            bone.rotation_quaternion = q
            bone.keyframe_insert(data_path='location', frame=frame, group=k)
            bone.keyframe_insert(data_path='rotation_quaternion', frame=frame, group=k)
    rig.animation_data.action.name = 'Ashfall' if 'hips' in joints else 'Hatch hold and range of motion'


def parts(root, rig, joints, entries, maps):
    names = list(joints)
    groups = {name: collection(root, name) for name in (
        'Pressure suit', 'Shoulder and bicep', 'Elbow', 'Forearm', 'Wrist lock', 'Glove')}
    if 'hips' in joints:
        for k in ('Helmet','Torso','Legs','Left arm','Right arm'):
            groups[k]=collection(root, k)
    materials = {n: material(n, maps) for n in sorted({entry['material'] for entry in entries})}
    objects = {}
    for entry in entries:
        name = entry['name']
        if name.startswith('Shell_'):
            group = 'Shoulder and bicep'
        elif name.startswith('Cup_'):
            group = 'Elbow'
        elif name.startswith(('Bracer_Wrist', 'Bracer_Lock', 'Bracer_Latch', 'Bracer_Grip')):
            group = 'Wrist lock'
        elif name.startswith('Bracer_'):
            group = 'Forearm'
        elif name.startswith('Glove_'):
            group = 'Glove'
        else:
            group = 'Pressure suit'
        if 'hips' in joints:
            if name.startswith(('L_', 'R_')):
                group='Left arm' if name.startswith('L_') else 'Right arm'
            elif name.startswith('Helmet'):
                group='Helmet'
            elif max(v[1] for v in entry['verts']) < 1.05:
                group='Legs'
            else:
                group='Torso'
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([C @ Vector(v) for v in entry['verts']], [], entry['faces'])
        mesh.update()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        if entry.get('cornerNormals'):
            # Preserve flat lands, narrow bevels and curved walls in the source.
            mesh.normals_split_custom_set([C @ Vector(n) for n in entry['cornerNormals']])
        uv = mesh.uv_layers.new(name='Atlas')
        assert len(mesh.loops) == len(entry['uv']), name
        uv.uv.foreach_set('vector', np.asarray(entry['uv'], dtype=np.float32).ravel())
        mesh.materials.append(materials[entry['material']])
        obj = bpy.data.objects.new(name, mesh)
        groups[group].objects.link(obj)
        objects[name] = obj
        obj.color = mesh.materials[0].diffuse_color
        obj.parent = rig
        obj['mount'] = entry['rigid'] or 'weighted'
        groups_by_index = {}
        for i, (indices, weights) in enumerate(zip(entry['bones'], entry['weights'], strict=True)):
            for index, weight in zip(indices, weights, strict=True):
                if weight <= 0:
                    continue
                if index not in groups_by_index:
                    groups_by_index[index] = obj.vertex_groups.new(name=names[index])
                groups_by_index[index].add([i], weight, 'REPLACE')
        mod = obj.modifiers.new(rig.name, 'ARMATURE')
        mod.object = rig
        mod.use_deform_preserve_volume = False
    return objects


def fitting_hands(root, rig, path):
    """Add the optional MPFB fitting reference outside the suit parts."""
    if not path.is_file():
        return
    fit = json.loads(path.read_text())
    vertices = np.asarray(fit['verts'])
    group = collection(root, 'Glove fit - MPFB adult male')
    group.hide_render = True
    sides = [('L', 1), ('R', -1)] if 'hips' in rig.data.bones else [('', 1)]
    for prefix, side in sides:
        points, faces = vertices, fit['faces']
        if prefix:
            # Match operator/assembly.py double() in Y-up millimetres.
            x, y, z = vertices.T
            points = np.column_stack((side * (z + 239), y + 1506, -x))
            if side < 0:
                faces = [face[::-1] for face in faces]
        name = 'Right hand fit' if prefix == 'R' else 'Left hand fit'
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([C @ Vector(v) / 1000 for v in points], [], faces)
        mesh.update()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        obj = bpy.data.objects.new(name, mesh)
        group.objects.link(obj)
        obj.parent = rig
        obj.display_type = 'WIRE'
        obj.hide_render = True
        for i, weights in enumerate(fit['weights']):
            for bone, weight in weights.items():
                if weight <= 0:
                    continue
                key = prefix + bone
                if key not in rig.data.bones:
                    raise ValueError(f'{name}: unknown bone {key}')
                vertex_group = obj.vertex_groups.get(key) or obj.vertex_groups.new(name=key)
                vertex_group.add([i], weight, 'REPLACE')
        obj.modifiers.new(rig.name, 'ARMATURE').object = rig
        obj.hide_set(True)


def validate(scene, objects, assembly):
    joints, tracks = assembly['joints'], assembly['tracks']
    frames = sorted({0, 15, 26, 54, 72, 90, 106, 130, 148, 166, 180, len(tracks)-1})
    frames = [f for f in frames if f < len(tracks)]
    for frame in frames:
        scene.frame_set(frame)
        deps = bpy.context.evaluated_depsgraph_get()
        world, palette = {}, []
        for k, joint in joints.items():
            p, (x, y, z, w) = tracks[frame][k]
            local = Quaternion((w, x, y, z)).to_matrix().to_4x4()
            local.translation = Vector(p)
            world[k] = world.get(joint['parent'], Matrix.Identity(4)) @ local
            palette.append(world[k] @ Matrix.Translation(-Vector(joint['origin']) / 1000))
        transforms = np.array(palette)
        worst, part = 0, ''
        for entry in assembly['parts']:
            obj = objects[entry['name']].evaluated_get(deps)
            actual = np.empty(len(obj.data.vertices)*3, dtype=np.float32)
            obj.data.vertices.foreach_get('co', actual)
            skin = np.einsum('ij,ijkl->ikl', entry['weights'], transforms[np.asarray(entry['bones'])])
            expected = np.einsum('ijk,ik->ij', skin[:, :3, :3], entry['verts']) + skin[:, :3, 3]
            error = np.linalg.norm(actual.reshape(-1, 3) - expected @ np.array(C).T, axis=1).max()
            if error > worst:
                worst, part = error, entry['name']
        print(f'Frame {frame}: max error {worst*1000:.6f} mm ({part})', flush=True)
        assert worst < .0001, (frame, worst, part)
    scene.frame_set(0)


def main():
    directory, output = [Path(p).resolve() for p in sys.argv[sys.argv.index('--')+1:]]
    assembly = json.loads((directory / 'assembly.json').read_text())
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    full='hips' in assembly['joints']
    scene.name = 'Ashfall Â· Operator' if full else 'Ashfall Â· Left arm'
    scene.render.fps = 24
    scene.frame_start, scene.frame_end = 0, len(assembly['tracks']) - 1
    root = collection(scene.collection, scene.name)
    joints = assembly['joints']
    rig, origins = armature(collection(root, 'Rig'), joints)
    animate(rig, origins, joints, assembly['tracks'])
    maps = images(directory)
    objects = parts(root, rig, joints, assembly['parts'], maps)
    validate(scene, objects, assembly)
    fitting_hands(root, rig, directory / 'hand-fit.json')
    rig.select_set(False)
    rig.hide_set(True)
    bpy.context.view_layer.objects.active = objects['L_Pressure_Sleeve' if full else 'Pressure_Sleeve']
    if full:scene.frame_set(107)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                view = area.spaces.active
                view.region_3d.view_rotation = Quaternion((1, 0, 0), np.pi/2)
                view.region_3d.view_location = (0,0,1.) if full else (-.29, 0, -.2)
                view.region_3d.view_distance = 3.22 if full else 1.03
                view.region_3d.view_perspective = 'ORTHO'
                view.shading.color_type = 'TEXTURE' if 'base' in maps else 'MATERIAL'
                view.shading.show_cavity = True
                view.overlay.show_overlays = False
    print(f'{len(objects)} meshes, {len(joints)} joints, packed maps: {list(maps)}')
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)


if __name__ == '__main__':
    main()
