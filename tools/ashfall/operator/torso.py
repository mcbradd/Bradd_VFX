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


def _breast(mesh):
    # The sternum bridge sits over two flared plates. The narrower return
    # below each arm is articulated by an exposed strip of pressure fabric.
    for sign, side in [(-1, 'R'), (1, 'L')]:
        def base(u):
            return 1314-13*sin(pi*u)+75*u**2
        def top(u):
            return 1466+66*u-95*max(0, u-.62)
        _arc(mesh, 'Breast_Liner_'+side, 'rubber', 'chest', (1*sign, 69*sign),
             lambda u: base(u)-6, lambda u: top(u)+5, -4, 11, (10, 7))
        _arc(mesh, 'Breast_Flare_'+side, 'ivory', 'chest', (18*sign, 49*sign),
             lambda u: 1325-20*u, lambda u: 1468+52*u-38*u**4, 8, 23, (6, 8), 3.4, 2.5)
        _arc(mesh, 'Breast_Return_'+side, 'ceramic', 'chest', (50*sign, 69*sign),
             lambda u: 1309+46*u, lambda u: 1478-48*u, 7, 20, (4, 6), 2.3, 2)
        _arc(mesh, 'Breast_Rib_'+side, 'ceramic', 'chest', (70*sign, 119*sign),
             lambda u: 1292+40*u, lambda u: 1400-18*sin(pi*u), -2, 12, (6, 6))
        _arc(mesh, 'Breast_Gasket_'+side, 'graphite', 'chest', (71*sign, 117*sign),
             lambda u: 1305+40*u, lambda u: 1312+40*u, 10, 16, (6, 1), 1.2)
        _arc(mesh, 'Breast_Rail_'+side, 'edge', 'chest', (49*sign, 69*sign),
             lambda u: 1378+49*u, lambda u: 1391+49*u, 17, 23, (4, 1))
        _arc(mesh, 'Breast_Hem_'+side, 'edge', 'chest', (19*sign, 47*sign),
             lambda u: 1325-18*u, lambda u: 1330-18*u, 20, 25, (5, 1), 1.2)
        _arc(mesh, 'Breast_Spline_'+side, 'ceramic', 'chest', (26*sign, 45*sign),
             lambda u: 1344+36*u, lambda u: 1350+36*u, 23, 28, (4, 1), 1.2)
        for i, (a, y) in enumerate([(21, 1455), (40, 1491), (46, 1324), (64, 1377)]):
            _stud(mesh, f'Breast_Rivet_{side}_{i}', _last(sign*a, y, 23 if a < 49 else 20),
                  sign*a*1.22)
        _arc(mesh, 'Breast_Vent_'+side, 'slot', 'chest', (34*sign, 46*sign),
             lambda u: 1436+21*u, lambda u: 1455+21*u, 21, 28, (3, 1))
        for i in range(2):
            _arc(mesh, f'Breast_Louver_{side}_{i}', 'steel', 'chest', (35*sign, 45*sign),
                 lambda u: 1440+21*u+7*i, lambda u: 1443+21*u+7*i, 27, 30, (2, 1), .85)
        center = _last(sign*57, 1359, 19)
        _turn(mesh, 'Breast_Purge_'+side, 'edge', 'chest', center, sign*54,
              [(-5, 19), (4, 19), (8, 15), (8, 12), (3, 10), (3, 6)], 16)
        _turn(mesh, 'Breast_Seat_'+side, 'slot', 'chest', center, sign*54,
              [(1, 11), (3.5, 10)], 16)

    def bridge(u, v, z):
        x = 2*u-1
        return np.array([72*x, 1325+148*v-11*x*x, 167+z-12*x*x-13*v**3])
    _tile(mesh, 'Sternum_Bridge', 'ceramic', 'chest', bridge, 144, 148, -19, 8, (6, 6), 4)
    _tile(mesh, 'Sternum_Lintel', 'ivory', 'chest',
          lambda u, v, z: bridge(u, .69+.3*v, z), 144, 44, 6, 14, (6, 2), 3)
    _tile(mesh, 'Sternum_Manifold', 'edge', 'chest',
          lambda u, v, z: bridge(.06+.88*u, .05+.6*v, z), 126, 88, 4, 18, (5, 4), 5)
    for sign, side in [(-1, 'R'), (1, 'L')]:
        center = np.array([sign*31, 1374, 181])
        _turn(mesh, 'Manifold_Collar_'+side, 'graphite', 'chest', center, 0,
              [(-5, 27), (3, 28), (7, 25), (7, 21), (3, 19), (3, 14)], 20)
        _turn(mesh, 'Manifold_Seal_'+side, 'slot', 'chest', center, 0, [(0, 21), (4, 21)], 20)
        _turn(mesh, 'Manifold_Plug_'+side, 'red' if sign > 0 else 'edge', 'chest', center, 0,
              [(3, 17), (9, 17), (12, 14), (12, 11), (9, 9), (9, 7)], 18)
        _turn(mesh, 'Manifold_Core_'+side, 'red' if sign > 0 else 'slot', 'chest', center, 0,
              [(8, 10), (10, 9), (11, 7)], 12)
        for i, y in enumerate([1340, 1410]):
            _stud(mesh, f'Manifold_Bolt_{side}_{i}', np.array([sign*53, y, 179]), 0)


