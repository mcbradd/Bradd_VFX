"""Refresh the boot and pelvis keys in Ashfall's stage-space.js from the Tripo take."""
import argparse
import re
from pathlib import Path

import numpy as np

from inputs import read_glb


def sample(directory):
    doc, read, _ = read_glb(directory / 'astronaut.glb')
    skin, = doc['skins']
    names = [doc['nodes'][i]['name'].split(':')[-1] for i in skin['joints']]
    matrices = np.fromfile(directory / 'take.bin', '<f4').reshape(361, len(names), 4, 4)
    # The stream already uses stage axes. Convert GLB bind points to match.
    axes = np.array([1, -1, -1])
    primitive, = doc['meshes'][0]['primitives']
    attrs = primitive['attributes']
    used = np.unique(read(primitive['indices']))
    points = read(attrs['POSITION'])[used]
    joints = read(attrs['JOINTS_0'])[used]
    weights = read(attrs['WEIGHTS_0'])[used]
    curves = {}
    for key, name in [('l', 'RightFoot'), ('r', 'LeftFoot')]:
        # Match audit-operator's indexed, majority-weight ankle selection.
        mask = ((joints == names.index(name)) & (weights > .5)).any(axis=1)
        boot = points[mask] * axes
        sole = boot[:, 1] >= boot[:, 1].max() - .005
        blended = np.einsum('vi,fvijk->fvjk', weights[mask], matrices[:, joints[mask]])
        posed = np.einsum('vi,fvij->fvj', boot, blended[:, :, :3, :3]) + blended[:, :, 3, :3]
        tread = posed[:, sole]
        center = (tread.min(axis=1) + tread.max(axis=1)) * .5
        center[:, 1] = posed[:, :, 1].max(axis=1)
        curves[key] = center * 1000

    hips = names.index('Hips')
    inverse_bind = read(skin['inverseBindMatrices']).reshape(-1, 4, 4)
    pivot = np.linalg.inv(inverse_bind[hips])[3, :3] * axes
    curves['root'] = (np.append(pivot, 1) @ matrices[:111, hips])[:, :3] * 1000
    return curves


def keys(curve, tolerance):
    # Measure against the rounded keys that blocking() will actually interpolate.
    rounded = np.rint(curve).astype(int)
    frames = [0, len(curve) - 1]
    while True:
        estimate = np.column_stack([
            np.interp(np.arange(len(curve)), frames, axis[frames]) for axis in rounded.T
        ])
        error = np.linalg.norm(estimate - curve, axis=1)
        worst = int(error.argmax())
        if error[worst] <= tolerance:
            return rounded[frames], frames, error[worst]
        frames.append(worst)
        frames.sort()


def update(source, curves):
    start = source.index('export function blocking(f){')
    end = source.index('  return {l,r,root}', start)
    block = source[start:end]
    block = re.sub(r'(  // Sole centres and pelvis[^\n]*\n)  // The near boot[^\n]*\n',
                   r'\1', block)
    for name, curve in curves.items():
        if not np.isfinite(curve).all():
            raise ValueError(f'Invalid {name} curve')
        values, frames, error = keys(curve, 4 if name == 'root' else 2.5)
        rows = [f'[{frame},{x},{y},{z}]' for frame, (x, y, z) in zip(frames, values)]
        lines = ['    ' + ','.join(rows[i:i+4]) for i in range(0, len(rows), 4)]
        body = ',\n'.join(lines)
        pattern = rf'(  const {name}=sample\(\[\n).*?(\n  \]\))'
        block, count = re.subn(pattern, lambda m: m[1] + body + m[2], block, flags=re.S)
        if count != 1:
            raise ValueError(f'Expected one {name} key list')
        print(f'{name}: {len(frames)} keys, frames 0-{frames[-1]}, peak error {error:.3f} mm')
    return source[:start] + block + source[end:]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path,
                        default=Path(__file__).resolve().parents[3] / 'studies' / 'ashfall')
    parser.add_argument('--output', type=Path, help='Write a separate stage file for review')
    args = parser.parse_args()
    stage = args.directory / 'stage-space.js'
    source = stage.read_bytes().decode('utf-8')
    result = update(source.replace('\r\n', '\n'), sample(args.directory))
    if '\r\n' in source:
        result = result.replace('\n', '\r\n')
    (args.output or stage).write_bytes(result.encode('utf-8'))
