"""Ashfall lower suit in rest-space millimetres.

The upper plates, holster and twin webbing belts follow frames 90, 107 and
275. The rear closures, lower greaves, ankle gaiters and soles are inferred.
Angles start at the front and turn toward the lateral side on either leg.
"""
from math import cos, sin, pi, tan, radians
import numpy as np
from scipy.spatial.transform import Rotation


STEPS = 8
TRAVEL = (54., 158.)
PIVOT = (135., 557., 18.)
CIRCLE = 24


def _fold(side, i, k):
    return f'legFold{side}_{i}_{k}'


def drive(world, tracks):
    """Rotate paired knee helpers and slide the rigid cup along the bisector."""
    for side in 'LR':
        q = tracks['shin'+side][1]
        bend = 2 * np.arctan2(q[0], q[3])
        bend = np.clip((bend+pi) % (2*pi) - pi, 0., radians(120))
        half = bend/2
        for i in range(1, STEPS):
            u = i/STEPS
            angle = bend*u
            rotation = Rotation.from_rotvec([angle, 0, 0])
            for k, length in enumerate(TRAVEL):
                key = _fold(side, i, k)
                offset = tracks[key][0]
                if half > 1e-7:
                    offset = offset + length*np.array([
                        0., 1-sin(angle)/tan(half)+(2*u-1)*cos(angle),
                        (cos(angle)-1)/tan(half)+(2*u-1)*sin(angle)])
                tracks[key] = offset, rotation.as_quat()
        key = 'knee'+side
        cup = Rotation.from_rotvec([half, 0., 0.])
        slide = TRAVEL[0]*(1-1/cos(half))
        tracks[key] = tracks[key][0]+cup.apply([0., 0., slide]), cup.as_quat()


def _blend(a, b, t):
    if t <= 0:
        return {a: 1.}
    if t >= 1:
        return {b: 1.}
    return {a: 1-t, b: t}


def _weights(side, s, back):
    # Two arc lengths per station keep the posterior crease from collapsing.
    if s <= -1:
        return 'thigh'+side
    if s >= 1:
        return 'shin'+side
    step = (s+1)*STEPS/2
    i = int(step)
    weights = {}
    for j, share in ((i, i+1-step), (i+1, step-i)):
        for k, radial in enumerate((1-back, back)):
            if share*radial < 1e-8:
                continue
            key = _fold(side, j, k)
            if j == 0:
                key = 'thigh'+side
            if j == STEPS:
                key = 'shin'+side
            weights[key] = weights.get(key, 0.) + share*radial
    return weights


def _connect(n, rows, closed=False):
    return [(i*n+j, i*n+(j+1)%n, ((i+1)%rows)*n+(j+1)%n, ((i+1)%rows)*n+j)
            for i in range(rows if closed else rows-1) for j in range(n)]


def _cap(vertices, faces, n, first, last):
    for index, center, reverse in ((0, first, True), (len(vertices)-n, last, False)):
        pole = len(vertices)
        vertices.append(center)
        for j in range(n):
            face = (index+j, index+(j+1)%n, pole)
            faces.append(face[::-1] if reverse else face)


def _outline(t, exponent):
    return np.sign(t)*abs(t)**exponent


# Height, lateral position, front offset, breadth and depth of the fabric.
# The calf is fuller behind the tibia, then necks down into the ankle bellows.
_CUT = np.array([
    [65, 145, 0, 62, 63], [112, 145, 0, 63, 64], [176, 144, 0, 69, 70],
    [220, 143, -3, 71, 74], [265, 142, -8, 74, 80], [330, 140, -12, 87, 95],
    [390, 138, -7, 89, 98], [430, 137, 4, 84, 90], [485, 135, 15, 80, 81],
    [557, 135, 18, 78, 76], [630, 135, 15, 82, 81], [710, 132, 9, 95, 99],
    [804, 127, 2, 108, 110], [905, 122, 0, 115, 116], [972, 121, 0, 117, 120],
    [1040, 121, 0, 108, 111]
])


