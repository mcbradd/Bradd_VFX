"""Periodic cellular density for rolling ash. Bake once, sample in lab space."""
import argparse
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

target = Path(__file__).resolve().parents[3]/"studies/ashfall/erosion.vol"


def bake(size=96):
    rng = np.random.default_rng(15742)
    xyz = np.indices((size,)*3, dtype=np.float64)/size

    def field(side, pos):
        grid = rng.standard_normal((side,)*3)
        return map_coordinates(grid, pos*side, order=3, mode="grid-wrap")

    # Fold the coarse cell walls, then erode their ridges at three scales.
    uv = xyz + .018*np.stack([field(6, xyz) for _ in range(3)])
    uv += .006*np.stack([field(14, xyz) for _ in range(3)])
    sites = rng.random((6**3, 3))
    d, _ = cKDTree(sites, boxsize=1).query(np.moveaxis(uv, 0, -1), workers=4)
    density = .49 + .47*(.54 - 6*d) + .119*field(6, uv)
    density += .059*field(13, uv) + .033*field(26, xyz) + .017*field(46, xyz)
    return np.rint(density*255).clip(0, 255).astype(np.uint8).tobytes()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    data = bake()
    if parser.parse_args().check:
        if target.read_bytes() != data:
            raise SystemExit("Rebuild erosion.vol")
    else:
        target.write_bytes(data)
