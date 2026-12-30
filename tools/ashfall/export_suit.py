"""Write the authored pressure suit and its stage-space performance as a GLB."""
import json
import struct
from pathlib import Path

import numpy as np
from scipy.spatial.transform import Rotation


# Rotate about X by 180 degrees. This keeps the original triangle winding.
AXES = np.array([1., -1., -1.])


class BinaryScene:
    def __init__(self):
        self.data = bytearray()
        self.views = []
        self.accessors = []

    def accessor(self, values, kind, target=None, bounds=False, normalized=False):
        values = np.asarray(values)
        component = {'uint8': 5121, 'uint16': 5123, 'uint32': 5125,
                     'float32': 5126}[values.dtype.name]
        self.data.extend(bytes(-len(self.data) % 4))
        view = dict(buffer=0, byteOffset=len(self.data), byteLength=values.nbytes)
        if target is not None:
            view['target'] = target
        self.views.append(view)
        self.data.extend(values.tobytes())
        entry = dict(bufferView=len(self.views) - 1, componentType=component,
                     type=kind, count=len(values))
        if normalized:
            entry['normalized'] = True
        if bounds:
            entry['min'] = values.min(axis=0).reshape(-1).tolist()
            entry['max'] = values.max(axis=0).reshape(-1).tolist()
        self.accessors.append(entry)
        return len(self.accessors) - 1

    def write(self, path, document):
        self.data.extend(bytes(-len(self.data) % 4))
        document.update(buffers=[dict(byteLength=len(self.data))],
                        bufferViews=self.views, accessors=self.accessors)
        header = json.dumps(document, separators=(',', ':'), allow_nan=False).encode()
        header += b' ' * (-len(header) % 4)
        with Path(path).open('wb') as stream:
            stream.write(struct.pack('<4sII', b'glTF', 2, 28 + len(header) + len(self.data)))
            stream.write(struct.pack('<I4s', len(header), b'JSON'))
            stream.write(header)
            stream.write(struct.pack('<I4s', len(self.data), b'BIN\0'))
            stream.write(self.data)


def parent_name(name):
    torso = dict(hips=None, waist='hips', chest='waist', neck='chest', head='neck')
    if name in torso:
        return torso[name]
    side = '-1' if name.endswith('-1') else '1'
    part = name[:-len(side)]
    if part.startswith('tip'):
        return 'fingers' + side
    if part in ('thigh', 'upper', 'umbilical'):
        return 'hips' if part == 'thigh' else 'chest'
    parent = dict(shin='thigh', ankle='shin', fore='upper', bend='upper',
                  palm='fore', fingers='palm', thumb='palm')
    return parent[part] + side


def animate(scene, rig):
    names = rig['names']
    rest = np.array([rig['rest'][key] for key in names]) * AXES
    frames = np.asarray(rig['frames'])
    origins = frames[:, :, :3] * AXES
    # The rig stores the three basis vectors consecutively, in column order.
    axes = frames[:, :, 3:].reshape(*frames.shape[:2], 3, 3).swapaxes(-1, -2)
    axes = AXES[:, None] * axes * AXES
    scale = np.linalg.norm(axes, axis=-2)
    rotation = axes / scale[:, :, None, :]
    if not np.allclose(np.linalg.det(rotation), 1, atol=1e-6):
        raise ValueError('Expected a right-handed joint frame')
    nodes = [dict(name=name) for name in names]
    joints = list(range(len(names)))
    animation = dict(name='Ashfall', channels=[], samplers=[])
    time = scene.accessor(np.arange(len(frames), dtype='f4') / 24, 'SCALAR', bounds=True)

    def channel(node, path, values):
        kind = 'VEC4' if path == 'rotation' else 'VEC3'
        output = scene.accessor(values.astype('f4'), kind)
        animation['channels'].append(dict(sampler=len(animation['samplers']),
                                          target=dict(node=node, path=path)))
        animation['samplers'].append(dict(input=time, output=output, interpolation='LINEAR'))

    for i, name in enumerate(names):
        parent = parent_name(name)
        position = origins[:, i]
        orientation = rotation[:, i]
        offset = rest[i]
        if parent is not None:
            p = names.index(parent)
            nodes[p].setdefault('children', []).append(i)
            offset = offset - rest[p]
            inverse = rotation[:, p].swapaxes(-1, -2)
            position = (inverse @ (position - origins[:, p])[:, :, None])[:, :, 0]
            orientation = inverse @ orientation
        nodes[i]['translation'] = offset.tolist()
        channel(i, 'translation', position)
        quaternion = Rotation.from_matrix(orientation).as_quat()
        # Keep adjacent keys on the same quaternion hemisphere.
        flip = np.sum(quaternion[1:] * quaternion[:-1], axis=1) < 0
        quaternion[1:] *= np.cumprod(np.where(flip, -1, 1))[:, None]
        channel(i, 'rotation', quaternion)
        if not np.allclose(scale[:, i], 1):
            # Only the deforming leaf stretches. Children follow the unscaled
            # joint, so the next segment keeps its own measured length.
            joints[i] = len(nodes)
            nodes[i].setdefault('children', []).append(len(nodes))
            nodes.append(dict(name=name + ' stretch'))
            channel(joints[i], 'scale', scale[:, i])

    bind = np.tile(np.eye(4, dtype='f4'), (len(names), 1, 1))
    bind[:, 3, :3] = -rest  # Column-major inverse translations.
    skin = dict(joints=joints, skeleton=names.index('hips'),
                inverseBindMatrices=scene.accessor(bind, 'MAT4'))
    return nodes, skin, animation