def _section(y):
    return [np.interp(y, _CUT[:, 0], col) for col in _CUT[:, 1:].T]


def _body(sign, angle, y, radial=0):
    center, depth, rx, rz = _section(y)
    return [sign*(center+(rx+radial)*sin(angle)), y, depth+(rz+radial)*cos(angle)]


def _press(sign, angle, y, radial, corners):
    """Map the plate onto tangent flats, with folds shared by all overlays."""
    index = np.searchsorted(corners, angle, side='right') - 1
    index = min(max(index, 0), len(corners) - 2)
    left, right = corners[index:index+2]
    bisector = (left+right)*.5
    center, depth, rx, rz = _section(y)
    scale = 1/cos(angle-bisector)
    return (sign*(center+(rx+radial)*scale*sin(angle)), y,
            depth+(rz+radial)*scale*cos(angle))


def _garment(mesh, side, sign):
    # Fan the loop spacing into the popliteal fold, then restore a common
    # horizontal station before the calf and the two thigh attachment points.
    stations = [('top', y) for y in (1040, 1000, 958, 926, 902, 878, 858, 836, 810, 784, 754, 726)]
    stations += [('upper', i/5) for i in range(1, 5)]
    stations += [('knee', i/8) for i in range(-8, 9)]
    stations += [('lower', i/5) for i in range(1, 6)]
    stations += [('calf', y) for y in (345, 322, 282, 248, 219, 202)]
    stations += [('ankle', y) for y in (186, 174, 164, 153, 142, 132, 124, 114, 102, 90, 78, 65)]
    vertices, weights = [], []
    for row, val in stations:
        for j in range(CIRCLE):
            angle = 2*pi*j/CIRCLE
            back = (1-cos(angle))/2
            length = TRAVEL[0]+back*(TRAVEL[1]-TRAVEL[0])
            if row == 'knee':
                y = PIVOT[1]-length*val
                weight = _weights(side, val, back)
            elif row in ('top', 'upper'):
                y = val if row == 'top' else 726+(PIVOT[1]+length-726)*val
                weight = 'thigh'+side
            elif row in ('calf', 'lower'):
                y = val if row == 'calf' else PIVOT[1]-length+(360-PIVOT[1]+length)*val
                weight = 'shin'+side
            else:
                y = val
                weight = _blend('foot'+side, 'shin'+side, np.clip((y-78)/100, 0, 1))
            # Seam valleys and bias folds run around the knee rather than
            # terminating at the side of the joint.
            inset = .95*sin(3*angle+.025*y)+.56*cos(5*angle-.036*y)
            inset -= 1.7*max(0, cos(4*angle))**10
            if row == 'knee':
                inset += 3.2*back**2*cos(pi*val*5+.9*sin(angle))*(1-val**2)
                inset -= 5.8*back**2*(1-val**2)
                inset += 1.8*sin(6*angle+val*7)*(1-val**2)
            elif row == 'ankle':
                inset += 3.8*cos((y-115)*.285+.35*sin(3*angle))
            else:
                inset += 2.3*sin(.11*y+2.5*cos(angle+.6))*(.55+.45*back)
                if side == 'R':
                    # The webbing compresses the insulation at both seats.
                    for center in (697.5, 760.5):
                        inset -= 4.5*np.clip((28-abs(y-center))/10, 0, 1)
            vertices.append(_body(sign, angle, y, inset))
            weights.append(weight)
    faces = _connect(CIRCLE, len(stations))
    _cap(vertices, faces, CIRCLE, (sign*121, 1040, 0), (sign*145, 65, 0))
    mesh('LegPressure'+side, 'fabric', vertices, faces, weights+['thigh'+side, 'foot'+side])


def _band(mesh, name, material, bone, surface, low, high, inset, outer):
    """A continuous strap with a rolled edge and an internal return."""
    vertices = []
    section = [(low, inset), (low, outer-1.5), (low+1.5, outer),
               (high-1.5, outer), (high, outer-1.5), (high, inset)]
    for y, radial in section:
        vertices.extend(surface(2*pi*j/CIRCLE, y, radial) for j in range(CIRCLE))
    mesh(name, material, vertices, _connect(CIRCLE, len(section), True), bone)


