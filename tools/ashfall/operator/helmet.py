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


def radial(mesh, name, material, origin, axis, profile, n=24, owner="head", aspect=1, annular=False):
    """A turned cross section. Stations are radius and axial distance."""
    axis = unit(np.array(axis, float))
    guide = np.array([0, 1, 0]) if abs(axis[1]) < .98 else np.array([0, 0, 1])
    right = unit(np.cross(guide, axis))
    up = np.cross(axis, right)
    t = np.arange(n)*2*np.pi/n
    circle = np.cos(t[:, None])*right + aspect*np.sin(t[:, None])*up
    rows = [origin + axis*z + circle*r for r, z in profile]
    rings(mesh, name, material, rows, owner, closed=annular)


# Skull stations in millimetres. The side and upward views constrain
# different axes. The visor stands proud of the mouth and the rear
# counterweight overhangs the nape. Keep those radii independent.
section = PchipInterpolator(
    [1610, 1630, 1650, 1680, 1720, 1775, 1820, 1860, 1890, 1910, 1920, 1936, 1944],
    [[78, 138, 94], [84, 145, 105], [89, 150, 113], [96, 155, 127],
     [101, 166, 143], [103, 170, 149], [102, 167, 144], [97, 151, 134],
     [88, 131, 117], [77, 109, 98], [69, 97, 87], [45, 62, 59], [14, 18, 17]])

def surface(angle, y, offset=0):
    t, y = np.broadcast_arrays(np.radians(angle), y)
    t = t + .035*np.sin(t)*np.exp(-((y-1765)/58)**2)
    r, front, rear = np.moveaxis(section(y), -1, 0)
    c = np.cos(t)
    z = np.where(c >= 0, front, rear)+offset
    # A broad optical flat over the nose rolls away into the temples.
    return np.stack(((r+offset)*np.sin(t), y, z*c*(1+.073*(1-c*c))), axis=-1)


def normal(a, y):
    da = surface(a+.1, y)-surface(a-.1, y)
    dy = surface(a, y+.1)-surface(a, y-.1)
    return unit(np.cross(da, dy))


def plate(mesh, name, material, start, end, lower, upper, offset, thickness, nx, ny, bevel=1.1):
    """Cut a panel between two height curves and bevel its perimeter."""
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
    for depth, inset in [(offset, bevel), (offset-bevel, 0),
                         (offset-thickness+.45*bevel, 0), (offset-thickness, .45*bevel)]:
        # Displace only the outermost rows to cut a narrow chamfer.
        da = np.minimum(.15*abs(end-start), np.degrees(inset/section(h)[..., 0]))
        aa = angles.copy()
        aa[:, 0] += np.sign(end-start)*da[:, 0]
        aa[:, -1] -= np.sign(end-start)*da[:, -1]
        hh = h.copy()
        dh = np.minimum(inset, (high-low)*.16)
        hh[0] += dh
        hh[-1] -= dh
        if name.startswith("Helmet_Stripe"):
            # Flare the badge toward the crown to maintain its width
            # on the smaller circumference near the top of the dome.
            aa=aa+np.sign(aa)*v[:,None]*(14+2*u)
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
    return 1896 - 77*(np.abs(a)/74)**2.31


def jaw(a):
    # Broad flat center then a sloped cut towards the temple lock.
    return np.interp(np.abs(a), [0,18,29,54,72,86], [1686,1686,1689,1713,1732,1735])


def cut_height(z):
    return 1669 - 36*z


