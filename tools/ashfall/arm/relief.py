"""Paired arm surface bake. All physical coordinates and displacements are mm.

The master is a sampled normal graph over the frozen triangles. For each
nonnegative face index, use its UV barycentrics at the high pixel center to
recover P and normalized N, then evaluate P + displacement * N. Row zero
is the top. The atlas stores +V tangent normals, sRGB pigment and linear ORM.
"""
import json
from pathlib import Path
from time import perf_counter

import numpy as np
from numba import njit
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter


# sRGB pigment, roughness, metallic, coating type.
MATERIALS = {
    "ceramic": (191, 180, 161, .58, 0, 0),
    "ivory": (212, 201, 183, .55, 0, 0),
    "red": (148, 51, 30, .58, 0, 0),
    "graphite": (61, 58, 53, .52, 0, 0),
    "edge": (76, 71, 64, .49, .62, 1),
    "steel": (126, 119, 107, .42, .86, 1),
    "fabric": (49, 47, 44, .83, 0, 2),
    "leather": (62, 53, 46, .69, 0, 3),
    "rubber": (37, 35, 32, .65, 0, 3),
    "stitch": (113, 105, 92, .82, 0, 4),
    "slot": (25, 23, 21, .87, 0, 5),
}


def _surface_fields():
    """A seamless 512 mm material tile, sampled at quarter-mm intervals."""
    rng = np.random.default_rng(984)
    shape = (2048, 2048)

    def noise(radius):
        field = rng.standard_normal(shape, dtype=np.float32)
        if radius:
            field = gaussian_filter(field, radius, mode="wrap")
        return field / field.std()

    grain = noise(.65)
    mottling = noise(4)
    wash = noise(34)
    # Groups of related scuffs taper and break up along a shared direction.
    canvas = Image.new("L", shape)
    draw = ImageDraw.Draw(canvas)
    for _ in range(570):
        center = rng.uniform(0, 2048, 2)
        angle = rng.uniform(0, np.pi)
        direction = np.array([np.cos(angle), np.sin(angle)])
        cross = np.array([-direction[1], direction[0]])
        length = rng.uniform(12, 145)
        for _ in range(rng.integers(1, 6)):
            start = center + cross * rng.normal(0, 5) + direction * rng.normal(0, 9)
            end = start + direction * length * rng.uniform(.2, 1.2) + cross * rng.normal(0, 2)
            for x in (-2048, 0, 2048):
                for y in (-2048, 0, 2048):
                    draw.line((*tuple(start + (x, y)), *tuple(end + (x, y))),
                              fill=int(rng.uniform(120, 255)), width=int(rng.integers(1, 4)))
    scuffs = gaussian_filter(np.asarray(canvas, np.float32) / 255, .85, mode="wrap")
    return np.stack((grain, mottling, wash, scuffs), axis=-1)


