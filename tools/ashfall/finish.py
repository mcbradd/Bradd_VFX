"""Transfer registered front-view detail into the existing rest-space UV atlas.

Requires the same Python environment as surface-bake.py. The correspondences
are specific to the Ashfall film suit and its 1024 x 1536 front reference.
"""
import argparse
from pathlib import Path
import runpy

import numpy as np
from PIL import Image
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
import trimesh
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh


# Pairs in the 552 x 860 inspection view and the 550 x 825 front thumbnail.
# Use independent panels so a belt buckle can never pull the chest ports.
PANELS = [
    # Helmet shell, brow and chin. The visor is excluded below.
    [(250, 34, 253, 16), (302, 34, 295, 16), (229, 65, 228, 45),
     (323, 65, 319, 45), (231, 113, 232, 96), (321, 113, 315, 96),
     (252, 141, 249, 121), (300, 141, 299, 121), (276, 148, 274, 129)],
    # Collar, shoulder buckles, upper breastplate and paired pressure ports.
    [(207, 153, 212, 131), (345, 153, 336, 131), (220, 181, 225, 158),
     (332, 181, 323, 158), (224, 207, 224, 192), (329, 207, 324, 192),
     (250, 191, 252, 173), (302, 191, 296, 173), (266, 223, 261, 215),
     (286, 223, 287, 215), (252, 241, 246, 234), (300, 241, 302, 234),
     (217, 235, 214, 221), (335, 235, 334, 221)],
    # Four aligned flap interiors. The outer pouch spacing differs.
    *[[(x+dx, y, u+dx, v) for dx in (-9, 9)
       for y, v in ((266, 251), (289, 273), (318, 301), (326, 308))]
      for x, u in zip((228, 260, 292, 324), (240, 278, 314, 350))],
    # Waist buckle and webbing.
    [(182, 346, 182, 323), (210, 349, 213, 328), (249, 349, 243, 331),
     (303, 349, 306, 331), (342, 349, 335, 328), (370, 346, 366, 323),
     (182, 380, 182, 359), (210, 375, 213, 356), (249, 375, 243, 356),
     (303, 375, 306, 356), (342, 375, 335, 356), (370, 380, 366, 359)],
]

for side in (-1, 1):
    for panel in (
        # Shoulder enamel, gauntlet inset, knee cap and shin plate.
        [(101, 175, 94, 152), (125, 182, 119, 158), (139, 217, 131, 191),
         (118, 235, 115, 217), (98, 208, 99, 183)],
        [(133, 313, 130, 282), (162, 328, 161, 302), (179, 376, 179, 346),
         (155, 394, 154, 371), (127, 369, 132, 340)],
        [(48, 553, 48, 536), (78, 552, 75, 536), (92, 582, 92, 556),
         (76, 609, 74, 590), (49, 606, 48, 590), (32, 578, 36, 556)],
        [(43, 629, 44, 600), (90, 631, 88, 601), (103, 671, 99, 643),
         (85, 731, 84, 699), (55, 730, 53, 699), (43, 676, 41, 640)],
    ):
        PANELS.append([(276+side*x, y, 274+side*u, v) for x, y, u, v in panel])


def register():
    """Interpolate only inside the measured panel outlines."""
    y, x = np.indices((860, 552))
    coords = np.full((860, 552, 2), np.nan)
    for panel in PANELS:
        points = np.array(panel)
        warp = LinearNDInterpolator(points[:, :2], points[:, 2:])(x, y)
        valid = np.isfinite(warp[:, :, 0])
        coords[valid] = warp[valid]
    valid = np.isfinite(coords[:, :, 0])
    valid &= ~(((x-276)/44)**2 + ((y-98)/40)**2 < 1.1)
    return np.nan_to_num(coords), np.clip(distance_transform_edt(valid)/5, 0, 1)


def sample(image, x, y):
    return np.column_stack([map_coordinates(channel, (y, x), order=1, mode='nearest')
                            for channel in image.transpose(2, 0, 1)])