def _belt(mesh, name, owner, y, width, offset):
    sections = [(-.5, 0), (-.48, 3), (-.42, 5), (.43, 5), (.48, 3), (.5, 0)]
    rings = [[_last(a, y+dy*width, offset+z) for a in range(0, 360, 10)]
             for dy, z in sections]
    _loft(mesh, name, 'leather', rings, owner, True)


def _pouch(mesh, name, owner, a, y, width, height, color, style):
    # Gusseted bag with a bowed front, rolled flap and an independent
    # spring tab. The shorter pockets on the hip belt taper at the hem.
    tangent, vertical, normal = _frame(a)
    center = _last(a, y, 13)
    sag = (5, 2, 7, 3)[style]
    def bag(u, v, z):
        x = 2*u-1
        return (center + tangent*(width*.5*x*(.96+.04*v)) +
                vertical*(height*(v-.5)-sag*(1-x*x)*(1-v)) +
                normal*(z-4*x*x-3*(v-.55)**2+2*x*sin(v*pi+style)))
    _tile(mesh, name+'_Bag', 'leather', owner, bag, width, height, -9, 38, (3, 4), 7, 5)
    def lid(u, v, z):
        x = 2*u-1
        hem = (.21, .49, .29, .38)[style]+(.13, .03, .09, .06)[style]*x*x
        return bag(u, hem+(1.02-hem)*v, z-5*(1-v)**5+2*v**8)
    _tile(mesh, name+'_Flap', color, owner, lid, width, height*.78, 34, 46, (3, 3), 4, 3)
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
    _tile(mesh, name+'_Web', 'leather', owner, tab, width*.32, height*.79, 37, 45,
          (1, 4), 1.6)
    _tile(mesh, name+'_Tuck', 'edge', owner, lambda u,v,z: tab(u, buckle+.16*v, z),
          width*.32, height*.13, 43, 51, (1, 1), 1.6)
    _tile(mesh, name+'_Tongue', 'steel', owner, lambda u,v,z: tab(.19+.62*u, buckle+.04+.08*v, z),
          width*.2, height*.06, 50, 53, (1, 1), .9)
    if style == 2:
        _tile(mesh, name+'_Patch', 'graphite', owner,
              lambda u,v,z: lid(.18+.64*u, .54+.31*v, z), width*.64, 24, 45, 50, (2, 1), 1.8)
    if style == 3:
        _tile(mesh, name+'_Loop', 'edge', owner,
              lambda u,v,z: tab(-.25+1.5*u, .78+.12*v, z), width*.48, 10, 44, 49, (1, 1), 1.5)


