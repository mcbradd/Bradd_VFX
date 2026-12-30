"""Extract the embedded Local Atelier suit and inspect measured proportions."""
import argparse
import io
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image


def read_glb(path):
    data = Path(path).read_bytes()
    magic, version, length, jslen, jstag = struct.unpack_from('<4sIIII', data)
    if magic != b'glTF' or version != 2 or length != len(data) or jstag != 0x4e4f534a:
        raise ValueError('Expected a GLB 2.0 asset')
    doc = json.loads(data[20:20 + jslen])
    binary = memoryview(data)[28 + jslen:]
    primitive, = doc['meshes'][0]['primitives']
    if primitive.get('mode', 4) != 4 or len(doc['meshes']) != 1:
        raise ValueError('Expected one triangle primitive')

    def view(index):
        entry = doc['bufferViews'][index]
        offset = entry.get('byteOffset', 0)
        return binary[offset:offset + entry['byteLength']]

    def accessor(index):
        entry = doc['accessors'][index]
        dtype = {5123: '<u2', 5125: '<u4', 5126: '<f4'}[entry['componentType']]
        width = {'VEC2': 2, 'VEC3': 3, 'SCALAR': 1}[entry['type']]
        return np.frombuffer(view(entry['bufferView']), dtype, entry['count'] * width,
                             entry.get('byteOffset', 0)).reshape(-1, width)

    attrs = primitive['attributes']
    pos = accessor(attrs['POSITION']).astype(float)
    uv = accessor(attrs['TEXCOORD_0'])
    faces = accessor(primitive['indices']).reshape(-1, 3)
    props = doc['materials'][primitive['material']]['pbrMetallicRoughness']

    def image(key):
        tex = doc['textures'][props[key]['index']]
        source = doc['images'][tex['source']]
        return Image.open(io.BytesIO(view(source['bufferView']))).convert('RGB')

    return pos, uv, faces, image('baseColorTexture'), image('metallicRoughnessTexture')


def inspect(path, out):
    pos, uv, faces, base, orm = read_glb(path)
    print(len(pos), 'vertices', len(faces), 'faces', base.size, orm.size)
    print('bounds', pos.min(axis=0), pos.max(axis=0))
    pos -= (pos.min(axis=0) + pos.max(axis=0)) / 2
    pos *= 1.77 / np.ptp(pos[:, 1])
    pos[:, 1] += .885
    colors = np.asarray(base)
    rgb = colors[np.clip((uv[:, 1] * base.height).astype(int), 0, base.height - 1),
                 np.clip((uv[:, 0] * base.width).astype(int), 0, base.width - 1)]
    canvas = np.full((800, 1800, 3), 215, dtype=np.uint8)
    for i, (x, z) in enumerate([(0, 2), (2, 0), (0, 2)]):
        sign = 1 if i < 2 else -1
        px = np.rint(300 + i * 600 + pos[:, x] * 417 * sign).astype(int)
        py = np.rint(770 - pos[:, 1] * 417).astype(int)
        order = np.argsort(pos[:, z] * sign)
        for dx, dy in [(0, 0), (1, 0), (0, 1), (1, 1)]:
            valid = order[(px[order] > 0) & (px[order] < 1799)]
            canvas[py[valid]+dy, px[valid]+dx] = rgb[valid]
    Image.fromarray(canvas).save(out)
    for y in np.arange(.05, 1.75, .1):
        row = pos[np.abs(pos[:, 1]-y)<.015]
        if len(row):
            print(round(y, 2), np.quantile(row[:, 0], [.01, .12, .25, .5, .75, .88, .99]).round(3))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('asset')
    parser.add_argument('out')
    args = parser.parse_args()
    inspect(args.asset, args.out)