def _panel(mesh, name, material, bone, surface, span, heights, thickness,
           count=20, exponent=.45, bevel=1.8):
    """Cut a mitred blank, bend it around the last and turn back the rim.

    Each corner has two endpoints. The long straight sections have
    intermediate rows to follow the leg without rounding the corner cut.
    """
    a, b = span
    lo, hi = heights
    inner, outer = thickness
    vertices = []
    half_w, half_h = radians(b-a)*47, (hi-lo)*.5
    if material in ('edge', 'ivory', 'graphite', 'ceramic', 'steel'):
        bevel = min(bevel, .85)
    bevel = min(bevel, (outer-inner)*.32, .18*min(half_w,half_h))
    if exponent==1.:
        outline=[(cos(j*2*pi/count),sin(j*2*pi/count)) for j in range(count)]
    else:
        cut = min(18, .32*min(half_w, half_h))
        if name.startswith(('Thigh', 'Shin', 'Knee')):
            cut = min(23, .46*min(half_w, half_h))
        u,v=1-cut/half_w,1-cut/half_h
        # Large facets have extra room at the inner corners to clear hinges.
        c=np.array([(1,v),(u,1),(-u,1),(-1,v),(-1,-v),(-u,-1),(u,-1),(1,-v)])
        outline=[]
        for j,point in enumerate(c):
            k=1 if j%2==0 else (count-4)//4
            outline.extend(point+(c[(j+1)%8]-point)*(i/k) for i in range(k))
    assert len(outline)==count
    rings = [(.46, inner, 0), (1., inner, bevel), (1., inner+bevel, 0),
             (1.,outer-bevel,0), (1.,outer,bevel), (1.,outer,bevel*1.6),
             (.61,outer,0), (.28,outer,0)]
    for size, radial, shift in rings:
        for x,y in outline:
            angle=(a+b)/2+(b-a)*.5*x*size*(1-shift/half_w)
            h=(lo+hi)/2+half_h*y*size*(1-shift/half_h)
            vertices.append(surface(radians(angle),h,radial))
    faces = _connect(count, len(rings))
    _cap(vertices, faces, count, surface(radians((a+b)/2), (lo+hi)/2, inner),
         surface(radians((a+b)/2), (lo+hi)/2, outer))
    mesh(name, material, vertices, faces, bone)


def _return(mesh, name, bone, surface, span, heights, thickness, count):
    """Sweep a chamfered section across a plate's folds."""
    lo, hi = heights
    inner, outer = thickness
    cut = .7
    profile = [(lo+cut, inner), (lo, inner+cut), (lo, outer-cut),
               (lo+cut, outer), (hi-cut, outer), (hi, outer-cut),
               (hi, inner+cut), (hi-cut, inner)]
    angles = np.radians(np.linspace(*span, count))
    vertices = [surface(a, y, h) for a in angles for y, h in profile]
    faces = _connect(len(profile), count)
    center = ((lo+hi)*.5, (inner+outer)*.5)
    _cap(vertices, faces, len(profile), surface(angles[0], *center),
         surface(angles[-1], *center))
    mesh(name, 'edge', vertices, faces, bone)


