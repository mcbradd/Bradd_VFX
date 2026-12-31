"""Pressure vest and life-support assembly. Neutral coordinates in millimetres.

The paired breast ports, vertical pouch flaps, front belt latch, shoulder
webbing and side fan follow the film. The unseen dorsal latches, service hatch
and far-side access panel are inferred. Angles run from +Z towards +X.
"""
from math import cos, sin, radians, pi, exp
import numpy as np


# Station, half width, front depth, rear depth. Underarm recesses and the
# shoulder rise are part of the soft goods. The hard shell uses planar blanks.
STATIONS = np.array([
    (895, 43, 55, 55), (910, 74, 86, 96), (932, 118, 112, 125),
    (956, 156, 125, 142), (982, 181, 132, 148), (1014, 195, 139, 151),
    (1050, 195, 140, 147), (1090, 182, 136, 135), (1120, 176, 131, 130),
    (1170, 168, 127, 123), (1210, 170, 132, 124), (1260, 175, 136, 126),
    (1300, 178, 139, 132), (1330, 183, 147, 136), (1365, 192, 157, 141),
    (1400, 196, 160, 143), (1440, 199, 155, 141), (1470, 199, 146, 135),
    (1500, 193, 134, 130), (1520, 181, 125, 124), (1540, 152, 111, 112),
    (1556, 118, 98, 102), (1560, 92, 87, 91),
], dtype=float)


def _last(angle, y, offset=0):
    a = radians(angle)
    s, c = sin(a), cos(a)
    width, front, back = (np.interp(y, STATIONS[:, 0], axis) for axis in STATIONS.T[1:])
    recess = 29 * exp(-((y-1395)/75)**2) * s**8
    depth = front if c > 0 else back
    return np.array([(width-recess+offset)*s, y, (depth+offset)*c])


def _blend(y):
    if y < 1110:
        return 'hips'
    if y > 1320:
        return 'chest'
    if y < 1220:
        fraction = (y-1110)/110
        return {'hips': 1-fraction, 'waist': fraction}
    fraction = (y-1220)/100
    return {'waist': 1-fraction, 'chest': fraction}


def _join(faces, first, second):
    for i in range(len(first)):
        j = (i+1) % len(first)
        faces.append((first[i], first[j], second[j], second[i]))


def _loft(mesh, name, material, rings, owner, hollow=False):
    """Keep the manufacturing sections intact as quad loops."""
    n = len(rings[0])
    loops = [list(range(i*n, (i+1)*n)) for i in range(len(rings))]
    faces = []
    for a, b in zip(loops, loops[1:]):
        _join(faces, a, b)
    if hollow:
        _join(faces, loops[-1], loops[0])
    else:
        faces.extend([loops[0][::-1], loops[-1]])
    mesh(name, material, np.vstack(rings), faces, owner)


def _liner(mesh):
    # Lift the lateral seat into the legs while retaining continuous rows
    # through the saddle. Fold crests drift independently on the two flanks.
    stations = [895, 900, 909, 920, 932, 946, 963, 980, 997, 1014, 1030,
                1050, 1070, 1090, 1110, 1128, 1141, 1156, 1173, 1182, 1190,
                1199, 1207, 1216, 1225, 1236, 1248, 1263, 1283, 1300, 1320,
                1340, 1356, 1372, 1388, 1403, 1416, 1430, 1444, 1460, 1475,
                1490, 1506, 1520, 1534, 1546, 1556, 1560]
    rings, weights = [], []
    for y in stations:
        ring = []
        for a in np.arange(48)*7.5:
            t = radians(a)
            side = sin(t)
            fold = 0.
            for center, strength, drift in [(982, 6, 21), (1018, 5, -18),
                                            (1164, 8, 5), (1189, 8, 11), (1214, 7, -9),
                                            (1245, 6, 13), (1388, 6, 15),
                                            (1420, 4, -8)]:
                d = (y-center-drift*cos(t*2+.4)-4*sin(3*t))/12
                fold += strength*(1-1.35*d*d)*exp(-d*d)
            p = _last(a, y, fold)
            if y < 1020:
                p[1] += 39*side**2*((1020-y)/125)
                p[0] *= 1-.58*((1020-y)/125)**2
                p[2] += 6*exp(-((y-956)/37)**2)*cos(t)
            if y > 1470:
                p[1] -= 10*side**2*exp(-((y-1520)/40)**2)
            ring.append(p)
            weights.append(_blend(y))
        rings.append(ring)
    _loft(mesh, 'Vest_Liner', 'fabric', rings, weights)