def _creases(vertices, triangles, uv, shape, owners):
    """Distance to real creases. Weld split UV vertices for adjacency only."""
    _, inverse = np.unique(vertices.round(4), axis=0, return_inverse=True)
    starts = triangles.ravel()
    ends = np.roll(triangles, -1, axis=1).ravel()
    edges = np.sort(np.stack((inverse[starts], inverse[ends]), axis=1), axis=1)
    _, edge_id, counts = np.unique(edges, axis=0, return_inverse=True, return_counts=True)
    order = np.argsort(edge_id)
    shared = np.flatnonzero(np.diff(edge_id[order]) == 0)
    pairs = order[shared]
    other = order[shared + 1]
    a, b, c = vertices[triangles].transpose(1, 0, 2)
    face_normal = np.cross(b - a, c - a)
    face_normal /= np.maximum(np.linalg.norm(face_normal, axis=1, keepdims=True), 1e-9)
    dot = (face_normal[pairs // 3] * face_normal[other // 3]).sum(axis=1)
    sharp = counts[edge_id] != 2
    crease = (dot < .88) | (owners[pairs // 3] != owners[other // 3])
    sharp[pairs[crease]] = True
    sharp[other[crease]] = True
    if not sharp.any():
        return np.full(shape, 1000, np.float32)
    canvas = Image.new("L", shape[::-1], 1)
    draw = ImageDraw.Draw(canvas)
    for i, j in zip(starts[sharp], ends[sharp]):
        draw.line((*uv[i], *uv[j]), fill=0)
    return distance_transform_edt(np.asarray(canvas)).astype(np.float32)


@njit(inline="always")
def _clamp(x):
    return max(0., min(1., x))


@njit(inline="always")
def _lookup(tile, u, v, channel):
    x, y = int(np.floor(u)), int(np.floor(v))
    s, t = u - x, v - y
    a = tile[y % 2048, x % 2048, channel]
    b = tile[y % 2048, (x + 1) % 2048, channel]
    c = tile[(y + 1) % 2048, x % 2048, channel]
    d = tile[(y + 1) % 2048, (x + 1) % 2048, channel]
    return (1 - t) * (a + s * (b - a)) + t * (c + s * (d - c))


@njit(inline="always")
def _finish(tile, material, x, y, z, nx, ny, nz, distance, pitch):
    r, g, b, rough, metal, kind = material
    # Triplanar projection is continuous across chart cuts. Use a steeper
    # blend on steeply sloped surfaces to limit double exposure of marks.
    wx, wy, wz = nx**4, ny**4, nz**4
    total = wx + wy + wz
    wx, wy, wz = wx / total, wy / total, wz / total
    fields = np.empty(4, np.float32)
    for i in range(4):
        fields[i] = (wx * _lookup(tile, z * 4 + 611, y * 4, i)
                     + wy * _lookup(tile, x * 4, z * 4 + 317, i)
                     + wz * _lookup(tile, x * 4 + 139, y * 4 + 761, i))
    grain, pits, wash, scrape = fields
    rim = np.exp(-distance / 2.2)
    tint = 1 + .025 * wash + .013 * pits + .013 * grain
    height = .013 * pits + .009 * grain
    ao = 1.
    if kind == 0 or kind == 1:
        # Abrasion exposes a dark primer and occasional bright substrate.
        score = .63 * grain + .7 * pits + .46 * wash + 1.85 * rim + 2.6 * scrape
        chip = _clamp((score - 2.47) * 2.5)
        shine = _clamp((score - 3.5) * 2)
        tint -= .07 * rim + .045 * _clamp(-wash)
        if kind == 0:
            r = r * (1 - chip) + chip * (62 + 55 * shine)
            g = g * (1 - chip) + chip * (55 + 54 * shine)
            b = b * (1 - chip) + chip * (47 + 56 * shine)
            metal += chip * (.28 + .49 * shine)
            height -= .105 * chip
        else:
            tint += .35 * chip
            height -= .04 * chip
        rough += .025 * grain + .032 * pits + .03 * wash - .15 * chip
        ao -= .12 * chip + .08 * rim
    elif kind == 2 or kind == 4:
        # A twill crossing with alternating over/under yarn highlights.
        # Axial warp follows the resting arm, transverse weft wraps it.
        warp = 6.283185 * (y / 1.45 + .045 * pits)
        weft_x = 6.283185 * (x / 1.2 + .045 * pits)
        weft_z = 6.283185 * (z / 1.2 + .045 * pits)
        transverse = (wx * np.cos(weft_z) + wz * np.cos(weft_x)
                      + wy * np.cos(weft_x + weft_z))
        weave = .5 * np.cos(warp) + .5 * transverse + .26 * transverse * np.sin(warp)
        visible = _clamp(1.8 - pitch * 2.15)
        height = .046 * weave * visible + .012 * pits + .007 * grain
        tint += .09 * weave * visible + .022 * pits
        rough += .03 * grain + .025 * weave * visible
        ao -= .06 * _clamp(-weave) * visible
    elif kind == 3:
        height += .02 * grain + .017 * pits - .055 * scrape
        tint += .06 * pits + .045 * scrape
        rough += .045 * grain + .037 * pits
    else:
        height = 0.
        ao = .65
    return height, r * tint, g * tint, b * tint, 255 * ao, 255 * rough, 255 * metal


def _basis(vertices, uv, normals, faces, tangents):
    # Derivatives in high texels, with image y increasing down.
    edges = vertices[faces[:, 1:]] - vertices[faces[:, :1]]
    delta = uv[faces[:, 1:]] - uv[faces[:, :1]]
    det = np.linalg.det(delta)
    valid = np.abs(det) > 1e-7
    inverse = np.zeros_like(delta)
    inverse[valid] = np.linalg.inv(delta[valid])
    derivative = inverse @ edges
    normal_delta = inverse @ (normals[faces[:, 1:]] - normals[faces[:, :1]])
    if tangents is None:
        tangent = np.zeros_like(vertices)
        signs = np.zeros(len(vertices), np.float32)
        for corner in faces.T:
            np.add.at(tangent, corner, derivative[:, 0])
            np.add.at(signs, corner, -np.sign(det))
        tangent -= normals * (normals * tangent).sum(axis=1, keepdims=True)
        tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-9)
        tangents = np.column_stack((tangent, np.sign(signs)))
    return inverse, derivative, normal_delta, np.asarray(tangents, np.float32)


@njit
def _raster(vertices, uv, normals, faces, inverse, derivatives, tile, materials, owners, visibility,
            distance, ids, height, pigment, orm):
    overlaps = 0
    for face in range(len(faces)):
        material = materials[owners[face]]
        a, b, c = faces[face]
        x0, y0 = uv[a]
        x1, y1 = uv[b]
        x2, y2 = uv[c]
        left = max(0, int(np.floor(min(x0, x1, x2))))
        right = min(ids.shape[1], int(np.ceil(max(x0, x1, x2))))
        top = max(0, int(np.floor(min(y0, y1, y2))))
        bottom = min(ids.shape[0], int(np.ceil(max(y0, y1, y2))))
        du, dv = derivatives[face]
        pitch = np.sqrt(np.linalg.norm(du) * np.linalg.norm(dv))
        if pitch == 0:
            continue
        for row in range(top, bottom):
            for col in range(left, right):
                dx, dy = col + .5 - x0, row + .5 - y0
                s = dx * inverse[face, 0, 0] + dy * inverse[face, 1, 0]
                t = dx * inverse[face, 0, 1] + dy * inverse[face, 1, 1]
                w = 1 - s - t
                if min(w, s, t) < 0.:
                    continue
                if ids[row, col] >= 0 and min(w, s, t) > .0001:
                    overlaps += 1
                nx = normals[a, 0] * w + normals[b, 0] * s + normals[c, 0] * t
                ny = normals[a, 1] * w + normals[b, 1] * s + normals[c, 1] * t
                nz = normals[a, 2] * w + normals[b, 2] * s + normals[c, 2] * t
                x = vertices[a, 0] + dx * du[0] + dy * dv[0]
                y = vertices[a, 1] + dx * du[1] + dy * dv[1]
                z = vertices[a, 2] + dx * du[2] + dy * dv[2]
                h, r, g, b0, ao, rough, metal = _finish(
                    tile, material, x, y, z, nx, ny, nz, distance[row, col] * pitch, pitch)
                ao *= (visibility[a] * w + visibility[b] * s + visibility[c] * t)
                ids[row, col] = face
                height[row, col] = h
                pigment[row, col, 0] = min(255, max(0, r + .5))
                pigment[row, col, 1] = min(255, max(0, g + .5))
                pigment[row, col, 2] = min(255, max(0, b0 + .5))
                orm[row, col, 0] = min(255, max(0, ao + .5))
                orm[row, col, 1] = min(255, max(0, rough + .5))
                orm[row, col, 2] = min(255, max(0, metal + .5))
    return overlaps


@njit(inline="always")
def _slope(h, ids, row, col, dy, dx):
    before = row >= dy and col >= dx and ids[row - dy, col - dx] >= 0
    after = row + dy < ids.shape[0] and col + dx < ids.shape[1] and ids[row + dy, col + dx] >= 0
    center = h[row, col]
    left = h[row - dy, col - dx] if before else center
    right = h[row + dy, col + dx] if after else center
    return (right - left) * (.5 if before and after else 1.)


@njit
def _project(uv, normals, tangents, faces, inverse, derivatives, normal_delta,
             ids, height, pigment, orm, color, normal, packed, covered):
    for y in range(color.shape[0]):
        for x in range(color.shape[1]):
            count = 0
            red = green = blue = occlusion = rough = metal = 0.
            tx = ty = tz = 0.
            for dy in range(2):
                for dx in range(2):
                    row, col = y * 2 + dy, x * 2 + dx
                    face = ids[row, col]
                    if face < 0:
                        continue
                    count += 1
                    red += pigment[row, col, 0]
                    green += pigment[row, col, 1]
                    blue += pigment[row, col, 2]
                    occlusion += orm[row, col, 0]
                    rough += orm[row, col, 1]
                    metal += orm[row, col, 2]
                    a, b, c = faces[face]
                    px, py = col + .5 - uv[a, 0], row + .5 - uv[a, 1]
                    s = px * inverse[face, 0, 0] + py * inverse[face, 1, 0]
                    t = px * inverse[face, 0, 1] + py * inverse[face, 1, 1]
                    w = 1 - s - t
                    w, s, t = np.float32(w), np.float32(s), np.float32(t)
                    n = normals[a] * w + normals[b] * s + normals[c] * t
                    n /= np.linalg.norm(n)
                    tangent = tangents[a, :3] * w + tangents[b, :3] * s + tangents[c, :3] * t
                    tangent -= n * np.dot(n, tangent)
                    tangent /= np.float32(max(1e-8, np.linalg.norm(tangent)))
                    bitangent = np.cross(n, tangent) * tangents[a, 3]
                    # Differentiate P + hN along each chart axis. Project
                    # the corresponding relief normal onto the low frame.
                    h = height[row, col]
                    du = derivatives[face, 0] + h * normal_delta[face, 0]
                    dv = derivatives[face, 1] + h * normal_delta[face, 1]
                    # Exclude the low triangle's flat normal from the relief.
                    du -= n * np.dot(du,n)
                    dv -= n * np.dot(dv,n)
                    du += n * _slope(height, ids, row, col, 0, 1)
                    dv += n * _slope(height, ids, row, col, 1, 0)
                    high = np.cross(du, dv)
                    high /= np.float32(max(1e-8, np.linalg.norm(high)))
                    if np.dot(high, n) < 0:
                        high = -high
                    tx += np.dot(high, tangent)
                    ty += np.dot(high, bitangent)
                    tz += np.dot(high, n)
            if count:
                covered[y, x] = True
                color[y, x, 0] = red / count + .5
                color[y, x, 1] = green / count + .5
                color[y, x, 2] = blue / count + .5
                packed[y, x, 0] = occlusion / count + .5
                packed[y, x, 1] = rough / count + .5
                packed[y, x, 2] = metal / count + .5
                scale = 127.5 / max(1e-8, np.sqrt(tx * tx + ty * ty + tz * tz))
                normal[y, x, 0] = 128 + tx * scale
                normal[y, x, 1] = 128 + ty * scale
                normal[y, x, 2] = 128 + tz * scale


def local_ao(vertices,normals,faces):
    # Contact between adjacent manufactured parts. Limit the rays to 15 mm
    # to preserve the moving elbow and avoid imprinting the rest pose.
    from embreex import rtcore_scene
    from embreex.mesh_construction import TriangleMesh
    scene=rtcore_scene.EmbreeScene()
    model=TriangleMesh(scene,vertices[faces])
    t=np.cross(normals,np.eye(3,dtype='f')[np.argmin(np.abs(normals),axis=1)])
    t/=np.maximum(1e-6,np.linalg.norm(t,axis=1,keepdims=True))
    bitan=np.cross(normals,t)
    origin=vertices+.16*normals
    occ=np.zeros(len(vertices),'f')
    for k in range(64):
        r=(k+.5)/64
        phi=k*2.3999632
        ray=(normals*np.sqrt(1-r)+np.sqrt(r)*(np.sin(phi)*t+np.cos(phi)*bitan)).astype('f')
        d=scene.run(origin,ray,query='DISTANCE')
        occ+=np.maximum(0,1-d/15)**2
    return 1-.82*occ/64

def bake(parts, output, size=2048):
    start = perf_counter()
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    tile = _surface_fields()
    maps = [np.zeros((size, size, 3), np.uint8) for _ in range(3)]
    covered = np.zeros((size, size), bool)
    high_ids = np.full((size * 2, size * 2), -1, np.int32)
    high_height = np.zeros_like(high_ids, np.float32)
    high_color = np.zeros((*high_ids.shape, 3), np.uint8)
    high_orm = np.zeros_like(high_color)
    master = {key: [] for key in ("verts", "normals", "uv", "triangles", "tangents")}
    stats = {"size": size, "high_size": size * 2, "parts": []}
    vertex_offset = face_offset = 0
    materials = []
    owners = []
    for index, part in enumerate(parts):
        vertices = np.asarray(part["verts"], np.float32)
        faces = np.asarray(part["triangles"], np.int32)
        normals = np.asarray(part["normals"], np.float32)
        uv = np.asarray(part["uv"], np.float32)
        materials.append(MATERIALS[part["material"]])
        owners.append(np.full(len(faces), index, np.int32))
        stats["parts"].append(dict(name=part["name"], material=part["material"],
                                   first_face=face_offset, faces=len(faces)))
        for key, value in zip(master, (vertices, normals, uv, faces + vertex_offset)):
            master[key].append(value)
        vertex_offset += len(vertices)
        face_offset += len(faces)
    master = {key: np.concatenate(value) for key, value in master.items() if value}
    vertices, normals, faces = master["verts"], master["normals"], master["triangles"]
    image_uv = (master["uv"] * (2 * size, -2 * size) + (0, 2 * size)).astype(np.float32)
    owners = np.concatenate(owners)
    supplied = None
    if any("tangents" in part for part in parts):
        supplied = np.concatenate([part["tangents"] for part in parts])
    inverse, derivatives, normal_delta, tangents = _basis(vertices, image_uv, normals, faces, supplied)
    master["tangents"] = tangents
    distance = _creases(vertices, faces, image_uv, high_ids.shape, owners)
    overlaps = _raster(vertices, image_uv, normals, faces, inverse, derivatives, tile,
                       np.asarray(materials, np.float32), owners, local_ao(vertices,normals,faces), distance,
                       high_ids, high_height, high_color, high_orm)
    del distance, tile
    stats["overlap_samples"] = overlaps
    _project(image_uv, normals, tangents, faces, inverse, derivatives, normal_delta,
             high_ids, high_height, high_color, high_orm, *maps, covered)
    counts = np.zeros(len(parts), np.int64)
    lowest = np.full(len(parts), np.inf)
    highest = np.full(len(parts), -np.inf)
    for ids, height in zip(np.array_split(high_ids, 32), np.array_split(high_height, 32)):
        valid = ids >= 0
        samples = owners[ids[valid]]
        counts += np.bincount(samples, minlength=len(parts))
        np.minimum.at(lowest, samples, height[valid])
        np.maximum.at(highest, samples, height[valid])
    for index, entry in enumerate(stats["parts"]):
        entry["samples"] = int(counts[index])
        entry["relief_mm"] = [float(lowest[index]), float(highest[index])] if counts[index] else None
    distance, nearest = distance_transform_edt(~covered, return_indices=True)
    pad = (distance > 0) & (distance <= max(1, round(size * 9 / 2048)))
    for name, array in zip(("base", "normal", "orm"), maps):
        array[pad] = array[nearest[0][pad], nearest[1][pad]]
        Image.fromarray(array).save(output / (name + ".png"), compress_level=2)
    np.savez(output / "relief.npz", **master,
             face=high_ids, displacement_mm=high_height, base=high_color, orm=high_orm)
    stats.update(coverage=float(covered.mean()), high_samples=int((high_ids >= 0).sum()),
                 triangles=face_offset, elapsed_seconds=round(perf_counter() - start, 2))
    (output / "bake.json").write_text(json.dumps(stats, indent=2), encoding="utf-8")
    return stats
