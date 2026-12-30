"""Rigid left arm hardware, in millimetres. Angles increase from +Z towards +X.

The back splits, buckle travel stops and hinge pins are inferred from the
visible plate breaks. Each item is a closed shell on its own rigid mount.
"""
import math

import numpy as np


def _radial(d, angle, rx, rz):
    a = math.radians(angle)
    return np.array([rx * math.sin(a), -d, rz * math.cos(a)])


def _shoulder(angle, s, offset):
    # Arc length from pole, then a drafted skirt. Concentric layers share
    # the same meridians for the socket, carrier, and overlapping tiles.
    if s < 154:
        t = s * math.pi / 308
        return _radial(-(98 + offset) * math.cos(t), angle,
                       (100 + offset) * math.sin(t), (97 + offset) * math.sin(t))
    d = s - 154
    rx = np.interp(d, [0, 35, 72, 105, 140], [100, 103, 102, 98, 94])
    rz = np.interp(d, [0, 35, 72, 105, 140], [97, 100, 98, 94, 90])
    return _radial(d, angle, rx + offset, rz + offset)


def _bicep(angle, d, offset):
    stations = [94, 125, 155, 187, 226, 240]
    rx = np.interp(d, stations, [91, 86, 82, 77, 73, 71])
    rz = np.interp(d, stations, [87, 83, 80, 75, 71, 69])
    return _radial(d, angle, rx + offset + 2, rz + offset + 2)


def _guard(angle, d, offset):
    # Long flats across the face, with the narrow outer rail folded twice.
    # Interpolating between shared corners keeps the red inset flush.
    corners = [-180, -143, -109, -76, -53, -20, 0, 42, 62, 93, 123, 150, 180]
    stations = [410, 428, 461, 510, 545, 560]
    rx = np.interp(d, stations, [76, 76, 74, 66, 61, 58])
    rz = np.interp(d, stations, [73, 73, 71, 63, 58, 55])
    index = int(np.searchsorted(corners, angle, side='right')) - 1
    index = min(max(index, 0), len(corners) - 2)
    a, b = corners[index:index + 2]
    t = (angle - a) / (b - a)
    return ((1 - t) * _radial(d, a, rx + offset, rz + offset)
            + t * _radial(d, b, rx + offset, rz + offset))


def _lock(angle, d, offset):
    # Leave a running clearance around the final pressure seal at D=613.
    return _radial(d, angle, 58 - (d - 550) * .09 + offset,
                   55 - (d - 550) * .095 + offset)


def _rim(nx, ny):
    return ([(x, 0) for x in range(nx)] + [(nx, y) for y in range(ny)]
            + [(x, ny) for x in range(nx, 0, -1)]
            + [(0, y) for y in range(ny, 0, -1)])


def _bridge(faces, a, b):
    for i, j in zip(range(len(a)), [*range(1, len(a)), 0]):
        faces.append((a[i], a[j], b[j], b[i]))


def _panel(mesh, name, material, surface, angles, ends, heights, steps, bevel=1.3):
    """Sweep chamfered edges between the two drafted skins of a tile."""
    start, finish = angles
    top, bottom = ends
    low, high = heights
    nx, ny = steps
    verts, faces = [], []
    weight = 'upper' if name.startswith('Shell_') else 'guard'
    radius = 88 if weight == 'upper' else 61
    width = math.radians(finish - start) * radius
    depth = (bottom((start + finish) / 2) - top((start + finish) / 2))
    cut = min(bevel, (high - low) * .42, width * .18, depth * .18)

    def point(i, j, inset, z):
        u, v = i / nx, j / ny
        a = start + (finish - start) * u + math.degrees(inset / radius) * (1 - 2*u)
        d = top(a) + (bottom(a) - top(a)) * v + inset * (1 - 2*v)
        verts.append(surface(a, d, z))
        return len(verts) - 1

    def skin(z, inset, reverse):
        grid = [[point(i, j, inset, z) for i in range(nx + 1)] for j in range(ny + 1)]
        for j in range(ny):
            for i in range(nx):
                face = (grid[j][i], grid[j+1][i], grid[j+1][i+1], grid[j][i+1])
                faces.append(face[::-1] if reverse else face)
        return [grid[j][i] for i, j in _rim(nx, ny)]

    ring = skin(high, cut, False)
    for inset, z in [(cut*.29, high-cut*.29), (0, high-cut), (0, low+cut)]:
        side = [point(i, j, inset, z) for i, j in _rim(nx, ny)]
        _bridge(faces, ring, side)
        ring = side
    _bridge(faces, ring, skin(low, cut, True))
    mesh(name, material, verts, faces, weight)


