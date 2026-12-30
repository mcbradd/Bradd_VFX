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
    [[89, 101, 90], [108, 149, 104], [123, 164, 122], [141, 173, 140],
     [150, 182, 156], [152, 184, 163], [148, 177, 161], [136, 155, 149],
     [118, 129, 125], [81, 89, 85], [48, 51, 49], [10, 11, 10]])


def surface(angle, y, offset=0):
    t, y = np.broadcast_arrays(np.radians(angle), y)
    # Sweep the temple joint back across the horizontal midline so that
    # the visor has a radiused side return down to the cheek rail.
    t = t + .043*np.sin(t)*np.exp(-((y-1765)/58)**2)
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
        if name.startswith("Helmet_Stripe"):
            # Flare the badge toward the crown to maintain its width
            # on the smaller circumference near the top of the dome.
            aa=aa+np.sign(aa)*v[:,None]*(4+9*u)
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
    return 1898 - 98*(np.abs(a)/70)**2.55


def jaw(a):
    # Flat chin, a small step over the latch, then a gradual return.
    u=np.clip((np.abs(a)-26)/11,0,1)
    return 1662 + 46*np.clip((np.abs(a)-18)/55,0,1) + 17*u*u*(3-2*u)


def shell(mesh):
    t = np.arange(60)*6
    liner = [surface(t,y,-6) for y in [1620,1635,1650,1680,1720,1775,1820,1860,1890,1914,1928,1940]]
    rings(mesh, "Helmet_Liner", "graphite", liner, "head")
    # The pressure bubble continues nearly to the crown. The leading edge
    # of the painted shell sweeps down behind it, clear of the cheek lock.
    plate(mesh, "Helmet_Visor", "visor", -67, 67, jaw, brow, 4, 7, 56, 30, .75)
    for name,mat,offset,lo,hi in [
        ("BrowSeal","rubber",7,-4,5),("BrowBead","edge",9,2,6),
        ("BrowReturn","graphite",7,6,12)]:
        plate(mesh, "Helmet_"+name, mat, -67.5,67.5,lambda a:brow(a)+lo,
              lambda a:brow(a)+hi, offset, 11, 40, 2, .66)
    plate(mesh, "Helmet_JawSeal", "rubber", -69,69, lambda a:jaw(a)-8,
          lambda a:jaw(a)+4, 7,14,34,2)
    plate(mesh, "Helmet_ChinRail", "ivory", -39,39, lambda a:jaw(a)-25,
          lambda a:jaw(a)-4, 14,19,20,4)
    plate(mesh, "Helmet_LowerLip", "edge", -40,40, lambda a:jaw(a)-32,
          lambda a:jaw(a)-25, 11,18,20,2)
    plate(mesh, "Helmet_ChinBumper", "graphite", -15,15,1634,1663,16,8,10,4)
    plate(mesh, "Helmet_ChinCap", "ceramic", -9.5,9.5,1636,1661,18,7,7,4)
    plate(mesh, "Helmet_CrownSpine", "edge", -8,8, lambda a:brow(a)+7,1930,10,14,6,4)
    plate(mesh, "Helmet_CrownBridge", "graphite", -14,14,lambda a:brow(a)+4,1919,13,12,10,4)
    for i in range(2):
        plate(mesh,"Helmet_CrownSlat%d"%i,"steel",-11,11,1906+7*i,1909+7*i,15,6,8,1,.5)
    for i in range(3):
        plate(mesh,"Helmet_ChinPort%d"%i,"slot",-6,6,1641+6*i,1644+6*i,19,4,4,1,.55)
    plate(mesh, "Helmet_Forehead", "ceramic", -25,25, lambda a:brow(a)+10,1929,7,14,16,4)
    plate(mesh, "Helmet_BackPlate", "ceramic", 130, 230, 1660, 1926, 6, 15, 22, 18)
    plate(mesh, "Helmet_ServiceFrame", "edge", 153, 207, 1717, 1871, 9, 8, 13, 12)
    plate(mesh, "Helmet_ServiceCover", "ivory", 154, 206, 1719, 1869, 11, 8, 13, 12)
    for i,(a,y) in enumerate([(158,1731),(202,1731),(158,1851),(202,1851)]):
        screw(mesh, "Helmet_ServiceBolt%d"%i,a,y,11)
    plate(mesh, "Helmet_AftIntake", "slot", 160, 200, 1760, 1815, 13, 6, 6, 3)
    for i in range(5):
        plate(mesh, "Helmet_AftVane%d"%i, "edge", 162, 198, 1763+10*i, 1769+10*i, 16, 5, 6, 1)
    for side, tag in [(-1, "R"), (1, "L")]:
        cheek(mesh, side, tag)
    # One moulded cap, with a shallow return to the segmented plates.
    cap = [surface(t, y, d) for y,d in [(1924,-9), (1925,3), (1927,9),
            (1930,9), (1935,7), (1940,5), (1943,3), (1944,0)]]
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

    # A swept cut-out above the ear cartridge. The red inset terminates
    # on the actual brow seam and the rear louvers sit behind the arch.
    def arch(a):
        return 1799 + 58*np.cos(np.radians((np.abs(a)-101)*2.5))
    def canopy(a):
        return np.where(np.abs(a)<67,brow(a)+7,arch(a)-5)
    panel("TempleSeal","rubber",65,78,lambda a:jaw(a)-15,lambda a:arch(a)+3,6,14,5,10)
    panel("Cowl","ceramic",70,130,1661,lambda a:arch(a)+4,5,15,15,14)
    panel("Temple","ivory",25.45,73,canopy,1927,10,16,18,11)
    panel("CrownCheek","ivory",73.6,129.5,canopy,1926,9,17,15,10)
    panel("StripeSeat","edge",46,60,lambda a:brow(a)+5,lambda a:brow(a)+47,13,6,8,8,.7)
    panel("Stripe","red",47,59,lambda a:brow(a)+7,lambda a:brow(a)+45,14.5,4,8,8,.7)
    panel("Canopy","ivory",62,128,lambda a:arch(a)-14,lambda a:arch(a)+5,16,17,22,4,1.4)
    panel("CanopyLiner","slot",64,129,lambda a:arch(a)-21,lambda a:arch(a)-13,11,13,18,2)
    panel("Hinge","graphite",65,86,1710,1756,10,16,8,6)
    panel("UnderRail","edge",66,84,1726,1749,12,7,6,3)
    panel("TempleLatch","rubber",74,84,1794,1813,14,7,5,3)
    panel("TempleKey","steel",76,82,1798,1809,16,7,4,2)
    def shield(a):
        return 1750 + 52*np.sin(np.radians((np.abs(a)-65)*2.85))
    panel("EarReturn","slot",65,125,lambda a:shield(a)-6,lambda a:arch(a)-20,12,8,20,7)
    panel("EarShield","ivory",65,125,shield,lambda a:arch(a)-24,14,10,20,6)
    panel("Cheek","ivory",32,86,lambda a:jaw(a)-38,lambda a:jaw(a)+8,15,21,16,5,1.5)
    panel("CheekBead","steel",35,74,lambda a:jaw(a)+4,lambda a:jaw(a)+9,17,6,12,2,.66)
    panel("JawGuard","graphite",36,84,lambda a:jaw(a)-49,lambda a:jaw(a)-36,9,16,12,2)
    panel("Lock","edge",32,47,lambda a:jaw(a)-38,lambda a:jaw(a)-19,17,6,5,3)
    panel("LockReturn","ceramic",36,48,lambda a:jaw(a)-16,lambda a:jaw(a)+2,17,6,5,3)
    for i in range(4):
        panel("LatchFlute%d"%i,"slot",34+3*i,35.5+3*i,lambda a:jaw(a)-35,
            lambda a:jaw(a)-22,18.5,3,1,2,.41)
    panel("Vent","slot",99,109,1870,1916,11,9,4,6)
    for i in range(6):
        panel("VentVane%d"%i,"steel",99,109,1871+7*i,1874+7*i,13,6,4,1,.4)
    panel("HingeKeeper","edge",118,129,1841,1908,13,8,5,7)
    panel("HingeLatch","steel",120,127,1846,1862,17,9,4,3)
    panel("RearSocket","graphite",129,148,1707,1795,15,19,5,8)
    panel("RearClamp","steel",132,145,1720,1781,19,11,5,5)
    panel("RearInsulator","edge",135,143,1724,1776,21,7,4,5)
    for i, (a,y,depth) in enumerate([(32,1908,10),(64,1841,10),(68,1802,16),
              (53,1687,15),(68,1706,15),(88,1840,16),(114,1890,9),(136,1713,15)]):
        screw(mesh, "Helmet_Screw%d"%i+suffix,side*a,y,depth)
    ear(mesh, side, tag)


