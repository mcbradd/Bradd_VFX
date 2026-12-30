"""Pressure vest and life-support assembly. Neutral coordinates in millimetres.

The paired breast ports, vertical pouch flaps, front belt latch, shoulder
webbing and side fan follow the film. The unseen dorsal latches, split tank
cradle and far-side manifold are inferred. Angles run from +Z towards +X.
"""
from math import cos, sin, radians, pi, exp
import numpy as np


# Station, half width, front depth, rear depth. Underarm recesses and the
# shoulder rise are part of the soft goods. Rigid armor uses the same lasts.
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


def _plate(mesh, name, material, outline, surface, low, high, bevel=3):
    """Stamp a convex blank with mitered chamfers and a flat bearing face."""
    corners = np.array(outline, dtype=float)
    edge = np.roll(corners, -1, axis=0)-corners
    normals = np.column_stack((-edge[:, 1], edge[:, 0]))
    normals /= np.linalg.norm(normals, axis=1)[:, None]
    prev = np.roll(normals, 1, axis=0)
    miter = (normals+prev)/(1+np.sum(normals*prev, axis=1))[:, None]
    cut = min(bevel, (high-low)*.4)
    sections = [(cut, low), (0, low+cut), (0, high-cut),
                (cut, high), (cut+.7, high)]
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
           front, 142, 193, 4)
    _plate(mesh, 'Sternum_Lintel', 'ivory', _block(0, 1474, 135, 63, 7),
           lambda x, y, z: front(x, y, z-.42*(y-1443)), 144, 193, 3)
    _plate(mesh, 'Sternum_Riser', 'ceramic', _block(0, 1512, 131, 21, 4),
           lambda x, y, z: front(x, y, z-.77*(y-1501)), 126, 168, 3)
    _plate(mesh, 'Sternum_NeckSeat', 'graphite', _block(0, 1530, 143, 24, 5),
           lambda x, y, z: front(x, y, z-.56*(y-1518)), 102, 150, 3)
    _plate(mesh, 'Sternum_Manifold', 'edge', _block(0, 1389, 143, 91, 8),
           front, 189, 207, 3)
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
               [(73, 1346), (145, 1417), (141, 1460), (149, 1513),
                (116, 1540), (63, 1503), (63, 1448)], wing, -27, 0, 4)
        # Roll the lower arch into the rib flange. Both cap fans
        # start on the outside wall, clear of the re-entrant edge.
        _plate(mesh, 'Breast_Return_'+side, 'ceramic',
               [(165, 1362), (145, 1414), (73, 1343), (65, 1336),
                (80, 1330), (93, 1321), (104, 1306), (112, 1284),
                (155, 1290), (168, 1299), (171, 1313)],
               wing, -45, 0, 4)
        _plate(mesh, 'Breast_Gasket_'+side, 'graphite',
               [(74, 1339), (147, 1412), (142, 1417), (69, 1344)],
               wing, -18, -4, 1.5)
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

        # Carry the lateral return around the ribs, dropping away at
        # the armpit. The flexible gusset behind the rim follows the suit.
        def rib(u, v, z):
            a = .19+u*pi*.58
            radial = np.hypot(131*sin(a), 29*cos(a))
            x = 152+(29+131*z/radial)*sin(a)-6*v
            depth = (131+29*z/radial)*cos(a)-12*v
            # Carry the deeper front hem into the existing underarm cut.
            drop = 10*(1-u)**2*(1-v)
            return np.array([sign*x, 1302+21*u+v*(78-30*sin(pi*u))-drop, depth])
        _tile(mesh, 'Breast_Rib_'+side, 'ceramic', 'chest', rib, 190, 65,
              -5, 4, (12, 3), 1.5)
        _tile(mesh, 'Breast_Hem_'+side, 'edge', 'chest',
              lambda u,v,z: rib(.02+.96*u, .02+.1*v, z), 182, 7, 2, 7, (9, 1), 1.2)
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
    center = _last(a, y, 13)
    sag = (2, 1, 3, 1)[style]
    def bag(u, v, z):
        x = 2*u-1
        return (center + tangent*(width*.5*x*(.96+.04*v)) +
                vertical*(height*(v-.5)-sag*(1-x*x)*(1-v)) +
                normal*(z-1.5*x*x-.5*(v-.55)**2+.5*x*sin(v*pi+style)))
    _tile(mesh, name+'_Bag', 'leather', owner, bag, width, height, -11, 38, (3, 3), 4, 1)
    def lid(u, v, z):
        x = 2*u-1
        hem = (.48, .49, .51, .52)[style]+.025*x*x
        return bag(u, hem+(1.02-hem)*v, z-5*(1-v)**5+2*v**8)
    _tile(mesh, name+'_Flap', color, owner, lid, width, height*.52, 34, 46, (3, 2), 2.5, 1)
    if owner == 'waist':
        # Tall campaign pockets share a stitched lower stop and a pair
        # of continuous vertical tapes on either side of the flap.
        for k, start in enumerate((.12, .79)):
            _tile(mesh, f'{name}_Tape_{k}', color, owner,
                  lambda u,v,z: bag(start+.09*u,.035+.95*v,z+8*min(1, max(0, (v-.4)*8))),
                  width*.09, height*.95, 34, 43, (1, 5), 1.3)
        _tile(mesh, name+'_Binding', color, owner,
              lambda u,v,z: bag(.06+.88*u,.03+.06*v,z), width*.88, 8, 37, 43, (3, 1), 1)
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
    # Keep the flap tops under the rigid returns and leave room
    # for the lower bags to move with the hips.
    cargo_y = 1213
    _belt(mesh, 'Cargo_Webbing', 'waist', cargo_y, 117, 10)
    _belt(mesh, 'Hip_Webbing', 'hips', 1084, 62, 9)
    for i, angle in enumerate([-99, -75, -51, -27, -3, 21, 45, 69, 93, 117]):
        width = [67, 69, 74, 78, 81, 79, 76, 71, 67, 68][i]
        _pouch(mesh, f'Cargo_{i:02d}', 'waist', angle, cargo_y+(i%3-1)*2, width,
               124 if 2 <= i <= 7 else 118, 'graphite' if i in (0, 3, 7) else 'stitch',
               [1, 3, 2, 0, 1, 2, 0, 3, 1, 0][i])
    for i, angle in enumerate([-131, -103, -76, -46, 46, 76, 103, 131]):
        _pouch(mesh, f'Hip_{i:02d}', 'hips', angle, 1077, 64 if i in (3, 4) else 72,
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
            p = path+[x, 0, 0]+outside*(z-bank*x-.004*x*x)
            return (p[i]*(1-t)+p[i+1]*t)*[sign, 1, 1]
        _tile(mesh, 'Yoke_Web_'+side, 'leather', 'chest', strap, 66, 370, -15, 6, (5, 14), 4)
        for i, u0 in enumerate([.01, .91]):
            _tile(mesh, f'Yoke_Welt_{side}_{i}', 'graphite', 'chest',
                  lambda u,v,z: strap(u0+.08*u, v, z), 5, 370, 3, 11, (1, 14), 1.5)
        for i in range(7):
            def pad(u, v, z):
                return strap(.085+.83*u, (i+.04+.92*v)/7, z)
            _tile(mesh, f'Yoke_Pad_{side}_{i}', 'ceramic' if i == 2 else 'stitch',
                  'chest', pad, 55, 48, 2, 16, (4, 3), 4, 3)
        for i, station in enumerate([1, 4, 11]):
            def clamp(u, v, z):
                return strap(-.035+1.07*u, (station-.32+.64*v)/14, z)
            _tile(mesh, f'Yoke_Clamp_{side}_{i}', 'edge', 'chest', clamp, 71, 16,
                  0, 22, (5, 2), 2)
            _tile(mesh, f'Yoke_Bar_{side}_{i}', 'steel', 'chest',
                  lambda u,v,z: clamp(.13+.74*u,.35+.3*v,z), 51, 5, 21, 24, (4, 1), 1)


def _pack(mesh):
    # Rounded trapezoid casing with tapered foot. Vertical sections capture
    # the curled rear corners and a recessed spine for the paired tanks.
    stations = [
        (1175, 106, -166, -218), (1185, 128, -157, -235),
        (1225, 153, -150, -255), (1270, 167, -148, -266),
        (1390, 176, -146, -270), (1505, 175, -145, -267),
        (1527, 163, -147, -259), (1541, 141, -155, -244)
    ]
    def section(y, w, front, back):
        mid, radius = .5*(front+back), .5*(front-back)
        # Flat side lands for the inlet and service access panel.
        return [(x*w, y, mid+z*radius) for x,z in
                [(.89,1),(.97,.92),(1,.77),(1,-.71),(.97,-.87),(.86,-1),
                 (-.86,-1),(-.97,-.87),(-1,-.71),(-1,.77),(-.97,.92),(-.89,1)]]
    _loft(mesh, 'Pack_Shell', 'ceramic', [section(*s) for s in stations], 'chest')
    for i, index in enumerate([2, 5]):
        y, w, front, back = stations[index]
        rings = [section(y+dy, w+extra, front+extra, back-extra)
                 for dy, extra in [(-7, -3), (-5, 3), (4, 3), (6, -3)]]
        _loft(mesh, f'Pack_Seam_{i}', 'edge', rings, 'chest', True)
    for sign, side in [(-1, 'R'), (1, 'L')]:
        def rail(u,v,z):
            return np.array([sign*(106+27*u), 1234+270*v, -143-z+4*sin(pi*v)])
        _tile(mesh, 'Pack_Rail_'+side, 'edge', 'chest', rail, 27, 270, -13, 14, (2, 6), 3)
        for i, v in enumerate([.08, .89]):
            _tile(mesh, f'Pack_Stay_{side}_{i}', 'graphite', 'chest',
                  lambda u,t,z: rail(-.32+1.65*u,v+.11*t,z), 45, 30, -45, 13, (2, 2), 3)
        # Rear oxygen bottles in open channels, with bell collars and retainers.
        tank = [(1193, 22), (1202, 38), (1217, 47), (1240, 50), (1464, 50),
                (1478, 47), (1491, 39), (1505, 21), (1515, 19)]
        def bottle(y,r):
            return [[sign*64+r*cos(a), y, -253+r*sin(a)] for a in np.arange(18)*pi/9]
        _loft(mesh, 'Pack_Tank_'+side, 'graphite', [bottle(y,r) for y,r in tank], 'chest')
        for i, y in enumerate([1265, 1444]):
            _loft(mesh, f'Pack_Band_{side}_{i}', 'steel',
                  [bottle(y+dy,r) for dy,r in [(-10,48),(-8,54),(7,54),(9,48)]], 'chest', True)
            _tile(mesh, f'Pack_Clamp_{side}_{i}', 'edge', 'chest',
                  lambda u,v,z: np.array([sign*64+32*(u-.5), y+22*(v-.5), -303-z]),
                  32, 22, -3, 6, (2, 1), 2)
            for j in [-1, 1]:
                _stud(mesh, f'Pack_Pin_{side}_{i}_{j}', np.array([sign*64+9*j, y, -309]), 180, 3.5)
        if sign > 0:
            _loft(mesh, 'Pack_Identifier', 'red',
                  [bottle(y,r) for y,r in [(1405,49),(1406,51),(1417,51),(1418,49)]],
                  'chest', True)
        _loft(mesh, 'Pack_Crown_'+side, 'edge',
              [bottle(y,r) for y,r in [(1508,20),(1516,26),(1524,26),(1527,16)]], 'chest')
        # Mating plane faces up at Y=1555. Only the plug retaining lip stands
        # above the last step so the hose can seat without a visible gap.
        fitting = [(1520,23),(1537,28),(1541,28),(1544,23),(1548,23),(1550,19),(1555,19)]
        _loft(mesh, 'Pack_Coupling_'+side, 'edge',
              [[[sign*136+r*cos(a), y, -208+r*sin(a)] for a in np.arange(20)*pi/10]
               for y,r in fitting], 'chest')
        _loft(mesh, 'Pack_Seal_'+side, 'rubber',
              [[[sign*136+r*cos(a), y, -208+r*sin(a)] for a in np.arange(20)*pi/10]
               for y,r in [(1540,23),(1542,25),(1547,25),(1549,23)]], 'chest')
        # Side fan. Chamfered annulus and actual individual swept blades over
        # the throat. Opposite side has its own service opening.
        angle = sign*90
        center = np.array([sign*174, 1432, -212])
        def housing(x, y, z):
            return center+np.array([sign*z, y, -sign*x])
        _plate(mesh, 'Pack_Intake_'+side, 'ceramic', _block(0, 0, 110, 128, 19),
               housing, -7, 8, 3)
        _plate(mesh, 'Pack_Access_'+side, 'ivory', _block(0, -110, 94, 87, 8),
               housing, -10, 5, 2)
        for i, (x, y) in enumerate([(-40, 51), (40, 51), (-40, -51), (40, -51)]):
            _stud(mesh, f'Pack_Fastener_{side}_{i}', housing(x, y, 8), angle, 3)
        _turn(mesh, 'Pack_FanRim_'+side, 'graphite', 'chest', center, angle,
              [(4, 56), (10, 56), (12, 54), (12, 50), (15, 50), (18, 47),
               (18, 41), (11, 38), (7, 38), (4, 40)], 24)
        _turn(mesh, 'Pack_FanLip_'+side, 'edge', 'chest', center, angle,
              [(15, 48), (18, 47), (19, 43), (18, 41), (15, 41)], 24)
        _turn(mesh, 'Pack_Throat_'+side, 'slot', 'chest', center, angle,
              [(1, 43), (9, 43), (10, 38)], 24)
        tangent, vertical, axis = _frame(angle)
        for i in range(9):
            def blade(u,v,z):
                a = (i/9+u*.056+v*.04)*2*pi
                return center+(tangent*cos(a)+vertical*sin(a))*(13+25*v)+axis*z
            _tile(mesh, f'Pack_Vane_{side}_{i}', 'edge', 'chest', blade, 9, 25, 9, 13, (1, 2), .8)
        _turn(mesh, 'Pack_Rotor_'+side, 'steel', 'chest', center, angle,
              [(8, 17), (14, 17), (19, 13), (19, 9), (14, 8), (14, 6)], 18)
        _turn(mesh, 'Pack_Bearing_'+side, 'slot', 'chest', center, angle,
              [(12, 9), (15, 8)], 16)
        for i, y in enumerate([1282, 1324]):
            def lock(u,v,z):
                return np.array([sign*(174+z), y+26*v, -236+48*u])
            _tile(mesh, f'Pack_Lock_{side}_{i}', 'edge', 'chest', lock, 48, 26, 3, 12, (1, 1), 2)
            _tile(mesh, f'Pack_Tab_{side}_{i}', 'steel', 'chest',
                  lambda u,v,z: lock(.11+.78*u,.16+.6*v,z), 37, 16, 11, 17, (2, 1), 2)


def build(mesh, joint):
    _liner(mesh)
    _breast(mesh)
    _load(mesh)
    _harness(mesh)
    _pack(mesh)