def _tile(mesh, name, material, owner, surface, width, height, low, high,
          steps=(4, 4), bevel=2, crown=0):
    """Conformal double skin, with a finite return and tangent bevel.
    Surface accepts fractional panel coordinates and physical depth.
    """
    nx, ny = steps
    cut = min(bevel, (high-low)*.44, width*.16, height*.16)
    verts, faces = [], []
    edge = ([(i, 0) for i in range(nx)] + [(nx, j) for j in range(ny)]
            + [(i, ny) for i in reversed(range(1, nx+1))]
            + [(0, j) for j in reversed(range(1, ny+1))])

    def point(i, j, inset, depth):
        u, v = i/nx, j/ny
        u += inset/width*(1-2*u)
        v += inset/height*(1-2*v)
        bulge = crown*16*u*v*(1-u)*(1-v)
        verts.append(surface(u, v, depth+bulge))
        return len(verts)-1

    def skin(inset, z, reverse):
        grid = [[point(i, j, inset, z) for i in range(nx+1)] for j in range(ny+1)]
        for j in range(ny):
            for i in range(nx):
                q = (grid[j][i], grid[j][i+1], grid[j+1][i+1], grid[j+1][i])
                faces.append(q[::-1] if reverse else q)
        return [grid[j][i] for i, j in edge]

    ring = skin(cut, high, False)
    for inset, height_at_edge in [(cut*.24, high-cut*.24), (0, high-cut), (0, low+cut)]:
        side = [point(i, j, inset, height_at_edge) for i, j in edge]
        _join(faces, side, ring)
        ring = side
    _join(faces, skin(cut, low, True), ring)
    mesh(name, material, verts, faces, owner)


def _arc(mesh, name, material, owner, limits, base, top, low, high, steps, bevel=2, crown=0):
    a, b = limits
    def point(u, v, z):
        theta = a + (b-a)*u
        return _last(theta, (1-v)*base(u)+v*top(u), z)
    _tile(mesh, name, material, owner, point, radians(abs(b-a))*175,
          top(.5)-base(.5), low, high, steps, bevel, crown)


def _frame(angle):
    a = radians(angle)
    return np.array([cos(a), 0., -sin(a)]), np.array([0., 1., 0.]), np.array([sin(a), 0., cos(a)])


def _turn(mesh, name, material, owner, center, angle, profile, sides=16):
    tangent, vertical, axis = _frame(angle)
    rings = [[center+axis*z+radius*(cos(t)*tangent+sin(t)*vertical)
              for t in np.arange(sides)*2*pi/sides] for z, radius in profile]
    _loft(mesh, name, material, rings, owner, profile[0][0] == profile[-1][0] and
          profile[0][1] != profile[-1][1])


def _stud(mesh, name, center, angle, radius=3.6, owner='chest'):
    _turn(mesh, name, 'steel', owner, center, angle,
          [(-1, radius), (1.4, radius), (2.2, radius*.79)], 8)


def _plate(mesh, name, material, outline, surface, low, high, bevel=1.5):
    """Stamp a convex blank with mitered chamfers and a flat bearing face."""
    corners = np.array(outline, dtype=float)
    edge = np.roll(corners, -1, axis=0)-corners
    normals = np.column_stack((-edge[:, 1], edge[:, 0]))
    normals /= np.linalg.norm(normals, axis=1)[:, None]
    prev = np.roll(normals, 1, axis=0)
    miter = (normals+prev)/(1+np.sum(normals*prev, axis=1))[:, None]
    cut = min(bevel, (high-low)*.4)
    sections = [(cut, low), (0, low+cut), (0, high-cut),
                (cut, high)]
    rings = [[surface(x, y, depth) for x, y in corners+inset*miter]
             for inset, depth in sections]
    _loft(mesh, name, material, rings, 'chest')


def _block(x, y, width, height, clip):
    left, right = x-width/2, x+width/2
    bottom, top = y-height/2, y+height/2
    return [(left+clip, bottom), (right-clip, bottom), (right, bottom+clip),
            (right, top-clip), (right-clip, top), (left+clip, top),
            (left, top-clip), (left, bottom+clip)]