def shell(mesh):
    t = np.arange(60)*6
    # The cut line crosses under the jaw and rises towards the rear.
    # Return to an oval socket rather than continuing the dome under the head.
    bottom = cut_height(np.cos(np.radians(t)))
    liner = [surface(t,bottom+(1720-bottom)*u,-5) for u in [0,.08,.25,.5,.75]]
    liner += [surface(t,y,-5) for y in [1720,1775,1820,1860,1890,1914,1928,1940]]
    rim = [surface(t,bottom+h,d) for h,d in
           [(11,-11),(11,5),(9,7),(1,7),(0,6),(0,-6),(2,-11)]]
    rings(mesh, "Helmet_JawReturn","graphite",rim,"head",True)
    rings(mesh, "Helmet_Liner", "graphite", liner, "head")
    # The pressure bubble continues nearly to the crown. The leading edge
    # of the painted shell sweeps down behind it, clear of the cheek lock.
    plate(mesh, "Helmet_Visor", "visor", -72, 72, jaw, brow, 4, 7, 56, 30, .75)
    for name,mat,offset,lo,hi in [
        ("BrowSeal","rubber",9,-6,7),("BrowBead","edge",13,1,6),
        ("BrowReturn","graphite",11,6,14)]:
        plate(mesh, "Helmet_"+name, mat, -72.5,72.5,lambda a:brow(a)+lo,
              lambda a:brow(a)+hi, offset, 11, 56, 2, .66)
    plate(mesh, "Helmet_JawSeal", "rubber", -74,74, lambda a:jaw(a)-10,
          lambda a:jaw(a)+4, 8,14,34,2)
    plate(mesh, "Helmet_ChinRail", "ivory", -33,33, lambda a:jaw(a)-32,
          lambda a:jaw(a)+2, 14,19,22,4)
    plate(mesh, "Helmet_LowerLip", "edge", -35,35, lambda a:jaw(a)-41,
          lambda a:jaw(a)-32, 12,19,20,2)
    plate(mesh, "Helmet_ChinBumper", "graphite", -13,13,1650,1688,16,8,10,4)
    plate(mesh, "Helmet_ChinCap", "ceramic", -10,10,1652,1686,18,7,7,4)
    plate(mesh, "Helmet_CrownSpine", "edge", -8,8, lambda a:brow(a)+7,1930,10,14,6,4)
    plate(mesh, "Helmet_CrownBridge", "graphite", -14,14,lambda a:brow(a)+4,1919,13,12,10,4)
    for i in range(2):
        plate(mesh,"Helmet_CrownSlat%d"%i,"steel",-11,11,1906+7*i,1909+7*i,15,6,8,1,.5)
    for i in range(3):
        plate(mesh,"Helmet_ChinPort%d"%i,"slot",-6,6,1658+7*i,1661+7*i,19,4,4,1,.55)
    plate(mesh, "Helmet_Forehead", "ceramic", -25,25, lambda a:brow(a)+13,1929,7,14,16,4)
    plate(mesh, "Helmet_BackPlate", "ceramic", 130, 230, 1696, 1926, 6, 15, 22, 18)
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
    # The central steel runner crosses the crown seam and steps down
    # onto the rear service hatch. Loft across the pole in X instead
    # of pinching a longitude strip into a point.
    rows = []
    for z, y in [(119,1912),(100,1925),(78,1937),(49,1945),(19,1948),
                 (-16,1948),(-49,1945),(-76,1938),(-98,1927),(-121,1901)]:
        rows.append([[x, y+h-3, z] for x,h in
                     [(-18,-14),(18,-14),(18,1),(16,3),(-16,3),(-18,1)]])
    rings(mesh, "Helmet_CrownRunner", "steel", rows, "head")


def screw(mesh, name, a, y, depth=9):
    p, n = surface(a, y, depth), normal(a, y)
    radial(mesh, name+"_Seat", "slot", p, n, [(5.5, -2), (5.5, .3), (4.3, .7)], 12)
    radial(mesh, name+"_Bolt", "steel", p, n, [(3.5, .1), (3.6, .9), (2.9, 1.5)], 8)
    radial(mesh, name+"_Drive", "slot", p, n, [(1.6, .8), (1.6, 1.6)], 6)


