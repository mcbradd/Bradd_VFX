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
    # Unroll the pressing along the arm, then fold its cheeks along two
    # straight brake lines. Keep the crown open on the body side of the
    # shoulder so the moving arm can pass under the webbing.
    # The negative-X cheek rolls toward the front of both mirrored arms.
    # Continue the last fold at its own radius so the lining stays clear
    # of the upper sleeve and the mounting pin keeps its original seat.
    if angle < -46:
        x, y, z = _shoulder(-46, s, offset)
        turn = math.radians(angle + 46)
        c, sn = math.cos(turn), math.sin(turn)
        return np.array([c*x + sn*z, y, c*z - sn*x])
    stations = [0, 34, 68, 102, 136, 170, 204]
    y = np.interp(s, stations, [83, 66, 36, 3, -31, -65, -99])
    z = np.interp(s, stations, [32, 62, 82, 90, 92, 92, 89])
    tilt = np.interp(s, stations, [66, 43, 22, 6, 2, -2, -5])
    a = abs(angle)
    setback = np.interp(a, [0, 20, 35, 46], [0, 0, 11, 27])
    t = math.radians(tilt)
    x = math.radians(a)*88 + offset*min(.58, max(0, (a-20)*.03))
    return np.array([math.copysign(x, angle), y+(offset-setback)*math.sin(t),
                     z+(offset-setback)*math.cos(t)])


def _bicep(angle, d, offset):
    stations = [94, 125, 155, 187, 226, 240]
    rx = np.interp(d, stations, [91, 86, 82, 77, 73, 71])
    rz = np.interp(d, stations, [87, 83, 80, 75, 71, 69])
    return _radial(d, angle, rx + offset + 2, rz + offset + 2)


def _guard(angle, d, offset):
    # Long flats across the face, with the narrow outer rail folded twice.
    # Interpolating between shared corners keeps the red inset flush.
    corners = [-180, -143, -109, -76, -53, -28, -10, 31, 54, 93, 123, 150, 180]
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

