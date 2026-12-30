"""Ashfall pressure helmet. Millimetres, Y up, +Z forward.

The filmed side defines the brow, temple inserts, ear seal, jaw and
secondary cable. The opposite side, rear service ports and hidden collar
returns are inferred. Each rigid shell segment has its own closed cage.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def rings(mesh, name, material, rows, owner, closed=False):
    """Connect adjacent circumferential rows. End caps use a centre fan."""
    count, n, _ = np.shape(rows)
    verts = list(np.reshape(rows, (-1, 3)))
    faces = []
    for i in range(count if closed else count - 1):
        a, b = i*n, ((i+1) % count)*n
        for k in range(n):
            j = (k+1) % n
            faces.append([a+k, a+j, b+j, b+k])
    if not closed:
        for row, start, sign in [(rows[0], 0, -1), (rows[-1], (count-1)*n, 1)]:
            center = len(verts)
            verts.append(np.mean(row, axis=0))
            if not isinstance(owner, str):
                owner.append(owner[start])
            for k in range(n):
                faces.append([center, start+k, start+(k+1)%n][::sign])
    mesh(name, material, verts, faces, owner)


def radial(mesh, name, material, origin, axis, profile, n=24, owner="head", aspect=1):
    """A turned cross section. Stations are radius and axial distance."""
    axis = unit(np.array(axis, float))
    guide = np.array([0, 1, 0]) if abs(axis[1]) < .98 else np.array([0, 0, 1])
    right = unit(np.cross(guide, axis))
    up = np.cross(axis, right)
    t = np.arange(n)*2*np.pi/n
    circle = np.cos(t[:, None])*right + aspect*np.sin(t[:, None])*up
    rows = [origin + axis*z + circle*r for r, z in profile]
    rings(mesh, name, material, rows, owner)


# Lateral, forward and rear radii taken at common horizontal stations.
section = PchipInterpolator(
    [1610, 1630, 1650, 1680, 1720, 1775, 1820, 1860, 1890, 1920, 1936, 1944],
    [[89, 91, 90], [108, 116, 104], [126, 138, 123], [144, 162, 145],
     [154, 175, 158], [157, 180, 165], [153, 172, 159], [139, 154, 145],
     [118, 129, 125], [81, 89, 85], [48, 51, 49], [10, 11, 10]])


def surface(angle, y, offset=0):
    t, y = np.broadcast_arrays(np.radians(angle), y)
    r, front, rear = np.moveaxis(section(y), -1, 0)
    c = np.cos(t)
    return np.stack(((r+offset)*np.sin(t), y, (np.where(c >= 0, front, rear)+offset)*c), axis=-1)


def normal(a, y):
    da = surface(a+.1, y)-surface(a-.1, y)
    dy = surface(a, y+.1)-surface(a, y-.1)
    return unit(np.cross(da, dy))


def plate(mesh, name, material, start, end, lower, upper, offset, thickness, nx, ny, bevel=1.1):
    """Cut a panel between two height curves, with paired edge support loops."""
    u = np.linspace(0, 1, nx+1)
    v = np.linspace(0, 1, ny+1)
    a = start + (end-start)*u
    low = lower(a) if callable(lower) else np.full_like(a, lower)
    high = upper(a) if callable(upper) else np.full_like(a, upper)
    h = low + v[:, None]*(high-low)
    angles = np.broadcast_to(a, h.shape)
    perimeter = (list(range(nx)) + [i*(nx+1)+nx for i in range(ny)]
                 + [ny*(nx+1)+i for i in range(nx, 0, -1)]
                 + [i*(nx+1) for i in range(ny, 0, -1)])
    verts, faces = [], []
    for depth, inset in [(offset, bevel), (offset-.55*bevel, .25*bevel),
                         (offset-bevel, 0), (offset-thickness+.5*bevel, 0),
                         (offset-thickness, .5*bevel)]:
        # Inset the two axes independently to keep the rim smooth on turns.
        da = np.minimum(.15*abs(end-start), np.degrees(inset/section(h)[..., 0]))
        aa = angles + np.sign(end-start)*np.clip(1-2*u, -1, 1)*da
        hh = h + (1-2*v[:, None])*np.minimum(inset, (high-low)*.16)
        grid = surface(aa, hh, depth).reshape(-1, 3)
        base = len(verts)
        if depth == offset or depth == offset-thickness:
            verts.extend(grid)
            for i in range(ny):
                for j in range(nx):
                    k = base + i*(nx+1)+j
                    quad = [k, k+1, k+nx+2, k+nx+1]
                    faces.append(quad if depth == offset else quad[::-1])
            boundary = [base+k for k in perimeter]
        else:
            verts.extend(grid[perimeter])
            boundary = list(range(base, len(verts)))
        if depth != offset:
            for i, k in enumerate(previous):
                j = (i+1) % len(perimeter)
                faces.append([k, boundary[i], boundary[j], previous[j]])
        previous = boundary
    mesh(name, material, verts, faces, "head")


def brow(a):
    return 1869 - 39*(np.abs(a)/70)**2


def jaw(a):
    return 1658 + 64*np.clip((np.abs(a)-19)/51, 0, 1)**1.55


def shell(mesh):
    t = np.arange(40)*9
    liner = [surface(t, y, -8) for y in [1632, 1654, 1682, 1725, 1775, 1820, 1860, 1893, 1921, 1937]]
    rings(mesh, "Helmet_Liner", "graphite", liner, "head")
    # Continuous smoked bubble and its independently stepped elastomer seat.
    plate(mesh, "Helmet_Visor", "visor", -69, 69, jaw, brow, 2, 6, 34, 16, .8)
    plate(mesh, "Helmet_BrowSeal", "rubber", -72, 72, lambda a:brow(a)-4,
          lambda a:brow(a)+7, 5, 14, 28, 2)
    plate(mesh, "Helmet_JawSeal", "rubber", -70, 70, lambda a:jaw(a)-8,
          lambda a:jaw(a)+4, 5, 14, 28, 2)
    plate(mesh, "Helmet_ChinRail", "ivory", -37, 37, lambda a:jaw(a)-25,
          lambda a:jaw(a)-4, 9, 16, 14, 3)
    plate(mesh, "Helmet_LowerLip", "edge", -38, 38, lambda a:jaw(a)-32,
          lambda a:jaw(a)-25, 5, 15, 14, 1)
    plate(mesh, "Helmet_BrowRim", "edge", -69, 69, lambda a:brow(a)+1,
          lambda a:brow(a)+9, 8, 17, 24, 2)
    plate(mesh, "Helmet_Forehead", "ivory", -24, 24, lambda a:brow(a)+9.5, 1904, 9, 14, 9, 5)
    plate(mesh, "Helmet_ForeheadBridge", "ceramic", -7, 7, lambda a:brow(a)+7, 1911, 12, 5, 5, 6)
    plate(mesh, "Helmet_BackPlate", "ceramic", 130, 230, 1660, 1902, 6, 15, 16, 13)
    plate(mesh, "Helmet_ServiceCover", "ivory", 154, 206, 1719, 1869, 11, 8, 8, 9)
    plate(mesh, "Helmet_AftIntake", "slot", 160, 200, 1760, 1815, 13, 6, 6, 3)
    for i in range(5):
        plate(mesh, "Helmet_AftVane%d"%i, "edge", 162, 198, 1763+10*i, 1769+10*i, 16, 5, 6, 1)
    for side, tag in [(-1, "R"), (1, "L")]:
        cheek(mesh, side, tag)
    # One moulded cap, with a shallow return to the segmented plates.
    cap = [surface(t, y, d) for y,d in [(1903,-9), (1902,3), (1904,8),
            (1912,8), (1922,7), (1933,5), (1940,3), (1944,0)]]
    rings(mesh, "Helmet_Crown", "ivory", cap, "head")


def screw(mesh, name, a, y, depth=9):
    p, n = surface(a, y, depth), normal(a, y)
    radial(mesh, name+"_Seat", "slot", p, n, [(5, -2), (5, .4), (4.3, .8)], 12)
    radial(mesh, name+"_Bolt", "steel", p, n, [(3.5, .1), (3.6, 1.1), (2.85, 1.9)], 8)


def cheek(mesh, side, tag):
    suffix = "_"+tag

    def panel(name, finish, a, b, low, high, depth, thickness, nx, ny, bevel=1.1):
        plate(mesh, "Helmet_"+name+suffix, finish, side*a, side*b, low, high,
              depth, thickness, nx, ny, bevel)

    panel("TempleSeal", "rubber", 66, 78, lambda a:jaw(a)-15,
          lambda a:brow(a)+9, 4, 14, 2, 9)
    panel("Temple", "ivory", 24.6, 74, lambda a:brow(a)+9.5, 1904, 9, 14, 11, 6)
    panel("StripeSeat", "graphite", 39, 53, lambda a:brow(a)+8, 1892, 10, 4, 5, 7, .8)
    panel("Stripe", "red", 40, 52, lambda a:brow(a)+9, 1890, 11, 2, 5, 7, .65)
    panel("Cowl", "ceramic", 75, 129, 1660, 1900, 5, 15, 9, 12)
    panel("Cheek", "ivory", 36, 75, lambda a:jaw(a)-29,
          lambda a:jaw(a)+4, 10, 19, 9, 4, 1.6)
    panel("JawGuard", "ceramic", 36, 79, lambda a:jaw(a)-38,
          lambda a:jaw(a)-28, 6, 16, 7, 2)
    panel("Lock", "graphite", 37, 46, lambda a:jaw(a)-33, lambda a:jaw(a)-14,
          11, 6, 3, 2)
    panel("LockPin", "steel", 39, 44, lambda a:jaw(a)-30, lambda a:jaw(a)-16,
          12, 4, 2, 1)
    panel("Hinge", "graphite", 69, 80, 1732, 1803, 9, 14, 3, 5)

    def arch(a):
        return 1847 + 16*np.cos(np.radians((np.abs(a)-101)*3))

    panel("Canopy", "ivory", 68, 124, lambda a:arch(a)-10,
          lambda a:arch(a)+8, 15, 14, 12, 2, 1.7)
    panel("CanopyLiner", "slot", 70, 124, lambda a:arch(a)-17,
          lambda a:arch(a)-10, 9, 9, 12, 1)
    panel("Vent", "slot", 94, 107, 1878, 1902, 7, 6, 4, 4)
    for i in range(4):
        panel("VentVane%d"%i, "edge", 94.5, 106.5, 1880+5*i, 1882.8+5*i, 9, 4, 3, 1, .4)
    for i, (a, y, depth) in enumerate([(31, 1883, 9), (63, 1848, 9), (71, 1845, 15),
                                       (56, 1683, 10), (69, 1712, 10), (116, 1880, 5)]):
        screw(mesh, "Helmet_Screw%d"%i+suffix, side*a, y, depth)
    ear(mesh, side, tag)


def ear(mesh, side, tag):
    root = np.array([side*151, 1770, -32])
    axis = np.array([side, 0, -.15])
    def layer(name, material, profile, n=24):
        radial(mesh, "Helmet_Ear"+name+"_"+tag, material, root, axis, profile, n)

    layer("Mount", "graphite", [(72,-22), (74,-13), (74,0), (71,6), (66,9)])
    layer("Seal", "rubber", [(69,0), (71,5), (71,10), (67,13), (64,14)])
    layer("Flange", "ivory", [(66,8), (67,12), (65,17), (61,20), (55,21)])
    layer("RedBand", "red", [(55,18), (56,21), (54,24), (51,26), (47,26)])
    layer("Diaphragm", "graphite", [(49,21), (49,24), (46,26), (39,27), (31,26)])
    layer("HubSeal", "slot", [(29,21), (31,26), (30,29), (26,30)])
    layer("Hub", "steel", [(25,26), (26,29), (24,31), (20,32)], 24)
    layer("Key", "graphite", [(19,30), (20,32), (18,34), (15,34)], 24)
    layer("Button", "ceramic", [(15,33), (16,35), (14,37), (10,38)], 24)
    axis = unit(axis)
    for i in range(8):
        t = np.pi*i/4
        p = root + axis*25 + 40*np.array([side*.148*np.sin(t),np.cos(t),.989*np.sin(t)])
        radial(mesh, "Helmet_EarStud%d_"%i+tag, "edge", p, axis, [(3,0),(3,2),(2,3)], 8)


def collar(mesh):
    profile = [(125,1549), (138,1550), (146,1556), (148,1560),
               (148,1566), (145,1569), (135,1572), (132,1575), (132,1582),
               (128,1585), (117,1589), (108,1587), (106,1568), (111,1554)]
    t = np.arange(40)*2*np.pi/40
    circle = np.array([np.sin(t),0*t,1.04*np.cos(t)]).T
    rings(mesh, "Helmet_Collar", "ceramic",
          [r*circle+[0,y,0] for r,y in profile], "chest", True)
    lip = [(134,1567),(143,1567),(147,1570),(147,1574),(144,1577),
           (133,1578),(131,1575),(131,1570)]
    rings(mesh, "Helmet_CollarLock", "edge",
          [r*circle+[0,y,0] for r,y in lip], "chest", True)
    barrel = [(95,1627),(104,1627),(110,1630),(112,1634),(112,1641),
              (109,1643),(99,1642),(95,1637)]
    rings(mesh, "Helmet_Barrel", "edge",
          [r*circle+[0,y,0] for r,y in barrel], "head", True)
    profile = [(103,1575), (112,1578)]
    for i in range(5):
        y = 1580+10*i
        r = 121-3*i
        profile.extend([(r-5,y), (r,y+2), (r,y+5), (r-3,y+7), (r-7,y+8)])
    profile.extend([(99,1630),(101,1636)])
    rows, weights = [], []
    for r,y in profile:
        rows.append(r*circle+[0,y,0])
        u = np.clip((y-1575)/61, 0, 1)
        weights.extend([{"chest":1-u,"head":u}]*len(t))
    rings(mesh, "Helmet_Bellows", "rubber", rows, weights)


def frames(points):
    tangents = unit(np.gradient(points, axis=0))
    x = unit(np.cross([0,1,0], tangents[0]))
    bases = []
    for z in tangents:
        y = unit(np.cross(z, x))
        x = np.cross(y, z)
        bases.append(np.column_stack((x,y,z)))
    return np.array(bases)


def sweep(mesh, name, material, points, radii, owner, n=12):
    bases = frames(points)
    a = np.arange(n)*2*np.pi/n
    offsets = np.column_stack((np.cos(a), np.sin(a), 0*a))
    rows = points[:,None,:] + np.asarray(radii)[:,None,None]*(offsets@bases.transpose(0,2,1))
    rings(mesh, name, material, rows, owner)


def secondary(mesh, side, tag):
    # The braided line clips to the jaw under the ear, then turns aft.
    curve = np.array([[90,1660,93], [114,1677,83], [140,1687,46], [154,1693,4],
                      [165,1698,-37], [168,1708,-72], [156,1732,-93], [131,1759,-103]])
    curve[:,0] *= side
    samples = PchipInterpolator(np.arange(len(curve)), curve)(np.linspace(0,7,24))
    sweep(mesh, "Helmet_JawLead_"+tag, "rubber", samples, np.linspace(7,10,len(samples)), "head")
    for i in [2,9,17,22]:
        radial(mesh, "Helmet_JawClip%d_"%i+tag, "edge", samples[i],
               samples[i+1]-samples[i], [(11,-3),(12,-2),(12,2),(11,3)], 12)
    radial(mesh, "Helmet_JawSocket_"+tag, "graphite", curve[-1], [side*.8,0,-.6],
           [(17,-15),(21,-6),(21,3),(18,8),(15,10)], 16)
    radial(mesh, "Helmet_JawSleeve_"+tag, "steel", curve[-1], curve[-2]-curve[-1],
           [(12,3),(13,4),(13,12),(11,14)], 16)
    radial(mesh, "Helmet_JawTerminal_"+tag, "graphite", curve[0], curve[1]-curve[0],
           [(12,-8),(14,-4),(14,7),(12,9)], 16)


def terminals(side):
    p = np.array([side*111, 1711, -114])
    q = np.array([side*136, 1555, -208])
    return p, q, unit(np.array([side*.62, .12, -1.])), np.array([0.,1.,0.])


def hose_curve(p, q, start, end, rise=.35):
    """Bend through the rigid couplings, with a common arclength parameter."""
    a, b = p+24*start, q+20*end
    u = np.linspace(0,1,101)[:,None]
    length = np.linalg.norm(a-b)
    c = a+start*max(60, length*.37)
    d = b+end*max(60, length*.37)
    base = (1-u)**3*a+3*(1-u)**2*u*c+3*(1-u)*u**2*d+u**3*b
    outward = unit(np.array([np.sign(q[0]), rise, -.65]))
    sag = 16*u**2*(1-u)**2*outward
    lo, hi = 0., 135.
    for _ in range(12):
        mid = (lo+hi)*.5
        curve = base + sag*mid
        if np.linalg.norm(np.diff(curve,axis=0),axis=1).sum() > 234:
            hi = mid
        else:
            lo = mid
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(curve,axis=0),axis=1))]
    return PchipInterpolator(s, curve)(np.linspace(0,s[-1],51))


def hose(mesh, joint, side, tag):
    p, q, start, end = terminals(side)
    for name, origin, axis, owner in [("Outlet",p,start,"head"),("Inlet",q,end,"chest")]:
        radial(mesh, "Helmet_"+name+"_"+tag, "graphite", origin, axis,
               [(21,-10),(23,-5),(23,3),(20,6),(19,18),(17,23),(15,27)], 16, owner)
        radial(mesh, "Helmet_"+name+"Nut_"+tag, "edge", origin, axis,
               [(19,7),(21,8),(21,14),(19,16)], 12, owner)
    curve = hose_curve(p,q,start,end)
    owners = ["head"]
    for i in range(1,10):
        name = "Helmet_Hose%d_"%i+tag
        joint(name, "chest", curve[i*5])
        owners.append(name)
    owners.append("chest")
    weights = []
    for i in range(51):
        k = min(9, i//5)
        u = (i-k*5)/5
        weights.extend([{owners[k]:1-u, owners[k+1]:u}]*10)
    radii = np.tile([13,14.6,15,14.6,13],10)
    sweep(mesh, "Helmet_BreathingHose_"+tag, "rubber", curve, np.r_[radii,13], weights, 10)


def drive(world, tracks):
    """Update the hose helpers in chest space after posing the head."""
    relative = np.linalg.inv(world["chest"])@world["head"]
    for side, tag in [(-1,"R"),(1,"L")]:
        p, q, start, end = terminals(side)
        rest = hose_curve(p,q,start,end)
        rotation = relative[:3,:3]
        moved = rotation@(p-[0,1775,0])+relative[:3,3]+[0,1470,0]
        # Lift the slack away from the shoulder when the outlet drops.
        rise = .35+.45*np.clip((p[1]-moved[1])/45, 0, 1)
        posed = hose_curve(moved,q,rotation@start,end,rise)
        bases = frames(posed)@frames(rest).transpose(0,2,1)
        for i in range(1,10):
            name = "Helmet_Hose%d_"%i+tag
            tracks[name] = (posed[i*5]-[0,1470,0], Rotation.from_matrix(bases[i*5]).as_quat())


def build(mesh, joint):
    shell(mesh)
    collar(mesh)
    for side, tag in [(-1,"R"),(1,"L")]:
        secondary(mesh, side, tag)
        hose(mesh, joint, side, tag)