def cheek(mesh, side, tag):
    suffix = "_"+tag

    def panel(name, finish, a, b, low, high, depth, thickness, nx, ny, bevel=1.1):
        plate(mesh, "Helmet_"+name+suffix, finish, side*a, side*b, low, high,
              depth, thickness, nx, ny, bevel)

    # A swept cut-out above the ear cartridge. The red inset terminates
    # on the actual brow seam and the rear louvers sit behind the arch.
    def arch(a):
        return 1820 + 47*np.cos(np.radians((np.abs(a)-103)*2.6))
    def canopy(a):
        return np.where(np.abs(a)<72,brow(a)+13,arch(a)-5)
    panel("TempleSeal","rubber",71,80,lambda a:jaw(a)-15,lambda a:arch(a)+3,6,14,5,10)
    panel("Cowl","ceramic",73,130,1678,lambda a:arch(a)+4,5,15,15,14)
    panel("Temple","ivory",25.45,73,canopy,1927,10,16,24,11)
    panel("CrownCheek","ivory",73.6,129.5,canopy,1926,9,17,15,10)
    panel("StripeSeat","edge",52,65,lambda a:brow(a)+6,lambda a:brow(a)+49,13,6,8,8,.7)
    panel("Stripe","red",53,64,lambda a:brow(a)+8,lambda a:brow(a)+47,14.5,4,8,8,.7)
    panel("Canopy","ivory",71,128,lambda a:arch(a)-13,lambda a:arch(a)+5,19,20,22,4,1.4)
    panel("CanopyLiner","slot",72,129,lambda a:arch(a)-25,lambda a:arch(a)-10,13,19,18,2)
    panel("Hinge","graphite",72,86,1730,1812,10,16,8,6)
    panel("UnderRail","edge",74,84,1746,1791,12,7,6,3)
    panel("TempleLatch","slot",84,98,1822,1845,13,9,5,3)
    panel("TempleKey","steel",87,95,1826,1838,15,6,4,2)
    screw(mesh, "Helmet_TemplePin"+suffix,side*91,1832,15)
    def shield(a):
        return 1779 + 46*np.sin(np.radians((np.abs(a)-65)*2.8))
    panel("EarReturn","slot",73,125,lambda a:shield(a)-6,lambda a:arch(a)-19,12,9,20,7)
    panel("EarShield","ivory",73,125,shield,lambda a:arch(a)-22,15,10,20,6)
    panel("Cheek","ivory",32,79,lambda a:jaw(a)-38,lambda a:jaw(a)+4,15,21,16,5,1.5)
    panel("JawLink","ceramic",79.5,90,lambda a:jaw(a)-38,lambda a:jaw(a)+5,13,17,5,4)
    panel("CheekBead","steel",35,74,lambda a:jaw(a)+1,lambda a:jaw(a)+5,17,6,12,2,.66)
    panel("JawGuard","graphite",32,85,lambda a:jaw(a)-49,lambda a:jaw(a)-36,10,17,12,2)
    panel("Lock","edge",34,47,lambda a:jaw(a)-39,lambda a:jaw(a)-19,17,6,5,3)
    panel("LockReturn","ceramic",34,47,lambda a:jaw(a)-18,lambda a:jaw(a)+3,17,6,5,3)
    for i in range(4):
        panel("LatchFlute%d"%i,"slot",35+3*i,36.5+3*i,lambda a:jaw(a)-35,
            lambda a:jaw(a)-22,18.5,3,1,2,.41)
    # A folded frame around the louver bed leaves the slats below its lip.
    panel("Vent","slot",109,120,1875,1912,11,9,4,6)
    for i, a in enumerate((108,119)):
        panel("VentStile%d"%i,"ceramic",a,a+2,1874,1913,15,7,1,6,.55)
    for i, y in enumerate((1874,1911)):
        panel("VentRail%d"%i,"ceramic",110,119,y,y+2,15,7,4,1,.55)
    for i in range(6):
        panel("VentVane%d"%i,"steel",110,119,1877+5.3*i,1879+5.3*i,14,6,4,1,.4)
    panel("HingeKeeper","edge",124,136,1841,1908,13,8,5,7)
    panel("HingeLatch","steel",126,134,1846,1862,17,9,4,3)
    panel("RearSocket","graphite",129,148,1710,1819,15,19,5,8)
    panel("RearClamp","steel",132,145,1726,1805,19,11,5,5)
    panel("RearInsulator","edge",135,143,1730,1800,21,7,4,5)
    panel("RearCatch","steel",133,146,1799,1813,22,9,5,2)
    panel("RearGuide","graphite",131,146,1718,1732,21,10,5,2)
    for i, (a,y,depth) in enumerate([(32,1908,10),(68,1845,10),(94,1857,19),
              (102,1890,9),(136,1717,15)]):
        screw(mesh, "Helmet_Screw%d"%i+suffix,side*a,y,depth)
    for i, a in enumerate((52,66)):
        screw(mesh,"Helmet_JawRivet%d"%i+suffix,side*a,jaw(a)-16,15)
    # Small recessed communications connector above the lower return.
    p = surface(side*69,1684,6)
    n = normal(side*69,1684)
    for name,mat,r,d in [("Base","rubber",13,4),("Bezel","steel",10,6),("Core","slot",7,7)]:
        radial(mesh,"Helmet_Jack"+name+suffix,mat,p,n,[(r-1,-6),(r,d-1),(r-1,d)],18)
    ear(mesh, side, tag)