def _breast(mesh):
    # The lower cut-out exposes the expansion folds over the waist belt.
    # Both flanks meet the same face plane at the edge of the socket box.
    def front(x, y, z):
        return np.array([x, y, z])

    _plate(mesh, 'Sternum_Bridge', 'ceramic',
           [(-59, 1332), (59, 1332), (79, 1346), (79, 1430),
            (68, 1450), (-68, 1450), (-79, 1430), (-79, 1346)],
           front, 142, 193, 1.6)
    _plate(mesh, 'Sternum_Lintel', 'ivory', _block(0, 1474, 135, 63, 7),
           lambda x, y, z: front(x, y, z-.42*(y-1443)), 144, 193, 1.5)
    _plate(mesh, 'Sternum_Riser', 'ceramic', _block(0, 1512, 131, 21, 4),
           lambda x, y, z: front(x, y, z-.77*(y-1501)), 126, 168, 1.4)
    _plate(mesh, 'Sternum_NeckSeat', 'graphite', _block(0, 1530, 143, 24, 5),
           lambda x, y, z: front(x, y, z-.56*(y-1518)), 102, 150, 1.4)
    _plate(mesh, 'Sternum_Manifold', 'edge', _block(0, 1389, 143, 91, 8),
           front, 189, 207, 1.4)
    for i, y in enumerate((1287, 1300, 1313, 1326)):
        _arc(mesh, f'Breast_Bellows_{i}', 'rubber', 'chest', (-41, 41),
             lambda u: y-8*(2*u-1)**2, lambda u: y+12-8*(2*u-1)**2,
             -3, 13, (12, 2), 3, 5)
    for sign, side in [(-1, 'R'), (1, 'L')]:
        # A diagonal parting line runs from the lower outside corner of
        # the manifold out to the inset arm opening.
        def wing(x, y, z):
            return np.array([sign*x, y, 188-.74*(x-72)-.12*(y-1440)+z])

        _plate(mesh, 'Breast_Flare_'+side, 'ivory',
               [(73, 1346), (151, 1423), (146, 1461), (151, 1515),
                (120, 1542), (67, 1502), (67, 1447)], wing, -27, 0, 1.6)
        # The return terminates at the cutout in two straight folds.
        # The diagonal joint is backed by a dark strip under both edges.
        _plate(mesh, 'Breast_Return_'+side, 'ceramic',
               [(73, 1340), (150, 1417), (166, 1360), (171, 1310),
                (159, 1290), (109, 1285)],
               wing, -38, 0, 1.6)
        _plate(mesh, 'Breast_Gasket_'+side, 'graphite',
               [(73, 1336), (153, 1416), (146, 1426), (67, 1347)],
               wing, -18, -4, 1)
        _plate(mesh, 'Breast_Rail_'+side, 'edge',
               [(65, 1492), (112, 1524), (108, 1532), (62, 1500)],
               wing, -4, 3, 1.5)
        _plate(mesh, 'Breast_Vent_'+side, 'slot',
               [(109, 1441), (141, 1472), (132, 1483), (100, 1452)],
               wing, -2, 4, 1.5)
        _plate(mesh, 'Breast_Louver_'+side, 'edge',
               [(108, 1449), (136, 1476), (133, 1479), (105, 1452)],
               wing, 3, 6, .35)
        for i, (x, y) in enumerate([(85, 1425), (88, 1492), (118, 1299), (155, 1352)]):
            _stud(mesh, f'Breast_Rivet_{side}_{i}', wing(x, y, 0), sign*36, 3)

        # Folded faces carry the return around the rib cage.
        # Stations run from the front bevel to the rear seam.
        stations = np.array([
            (165, 1262, 1377, 109), (184, 1266, 1364, 74),
            (192, 1268, 1359, 17), (188, 1268, 1381, -49),
            (170, 1269, 1420, -86), (154, 1270, 1485, -113),
        ])
        def rib(u, v, z):
            f = u*(len(stations)-1)
            i = min(int(f), len(stations)-2)
            start, end = stations[i:i+2]
            x, bottom, top, depth = start+(f-i)*(end-start)
            normal = np.array([start[3]-end[3], end[0]-start[0]])
            normal = normal/np.linalg.norm(normal)
            return np.array([sign*(x+normal[0]*z), bottom+v*(top-bottom),
                             depth+normal[1]*z])
        _tile(mesh, 'Breast_Rib_'+side, 'ceramic', 'chest', rib, 190, 65,
              -24, 0, (5, 1), 1.4)
        _tile(mesh, 'Breast_Hem_'+side, 'edge', 'chest',
              lambda u,v,z: rib(u, .89+.11*v, z), 190, 12, -3, 4, (5, 1), 1)
        _tile(mesh, 'Breast_Lip_'+side, 'ivory', 'chest',
              lambda u,v,z: rib(u, .76+.13*v, z), 190, 15, -2, 3, (5, 1), 1)
        for i in range(4):
            _stud(mesh, f'Breast_Pin_{side}_{i}', rib(.14+.22*i, .68, 0),
                  sign*(61+20*i), 3)
        _plate(mesh, 'Breast_Skirt_'+side, 'ceramic',
               [(78, 1266), (166, 1266), (169, 1311), (78, 1320)],
               wing, -38, -5)
        for i in range(6):
            def gusset(u, v, z):
                a = 37+4.8*i+4.5*u+6*(2*v-1)**2
                return _last(sign*a, 1360+173*v, z+6*sin(pi*u))
            _tile(mesh, f'Breast_Gusset_{side}_{i}', 'fabric', 'chest',
                  gusset, 15, 173, -6, 6, (3, 7), 2)
        center = wing(133, 1350, 0)
        _turn(mesh, 'Breast_Purge_'+side, 'edge', 'chest', center, sign*36,
              [(-8, 21), (3, 21), (8, 17), (8, 13), (3, 11), (3, 6)], 16)
        _turn(mesh, 'Breast_Seat_'+side, 'slot', 'chest', center, sign*36,
              [(1, 13), (4, 12)], 16)

        _plate(mesh, 'Manifold_Bezel_'+side, 'graphite', _block(sign*34, 1389, 65, 79, 6),
               front, 202, 211, 2)
        center = np.array([sign*34, 1389, 211])
        _turn(mesh, 'Manifold_Collar_'+side, 'edge', 'chest', center, 0,
              [(-4, 29), (3, 29), (6, 27), (6, 24), (3, 22), (3, 14)], 20)
        _turn(mesh, 'Manifold_Seal_'+side, 'slot', 'chest', center, 0, [(0, 23), (4, 23)], 20)
        _turn(mesh, 'Manifold_Plug_'+side, 'red' if sign > 0 else 'graphite', 'chest', center, 0,
              [(3, 19), (9, 19), (12, 16), (12, 13), (9, 11), (9, 7)], 18)
        _turn(mesh, 'Manifold_Core_'+side, 'red' if sign > 0 else 'slot', 'chest', center, 0,
              [(8, 11), (10, 10), (11, 8)], 12)
        for i, y in enumerate([1349, 1429]):
            _stud(mesh, f'Manifold_Bolt_{side}_{i}', np.array([sign*62, y, 207]), 0, 2.8)


