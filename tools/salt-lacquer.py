"""Pack the Local Atelier enamel bake into a seamless signed-slope field.

Run with the enamel directory written by atelier material --kind enamel --seed 8674.
RG holds OpenGL tangent normals and BA holds roughness and exposed metal.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image


def field(folder):
    # Select the lower panel between the factory fasteners. Real panel joints
    # and bolt heads belong to the mesh. Mirror each slope with its UV axis.
    region = (98, 1122, 866, 1890)
    normal, orm = [np.asarray(Image.open(folder / f'{name}.png').crop(region))
                   for name in ('normal', 'orm')]
    tile = np.concatenate([normal[:, :, :2], orm[:, :, 1:3]], axis=-1)
    for axis in (0, 1):
        flip = np.flip(tile, axis).copy()
        flip[:, :, 1-axis] = 255 - flip[:, :, 1-axis]
        tile = np.concatenate([tile, flip], axis)
    return Image.merge("RGBA", [Image.fromarray(channel).resize((768,768), Image.Resampling.LANCZOS) for channel in tile.transpose(2,0,1)])


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    target = root / 'studies/realtime/data/salt-circuit/rally/lacquer.png'
    field(Path(sys.argv[1])).save(target, optimize=True)