def _constant(d):
    return lambda angle: d


def _band(mesh, name, material, surface, start, end, low, high, sides=32):
    """Continuous closed ring with a rolled edge at each end."""
    verts, faces = [], []
    bevel = min(1.0, (end-start)*.2, (high-low)*.3)
    sections = [(start+bevel, high), (end-bevel, high), (end, high-bevel),
                (end, low+bevel), (end-bevel, low), (start+bevel, low),
                (start, low+bevel), (start, high-bevel)]
    for d, offset in sections:
        verts.extend(surface(360*i/sides, d, offset) for i in range(sides))
    rings = [list(range(i, i+sides)) for i in range(0, len(verts), sides)]
    for a, b in zip(rings, rings[1:]+rings[:1]):
        _bridge(faces, b, a)
    mesh(name, material, verts, faces, 'guard')


def _hardware(mesh, name, material, center, axis, tangent, profile, sides=8):
    """Lathe an axial section with flat ends and a machined lip."""
    u = tangent - axis * np.dot(tangent, axis)
    u /= np.linalg.norm(u)
    v = np.cross(axis, u)
    verts, faces = [], []
    for radius, h in profile:
        for i in range(sides):
            a = 2 * math.pi * i / sides
            verts.append(center + axis*h + radius*(u*math.cos(a) + v*math.sin(a)))
    rings = [list(range(i, i+sides)) for i in range(0, len(verts), sides)]
    for a, b in zip(rings, rings[1:]):
        _bridge(faces, a, b)
    for ring, h in [(rings[0][::-1], profile[0][1]), (rings[-1], profile[-1][1])]:
        verts.append(center + axis*h)
        for i in range(sides):
            faces.append((ring[i-1], ring[i], len(verts)-1))
    mesh(name, material, verts, faces, 'upper' if name.startswith('Shell_') else 'guard')


def _bolt(mesh, name, surface, angle, d, height, radius=3.5):
    center = surface(angle, d, height)
    tangent = surface(angle+.2, d, height) - surface(angle-.2, d, height)
    axial = surface(angle, d+.2, height) - surface(angle, d-.2, height)
    normal = np.cross(axial, tangent)
    normal /= np.linalg.norm(normal)
    _hardware(mesh, name+'_Seat', 'graphite', center, normal, tangent,
              [(radius, -.5), (radius, .6), (radius-.5, 1.0)])
    _hardware(mesh, name+'_Head', 'steel', center, normal, tangent,
              [(radius*.62, .85), (radius*.66, 1.42), (radius*.52, 1.8)], 6)
    _hardware(mesh, name+'_Socket', 'slot', center, normal, tangent,
              [(radius*.28, 1.76), (radius*.28, 1.9)], 6)


def _hinge(mesh, name, surface, angle, d, height, length):
    center = surface(angle, d, height)
    axis = surface(angle, d+1, height) - surface(angle, d-1, height)
    axis /= np.linalg.norm(axis)
    tangent = surface(angle+1, d, height) - center
    half = length/2
    _hardware(mesh, name+'_Pin', 'steel', center, axis, tangent,
              [(2.6, -half), (3.6, -half+1), (3.6, half-1), (2.6, half)])
    for i, (a, b) in enumerate([(-half+2, -half*.38), (-half*.33, half*.33),
                                (half*.38, half-2)]):
        _hardware(mesh, name+'_Leaf'+str(i), 'edge' if i == 1 else 'graphite',
                  center, axis, tangent, [(4.5, a), (5.2, a+.7), (5.2, b-.7), (4.5, b)])

