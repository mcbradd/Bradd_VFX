"""Project a dense GLB onto a UV-mapped GLB in the same coordinate space.

Requires numpy, scipy, trimesh, pillow, numba and embreex. Distances are
fractions of the longest mesh dimension, independent of the source units.
"""
import argparse
import json
from pathlib import Path

import numpy as np
import trimesh
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from numba import njit
from PIL import Image
from scipy.ndimage import distance_transform_edt


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def load(path, mapped):
    scene = trimesh.load_scene(path, process=False)
    positions, normals, faces, coords = [], [], [], []
    offset = 0
    for node in scene.graph.nodes_geometry:
        transform, key = scene.graph[node]
        mesh = scene.geometry[key]
        basis = transform[:3, :3]
        positions.append(mesh.vertices @ basis.T + transform[:3, 3])
        normals.append(unit(mesh.vertex_normals @ np.linalg.inv(basis)))
        triangles = mesh.faces
        if np.linalg.det(basis) < 0:
            triangles = triangles[:, ::-1]
        faces.append(triangles + offset)
        offset += len(mesh.vertices)
        if mapped:
            uv = getattr(mesh.visual, 'uv', None)
            if uv is None:
                raise ValueError(f'{key} has no UV coordinates')
            coords.append(uv)
    p, n, f = map(np.concatenate, (positions, normals, faces))
    uv = np.concatenate(coords) if mapped else None
    if mapped and (not np.isfinite(uv).all() or uv.min() < -.0001 or uv.max() > 1.0001):
        raise ValueError('Expected one UV atlas in the unit square')
    return p.astype('f4'), n.astype('f4'), f.astype('i4'), uv


def tangents(p, n, f, uv):
    # Angle-weight the tangent directions separately for mirrored charts.
    edges = p[f[:, 1:]] - p[f[:, :1]]
    delta = uv[f[:, 1:]] - uv[f[:, :1]]
    det = delta[:, 0, 0] * delta[:, 1, 1] - delta[:, 0, 1] * delta[:, 1, 0]
    sign = np.where(det < 0, -1, 1)
    tangent = unit((edges[:, 0] * delta[:, 1, 1:] - edges[:, 1] * delta[:, 0, 1:])
                   * sign[:, None])
    groups = f + (sign < 0)[:, None] * len(p)
    sums = np.zeros((len(p) * 2, 3), 'f4')
    for i in range(3):
        a = unit(p[f[:, (i+1)%3]] - p[f[:, i]])
        b = unit(p[f[:, (i+2)%3]] - p[f[:, i]])
        angle = np.arccos(np.clip((a*b).sum(1), -1, 1))
        np.add.at(sums, groups[:, i], tangent * angle[:, None])
    normals = np.tile(n, (2, 1))
    sums -= normals * (normals * sums).sum(1, keepdims=True)
    return unit(sums).astype('f4'), groups, sign


def curvature(p, n, f, radius):
    # Signed normal change along each edge approximates mean curvature.
    sums = np.zeros(len(p), 'f4')
    weights = np.zeros_like(sums)
    for i in range(3):
        a, b = f[:, i], f[:, (i+1)%3]
        edge = p[b] - p[a]
        length = np.linalg.norm(edge, axis=1)
        bend = ((n[b] - n[a]) * unit(edge)).sum(1)
        for ids in (a, b):
            np.add.at(sums, ids, bend)
            np.add.at(weights, ids, length)
    return np.tanh(radius * sums / np.maximum(weights, 1e-10))