def _thigh(mesh, side, sign):
    bone = 'thigh'+side

    def surface(a, y, h):
        return _body(sign, a, y, h)

    folds = np.radians([-30, -12, 19, 47, 75, 101, 120])

    def armor(a, y, h):
        # Straight cuts define the knee clearance and the upper break
        # below the belt. Both follow the same folds as the carrier.
        lower = np.interp(a, folds, [28, 22, 5, -8, -23, -29, -29])
        upper = np.interp(a, folds, [-38, -36, -20, 0, 21, 30, 30])
        y += lower*np.clip((830-y)/170, 0, 1)
        y += upper*np.clip((y-760)/130, 0, 1)
        return _press(sign, a, y, h, folds)

    if side == 'L':
        _panel(mesh, 'ThighCarrierL', 'graphite', bone, armor, (-30, 120), (654, 920), (1, 11), 28)
        _panel(mesh, 'ThighFaceL', 'ivory', bone, armor, (-27, 19), (660, 911), (10, 15))
        _panel(mesh, 'ThighFlankL', 'ceramic', bone, armor, (21, 116), (659, 912), (10, 16), 24)
        _panel(mesh, 'ThighRailL', 'edge', bone, armor, (18, 21.5), (667, 905), (10, 16), 12)
        _panel(mesh, 'ThighClipL', 'edge', bone, armor, (59, 91), (742, 878), (15, 22), 16)
        _panel(mesh, 'ThighClipLidL', 'ivory', bone, armor, (61, 89), (746, 872), (21, 27), 16)
        _panel(mesh, 'ThighClipCatchL', 'graphite', bone, armor, (67, 83), (770, 782), (26, 29), 12)
        # The stepped lower return ties the two cheek plates together.
        _return(mesh, 'ThighReturnL', bone, armor,
               (-22, 110), (667, 684), (14, 18), 24)
        # Raised folded flange, thumb recess, stepped slide and keyed lock.
        for j,angle in enumerate((27,103)):
            _panel(mesh,'ThighFoldL'+str(j),'edge',bone,armor,
                   (angle-1,angle+1),(682,888),(14,18),16,.45,.65)
        _panel(mesh,'ThighLatchL','steel',bone,armor,(69,81),(774,781),(28,31),12)
        _panel(mesh,'ThighLatchSlotL','slot',bone,armor,(71,79),(776,779),(30,32),12)
        for j,y in enumerate((832,842,852)):
            _panel(mesh,'ThighGripL'+str(j),'edge',bone,armor,(68,82),(y,y+4),(25,29),12)
        fasteners = [(-15, 691, 15), (-15, 884, 15), (40, 884, 16), (97, 690, 16)]
    else:
        _panel(mesh, 'ThighCarrierR', 'graphite', bone, armor, (22, 112), (659, 912), (1, 10), 24)
        _panel(mesh, 'ThighFlankR', 'ceramic', bone, armor, (24, 110), (664, 909), (9, 15), 24)
        _return(mesh, 'ThighReturnR', bone, armor,
               (29, 105), (668, 679), (14, 17), 20)

        def webbing(a, y, h):
            angle = np.degrees(a) % 360
            rise = np.interp(angle, [0, 15, 30, 45, 105, 120, 135, 360],
                             [0, 5, 20, 22, 22, 8, 0, 0])
            return surface(a, y, h+rise)

        for i, y in enumerate((682, 745)):
            _band(mesh, 'ThighWebR'+str(i), 'leather', bone, webbing, y, y+31, -3, 3)
            _panel(mesh, 'ThighLoopR'+str(i), 'graphite', bone, webbing,
                   (10, 26), (y-2, y+33), (2, 7), 12)
            _panel(mesh,'ThighKeepR'+str(i),'steel',bone,webbing,
                   (13,23),(y+5,y+26),(6,10),12)
            _panel(mesh,'ThighTongueR'+str(i),'edge',bone,webbing,
                   (15,21),(y+8,y+23),(9,12),12)
        _panel(mesh, 'HolsterMountR', 'edge', bone, surface, (77, 115), (635, 879), (13, 26), 16)
        _panel(mesh, 'HolsterBodyR', 'leather', bone, surface, (73, 119), (630, 877), (24, 40), 20)
        _panel(mesh, 'HolsterFlapR', 'graphite', bone, surface, (72, 120), (785, 887), (38, 46), 16)
        _panel(mesh, 'HolsterCatchR', 'edge', bone, surface, (89, 103), (774, 805), (40, 49), 12)
        fasteners = [(36, 809, 15), (37, 870, 15)]
    for i, (angle, y, h) in enumerate(fasteners):
        _panel(mesh, 'ThighBolt'+side+str(i), 'edge', bone, armor,
               (angle-2, angle+2), (y-4, y+4), (h-.6, h+1.4), 8, 1.)


