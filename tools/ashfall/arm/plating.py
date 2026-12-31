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
    # Flat crown, sloped transition and a single face above the pivot.
    stations = [0, 42, 82, 113, 176, 204]
    y = np.interp(s, stations, [83, 60, 23, -8, -71, -99])
    z = np.interp(s, stations, [32, 70, 89, 92, 92, 89])
    tilt = np.interp(s, stations, [62, 43, 16, 3, 0, -5])
    a = abs(angle)
    setback = np.interp(a, [0, 20, 35, 46], [0, 0, 11, 27])
    t = math.radians(tilt)
    x = math.radians(a)*88 + offset*min(.58, max(0, (a-20)*.03))
    return np.array([math.copysign(x, angle), y+(offset-setback)*math.sin(t),
                     z+(offset-setback)*math.cos(t)])


def _elbow(mesh):
    axis = np.array([.94, 0., .342])
    axis /= np.linalg.norm(axis)
    across = np.cross(axis, [0., 1., 0.])

    def point(x, y, depth):
        return axis*depth + across*x + np.array([0., y-328, 0.])

    def plate(name, material, width, height, cut, low, high, bevel):
        verts, faces = [], []
        for inset, depth in [(bevel, low), (0, low+bevel),
                             (0, high-bevel), (bevel, high)]:
            w, h = width-inset, height-inset
            outline = [(w, h-cut), (w-cut, h), (-w+cut, h), (-w, h-cut),
                       (-w, -h+cut), (-w+cut, -h), (w-cut, -h), (w, -h+cut)]
            ring = list(range(len(verts), len(verts)+8))
            verts.extend(point(x, y, depth) for x, y in outline)
            if faces:
                _bridge(faces, previous, ring)
            else:
                faces.append(tuple(reversed(ring)))
            previous = ring
        faces.append(tuple(ring))
        mesh('Cup_'+name, material, verts, faces, 'cup')

    # Seat the strike plate on an articulated socket in the elbow fold.
    plate('Socket', 'rubber', 42, 41, 12, 37, 73, 3)
    plate('Boot', 'graphite', 54, 55, 13, 70, 79, 2)
    plate('Bezel', 'steel', 51, 52, 12, 78, 86, 1.6)
    plate('Shell', 'edge', 47, 48, 11, 85, 92, 1.4)
    plate('Impact', 'graphite', 43, 44, 10, 91, 96, 1.2)
    plate('Strike', 'edge', 40, 41, 9, 95.5, 98, .7)
    for i, side in enumerate((-1, 1)):
        section = [(43, 72), (58, 56), (62, 56), (63, 60), (48, 79), (43, 79)]
        vertices = [point(side*x, y, d) for y in (-37, 37) for x, d in section]
        faces = [tuple(range(5, -1, -1)), tuple(range(6, 12))]
        _bridge(faces, list(range(6)), list(range(6, 12)))
        mesh('Cup_Wing'+str(i), 'edge', vertices, faces, 'cup')
        for j, y in enumerate((-31, 31)):
            key = str(2*i+j)
            pos = point(side*36, y, 98)
            _hardware(mesh, 'Cup_Stud_'+key, 'steel', pos, axis, across,
                      [(3.4, -.4), (3.4, .8), (2.8, 1.5)], 6)
            _hardware(mesh, 'Cup_Cap_'+key, 'slot', pos, axis, across,
                      [(1.5, 1.4), (1.5, 1.7)], 6)


def _bicep(angle, d, offset):
    stations = [94, 125, 155, 187, 226, 240]
    rx = np.interp(d, stations, [91, 86, 82, 77, 73, 71])
    rz = np.interp(d, stations, [87, 83, 80, 75, 71, 69])
    corners = [-140, -110, -80, -51, -24, 24, 51, 80, 110, 140]
    i = min(len(corners)-2, max(0, np.searchsorted(corners, angle)-1))
    middle = (corners[i]+corners[i+1])*.5
    scale = 1/math.cos(math.radians(angle-middle))
    return _radial(d, angle, (rx+offset+2)*scale, (rz+offset+2)*scale)