@njit
def rasterize(uv, faces, size):
    # Store triangle ownership alone. Reconstruct barycentrics in bounded
    # batches to avoid allocating multiple full-resolution float atlases.
    owner = np.full((size, size), -1, np.int32)
    overlap = 0
    for i in range(len(faces)):
        a, b, c = faces[i]
        ax, ay = uv[a]
        bx, by = uv[b]
        cx, cy = uv[c]
        det = (bx-ax)*(cy-ay) - (cx-ax)*(by-ay)
        if abs(det) < 1e-12:
            continue
        for y in range(max(0, int(np.ceil(min(ay, by, cy)))),
                       min(size, int(np.floor(max(ay, by, cy)))+1)):
            for x in range(max(0, int(np.ceil(min(ax, bx, cx)))),
                           min(size, int(np.floor(max(ax, bx, cx)))+1)):
                u = ((x-ax)*(cy-ay) - (y-ay)*(cx-ax)) / det
                v = ((y-ay)*(bx-ax) - (x-ax)*(by-ay)) / det
                if min(u, v, 1-u-v) >= -1e-8:
                    if owner[y, x] >= 0 and min(u, v, 1-u-v) > 1e-7:
                        overlap += 1
                    owner[y, x] = i
    return owner, overlap


def interpolate(values, indices, weights):
    return np.einsum('ij,ijk->ik', weights, values[indices])


def project(scene, p, n, high_faces, high_normals, bend, limit):
    best = np.full(len(p), np.inf, 'f4')
    normal = n.copy()
    depth = np.zeros(len(p), 'f4')
    cavity = np.zeros_like(depth)
    # Trace outward and inward from the low surface. A dense reconstruction
    # may have inconsistent winding or two coincident shells.
    for side in (-1, 1):
        ray = n * side
        hit = scene.run(p, ray, query='INTERSECT', output=1)
        d = side * hit['tfar']
        valid = (hit['primID'] >= 0) & (abs(d) <= limit)
        valid &= np.abs((unit(hit['Ng']) * n).sum(1)) > .12
        valid &= abs(d) < best
        ids = high_faces[hit['primID'][valid]]
        u, v = hit['u'][valid], hit['v'][valid]
        weights = np.column_stack((1-u-v, u, v))
        projected = unit(interpolate(high_normals, ids, weights))
        facing = np.where((projected * n[valid]).sum(1) < 0, -1., 1.)
        normal[valid] = projected * facing[:, None]
        depth[valid] = d[valid]
        cavity[valid] = (bend[ids] * weights).sum(1) * facing
        best[valid] = abs(d[valid])
    return normal, depth, cavity, np.isfinite(best)


def occlusion(scene, p, n, radius, samples, seed):
    axis = np.eye(3, dtype='f4')[np.argmin(abs(n), axis=1)]
    tangent = unit(np.cross(n, axis))
    bitangent = np.cross(n, tangent)
    start = p + n * (radius * .0005)
    blocked = np.zeros(len(n), 'f4')
    phase = seed * 2.39996323
    for i in range(samples):
        r = (i+.5) / samples
        angle = phase + 2.39996323*i
        direction = np.sqrt(1-r)*n + np.sqrt(r)*(
            np.cos(angle)[:, None]*tangent + np.sin(angle)[:, None]*bitangent)
        distance = scene.run(start, direction.astype('f4'), query='DISTANCE')
        blocked += np.maximum(0, 1-distance/radius)**2
    return 1-blocked/samples


def encode(values):
    return np.rint(np.clip(values, 0, 1)*255).astype('u1')


def pad(maps, coverage, margin):
    for start in range(0, len(coverage), 256):
        lo = max(0, start-margin)
        hi = min(len(coverage), start+256+margin)
        empty = coverage[lo:hi] == 0
        distance, nearest = distance_transform_edt(empty, return_indices=True)
        fill = empty & (distance <= margin)
        fill[:start-lo] = False
        fill[start-lo+256:] = False
        y, x = np.nonzero(fill)
        sy, sx = nearest[:, y, x]
        for image in maps.values():
            image[y+lo, x] = image[sy+lo, sx]