def _belt(mesh, name, owner, y, width, offset):
    sections = [(-.5, 0), (-.48, 3), (-.42, 5), (.43, 5), (.48, 3), (.5, 0), (.47, -3), (-.47, -3)]
    rings = [[_last(a, y+dy*width, offset+z) for a in range(0, 360, 10)]
             for dy, z in sections]
    _loft(mesh, name, 'leather', rings, owner, True)


def _pouch(mesh, name, owner, a, y, width, height, color, style):
    # Gusseted bag with a bowed front, rolled flap and an independent
    # spring tab. The shorter pockets on the hip belt taper at the hem.
    tangent, vertical, normal = _frame(a)
    offset = 13
    if owner == 'waist':
        offset = 26 + 27*min(1, max(0, (abs(a)-25)/26))
        if a == 45:
            offset += 9
    center = _last(a, y, offset)
    sag = (2, 1, 3, 1)[style]
    def bag(u, v, z):
        x = 2*u-1
        return (center + tangent*(width*.5*x*(.96+.04*v)) +
                vertical*(height*(v-.5)-sag*(1-x*x)*(1-v)) +
                normal*(z-1.5*x*x-.5*(v-.55)**2+.5*x*sin(v*pi+style)))
    def gusset(u, v, z):
        if owner == 'waist' and a in (-51, 45):
            z += 19*max(0, 2*v-1)*max(0, (38-z)/51)
        return bag(u, v, z)

    _tile(mesh, name+'_Bag', 'leather', owner, gusset, width, height, -13, 38, (3, 3), 4, 1)
    if owner == 'waist':
        _tile(mesh, name+'_Mount', 'leather', owner,
              lambda u,v,z: bag(.15+.7*u, .16+.5*v, z),
              width*.7, height*.5, 8-offset, -11, (2, 2), 2)
    hem = (.46, .25, .56, .34)[style]
    if owner == 'hips':
        hem += .08

    def lid(u, v, z):
        x = 2*u-1
        bottom = hem+.023*x*x
        return bag(u, bottom+(1.02-bottom)*v, z-4*(1-v)**5+2*v**8)

    _tile(mesh, name+'_Flap', color, owner, lid, width, height*(1-hem),
          34, 46, (3, 3), 2.5, 1)
    for k, start in enumerate((.035, .935)):
        _tile(mesh, f'{name}_Welt_{k}', 'leather', owner,
              lambda u,v,z: lid(start+.03*u, .035+.93*v, z),
              3, height*(1-hem), 45, 48, (1, 3), .6)
    _tile(mesh, name+'_Edge', 'leather', owner,
          lambda u,v,z: lid(.025+.95*u, .02+.06*v, z),
          width, 5, 45, 49, (3, 1), .8)
    if owner == 'waist':
        _tile(mesh, name+'_Binding', color, owner,
              lambda u,v,z: bag(.06+.88*u, .03+.06*v, z),
              width*.88, 8, 37, 43, (3, 1), 1)
        # Folded flap with twin short tabs, twin full-length tapes,
        # a narrow fastener or a single broad buckle.
        for k, x in enumerate(((.22, .78), (.32, .68), (.5,), (.5,))[style]):
            span = (.17, .19, .25, .32)[style]
            end = .38 if style == 1 else .95
            def tape(u, v, z):
                t = .055+(end-.055)*v
                return bag(x+span*(u-.5), t, z+9*min(1, max(0, (t-hem+.1)*10)))

            _tile(mesh, f'{name}_Tape_{k}', 'stitch' if style == 3 else 'leather',
                  owner, tape, width*span, height*end, 37, 48, (1, 5), 1)
            if style == 0:
                _tile(mesh, f'{name}_Stop_{k}', 'stitch', owner,
                      lambda u,v,z: tape(u, .35+.075*v, z),
                      width*span, 8, 46, 51, (1, 1), 1)
                continue

            center = bag(x, .17 if style == 1 else hem+.1, 47 if style == 1 else 56)
            if style == 1:
                _turn(mesh, f'{name}_Eyelet_{k}', 'edge', owner, center, a,
                      [(-1, 5), (2, 5), (3, 4), (3, 2.5), (0, 2.5), (-1, 3)], 10)
                _turn(mesh, f'{name}_Snap_{k}', 'slot', owner, center, a,
                      [(0, 3), (2, 3)], 10)
                continue

            def hardware(u, v, z):
                return center+tangent*u+vertical*v+normal*z

            half = width*span*.5+3
            for side in (-1, 1):
                _tile(mesh, f'{name}_Rail_{side}', 'edge', owner,
                      lambda u,v,z: hardware(side*half+4*(u-.5), 22*(v-.5), z),
                      4, 22, -2, 5, (1, 1), .7)
            for j, dy in enumerate((-10, 0, 10)):
                _tile(mesh, f'{name}_Bar_{j}', 'steel' if j == 1 else 'edge', owner,
                      lambda u,v,z: hardware(2*half*(u-.5), dy+4*(v-.5), z),
                      2*half, 4, -2, 5, (1, 1), .7)
            _tile(mesh, name+'_Tongue', 'steel', owner,
                  lambda u,v,z: hardware(3*(u-.5), -10+11*v, z),
                  3, 11, 3, 6, (1, 1), .5)
            for j in range(2):
                _turn(mesh, f'{name}_Hole_{j}', 'slot', owner,
                      tape(.5, .1+.08*j, 48), a, [(-4, 2.5), (1, 2.5)], 8)
        return
    if style == 1:
        _tile(mesh, name+'_Binding', 'leather', owner,
              lambda u,v,z: lid(.03+.94*u, .01+.07*v, z), width*.94, 6, 45, 49, (3, 1), 1)
        _tile(mesh, name+'_Catch', 'edge', owner,
              lambda u,v,z: lid(.31+.38*u, .04+.19*v, z), width*.38, 15, 45, 51, (1, 1), 2)
        _stud(mesh, name+'_Press', lid(.5, .13, 51), a, 4.6, owner)
        return
    buckle = (0.2, 0., .29, .39)[style]
    def tab(u, v, z):
        return bag(.5+.32*(u-.5), .06+.79*v, z+8*min(1, v*4))
    _tile(mesh, name+'_Web', 'leather', owner, tab, width*.32, height*.79, 37, 49,
          (1, 4), 1.6)
    _tile(mesh, name+'_Tuck', 'edge', owner, lambda u,v,z: tab(u, buckle+.16*v, z),
          width*.32, height*.13, 47, 55, (1, 1), 1.6)
    _tile(mesh, name+'_Tongue', 'steel', owner, lambda u,v,z: tab(.19+.62*u, buckle+.04+.08*v, z),
          width*.2, height*.06, 54, 57, (1, 1), .9)
    if style == 2:
        _tile(mesh, name+'_Patch', 'graphite', owner,
              lambda u,v,z: lid(.18+.64*u, .54+.31*v, z), width*.64, 24, 45, 50, (2, 1), 1.8)
    if style == 3:
        _tile(mesh, name+'_Loop', 'edge', owner,
              lambda u,v,z: tab(-.25+1.5*u, .78+.12*v, z), width*.48, 10, 44, 49, (1, 1), 1.5)