def _greave(mesh, side, sign):
    knee = 'knee'+side
    shin = 'shin'+side

    def cup(a, y, h):
        # Offset the rigid strike face towards the patella and let the
        # shell wrap around the outside edge near the hinge rather than below.
        # Shallow strike flat and a pair of folded side planes.
        setback = max(0, abs(y-557)-39)*.13
        radius = (86+h-setback)/cos(a-radians(32)*round(a/radians(32)))
        return (sign*(135+radius*sin(a)), y, 18+radius*cos(a))

    folds = np.radians([-69, -40, -16, 16, 33, 61, 89, 99])

    def shell(a, y, h):
        # The signal sits entirely on a single flat between the folds.
        x, _, z = _press(sign, a, y, h, folds)
        z += np.interp(a, folds, [0, 4, 9, 9, 5, 0, 0, 0])
        return x, y, z

    _panel(mesh, 'KneeBoot'+side, 'rubber', knee, cup, (-71, 71), (490, 624), (-9, 6), 24)
    _panel(mesh, 'KneeBezel'+side, 'edge', knee, cup, (-64, 64), (495, 619), (5, 10), 24)
    _panel(mesh, 'KneeShield'+side, 'ivory', knee, cup, (-60, 60), (498, 616), (9, 16), 24)
    _panel(mesh, 'KneeImpact'+side, 'ceramic', knee, cup, (-49, 49), (509, 607), (15, 20), 20)
    _panel(mesh,'KneeNotch'+side,'edge',knee,cup,(-22,22),(519,529),(19,22),12)
    _panel(mesh,'KneeKey'+side,'graphite',knee,cup,(-16,16),(521,527),(21,24),12)
    for i, angle in enumerate((-48, 48)):
        _panel(mesh, 'KneeStud'+side+str(i), 'edge', knee, cup,
               (angle-2.3, angle+2.3), (578, 586), (18, 21), 8, 1.)
    _panel(mesh, 'KneeBridge'+side, 'edge', knee, cup,
           (-15, 15), (588, 601), (19, 23), 12)
    _panel(mesh, 'ShinBacking'+side, 'graphite', shin, shell, (-69, 99), (202, 456), (0, 9), 28)
    _panel(mesh, 'ShinFace'+side, 'ceramic', shin, shell, (-65, 33), (209, 450), (8, 14), 24)
    _panel(mesh, 'ShinFlank'+side, 'ivory', shin, shell, (36, 96), (208, 450), (8, 14), 20)
    _panel(mesh, 'ShinSignal'+side, 'red', shin, shell, (-39, -17), (236, 409), (13, 15), 16)
    _return(mesh, 'ShinBrow'+side, shin, shell, (-54, 74), (424, 444), (13, 17), 16)
    _return(mesh, 'ShinHeel'+side, shin, shell,
           (-58, 89), (214, 228), (13, 17), 24)
    # Long narrow channels use a constant profile along the shin.
    # Station rows keep the UV island from folding over at the ends.
    for i,angle in enumerate((29,42)):
        contour=[(-1.6,12),(-1.6,16),(-1,17),(1,17),(1.6,16),(1.6,12)]
        path=[228,232,265,302,330,365,390,416,420]
        strip=[shell(radians(angle+a),y,h) for y in path for a,h in contour]
        edges=_connect(len(contour),len(path))
        _cap(strip,edges,len(contour),shell(radians(angle),228,14),shell(radians(angle),420,14))
        mesh('ShinRail'+side+str(i),'edge',strip,edges,shin)
    for i,y in enumerate((238,390)):
        _panel(mesh,'ShinKeeper'+side+str(i),'graphite',shin,shell,(41,68),(y,y+24),(12,18),16)
        _panel(mesh,'ShinBolt'+side+str(i),'steel',shin,shell,(47,61),(y+4,y+20),(17,20),12)
        _panel(mesh,'ShinDrive'+side+str(i),'slot',shin,shell,(52,56),(y+9,y+15),(19,21),8,1.)
    _band(mesh, 'ShinSeal'+side, 'edge', shin, lambda a,y,h: _body(sign,a,y,h),
          182, 208, -4, 10)