def bake(args):
    high, hn, hf, _ = load(args.high, False)
    low, ln, lf, uv = load(args.low, True)
    size = args.size
    extent = float(np.ptp(low, axis=0).max())
    limit, radius = extent * args.cage, extent * args.radius
    print(f'{len(hf)} source faces, {len(lf)} target faces, cage {limit:.6g}', flush=True)
    scene = rtcore_scene.EmbreeScene()
    geometry = TriangleMesh(scene, high[hf])
    bend = curvature(high, hn, hf, .003*extent)
    tangent, groups, sign = tangents(low, ln, lf, uv)
    pixels = uv * size - .5
    owner, overlap = rasterize(pixels, lf, size)
    maps = {name: np.full((size, size), default, 'u1')
            for name, default in [('ao', 255), ('cavity', 128), ('relief', 128)]}
    maps['normal'] = np.full((size, size, 3), [128, 128, 255], 'u1')
    coverage = np.zeros_like(owner, 'u1')
    for start in range(0, size, 128):
        y, x = np.nonzero(owner[start:start+128] >= 0)
        y += start
        for first in range(0, len(y), 65536):
            batch = slice(first, first+65536)
            row, col = y[batch], x[batch]
            face = owner[row, col]
            ids = lf[face]
            a, b, c = pixels[ids].transpose(1, 0, 2)
            delta = np.column_stack((col, row)) - a
            ab, ac = b-a, c-a
            det = ab[:, 0]*ac[:, 1] - ab[:, 1]*ac[:, 0]
            u = (delta[:, 0]*ac[:, 1] - delta[:, 1]*ac[:, 0])/det
            v = (ab[:, 0]*delta[:, 1] - ab[:, 1]*delta[:, 0])/det
            weights = np.column_stack((1-u-v, u, v)).astype('f4')
            p = interpolate(low, ids, weights)
            n = unit(interpolate(ln, ids, weights))
            t = interpolate(tangent, groups[face], weights)
            t = unit(t - n*(n*t).sum(1, keepdims=True))
            bitangent = np.cross(n, t)*sign[face, None]
            normal, depth, cavity, hit = project(scene, p, n, hf, hn, bend, limit)
            local = np.column_stack([(normal*axis).sum(1) for axis in (t, bitangent, n)])
            maps['normal'][row, col] = encode(.5+.5*unit(local))
            maps['cavity'][row, col] = encode(.5+.5*cavity)
            maps['relief'][row, col] = encode(.5+.5*depth/limit)
            maps['ao'][row, col] = encode(occlusion(scene, p+n*depth[:, None],
                                                     normal, radius, args.samples,
                                                     row*size+col))
            coverage[row, col] = np.where(hit, 255, 128)
        print(f'Rows {min(start+128, size)}/{size}', flush=True)
    covered = int(np.count_nonzero(coverage))
    matched = int(np.count_nonzero(coverage == 255))
    if not matched:
        raise ValueError('No projected texels. Check mesh alignment and UVs.')
    report = dict(size=size, source_faces=len(hf), target_faces=len(lf), samples=args.samples,
                  cage=limit, radius=radius, covered=covered, matched=matched,
                  match_fraction=matched/covered, overlap=overlap,
                  uv_origin='GLB and PNG top left, U right, V down',
                  tangent_basis='Angle-weighted per vertex, split by UV handedness, '
                                'orthogonalized to interpolated low normal',
                  normal_encoding='OpenGL RGB +U, -GLB V, outward. '
                                  'Bitangent = cross(N,T) * sign(trimesh UV determinant)',
                  padding_pixels=max(4, size//128))
    pad(maps, coverage, max(4, size//128))
    args.output.mkdir(parents=True, exist_ok=True)
    for name, image in {**maps, 'coverage': coverage}.items():
        # trimesh UVs have a lower-left origin, PNG uses upper-left.
        Image.fromarray(image[::-1]).save(args.output / f'{name}.png')
    (args.output / 'report.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('high', 'low', 'output'):
        parser.add_argument('--'+name, required=True, type=Path)
    parser.add_argument('--size', type=int, default=2048)
    parser.add_argument('--samples', type=int, default=24)
    parser.add_argument('--cage', type=float, default=.012)
    parser.add_argument('--radius', type=float, default=.045)
    args = parser.parse_args()
    if not 1 <= args.size <= 4096 or min(args.samples, args.cage, args.radius) <= 0:
        parser.error('Use positive parameters and a size of at most 4096')
    bake(args)