def _guard(angle, d, offset):
    # Long flats across the face, with the narrow outer rail folded twice.
    # Interpolating between shared corners keeps the red inset flush.
    corners = [-180, -143, -109, -76, -53, -28, -10, 31, 54, 93, 123, 150, 180]
    stations = [410, 428, 461, 510, 545, 560]
    rx = np.interp(d, stations, [76, 76, 74, 66, 61, 58])
    rz = np.interp(d, stations, [73, 73, 71, 63, 58, 55])
    # Press a ridge into each cheek, stopping above the wrist ring.
    rise = np.interp(d, [370, 405, 448, 510, 548], [1, 1, 1, 1, 0])
    offset += rise * np.interp(angle, [-53, -28, -10, 31, 54, 93],
                               [0, 2, 4, 4, 2, 0])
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
    weight = 'cup' if name.startswith('Cup_') else 'upper' if name.startswith('Shell_') else 'guard'
    mesh(name, material, verts, faces, weight)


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
            return np.interp(-a, [35, 46, 70], [14, 30, 52])
        return np.interp(abs(a), [0, 19, 35, 46], [0, 0, 21, 48])

    def hem(a):
        if a < -19:
            # Carry the outer fold down the arm, then taper back to the
            # shortened front corner. Keep the pivot and crown unchanged.
            return np.interp(-a, [19, 26, 35, 46, 70], [202, 193, 172, 146, 97])
        return np.interp(abs(a), [0, 19, 26, 35, 46], [202, 202, 185, 145, 103])

    _panel(mesh, 'Shell_DeltoidBacking', 'graphite', _shoulder, (-70, 46),
           (brow, hem), (-2, 1), (32, 16), .8)
    # The inset cheek narrows toward the front of the deltoid. Its lower diagonal
    # follows the main pressing, exposing the folded cloth below the pin.
    _panel(mesh, 'Shell_FrontCheek', 'ceramic', _shoulder, (-69.5, -46.5),
           (lambda x: brow(x)+2, lambda x: hem(x)-5), (1, 5), (2, 8), .8)
    _panel(mesh, 'Shell_FrontLip', 'edge', _shoulder, (-69.5, -46.5),
           (lambda x: hem(x)-9, lambda x: hem(x)-2), (1, 5.3), (2, 1), .55)
    for side in [-1, 1]:
        def span(a, b):
            return (a, b) if side > 0 else (-b, -a)
        key = 'A' if side > 0 else 'B'
        for i, (a, b) in enumerate([(20, 35), (35.7, 45.5)]):
            _panel(mesh, f'Shell_Petal{key}{i}', 'ceramic', _shoulder, span(a, b),
                   (lambda x: brow(x)+2, lambda x: hem(x)-5), (1, 5), (2, 12), .8)
            _panel(mesh, f'Shell_Rim{key}{i}', 'edge', _shoulder, span(a, b),
                   (lambda x: hem(x)-9, lambda x: hem(x)-2), (1, 5.3), (2, 1), .55)
        _panel(mesh, 'Shell_SpineRail'+key, 'ivory', _shoulder, span(16.5, 19.5),
               (_constant(6), _constant(188)), (4, 9), (1, 16), .55)
        _bolt(mesh, 'Shell_Flank'+key, _shoulder, side*28, 144, 5, 3)
        # Positive stop on the short folded edge.
        _panel(mesh, 'Shell_Yoke'+key, 'edge', _shoulder, span(35.5, 45),
               (_constant(89), _constant(118)), (4.5, 7), (2, 2), .6)
        _panel(mesh, 'Shell_Pocket'+key, 'slot', _shoulder, span(36, 44),
               (_constant(92), _constant(115)), (7, 8), (2, 2), .4)
        _hinge(mesh, 'Shell_Hinge'+key, _shoulder, side*41, 103, 8, 25)

    _panel(mesh, 'Shell_Spine', 'edge', _shoulder, (-19.5, 19.5),
           (_constant(1), _constant(201)), (1, 5), (2, 16), .8)
    for label, material, start, end in [
            ('Brow', 'ivory', 3, 42), ('Signal', 'red', 43, 119),
            ('Face', 'ceramic', 120, 173), ('Heel', 'ivory', 174, 188)]:
        _panel(mesh, 'Shell_'+label, material, _shoulder, (-16.1, 16.1),
               (_constant(start), _constant(end)), (4.5, 7), (2, max(2, (end-start)//8)), .55)
    # Raised crosspiece caps the cut edge of the inset stripe.
    _panel(mesh, 'Shell_Transom', 'edge', _shoulder, (-16, 16),
           (_constant(119), _constant(124)), (6.8, 9), (2, 1), .48)
    _panel(mesh, 'Shell_BrowSlot', 'slot', _shoulder, (-7, 7),
           (_constant(33), _constant(40)), (6.5, 8), (2, 1), .5)
    _panel(mesh, 'Shell_SignalTab', 'ivory', _shoulder, (-4, 4),
           (_constant(111), _constant(118)), (6.5, 7.6), (2, 1), .35)
    for i, (a, d) in enumerate([(-13, 35), (13, 35), (-13, 162), (13, 162)]):
        _bolt(mesh, 'Shell_Fastener'+str(i), _shoulder, a, d, 7, 2.7)
    _panel(mesh, 'Shell_Clevis', 'graphite', _shoulder, (-15, 15),
           (_constant(189), _constant(204)), (-2, 7), (3, 1), .85)
    _hardware(mesh, 'Shell_CrossPin', 'steel', _shoulder(0, 196, 6),
              np.array([1., 0., 0.]), np.array([0., 1., 0.]),
              [(3, -25), (4, -24), (4, 24), (3, 25)], 10)

    def end(a):
        return np.interp(a, [-110, -80, -51, -24, 0, 24, 51, 80, 110],
                         [164, 168, 195, 235, 253, 247, 232, 218, 199])

    _panel(mesh, 'Shell_UpperArmLiner', 'graphite', _bicep, (-50, 80),
           (_constant(94), end), (2, 4), (13, 8))
    _panel(mesh, 'Shell_UpperArmPlate', 'ceramic', _bicep, (-24, 24),
           (_constant(101), lambda x: end(x)-4), (2, 8), (4, 8), .85)
    for side in [-1, 1]:
        _bolt(mesh, 'Shell_UpperArmStud'+str(side), _bicep, side*17, 117, 8, 3)
        for i, (a, b) in enumerate([(23, 51), (50, 80), (79, 110)]):
            span = sorted((side*a, side*b))
            _panel(mesh, f'Shell_Return{side}_{i}', 'ceramic', _bicep, span,
                   (_constant(105+6*i), lambda x: end(x)-3), (1, 7), (3, 7), .85)
            _panel(mesh, f'Shell_Fold{side}_{i}', 'edge', _bicep, span,
                   (lambda x: end(x)-15, lambda x: end(x)-3), (6.5, 9), (3, 1), .5)
    _panel(mesh, 'Shell_ArmStop', 'edge', _bicep, (-23, 23),
           (lambda a: end(a)-15, lambda a: end(a)-4), (7, 10), (4, 1), .6)


def _bracer(mesh):
    def cuff(angle):
        return np.interp(angle, [-180, -125, -95, -55, -20, 0, 28, 42, 62, 93, 123, 180],
                         [437, 452, 463, 448, 432, 413, 370, 380, 405, 422, 424, 437])

    _panel(mesh, 'Bracer_Splint', 'rubber', _guard, (-179.5, 179.5),
           (lambda a: max(cuff(a),432), _constant(552)), (-1, 2), (36, 5))
    for i, (a, b) in enumerate([(-179, -143), (-143, -109), (-109, -76),
                                 (-76, -53), (-53, -28), (-28, -10),
                                 (31, 54), (54, 93), (93, 123), (123, 150), (150, 179)]):
        _panel(mesh, 'Bracer_Plate'+str(i), 'ceramic', _guard, (a+.45, b-.45),
               (lambda angle: cuff(angle)+3, _constant(548)), (2, 7), (2, 5), .85)
        _panel(mesh, 'Bracer_Lip'+str(i), 'edge', _guard, (a+1, b-1),
               (_constant(537), _constant(548)), (6.8, 9), (2, 1), .6)

    _panel(mesh, 'Bracer_Channel', 'edge', _guard, (-9.55, 30.55),
           (lambda angle: cuff(angle)+3, _constant(548)), (2, 7), (2, 5), .85)
    _panel(mesh, 'Bracer_Signal', 'red', _guard, (0, 21),
           (_constant(443), _constant(543)), (7, 8.8), (2, 4), .4)
    for i, (a, b) in enumerate([(-9, -1), (22, 30)]):
        _panel(mesh, 'Bracer_Rail'+str(i), 'ivory', _guard, (a, b),
               (_constant(440), _constant(546)), (7, 11), (1, 5), .5)
    _panel(mesh, 'Bracer_Heel', 'ivory', _guard, (-6.4, 27.4),
           (_constant(544), _constant(548)), (7, 10), (2, 1), .5)

    # The two cheek pieces meet at an oblique fold above the painted strip.
    def fold(angle):
        return 439 - .32*angle

    _panel(mesh, 'Bracer_Cheek', 'ivory', _guard, (-8.5, 30.5),
           (lambda angle: cuff(angle)+4, fold), (7, 10), (4, 2), 1)
    _panel(mesh, 'Bracer_Throat', 'ceramic', _guard, (0, 21),
           (lambda angle: fold(angle)+1, _constant(442)), (7, 9.5), (4, 2), .7)
    _panel(mesh, 'Bracer_Shoulder', 'ivory', _guard, (-27, -10.5),
           (lambda angle: cuff(angle)+4, _constant(452)), (7, 10), (2, 1), 1)
    _panel(mesh, 'Bracer_OuterCheek', 'ivory', _guard, (32, 53),
           (lambda angle: cuff(angle)+4, _constant(449)), (7, 10), (2, 2))
    _panel(mesh, 'Bracer_Flank', 'ivory', _guard, (-51, -29),
           (lambda angle: cuff(angle)+4, _constant(536)), (7, 9.5), (2, 3))
    _panel(mesh, 'Bracer_Keel', 'edge', _guard, (56, 90),
           (lambda angle: cuff(angle)+5, _constant(537)), (7, 9), (2, 3))
    for i, (a, b) in enumerate([(-26, -13), (34, 51)]):
        _panel(mesh, 'Bracer_Rib'+str(i), 'edge', _guard, (a, b),
               (lambda x: 474-.35*(x-a), lambda x: 480-.35*(x-a)),
               (6.7, 10), (1, 1), .55)
    for i, (a, d, h) in enumerate([(-18, 442, 10), (23, 397, 10), (43, 436, 10),
                                    (-44, 454, 9.5), (-34, 529, 9.5), (-19, 533, 7),
                                    (43, 531, 7), (80, 441, 9), (117, 455, 7),
                                    (-133, 471, 7)]):
        _bolt(mesh, 'Bracer_Fastener'+str(i), _guard, a, d, h, 3.3)
    _hinge(mesh, 'Bracer_Hinge', _guard, 122.5, 492, 8, 49)


def pressing(mesh, name, material, owner, local, outline, lo, hi, bevel):
    """Mill a convex blank with a real flat bevel on both sides."""
    edge = np.array(outline, float)
    sides = np.roll(edge, -1, axis=0) - edge
    normals = sides[:, ::-1] * [-1., 1.]
    normals /= np.linalg.norm(normals, axis=1)[:, None]
    bisect = np.roll(normals, 1, axis=0) + normals
    inset = bevel * bisect / np.sum(normals*bisect, axis=1)[:, None]
    verts, faces = [], []
    for contour, depth in [(edge+inset, lo), (edge, lo+bevel),
                           (edge, hi-bevel), (edge+inset, hi)]:
        ring = list(range(len(verts), len(verts)+len(contour)))
        verts.extend(local(x, y, depth) for x, y in contour)
        if faces:
            _bridge(faces, previous, ring)
        else:
            faces.append(tuple(reversed(ring)))
        previous = ring
    faces.append(tuple(ring))
    mesh(name, material, verts, faces, owner)


def blank(x0, x1, y0, y1, cut):
    return [(x0+cut,y0),(x1-cut,y0),(x1,y0+cut),(x1,y1-cut),
            (x1-cut,y1),(x0+cut,y1),(x0,y1-cut),(x0,y0+cut)]


def _wrist(send):
    # The wrist bearing turns inside the bracer. Only the round inner
    # sleeve and seals share its section. The clamp has two opposing jaws
    # split at the toggle and the reverse hinge, each with four brake folds.
    def mesh(name, mat, verts, faces, owner):
        send(name, mat, verts, faces, 'twist4')
    _band(mesh, 'Bracer_WristSleeve', 'rubber', _lock, 551, 616, -3, 1)
    _band(mesh, 'Bracer_WristBearing', 'graphite', _lock, 551, 561, 1, 6)
    _band(mesh, 'Bracer_WristBearingLip', 'steel', _lock, 554, 557, 6, 7.5)
    _band(mesh, 'Bracer_WristReturn', 'edge', _lock, 604, 612, 1, 5)
    _band(mesh, 'Bracer_WristGasket', 'rubber', _lock, 611, 616, 4, 7)
    _band(mesh, 'Bracer_WristFerrule', 'steel', _lock, 607, 610, 4, 6)
    axis = np.array([0.,-1.,0.])

    def plane(i):
        a = math.radians(-18+45*i)
        up = np.array([math.sin(a),0.,math.cos(a)])
        across = np.cross(up, axis)
        return lambda u, d, h: u*across + d*axis + h*up

    def plate(key, mat, frame, outline, low, high, bevel=.72):
        pressing(mesh, 'Bracer_'+key, mat, 'twist4', frame, outline, low, high, bevel)

    for side, letter in [(-1,'A'),(1,'B')]:
        for k in range(5):
            local = plane(k*side)
            key = 'Lock'+letter+str(k)
            # The narrow ends of each cheek are mitred to the next flat.
            l = -24.9 if k else 1.4
            r = 24.9 if k < 4 else -1.4
            x1, x2 = sorted((side*l, side*r))
            plate(key+'Foot','graphite',local,blank(x1,x2,560,605,2),50,60)
            plate(key+'Jaw','ceramic',local,blank(x1+.5,x2-.5,561,604,3),59,64,1.1)
            if k not in (0,4):
                plate(key+'Flange','edge',local,blank(-24.5,24.5,561,568,1.9),63,66)
                plate(key+'Rebate','graphite',local,blank(-14,14,590,597,1.6),63.7,64.6,.24)
                plate(key+'Key','steel',local,blank(-10,10,591,595,1.2),64.3,65.7,.4)
                for j,x in enumerate((-17,17)):
                    pos = local(x,575,64)
                    n = local(0,0,1)
                    _hardware(mesh,'Bracer_'+key+'Seat'+str(j),'edge',pos,n,axis,
                              [(3,-.4),(3,.55),(2.6,1.2)],8)
                    _hardware(mesh,'Bracer_'+key+'Drive'+str(j),'slot',pos,n,axis,
                              [(1.35,1.15),(1.35,1.4)],6)
        # Opposite the release, each hinge knuckle belongs to its own jaw.
        rear = plane(4)
        for i,(d0,d1) in enumerate([(562,571),(583,592)] if side<0 else [(572,582),(593,603)]):
            a,b = sorted((side*1.5,side*19))
            plate('LockEar'+letter+str(i),'steel',rear,blank(a,b,d0,d1,1.4),63,70)
            _hardware(mesh,'Bracer_LockHinge'+letter+str(i),'edge',rear(0,d0,68),
                      axis,rear(0,0,1),[(4.8,0),(5.5,.7),(5.5,d1-d0-.7),(4.8,d1-d0)],10)
    _hardware(mesh,'Bracer_LockAxle','steel',rear(0,561,68),axis,rear(0,0,1),
              [(3,0),(3.6,.5),(3.6,42.5),(3,43)],10)

    # A pinned cam bridges the split. The lower jaw carries the keeper.
    # Two side cheeks trap the axle. Open channels between the trigger
    # ribs expose the bed below, including in untextured and wire views.
    face = plane(0)
    def latch(name, mat, outline, lo, hi, bevel=.65):
        plate('Latch'+name,mat,face,outline,lo,hi,bevel)
    latch('PivotBed','edge',blank(-29,-1.3,557,605,3.7),60,67)
    latch('Keeper','steel',blank(1.3,29,559,604,3),60,67)
    latch('Recess','slot',blank(3,24,563,601,2),66.6,67.6,.27)
    for i,(a,b) in enumerate([(556,564),(600,608)]):
        latch('Clevis'+str(i),'ivory',blank(-29,-9,a,b,1.8),64,76,.95)
        latch('Guide'+str(i),'edge',blank(-8,26,a+1,b-1,1.6),65,71)
        latch('KeeperLug'+str(i),'steel',blank(16,28,a-.6,b+.6,1.8),66,74)
    _hardware(mesh,'Bracer_LatchPivot','graphite',face(-19,565,72),axis,face(0,0,1),
              [(5,0),(6,1),(6,33),(5,34)],12)
    _hardware(mesh,'Bracer_LatchPin','steel',face(-19,554,72),axis,face(0,0,1),
              [(3.4,0),(4.4,1),(4.4,3),(3,3.3),(3,52.7),(4.4,53),(4.4,55),(3.4,56)],12)
    for i,d in enumerate((554,610)):
        _hardware(mesh,'Bracer_LatchPinSocket'+str(i),'slot',face(-19,d,72),axis,face(0,0,1),
                  [(1.9,-.32),(1.9,.32)],6)
    latch('Drawlink','steel',blank(-17,24,567,597,3),68,71)
    latch('Hook','graphite',blank(19,27,566,598,2),65.4,73.2)
    latch('Heel','ivory',blank(-22,-10,565,599,2),71,78)
    latch('Lever','ivory',[(12,565),(25,565),(32,571),(32,593),(25,599),(12,599)],71,78,.95)
    for i,(a,b) in enumerate([(565,571),(573,581),(583,591),(593,599)]):
        latch('Bridge'+str(i),'ceramic',blank(-10.5,12.5,a,b,1.1),71,78,.54)
    latch('Lift','edge',blank(26,33,572,592,1.8),76,80)
    latch('SafetyWell','slot',blank(14,23.5,572,592,1.8),77.6,78.7,.36)
    latch('Safety','steel',blank(15,22.5,577,591,1.3),78.3,80,.44)
    latch('Witness','red',blank(16,21.5,573,576,1),78.3,79,.2)


def build(mesh):
    _upper(mesh)
    _elbow(mesh)
    _bracer(mesh)
    _wrist(mesh)