def _load(mesh):
    _belt(mesh, 'Cargo_Webbing', 'waist', 1234, 104, 8)
    _belt(mesh, 'Hip_Webbing', 'hips', 1084, 62, 9)
    for i, angle in enumerate([-99, -75, -51, -27, -3, 21, 45, 69, 93, 117]):
        width = [54, 60, 62, 57, 56, 63, 58, 66, 51, 56][i]
        _pouch(mesh, f'Cargo_{i:02d}', 'waist', angle, 1236+(i%3-1)*3, width,
               [118, 112, 121, 116, 122, 119, 120, 124, 107, 113][i], 'graphite' if i in (0, 3, 7) else 'stitch', [1, 3, 2, 0, 1, 2, 0, 3, 1, 0][i])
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
    # Follow the acromion over the vest without extending into the sleeve.
    # These guides anchor the primary yoke to the upper back frame.
    path = np.array([
        (105, 1440, 149), (113, 1466, 135), (120, 1494, 115),
        (126, 1518, 99), (130, 1534, 73), (132, 1544, 49),
        (133, 1551, 23), (133, 1552, -9), (133, 1548, -38),
        (132, 1539, -65), (130, 1525, -88), (127, 1510, -111),
        (122, 1490, -131), (120, 1460, -144),
    ], dtype=float)
    for side, sign in [('L', 1), ('R', -1)]:
        way = path*np.array([sign, 1, 1])
        tangent = np.gradient(way, axis=0)
        tangent /= np.linalg.norm(tangent, axis=1)[:,None]
        outside = np.cross(tangent, [1, 0, 0])
        outside /= np.linalg.norm(outside, axis=1)[:,None]
        across = np.cross(outside, tangent)
        def strap(u, v, z):
            f = v*(len(way)-1)
            i = min(int(f), len(way)-2)
            t = f-i
            p = way+across*((u-.5)*42)+outside*z
            return p[i]*(1-t)+p[i+1]*t
        _tile(mesh, 'Yoke_Web_'+side, 'leather', 'chest', strap, 42, 390, -10, 7, (3, 13), 3)
        for i, u0 in enumerate([.05, .87]):
            _tile(mesh, f'Yoke_Welt_{side}_{i}', 'stitch', 'chest',
                  lambda u,v,z: strap(u0+.08*u, v, z), 3.4, 390, 6, 9, (1, 13), .7)
        for i, station in enumerate([.3, 3, 10]):
            _tile(mesh, f'Yoke_Clamp_{side}_{i}', 'edge', 'chest',
                  lambda u,v,z: strap(1.13*u-.065, (station+v*.7)/13, z),
                  48, 19, 5, 15, (3, 2), 2)
            _tile(mesh, f'Yoke_Bar_{side}_{i}', 'steel', 'chest',
                  lambda u,v,z: strap(.09+.82*u, (station+.26+v*.21)/13, z),
                  34, 6, 14, 17, (2, 1), .9)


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
        # Eight broad flats with short rounded transitions at each corner.
        return [(x*w, y, mid+z*radius) for x,z in
                [(.78,1),(.93,.89),(1,.64),(1,-.51),(.96,-.76),(.84,-.92),
                 (.66,-1),(-.66,-1),(-.84,-.92),(-.96,-.76),(-1,-.51),
                 (-1,.64),(-.93,.89),(-.78,1)]]
    _loft(mesh, 'Pack_Shell', 'ceramic', [section(*s) for s in stations], 'chest')
    for i, index in enumerate([2, 5]):
        y, w, front, back = stations[index]
        rings = [section(y+dy, w+extra, front-extra, back+extra)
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
        center = np.array([sign*168, 1432, -212])
        _turn(mesh, 'Pack_FanRim_'+side, 'graphite', 'chest', center, angle,
              [(-5, 56), (7, 56), (14, 52), (18, 46), (18, 41), (11, 38), (7, 38), (-5, 40)], 28)
        _turn(mesh, 'Pack_FanLip_'+side, 'edge', 'chest', center, angle,
              [(15, 48), (18, 47), (19, 43), (18, 41), (15, 41)], 28)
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
                return np.array([sign*(162+z), y+26*v, -240+48*u])
            _tile(mesh, f'Pack_Lock_{side}_{i}', 'edge', 'chest', lock, 48, 26, -5, 12, (2, 1), 3)
            _tile(mesh, f'Pack_Tab_{side}_{i}', 'steel', 'chest',
                  lambda u,v,z: lock(.11+.78*u,.16+.6*v,z), 37, 16, 11, 17, (2, 1), 2)


def build(mesh, joint):
    _liner(mesh)
    _breast(mesh)
    _load(mesh)
    _harness(mesh)
    _pack(mesh)