def ear(mesh, side, tag):
    root = np.array([side*99, 1762, -35])
    axis = np.array([side, -.02, -.105])
    def layer(name, material, profile, n=24):
        radial(mesh, "Helmet_Ear"+name+"_"+tag, material, root, axis, [(r*.81,z*.90) for r,z in profile],
               max(36,n), annular=name=="Race")

    layer("Mount", "graphite", [(72,-22), (74,-13), (74,0), (71,6), (66,9)])
    layer("Seal", "rubber", [(69,0), (71,5), (71,10), (67,13), (64,14)])
    layer("Flange", "ivory", [(66,8), (67,12), (65,17), (61,20), (55,21)])
    layer("RedBand", "red", [(56,18), (56,22), (54,24), (48,24), (47,23)])
    layer("Diaphragm", "graphite", [(49,21), (49,24), (47,25), (32,25), (31,24)])
    layer("Race", "edge", [(42,24), (42,25), (41,26), (39,26), (38,25), (38,24)])
    layer("HubSeal", "slot", [(29,21), (31,26), (30,29), (26,30)])
    layer("Hub", "steel", [(25,26), (26,29), (24,31), (20,32)], 24)
    layer("Key", "graphite", [(19,30), (20,32), (18,34), (15,34)], 24)
    layer("Button", "ceramic", [(15,33), (16,35), (14,37), (10,38)], 24)
    axis = unit(axis)
    for i in range(8):
        t = np.pi*i/4
        p = root + axis*22.5 + 34.6*np.array([side*.105*np.sin(t),np.cos(t),.994*np.sin(t)])
        radial(mesh, "Helmet_EarStud%d_"%i+tag, "edge", p, axis, [(3,0),(3,2),(2,3)], 8)


def collar(mesh):
    # The locking land lives inside the angled cut under the jaw. Only a
    # narrow dark gasket is exposed between the hood and the shell.
    t = np.arange(56)*2*np.pi/56
    x, z = np.sin(t), np.cos(t)
    cut = cut_height(z)
    def land(h, inset):
        return np.stack([(89+inset)*x,cut+h,(110+inset)*z+9],axis=-1)
    lip = [land(h,d) for h,d in [(-5,-8),(-6,-2),(-4,1),(0,3),(9,2),(12,-6),(6,-12)]]
    rings(mesh, "Helmet_NapeSeal", "rubber", lip, "head", True)

    # A bias-cut pressure hood flares into the vest. The forward pleats
    # drop towards the sternum. Shifting each crest along the bias lets
    # the nested folds open on one side as the operator looks up.
    rows, weights = [], []
    def fold(y, depth):
        u = np.clip((y-1530)/160,0,1)
        base = (1-u)**2
        rx = 79 + 37*base + 4*u**3
        rz = 85 + 39*base + 8*u**3
        bias = np.sin(2*t+.85*u) + .38*np.sin(5*t-3*u)
        lateral = (np.sin(t+.48)+.34*np.cos(3*t-4*u))*np.sin(u*np.pi)
        radius = depth*(.89+.17*bias+.16*np.sin(4*t+19*u))+1.6*bias
        drift = -24*z*(1-u)+3*bias+7*lateral+2.4*np.sin(2*t-15*u)
        rows.append(np.stack([(rx+radius)*x, y+drift,
                              (rz+radius)*z+9+8*base],axis=-1))
        # A single weight row at each crest keeps its furrow continuous.
        k = np.clip((y-1610)/91,-1,1)
        weights.extend([{"chest":max(0,-k),"neck":1-abs(k),"head":max(0,k)}]*len(t))

    fold(1515,-12)
    fold(1521,-1)
    # Uneven pitch and progressively tighter folds beneath the chin.
    for y, pitch, height in [(1525,22,7.3),(1547,13,4),(1560,20,6.9),
                             (1580,12,3.1),(1592,15,5.8),(1607,11,3.7),
                             (1618,18,5.4),(1636,14,3.7),(1650,17,4.2)]:
        for f, d in [(0,-.20),(.23,.45),(.52,1),(.71,.86),(.87,.05)]:
            fold(y+pitch*f,height*d*.74)
    fold(1667,0)
    fold(1682,-4)
    fold(1710,-9)
    rings(mesh, "Helmet_Bellows", "hood", rows, weights)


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
    curve = np.array([[59,1650,125], [83,1656,95], [105,1668,40], [116,1682,-17],
                      [118,1699,-65], [116,1718,-91], [110,1740,-100], [103,1755,-99]])
    curve[:,0] *= side
    samples = PchipInterpolator(np.arange(len(curve)), curve)(np.linspace(0,7,161))
    sweep(mesh, "Helmet_JawLead_"+tag, "rubber", samples, np.linspace(5,9,len(samples))+.5*np.cos(np.arange(len(samples))*np.pi), "head")
    for i in [57,110,148]:
        radial(mesh, "Helmet_JawClip%d_"%i+tag, "edge", samples[i],
               samples[i+1]-samples[i], [(9,-3),(10,-2),(10,2),(9,3)], 12)
    radial(mesh, "Helmet_JawSocket_"+tag, "graphite", curve[-1], [side*.8,0,-.6],
           [(16,-15),(17,-6),(17,3),(14,8),(11,10)], 16)
    radial(mesh, "Helmet_JawSleeve_"+tag, "steel", curve[-1], curve[-2]-curve[-1],
           [(10,3),(11,4),(11,12),(9,14)], 16)
    radial(mesh, "Helmet_JawTerminal_"+tag, "graphite", curve[0], curve[1]-curve[0],
           [(10,-10),(11,-4),(11,7),(9,9)], 16)


