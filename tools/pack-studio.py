"""Build the browser GLB from the original, without changing geometry or texels.
Run with --check to verify the distributed copy. Requires Pillow.
"""
import argparse
from io import BytesIO
import json
from pathlib import Path
import struct
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'studies/realtime/data/salt-circuit/sim'
SOURCE = ROOT / 'pixal.glb'
TARGET = ROOT / 'pixal-webp.glb'


def unpack(data):
    magic, version, length, size, kind = struct.unpack_from('<4sIII4s', data)
    if (magic, version, length, kind) != (b'glTF', 2, len(data), b'JSON'):
        raise ValueError('Unexpected GLB header')
    return json.loads(data[20:20+size]), data[28+size:]


def pad(data, byte):
    return data + byte * (-len(data) % 4)


def image_bytes(spec, data, image):
    view = spec['bufferViews'][image['bufferView']]
    start = view['byteOffset']
    return data[start:start + view['byteLength']]


def build():
    spec, data = unpack(SOURCE.read_bytes())
    if [img['bufferView'] for img in spec['images']] != [3, 4] or len(spec['bufferViews']) != 5:
        raise ValueError('Unexpected source layout')
    binary = data[:spec['bufferViews'][3]['byteOffset']]
    for image in spec['images']:
        src = Image.open(BytesIO(image_bytes(spec, data, image)))
        output = BytesIO()
        src.save(output, 'WEBP', lossless=True, method=6, exact=True)
        compressed = output.getvalue()
        image['mimeType'] = 'image/webp'
        spec['bufferViews'][image['bufferView']].update(byteOffset=len(binary), byteLength=len(compressed))
        binary += pad(compressed, b'\0')
    spec['buffers'][0]['byteLength'] = len(binary)
    for texture in spec['textures']:
        texture['extensions'] = {'EXT_texture_webp': {'source': texture.pop('source')}}
    spec['extensionsUsed'] = spec['extensionsRequired'] = ['EXT_texture_webp']
    header = pad(json.dumps(spec, separators=(',', ':')).encode(), b' ')
    return (struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(binary), len(header), b'JSON')
            + header + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


def check(candidate):
    a, raw = unpack(SOURCE.read_bytes())
    b, packed = unpack(candidate)
    end = a['bufferViews'][3]['byteOffset']
    if raw[:end] != packed[:end] or a['bufferViews'][:3] != b['bufferViews'][:3]:
        raise ValueError('Geometry differs')
    for key in ('accessors', 'meshes', 'materials', 'samplers', 'nodes', 'scenes'):
        if a.get(key) != b.get(key):
            raise ValueError(key)
    for i, (before, after) in enumerate(zip(a['images'], b['images'], strict=True)):
        src = Image.open(BytesIO(image_bytes(a, raw, before))).convert('RGBA')
        dst = Image.open(BytesIO(image_bytes(b, packed, after))).convert('RGBA')
        if src.size != dst.size or src.tobytes() != dst.tobytes():
            raise ValueError('Different texture pixels')
        print(i, src.size, 'identical RGBA')
    print(SOURCE.stat().st_size, len(candidate))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    result = TARGET.read_bytes() if args.check else build()
    check(result)
    if not args.check:
        TARGET.write_bytes(result)