def _boot(mesh, side, sign):
    bone = 'foot'+side
    # Heel counter, waist and a wide asymmetric toe. The pressure boot rises
    # away from the forefoot, then seats inside the articulated ankle bellows.
    def last(a, y, inset):
        front = max(0., cos(a))
        breadth = np.interp(y, [0, 23, 46, 72, 110, 136], [72, 77, 75, 73, 68, 64])
        toe = np.interp(y, [0, 22, 40, 53, 67, 82, 108, 136], [210, 222, 220, 214, 191, 147, 93, 68])
        heel = np.interp(y, [0, 22, 58, 92, 136], [96, 103, 103, 90, 69])
        breadth *= 1+.14*front-.12*max(0., -cos(a))
        breadth *= 1-.1*max(0., sin(a))*max(0., cos(a))
        depth = toe if cos(a) > 0 else heel
        return (sign*(145+(breadth+inset)*_outline(sin(a), .71)), y,
                (depth+inset)*_outline(cos(a), .83))

    def shell(name, material, profile):
        vertices = [last(2*pi*i/CIRCLE, y, inset) for y, inset in profile for i in range(CIRCLE)]
        faces = _connect(CIRCLE, len(profile))
        _cap(vertices, faces, CIRCLE, (sign*145, profile[0][0], 45), (sign*145, profile[-1][0], 0))
        mesh(name+side, material, vertices, faces, bone)

    shell('BootSole', 'rubber', [(9,-6), (9,0), (12,4), (21,5), (26,3), (27,-2)])
    shell('BootUpper', 'leather', [(23,-4), (27,0), (36,1), (47,0), (53,-1),
                                   (63,0), (71,0), (83,1), (97,0), (111,-1), (125,-4)])
    _band(mesh, 'BootWelt'+side, 'edge', bone, last, 23, 34, -1, 4)
    _band(mesh, 'BootSeal'+side, 'graphite', bone, last, 91, 112, -7, 9)
    _panel(mesh, 'BootToe'+side, 'ceramic', bone, last, (-69, 69), (33, 71), (-1, 8), 24)
    _panel(mesh, 'BootHeel'+side, 'graphite', bone, last, (108, 252), (34, 92), (-1, 8), 20)
    _panel(mesh, 'BootTongue'+side, 'edge', bone, last, (-38, 38), (76, 97), (-2, 6), 16)
    for i, a in enumerate((-80, 80)):
        _panel(mesh, 'BootAnchor'+side+str(i), 'edge', bone, last,
               (a-15, a+15), (52, 105), (4, 11), 12)
    # Paired traction chevrons. Each lug is drafted towards the contact
    # patch, with a flat bottom at exactly zero height.
    for i, z in enumerate((-72, -35, 5, 45, 83, 121, 158, 192)):
        for j in (-1, 1):
            width = 20 if i in (0, 7) else 27
            vertices = []
            for scale, y in ((.93, 0), (1., 2), (1., 9), (.91, 11)):
                for k in range(8):
                    a = k*pi/4
                    dx = scale*width*_outline(cos(a), .42)
                    dz = scale*13*_outline(sin(a), .42)
                    vertices.append((sign*(145+j*(32+dx)), y, z+dz-dx*.24))
            faces = _connect(8, 4)
            _cap(vertices, faces, 8, (sign*(145+j*32), 0, z), (sign*(145+j*32), 11, z))
            mesh(f'BootTread{side}{i}_{j+1}', 'rubber', vertices, faces, bone)


def build(mesh, joint):
    for side, sign in (('L', 1), ('R', -1)):
        for i in range(1, STEPS):
            for k in range(2):
                joint(_fold(side, i, k), 'thigh'+side, (sign*135, 557, 18))
        _garment(mesh, side, sign)
        _thigh(mesh, side, sign)
        _greave(mesh, side, sign)
        _boot(mesh, side, sign)