def _crown(mesh):
    """A spun cap with a rolled return tucked under the shoulder tiles."""
    verts, faces = [], []
    n = 32
    profile = [(14, 2), (27, 2), (39, 2), (49, 2), (51, 1),
               (51, -2), (49, -3), (38, -3), (26, -3), (14, -3)]
    for s, height in profile:
        verts.extend(_shoulder(i*360/n, s, height) for i in range(n))
    rings = [list(range(i, i+n)) for i in range(0, len(verts), n)]
    for a, b in zip(rings, rings[1:]):
        _bridge(faces, b, a)
    for ring, height in [(rings[0], 2), (rings[-1][::-1], -3)]:
        verts.append(_shoulder(0, 0, height))
        for i in range(n):
            faces.append((ring[i-1], ring[i], len(verts)-1))
    mesh('Shell_Crown', 'ivory', verts, faces, 'upper')


def _upper(mesh):
    _crown(mesh)

    def skirt(angle):
        return np.interp(angle, [-115, -75, -42, -22, 22, 68, 95, 128, 150],
                         [204, 229, 250, 273, 279, 286, 282, 260, 232])

    _panel(mesh, 'Shell_DeltoidBacking', 'graphite', _shoulder, (-115, 150),
           (_constant(48), skirt), (-3, 1), (24, 11))
    for i, (a, b) in enumerate([(-113, -75), (-74, -24), (24, 72), (73, 109), (110, 148)]):
        top = 49 + abs((a+b)/2) * .14
        _panel(mesh, 'Shell_Petal'+str(i), 'ceramic', _shoulder, (a, b),
               (_constant(top), lambda angle: skirt(angle)-3), (1, 4), (5, 11), 1.9)
        _panel(mesh, 'Shell_Rim'+str(i), 'edge', _shoulder, (a+1, b-1),
               (lambda angle: skirt(angle)-14, lambda angle: skirt(angle)-4),
               (5.7, 7.8), (4, 1), .8)

    # The central pauldron rides proud of both side leaves. The channel
    # between its ribs carries the coloured panel and two end stops.
    _panel(mesh, 'Shell_Spine', 'edge', _shoulder, (-24, 24),
           (_constant(47), _constant(289)), (1, 8), (6, 13), 2)
    for i, (a, b) in enumerate([(-23.5, -19), (19, 23.5)]):
        _panel(mesh, 'Shell_SpineRail'+str(i), 'ivory', _shoulder, (a, b),
               (_constant(52), _constant(283)), (8, 12), (1, 12))
    for label, material, start, end, height in [
            ('Brow', 'ivory', 49, 86, 11.5), ('Signal', 'red', 87, 170, 10.5),
            ('Face', 'ceramic', 171, 260, 11.5), ('Heel', 'ivory', 261, 281, 13)]:
        _panel(mesh, 'Shell_'+label, material, _shoulder, (-18.5, 18.5),
               (_constant(start), _constant(end)), (8, height), (5, max(2, (end-start)//15)))
    _panel(mesh, 'Shell_BrowSlot', 'slot', _shoulder, (-8, 8),
           (_constant(69), _constant(75)), (11.25, 12.4), (4, 1), .4)
    _panel(mesh, 'Shell_SignalTab', 'ivory', _shoulder, (-5, 5),
           (_constant(161), _constant(169)), (10.3, 11.2), (2, 1), .35)
    for i, (a, d, h) in enumerate([(-15, 80, 11.5), (15, 80, 11.5),
                                   (-15, 252, 11.5), (15, 252, 11.5),
                                   (-57, 158, 6), (57, 158, 6), (57, 270, 6),
                                   (98, 248, 6), (-42, 226, 6)]):
        _bolt(mesh, 'Shell_Fastener'+str(i), _shoulder, a, d, h, 3.3)
    for i, a in enumerate([-74.5, 109.5]):
        _hinge(mesh, 'Shell_Hinge'+str(i), _shoulder, a, 184, 7.0, 41)

    def hem(angle):
        return np.interp(angle, [-82, -65, -42, -22, 0, 50, 87, 115, 142],
                         [162, 174, 184, 210, 222, 228, 236, 227, 200])

    _panel(mesh, 'Shell_UpperArmLiner', 'rubber', _bicep, (-82, 142),
           (_constant(109), hem), (-2, 2), (20, 5))
    for i, (a, b) in enumerate([(-80, -42), (-41, 22), (23, 67), (68, 110), (111, 140)]):
        _panel(mesh, 'Shell_UpperArmPlate'+str(i), 'ceramic', _bicep, (a, b),
               (_constant(116), lambda angle: hem(angle)-3), (2, 6), (5, 5))
        _panel(mesh, 'Shell_UpperArmTrim'+str(i), 'edge', _bicep, (a+1, b-1),
               (lambda angle: hem(angle)-13, lambda angle: hem(angle)-4),
               (5.8, 7.7), (4, 1), .75)
    _panel(mesh, 'Shell_UpperArmShield', 'ivory', _bicep, (-35, 17),
           (_constant(144), lambda angle: hem(angle)-18), (6, 9.5), (4, 2))
    for i, (a, d, h) in enumerate([(-27, 157, 9.5), (10, 157, 9.5),
                                   (10, 196, 9.5), (54, 201, 6), (93, 193, 6)]):
        _bolt(mesh, 'Shell_UpperArmStud'+str(i), _bicep, a, d, h)
    _hinge(mesh, 'Shell_UpperArmPivot', _bicep, 67.5, 190, 8, 44)

def _bracer(mesh):
    def cuff(angle):
        return np.interp(angle, [-180, -125, -95, -55, -20, 0, 28, 42, 62, 93, 123, 180],
                         [437, 452, 463, 448, 432, 423, 390, 393, 409, 426, 433, 437])

    _panel(mesh, 'Bracer_Splint', 'rubber', _guard, (-179.5, 179.5),
           (lambda a: max(cuff(a),424), _constant(552)), (-1, 2), (36, 5))
    for i, (a, b) in enumerate([(-179, -143), (-143, -109), (-109, -76),
                                 (-76, -53), (-53, -20), (-20, 0),
                                 (42, 62), (62, 93), (93, 123), (123, 150), (150, 179)]):
        _panel(mesh, 'Bracer_Plate'+str(i), 'ceramic', _guard, (a+.45, b-.45),
               (lambda angle: cuff(angle)+3, _constant(548)), (2, 7), (2, 4), 1.6)
        _panel(mesh, 'Bracer_Lip'+str(i), 'edge', _guard, (a+1, b-1),
               (_constant(541), _constant(548)), (6.8, 8.5), (2, 1), .6)

    _panel(mesh, 'Bracer_Channel', 'edge', _guard, (.45, 41.55),
           (lambda angle: cuff(angle)+3, _constant(548)), (2, 7), (4, 4), 1.6)
    _panel(mesh, 'Bracer_Signal', 'red', _guard, (3.5, 38.5),
           (_constant(457), _constant(543)), (7, 8.2), (3, 3), .45)
    for i, (a, b) in enumerate([(1, 3), (39, 41)]):
        _panel(mesh, 'Bracer_Rail'+str(i), 'ivory', _guard, (a, b),
               (_constant(451), _constant(546)), (7, 10), (1, 4), .7)
    _panel(mesh, 'Bracer_Heel', 'ivory', _guard, (3.6, 38.4),
           (_constant(544), _constant(548)), (7, 9.5), (4, 1), .6)

    # The two cheek pieces meet at an oblique fold above the painted strip.
    def fold(angle):
        return 450 - .28*angle

    _panel(mesh, 'Bracer_Cheek', 'ivory', _guard, (1.5, 40.5),
           (lambda angle: cuff(angle)+4, fold), (7, 10), (4, 2), 1)
    _panel(mesh, 'Bracer_Throat', 'ceramic', _guard, (3.5, 38.5),
           (lambda angle: fold(angle)+1, _constant(456)), (7, 9.5), (4, 2), .7)
    _panel(mesh, 'Bracer_Shoulder', 'ivory', _guard, (-19, -.5),
           (lambda angle: cuff(angle)+4, _constant(452)), (7, 10), (2, 1), 1)
    _panel(mesh, 'Bracer_OuterCheek', 'ivory', _guard, (43, 61),
           (lambda angle: cuff(angle)+4, _constant(449)), (7, 10), (2, 2))
    _panel(mesh, 'Bracer_Flank', 'ivory', _guard, (-51, -21),
           (lambda angle: cuff(angle)+4, _constant(536)), (7, 9.5), (2, 3))
    _panel(mesh, 'Bracer_Keel', 'edge', _guard, (64, 90),
           (lambda angle: cuff(angle)+5, _constant(537)), (7, 9), (2, 3))
    for i, (a, d, h) in enumerate([(-10, 442, 10), (30, 405, 10), (52, 438, 10),
                                    (-44, 454, 9.5), (-26, 529, 9.5), (-9, 533, 7),
                                    (53, 531, 7), (80, 441, 9), (117, 455, 7),
                                    (-133, 471, 7)]):
        _bolt(mesh, 'Bracer_Fastener'+str(i), _guard, a, d, h, 3.3)
    _hinge(mesh, 'Bracer_Hinge', _guard, 122.5, 492, 8, 49)


def _wrist(mesh):
    _band(mesh, 'Bracer_WristSleeve', 'rubber', _lock, 553, 616, -3, 1)
    _band(mesh, 'Bracer_WristBearing', 'graphite', _lock, 553, 562, 1, 6)
    _band(mesh, 'Bracer_WristBearingLip', 'steel', _lock, 555, 558, 6, 7.5)
    _band(mesh, 'Bracer_WristReturn', 'edge', _lock, 606, 615, 1, 5)
    _band(mesh, 'Bracer_WristGasket', 'rubber', _lock, 610, 616, 5, 7)
    for i, (a, b) in enumerate([(-178, -133), (-132, -85), (-84, -39),
                                 (-38, 12), (13, 58), (59, 111), (112, 178)]):
        _panel(mesh, 'Bracer_LockSegment'+str(i), 'ceramic', _lock, (a, b),
               (_constant(563), _constant(606)), (1, 4), (4, 2), 1.4)
    _panel(mesh, 'Bracer_LatchBacking', 'graphite', _lock, (-15, 38),
           (_constant(562), _constant(606)), (5.8, 9), (4, 2))
    for i, (a, b) in enumerate([(-14, -8), (30, 37)]):
        _panel(mesh, 'Bracer_LatchGuide'+str(i), 'edge', _lock, (a, b),
               (_constant(564), _constant(604)), (9, 14), (1, 3))
    for i, (d, h) in enumerate([(565, 13), (599, 13)]):
        _panel(mesh, 'Bracer_LatchBar'+str(i), 'steel', _lock, (-7.5, 29.5),
               (_constant(d), _constant(d+5)), (9, h), (5, 1))
    _panel(mesh, 'Bracer_LatchLever', 'ivory', _lock, (-6, 28),
           (_constant(571), _constant(596)), (9, 13), (4, 2))
    for i, d in enumerate([577, 582, 587]):
        _panel(mesh, 'Bracer_Grip'+str(i), 'slot', _lock, (-1, 23),
               (_constant(d), _constant(d+1.4)), (12.8, 13.45), (4, 1), .24)
    for i, (a, d) in enumerate([(-24, 574), (44, 591), (95, 575), (-115, 595)]):
        _bolt(mesh, 'Bracer_LockStud'+str(i), _lock, a, d, 6, 3)
    _hinge(mesh, 'Bracer_LockHinge', _lock, 111.5, 585, 7, 38)


def build(mesh):
    _upper(mesh)
    _bracer(mesh)
    _wrist(mesh)