def material(name, swatch):
    # The swatch alpha describes finish, not transparency.
    finish = swatch[3]
    metallic = .85 if name in ('steel', 'silver', 'brass') else 0.
    roughness = max(.1, .86 - .76 * finish)
    if name == 'visor':
        metallic = .65
    result = dict(name=name, doubleSided=True,
                  pbrMetallicRoughness=dict(metallicFactor=metallic,
                                            roughnessFactor=roughness))
    if finish > 1:
        result['emissiveFactor'] = swatch[:3]
    return result


def export(path, rig, data, idx, ao, mats):
    scene = BinaryScene()
    nodes, skin, animation = animate(scene, rig)
    count = len(data)
    joints = np.zeros((count, 4), dtype='u1')
    joints[:, :2] = data[:, 10:12]
    weights = np.zeros((count, 4), dtype='f4')
    weights[:, 1] = data[:, 12]
    weights[:, 0] = 1 - weights[:, 1]
    joints[weights == 0] = 0
    # COLOR_0 is linear. Bake visibility into the albedo for viewers that
    # lack a separate vertex occlusion channel.
    colors = data[:, 6:9] * ao[:, None]
    normals = data[:, 3:6] / np.linalg.norm(data[:, 3:6], axis=1, keepdims=True)
    attributes = dict(
        POSITION=scene.accessor((data[:, :3] * AXES).astype('f4'), 'VEC3', 34962, bounds=True),
        NORMAL=scene.accessor((normals * AXES).astype('f4'), 'VEC3', 34962),
        COLOR_0=scene.accessor(colors.astype('f4'), 'VEC3', 34962),
        JOINTS_0=scene.accessor(joints, 'VEC4', 34962),
        WEIGHTS_0=scene.accessor(weights, 'VEC4', 34962))
    materials = []
    primitives = []
    for i, (name, swatch) in enumerate(rig['swatches'].items()):
        triangles = idx[mats[idx[:, 0]] == i]
        if len(triangles):
            indices = scene.accessor(triangles.ravel().astype('u4'), 'SCALAR', 34963)
            primitives.append(dict(attributes=attributes, indices=indices,
                                   material=len(materials)))
            materials.append(material(name, swatch))

    roots = [skin['skeleton'], len(nodes)]
    nodes.append(dict(name='Pressure suit', mesh=0, skin=0))
    document = dict(asset=dict(version='2.0', generator='Ashfall suit exporter'),
                    scene=0, scenes=[dict(nodes=roots)], nodes=nodes,
                    meshes=[dict(name='Pressure suit', primitives=primitives)],
                    skins=[skin], materials=materials, animations=[animation])
    scene.write(path, document)