def _upper(mesh):
    # One dorsal cap. Its lip cuts diagonally from the short front cheek
    # to the pin over the bicep, exposing the gusset all the way to the yoke.
    def brow(a):
        if a < -35:
            return np.interp(-a, [35, 46, 70], [14, 25, 45])
        return np.interp(abs(a), [0, 19, 35, 46], [0, 0, 14, 36])

    def hem(a):
        if a < -19:
            # Carry the outer fold down the arm, then taper back to the
            # shortened front corner. Keep the pivot and crown unchanged.
            return np.interp(-a, [19, 26, 35, 46, 70], [202, 200, 186, 160, 103])
        return np.interp(abs(a), [0, 19, 26, 35, 46], [202, 202, 191, 145, 103])

    _panel(mesh, 'Shell_DeltoidBacking', 'graphite', _shoulder, (-70, 46),
           (brow, hem), (-3, 1), (32, 12))
    # The inset cheek narrows toward the front of the deltoid. Its lower diagonal
    # follows the main pressing, exposing the folded cloth below the pin.
    _panel(mesh, 'Shell_FrontCheek', 'ceramic', _shoulder, (-69.5, -46.5),
           (lambda x: brow(x)+2, lambda x: hem(x)-5), (1, 5), (7, 7), 1.6)
    _panel(mesh, 'Shell_FrontLip', 'edge', _shoulder, (-69.5, -46.5),
           (lambda x: hem(x)-9, lambda x: hem(x)-2), (1, 5.3), (7, 1), .7)
    for side in [-1, 1]:
        def span(a, b):
            return (a, b) if side > 0 else (-b, -a)
        key = 'A' if side > 0 else 'B'
        for i, (a, b) in enumerate([(20, 35), (35.7, 45.5)]):
            _panel(mesh, f'Shell_Petal{key}{i}', 'ceramic', _shoulder, span(a, b),
                   (lambda x: brow(x)+2, lambda x: hem(x)-5), (1, 5), (4, 10), 1.6)
            _panel(mesh, f'Shell_Rim{key}{i}', 'edge', _shoulder, span(a, b),
                   (lambda x: hem(x)-9, lambda x: hem(x)-2), (1, 5.3), (4, 1), .7)
        _panel(mesh, 'Shell_SpineRail'+key, 'ivory', _shoulder, span(17, 19),
               (_constant(6), _constant(188)), (4, 8), (1, 12), .65)
        _bolt(mesh, 'Shell_Flank'+key, _shoulder, side*28, 151, 5, 3)
        # Positive stop on the short folded edge.
        _panel(mesh, 'Shell_Yoke'+key, 'edge', _shoulder, span(35, 45),
               (_constant(89), _constant(118)), (1, 7), (2, 2))
        _panel(mesh, 'Shell_Pocket'+key, 'slot', _shoulder, span(36, 44),
               (_constant(92), _constant(115)), (7, 8), (2, 2), .4)
        _hinge(mesh, 'Shell_Hinge'+key, _shoulder, side*41, 103, 8, 25)

    _panel(mesh, 'Shell_Spine', 'edge', _shoulder, (-19.5, 19.5),
           (_constant(1), _constant(201)), (1, 5), (4, 12), 1.5)
    for label, material, start, end in [
            ('Brow', 'ivory', 3, 50), ('Signal', 'red', 51, 119),
            ('Face', 'ceramic', 120, 173), ('Heel', 'ivory', 174, 188)]:
        _panel(mesh, 'Shell_'+label, material, _shoulder, (-16.7, 16.7),
               (_constant(start), _constant(end)), (4.5, 7), (4, max(2, (end-start)//9)), .7)
    _panel(mesh, 'Shell_BrowSlot', 'slot', _shoulder, (-7, 7),
           (_constant(33), _constant(40)), (6.5, 8), (2, 1), .5)
    _panel(mesh, 'Shell_SignalTab', 'ivory', _shoulder, (-4, 4),
           (_constant(111), _constant(118)), (6.5, 7.6), (2, 1), .35)
    for i, (a, d) in enumerate([(-13, 35), (13, 35), (-13, 162), (13, 162)]):
        _bolt(mesh, 'Shell_Fastener'+str(i), _shoulder, a, d, 7, 2.7)
    _panel(mesh, 'Shell_Clevis', 'graphite', _shoulder, (-15, 15),
           (_constant(189), _constant(204)), (-3, 7), (3, 1))
    _hardware(mesh, 'Shell_CrossPin', 'steel', _shoulder(0, 196, 6),
              np.array([1., 0., 0.]), np.array([0., 1., 0.]),
              [(3, -25), (4, -24), (4, 24), (3, 25)], 10)

    # A narrow floating tile beneath the pivot, with a stitched textile
    # reinforcement either side. The inside of the arm stays flexible.
    def end(a):
        return 169 - 1.6*max(0, abs(a)-15)

    _panel(mesh, 'Shell_UpperArmLiner', 'rubber', _bicep, (-26, 26),
           (_constant(94), end), (-2, 1), (10, 4))
    _panel(mesh, 'Shell_UpperArmPlate', 'ceramic', _bicep, (-24, 24),
           (_constant(101), lambda x: end(x)-4), (.7, 5), (8, 4), 1.5)
    for side in [-1, 1]:
        _bolt(mesh, 'Shell_UpperArmStud'+str(side), _bicep, side*17, 117, 5, 3)
        a, b = sorted((side*28, side*76))
        _panel(mesh, 'Shell_Welt'+str(side), 'rubber', _bicep, (a, b),
               (_constant(108), _constant(174)), (-7, -2), (8, 3))
        _panel(mesh, 'Shell_Patch'+str(side), 'leather', _bicep, (a+2, b-2),
               (_constant(111), _constant(171)), (-2.5, .5), (8, 3))
        _panel(mesh, 'Shell_PatchField'+str(side), 'fabric', _bicep, (a+5, b-5),
               (_constant(115), _constant(167)), (0, 1.3), (8, 3), .45)


def _bracer(mesh):
    def cuff(angle):
        return np.interp(angle, [-180, -125, -95, -55, -20, 0, 28, 42, 62, 93, 123, 180],
                         [437, 452, 463, 448, 432, 423, 390, 393, 409, 426, 433, 437])

    _panel(mesh, 'Bracer_Splint', 'rubber', _guard, (-179.5, 179.5),
           (lambda a: max(cuff(a),424), _constant(552)), (-1, 2), (36, 5))
    for i, (a, b) in enumerate([(-179, -143), (-143, -109), (-109, -76),
                                 (-76, -53), (-53, -28), (-28, -10),
                                 (31, 54), (54, 93), (93, 123), (123, 150), (150, 179)]):
        _panel(mesh, 'Bracer_Plate'+str(i), 'ceramic', _guard, (a+.45, b-.45),
               (lambda angle: cuff(angle)+3, _constant(548)), (2, 7), (2, 4), 1.6)
        _panel(mesh, 'Bracer_Lip'+str(i), 'edge', _guard, (a+1, b-1),
               (_constant(537), _constant(548)), (6.8, 9), (2, 1), .6)

    _panel(mesh, 'Bracer_Channel', 'edge', _guard, (-9.55, 30.55),
           (lambda angle: cuff(angle)+3, _constant(548)), (2, 7), (4, 4), 1.6)
    _panel(mesh, 'Bracer_Signal', 'red', _guard, (-6.5, 27.5),
           (_constant(455), _constant(543)), (7, 8.8), (3, 3), .45)
    for i, (a, b) in enumerate([(-9, -7), (28, 30)]):
        _panel(mesh, 'Bracer_Rail'+str(i), 'ivory', _guard, (a, b),
               (_constant(448), _constant(546)), (7, 11), (1, 4), .7)
    _panel(mesh, 'Bracer_Heel', 'ivory', _guard, (-6.4, 27.4),
           (_constant(544), _constant(548)), (7, 9.5), (4, 1), .6)

    # The two cheek pieces meet at an oblique fold above the painted strip.
    def fold(angle):
        return 447 - .45*angle

    _panel(mesh, 'Bracer_Cheek', 'ivory', _guard, (-8.5, 30.5),
           (lambda angle: cuff(angle)+4, fold), (7, 10), (4, 2), 1)
    _panel(mesh, 'Bracer_Throat', 'ceramic', _guard, (-6.5, 27.5),
           (lambda angle: fold(angle)+1, _constant(454)), (7, 9.5), (4, 2), .7)
    _panel(mesh, 'Bracer_Shoulder', 'ivory', _guard, (-27, -10.5),
           (lambda angle: cuff(angle)+4, _constant(452)), (7, 10), (2, 1), 1)
    _panel(mesh, 'Bracer_OuterCheek', 'ivory', _guard, (32, 53),
           (lambda angle: cuff(angle)+4, _constant(449)), (7, 10), (2, 2))
    _panel(mesh, 'Bracer_Flank', 'ivory', _guard, (-51, -29),
           (lambda angle: cuff(angle)+4, _constant(536)), (7, 9.5), (2, 3))
    _panel(mesh, 'Bracer_Keel', 'edge', _guard, (56, 90),
           (lambda angle: cuff(angle)+5, _constant(537)), (7, 9), (2, 3))
    for i, (a, d, h) in enumerate([(-18, 442, 10), (23, 413, 10), (43, 436, 10),
                                    (-44, 454, 9.5), (-34, 529, 9.5), (-19, 533, 7),
                                    (43, 531, 7), (80, 441, 9), (117, 455, 7),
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