def finish(mesh_path, reference, output):
    helpers = runpy.run_path(str(Path(__file__).with_name('surface-bake.py')))
    mesh = trimesh.load(mesh_path, process=False, force='mesh')
    p, normal, triangles, uv = helpers['load'](mesh_path, True)
    base = mesh.visual.material.baseColorTexture.convert('RGB')
    if base.size != (4096, 4096):
        raise ValueError('Expected the original 4096 atlas')
    paint = np.array(base)
    front = np.asarray(Image.open(reference).convert('RGB'), dtype='f4')
    if front.shape != (1536, 1024, 3):
        raise ValueError('Expected the original front reference')
    # Retain local edge and fastener contrast, suppress large shading changes.
    smooth = gaussian_filter(front, (3.3, 3.3, 0))
    detail = np.clip(front - smooth, -64, 64)
    coords, confidence = register()
    scene = rtcore_scene.EmbreeScene()
    geometry = TriangleMesh(scene, p, triangles)
    pixels = uv * [4096, -4096] + [-.5, 4095.5]
    owner, _ = helpers['rasterize'](pixels, triangles, 4096)
    changed = 0
    for start in range(0, 4096, 128):
        row, col = np.nonzero(owner[start:start+128] >= 0)
        row += start
        ids = triangles[owner[row, col]]
        a, b, c = pixels[ids].transpose(1, 0, 2)
        ab, ac = b-a, c-a
        dx, dy = (np.column_stack((col, row))-a).T
        det = ab[:, 0]*ac[:, 1] - ab[:, 1]*ac[:, 0]
        u = (dx*ac[:, 1] - dy*ac[:, 0])/det
        v = (dy*ab[:, 0] - dx*ab[:, 1])/det
        bary = np.column_stack((1-u-v, u, v)).astype('f4')
        point = helpers['interpolate'](p, ids, bary)
        n = helpers['unit'](helpers['interpolate'](normal, ids, bary))
        x, y = 276 + 812*point[:, 0], 430 - 812*point[:, 1]
        strength = map_coordinates(confidence, (y, x), order=1)
        strength *= np.clip((n[:, 2]-.42)/.4, 0, 1)
        use = strength > .01
        if not use.any():
            continue
        # Only the foremost surface can receive the front artwork.
        origin = point[use].copy()
        origin[:, 2] = 1
        ray = np.zeros_like(origin)
        ray[:, 2] = -1
        hit = scene.run(origin, ray, output=1)
        visible = hit['primID'] == owner[row[use], col[use]]
        use[use] = visible
        row, col = row[use], col[use]
        rx, ry = (sample(coords, x[use], y[use]) * (1024/550)).T
        ref = sample(smooth, rx, ry)
        original = paint[row, col].astype('f4')
        # Mismatched paint, deep shadows and white background are vetoes.
        error = np.abs(original-ref).mean(1)
        alpha = strength[use] * np.clip((68-error)/43, 0, 1)
        alpha *= np.clip((239-ref.min(1))/35, 0, 1)
        delta = sample(detail, rx, ry)
        result = original + .62*alpha[:, None]*delta
        paint[row, col] = np.rint(np.clip(result, 0, 255)).astype('u1')
        changed += np.count_nonzero(alpha > .1)
    # Copy new colors only into the nearest gutter pixels, never across seams.
    for start in range(0, 4096, 256):
        lo, hi = max(0, start-5), min(4096, start+261)
        empty = owner[lo:hi] < 0
        dist, nearest = distance_transform_edt(empty, return_indices=True)
        row, col = np.nonzero(empty & (dist <= 4))
        src_y, src_x = nearest[:, row, col]
        original = np.asarray(base)[src_y+lo, src_x]
        revised = paint[src_y+lo, src_x]
        changed_edge = np.any(revised != original, axis=1)
        paint[row[changed_edge]+lo, col[changed_edge]] = revised[changed_edge]
    output.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(paint).save(output)
    print(f'{changed:,} registered texels in {output}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('mesh', 'reference', 'output'):
        parser.add_argument('--'+name, type=Path, required=True)
    args = parser.parse_args()
    finish(args.mesh, args.reference, args.output)