def ear(mesh, side, tag):
    root = np.array([side*146, 1734, -35])
    axis = np.array([side, -.02, -.105])
    def layer(name, material, profile, n=24):
        radial(mesh, "Helmet_Ear"+name+"_"+tag, material, root, axis, [(r*.88,z) for r,z in profile], max(36,n))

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
        p = root + axis*25 + 35*np.array([side*.105*np.sin(t),np.cos(t),.994*np.sin(t)])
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
    # Nest the cuff inside the lower collar, then overlap the liner above
    # the barrel. The extra travel lets the folds compress on the inner bend.
    profile = [(108,1538), (117,1551), (115,1556), (103,1560)]
    for i in range(9):
        y = 1562+12*i
        r = 103-2*i
        profile.extend([(r-2,y), (r,y+3), (r,y+6), (r-2,y+9)])
    profile.extend([(83,1672),(80,1686)])
    rows, weights = [], []
    for r,y in profile:
        rows.append(r*circle+[0,y,0])
        # Rotate around the neck pivot before transferring to the helmet.
        u = np.clip((y-1610)/76, -1, 1)
        weights.extend([{"chest":max(0,-u),"neck":1-abs(u),"head":max(0,u)}]*len(t))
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
    curve = np.array([[91,1649,99], [117,1656,68], [141,1663,25], [157,1667,-21],
                      [168,1674,-65], [164,1690,-97], [149,1716,-116], [127,1747,-119]])
    curve[:,0] *= side
    samples = PchipInterpolator(np.arange(len(curve)), curve)(np.linspace(0,7,55))
    sweep(mesh, "Helmet_JawLead_"+tag, "rubber", samples, np.linspace(8,11,len(samples))+.96*np.cos(np.arange(len(samples))*np.pi), "head")
    for i in [4,19,37,52]:
        radial(mesh, "Helmet_JawClip%d_"%i+tag, "edge", samples[i],
               samples[i+1]-samples[i], [(11,-3),(12,-2),(12,2),(11,3)], 12)
    radial(mesh, "Helmet_JawSocket_"+tag, "graphite", curve[-1], [side*.8,0,-.6],
           [(17,-15),(21,-6),(21,3),(18,8),(15,10)], 16)
    radial(mesh, "Helmet_JawSleeve_"+tag, "steel", curve[-1], curve[-2]-curve[-1],
           [(12,3),(13,4),(13,12),(11,14)], 16)
    radial(mesh, "Helmet_JawTerminal_"+tag, "graphite", curve[0], curve[1]-curve[0],
           [(12,-8),(14,-4),(14,7),(12,9)], 16)