def _load(mesh):
    # Carry the belt over the returns and leave room
    # for the lower bags to move with the hips.
    cargo_y = 1203
    _belt(mesh, 'Cargo_Webbing', 'waist', cargo_y, 117, 10)
    _belt(mesh, 'Hip_Webbing', 'hips', 1084, 62, 9)
    for i, angle in enumerate([-99, -75, -51, -27, -3, 21, 45, 69, 93, 117]):
        width = [67, 69, 74, 78, 81, 79, 76, 71, 67, 68][i]
        _pouch(mesh, f'Cargo_{i:02d}', 'waist', angle, cargo_y+(i%3-1)*2, width,
               124 if 2 <= i <= 7 else 118, 'graphite' if i in (0, 3, 7) else 'stitch',
               [1, 3, 2, 0, 2, 0, 3, 2, 1, 0][i])
    for i, angle in enumerate([-131, -103, -76, -46, 46, 76, 103, 131]):
        _pouch(mesh, f'Hip_{i:02d}', 'hips', angle, 1058, 64 if i in (3, 4) else 72,
               99 if i in (0, 1, 6, 7) else 115, 'graphite' if i in (1, 4, 6) else 'stitch', [0, 1, 3, 2, 1, 0, 2, 3][i])

    def buckle(u, v, z):
        x = 2*u-1
        return np.array([62*x, 1055+58*v, 151+z-8*x*x])
    _tile(mesh, 'Hip_Clasp', 'edge', 'hips', buckle, 124, 58, -9, 7, (5, 2), 4)
    _tile(mesh, 'Hip_Lock', 'steel', 'hips', lambda u,v,z: buckle(.28+.44*u, .06+.88*v, z),
          55, 51, 6, 14, (3, 2), 3)
    for sign, side in [(-1, 'R'), (1, 'L')]:
        _tile(mesh, 'Hip_Stop_'+side, 'graphite', 'hips',
              lambda u,v,z: buckle(.5+sign*(.28+.16*u), .11+.78*v, z),
              20, 45, 6, 12, (1, 2), 2)
        _tile(mesh, 'Hip_Underlip_'+side, 'graphite', 'hips',
              lambda u,v,z: buckle(.5+sign*(.05+.17*u), .19+.06*v, z),
              20, 4, 13, 16, (1, 1), .8)
        _stud(mesh, 'Hip_Pin_'+side, buckle(.5+.36*sign, .5, 12), 0, 4, 'hips')
        _arc(mesh, 'Hip_Keep_'+side, 'steel', 'hips', (sign*24, sign*31),
             lambda u: 1049, lambda u: 1119, 11, 23, (2, 3), 2)

    # Reinforced groin saddle follows the rising leg openings with a padded
    # center and two narrow welts. The seat beneath remains a continuous cage.
    def saddle(u, v, z):
        x = 2*u-1
        y = 912+38*x*x+(128-38*x*x)*v
        return _last((23+10*v)*x, y, z+7*(1-x*x))
    _tile(mesh, 'Saddle_Pad', 'leather', 'hips', saddle, 115, 115, -5, 9, (8, 7), 4, 5)
    for side, sign in [('R', -1), ('L', 1)]:
        _tile(mesh, 'Saddle_Welt_'+side, 'stitch', 'hips',
              lambda u,v,z: saddle(.5+sign*(.41+.07*u), v, z),
              9, 110, 7, 11, (1, 7), 1.5)