def terminals(side):
    p = np.array([side*74, 1720, -125])
    q = np.array([side*126, 1600, -177])
    return p, q, unit(np.array([side*.34, -.19, -1.])), np.array([0.,.8660254,.5])


def hose_curve(p, q, start, end, rise=.35):
    """Bend through the rigid couplings, with a common arclength parameter."""
    a, b = p+24*start, q+20*end
    u = np.linspace(0,1,101)[:,None]
    length = np.linalg.norm(a-b)
    c = a+start*length*.47
    d = b+end*length*.41
    base = (1-u)**3*a+3*(1-u)**2*u*c+3*(1-u)*u**2*d+u**3*b
    outward = unit(np.array([np.sign(q[0]), .48*rise, -.5]))
    sag = 16*u**2*(1-u)**2*outward
    # The corrugations compress while the head tips back. Limiting the
    # bow to the span prevents the hose folding onto the inlet.
    lo, hi = 0., .09*length
    for _ in range(12):
        mid = (lo+hi)*.5
        curve = base + sag*mid
        if np.linalg.norm(np.diff(curve,axis=0),axis=1).sum() > 200:
            hi = mid
        else:
            lo = mid
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(curve,axis=0),axis=1))]
    return PchipInterpolator(s, curve)(np.linspace(0,s[-1],201))


def hose(mesh, joint, side, tag):
    p, q, start, end = terminals(side)
    for name, origin, axis, owner in [("Outlet",p,start,"head"),("Inlet",q,end,"chest")]:
        radial(mesh, "Helmet_"+name+"_"+tag, "graphite", origin, axis,
               [(17,-10),(19,-5),(19,3),(16,6),(15,18),(14,23),(13,27)], 16, owner)
        radial(mesh, "Helmet_"+name+"Nut_"+tag, "edge", origin, axis,
               [(15,7),(17,8),(17,14),(15,16)], 12, owner)
    curve = hose_curve(p,q,start,end)
    owners = ["head"]
    for i in range(1,10):
        name = "Helmet_Hose%d_"%i+tag
        joint(name, "chest", curve[i*20])
        owners.append(name)
    owners.append("chest")
    weights = []
    for i in range(201):
        k = min(9, i//20)
        u = (i-k*20)/20
        weights.extend([{owners[k]:1-u, owners[k+1]:u}]*10)
    radii = np.tile([11.9,12.4,12.8,12.4],50)
    sweep(mesh, "Helmet_BreathingHose_"+tag, "rubber", curve, np.r_[radii,11.9], weights, 10)


def drive(world, tracks):
    """Update the hose helpers in chest space after posing the head."""
    relative = np.linalg.inv(world["chest"])@world["head"]
    p, q, start, end = terminals(1)
    rest = hose_curve(p,q,start,end)
    rotation = relative[:3,:3]
    moved = rotation@(p-[0,1775,0])+relative[:3,3]+[0,1470,0]
    # Lift the slack away from the shoulder when the outlet drops.
    rise = .35+.45*np.clip((p[1]-moved[1])/45, 0, 1)
    posed = hose_curve(moved,q,rotation@start,end,rise)
    bases = frames(posed)@frames(rest).transpose(0,2,1)
    for i in range(1,10):
        name = "Helmet_Hose%d_L"%i
        tracks[name] = (posed[i*20]-[0,1470,0], Rotation.from_matrix(bases[i*20]).as_quat())


def build(mesh, joint):
    shell(mesh)
    collar(mesh)
    # The short intercom lead terminates at the ear. Only one breathing hose.
    secondary(mesh, 1, "L")
    hose(mesh, joint, 1, "L")