def terminals(side):
    p = np.array([side*102, 1699, -126])
    q = np.array([side*136, 1555, -208])
    return p, q, unit(np.array([side*.43, -.46, -1.])), np.array([0.,1.,0.])


def hose_curve(p, q, start, end, rise=.35):
    """Bend through the rigid couplings, with a common arclength parameter."""
    a, b = p+24*start, q+20*end
    u = np.linspace(0,1,101)[:,None]
    length = np.linalg.norm(a-b)
    c = a+start*length*.4
    d = b+end*length*.4
    base = (1-u)**3*a+3*(1-u)**2*u*c+3*(1-u)*u**2*d+u**3*b
    outward = unit(np.array([np.sign(q[0]), .48*rise, -.5]))
    sag = 16*u**2*(1-u)**2*outward
    # The corrugations compress while the head tips back. Limiting the
    # bow to the span prevents the hose folding onto the inlet.
    lo, hi = 0., .19*length
    for _ in range(12):
        mid = (lo+hi)*.5
        curve = base + sag*mid
        if np.linalg.norm(np.diff(curve,axis=0),axis=1).sum() > 200:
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
    radii = np.tile([12,13.6,14,13.6,12],10)
    sweep(mesh, "Helmet_BreathingHose_"+tag, "rubber", curve, np.r_[radii,12], weights, 10)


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