def _harness(mesh):
    # Stations on the shoulder from breastplate to pack. The outside
    # selvedge rolls down the deltoid as the web passes over the crest.
    path = np.array([
        (109, 1491, 157), (121, 1513, 144), (131, 1533, 126),
        (137, 1550, 105), (140, 1561, 82), (141, 1569, 56),
        (141, 1574, 29), (140, 1575, 2), (138, 1572, -26),
        (135, 1565, -53), (132, 1554, -79), (129, 1539, -101),
        (125, 1521, -120), (121, 1499, -136), (120, 1470, -149),
    ], dtype=float)
    tangent = np.gradient(path, axis=0)
    outside = np.cross([1, 0, 0], tangent)
    outside /= np.linalg.norm(outside, axis=1)[:,None]
    for side, sign in [('L', 1), ('R', -1)]:
        def strap(u, v, z):
            f = v*(len(path)-1)
            i = min(int(f), len(path)-2)
            t = f-i
            inner = 16*max(0, 1-abs(f-4.3)/2.7)
            outer = 13*min(1, max(0, (f-3)/2), max(0, (12-f)/2))
            # Narrow the breast ends over the sloped ceramic wings.
            # The web retains its original width over the shoulder.
            width = 66-10*max(0, 1-f/3)
            x = (u-.5)*width+(1-u)*inner-u*outer
            bank = .26+.48*max(0, 1-f/5)
            p = path+[x, 0, 0]+outside*(z-bank*x)
            return (p[i]*(1-t)+p[i+1]*t)*[sign, 1, 1]
        _tile(mesh, 'Yoke_Web_'+side, 'leather', 'chest', strap, 66, 370, -15, 6, (5, 14), 4)
        for i, u0 in enumerate([.01, .91]):
            _tile(mesh, f'Yoke_Welt_{side}_{i}', 'graphite', 'chest',
                  lambda u,v,z: strap(u0+.08*u, v, z), 5, 370, 3, 11, (1, 14), 1.5)
        for i in range(7):
            def pad(u, v, z):
                return strap(.085+.83*u, (i+.04+.92*v)/7, z)
            _tile(mesh, f'Yoke_Pad_{side}_{i}', 'ceramic' if i == 2 else 'edge',
                  'chest', pad, 55, 48, 2, 13, (1, 2), 1.4)
        for i, station in enumerate([1, 4, 11]):
            def clamp(u, v, z):
                return strap(-.035+1.07*u, (station-.32+.64*v)/14, z)
            _tile(mesh, f'Yoke_Clamp_{side}_{i}', 'edge', 'chest', clamp, 71, 16,
                  0, 18, (1, 2), 1.2)
            _tile(mesh, f'Yoke_Bar_{side}_{i}', 'steel', 'chest',
                  lambda u,v,z: clamp(.13+.74*u,.35+.3*v,z), 51, 5, 17, 20, (1, 1), .7)


def _pack(mesh):
    def mount(name, material, vertices, faces, owner):
        mesh(name, material, np.asarray(vertices)+[0, 46, 0], faces, owner)

    _housing(mount)


def _housing(mesh):
    # The service cover closes over the reserve tanks. A chamfer at
    # the foot clears the hip belt, and a shoulder cut clears the yoke.
    stations = [
        (1118, 103, -166, -209), (1120, 109, -164, -213),
        (1155, 131, -153, -244), (1234, 151, -146, -247),
        (1291, 160, -146, -247), (1489, 160, -146, -247),
        (1517, 160, -154, -246), (1532, 152, -163, -232),
        (1538, 145, -170, -214),
    ]

    def section(y, w, front, back):
        return [(x, y, z) for x, z in [
            (w-12, front), (w, front-12), (w, back+10), (w-10, back),
            (10-w, back), (-w, back+10), (-w, front-12), (12-w, front),
        ]]

    _loft(mesh, 'Pack_Shell', 'ceramic', [section(*s) for s in stations], 'chest')
    for i, index in enumerate([3, 5]):
        y, w, front, back = stations[index]
        rings = [section(y+dy, w+extra, front+extra, back-extra)
                 for dy, extra in [(-4, -2), (-3, 2), (3, 2), (4, -2)]]
        _loft(mesh, f'Pack_Seam_{i}', 'edge', rings, 'chest', True)

    def top(x, y, z):
        return np.array([x, 1538+z, -y])

    _plate(mesh, 'Pack_Header', 'graphite', _block(-8, 193, 226, 42, 7),
           top, -9, 5)
    for i, x in enumerate([-91, -40, 11, 62]):
        _plate(mesh, f'Pack_Cap_{i}', 'edge', _block(x, 193, 39, 32, 5),
               top, 4, 12)
        _plate(mesh, f'Pack_CapLock_{i}', 'steel', _block(x, 193, 17, 19, 4),
               top, 11, 15)
    def rear(x, y, z):
        return np.array([-x, y, -247-z])

    _plate(mesh, 'Pack_Gasket', 'graphite', _block(0, 1363, 251, 238, 17),
           rear, -3, 3, 1)
    _plate(mesh, 'Pack_Cover', 'ivory', _block(0, 1363, 245, 232, 16),
           rear, 2, 8)
    _plate(mesh, 'Pack_Exhaust', 'slot', _block(0, 1429, 157, 55, 6),
           rear, 7, 10, .8)
    for i in range(5):
        _plate(mesh, f'Pack_Louver_{i}', 'edge', _block(0, 1409+10*i, 148, 5, 1),
               rear, 9, 13, .7)
    _plate(mesh, 'Pack_Identifier', 'red', _block(-84, 1302, 42, 39, 3),
           rear, 7, 9, .5)
    for sign, side in [(-1, 'R'), (1, 'L')]:
        def rail(x, y, z):
            return np.array([sign*x, y, -146-z])

        _plate(mesh, 'Pack_Rail_'+side, 'edge', _block(107, 1375, 29, 227, 4),
               rail, -22, 4)
        for i, y in enumerate([1308, 1450]):
            _plate(mesh, f'Pack_Stay_{side}_{i}', 'graphite', _block(108, y, 49, 37, 5),
                   rail, -55, -11)
            _plate(mesh, f'Pack_Clamp_{side}_{i}', 'edge', _block(sign*111, y, 24, 36, 4),
                   rear, 7, 13)
            _stud(mesh, f'Pack_Pin_{side}_{i}', rear(sign*111, y, 13), 180, 3.6)

        if sign > 0:
            direction = np.array([0, cos(radians(30)), sin(radians(30))])
            tangent = np.array([0, -direction[2], direction[1]])
            base = np.array([126, 1554, -177])
            for label, material, profile in [
                    ('Coupling', 'edge', [(-35, 20), (-18, 22), (-14, 22), (-10, 17)]),
                    ('Seal', 'rubber', [(-17, 19), (-15, 20), (-12, 20), (-11, 18)])]:
                rings = [[base+direction*d+r*(np.array([cos(a), 0, 0])+tangent*sin(a))
                          for a in np.arange(20)*pi/10] for d, r in profile]
                _loft(mesh, f'Pack_{label}_L', material, rings, 'chest')
        # The side port has a deep concentric throat and an inset screen.
        angle = sign*90
        center = np.array([sign*160, 1443, -197])
        def housing(x, y, z):
            return center+np.array([sign*z, y, -sign*x])
        _plate(mesh, 'Pack_Intake_'+side, 'ceramic', _block(0, 0, 94, 128, 16),
               housing, -7, 8, 1.4)
        _plate(mesh, 'Pack_Access_'+side, 'ivory', _block(0, -110, 85, 87, 8),
               housing, -10, 5, 1.4)
        for i, (x, y) in enumerate([(-34, 51), (34, 51), (-34, -51), (34, -51)]):
            _stud(mesh, f'Pack_Fastener_{side}_{i}', housing(x, y, 8), angle, 3)
        if sign < 0:
            _plate(mesh, 'Pack_Service', 'edge', _block(0, 0, 75, 95, 9),
                   housing, 7, 13)
            continue
        _turn(mesh, 'Pack_FanRim_L', 'graphite', 'chest', center, angle,
              [(4, 54), (10, 54), (13, 51), (13, 48), (18, 46),
               (18, 41), (12, 39), (5, 39)], 32)
        _turn(mesh, 'Pack_FanLip_L', 'steel', 'chest', center, angle,
              [(12, 49), (14, 49), (16, 47), (16, 45), (12, 45)], 32)
        _turn(mesh, 'Pack_Throat_L', 'slot', 'chest', center, angle,
              [(1, 42), (10, 42), (12, 38)], 32)
        _turn(mesh, 'Pack_Inner_L', 'edge', 'chest', center, angle,
              [(10, 35), (14, 32), (14, 27), (11, 23), (10, 23)], 32)
        _turn(mesh, 'Pack_Screen_L', 'graphite', 'chest', center, angle,
              [(11, 22), (15, 21), (16, 18), (16, 14), (12, 13)], 24)
        _turn(mesh, 'Pack_Bearing_L', 'slot', 'chest', center, angle,
              [(10, 14), (13, 14)], 24)
        for i, y in enumerate([-70, -103, -138]):
            _plate(mesh, f'Pack_Door_{i}', 'edge', _block(-26, y, 19, 15, 2),
                   housing, 4, 9)
            _plate(mesh, f'Pack_Tab_{i}', 'steel', _block(-26, y, 9, 7, 1),
                   housing, 8, 10, .6)
        _plate(mesh, 'Pack_Latch', 'graphite', _block(-24, -182, 32, 70, 7),
               housing, -18, 8)
        _plate(mesh, 'Pack_Catch', 'edge', _block(-24, -182, 21, 52, 5),
               housing, 7, 12)
        for i in range(3):
            _stud(mesh, f'Pack_Bolt_{i}', housing(26, -82-27*i, 5), angle, 2.7)


def build(mesh, joint):
    _liner(mesh)
    _breast(mesh)
    _load(mesh)
    _harness(mesh)
    _pack(mesh)
