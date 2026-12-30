"""Near glove in rest-space millimetres. The palm, webs and thumb share one skin."""
import numpy as np

WRIST = np.array([0., -627., 0.])
X, DOWN, Z = np.array([[1., 0., 0.], [0., -1., 0.], [0., 0., 1.]])
# name, transverse position, knuckle station, thickness offset, radius, lengths, curls
DIGITS = (
    ('index', -40., 88., 1., 12.7, (43, 25, 24), (48, 54, 35)),
    ('middle', -13., 91., 3., 13.1, (46, 28, 26), (50, 55, 36)),
    ('ring', 14., 89., 2., 12.6, (44, 26, 24), (49, 54, 34)),
    ('little', 39., 83., -1., 11.2, (37, 22, 22), (45, 47, 30)),
)
JAMB = (0., -694., -54.)
JAMB_RADIUS = 21.7


def _perimeter(n):
    """Clockwise when viewed along the length of a finger."""
    return ([(i, 0) for i in range(n)] + [(n, i) for i in range(n)]
            + [(i, n) for i in range(n, 0, -1)] + [(0, i) for i in range(n, 0, -1)])


def _disk(u, v):
    return np.array([u * np.sqrt(1 - v*v/2), v * np.sqrt(1 - u*u/2)])


class Surface:
    def __init__(self):
        self.vertices, self.weights, self.faces = [], [], []

    def add(self, point, weight):
        self.vertices.append(point)
        self.weights.append(weight)
        return len(self.vertices) - 1

    def join(self, a, b):
        for k in range(len(a)):
            self.faces.append((a[k-1], b[k-1], b[k], a[k]))

    def cap(self, ring, center, start=False):
        n = len(ring) // 4
        grid = dict(zip(_perimeter(n), ring))
        for i in range(1, n):
            for j in range(1, n):
                grid[i, j] = self.add(center(i/n*2-1, 1-j/n*2), self.weights[ring[0]])
        for i in range(n):
            for j in range(n):
                q = (grid[i,j], grid[i+1,j], grid[i+1,j+1], grid[i,j+1])
                self.faces.append(q if start else q[::-1])

    def send(self, mesh, name, material, bone=None):
        mesh('Glove_' + name, material, np.array(self.vertices), self.faces,
             bone if bone else self.weights)


def _blend(t, stations, bones, spans):
    weights = {'hand': 1.}
    for pivot, bone, span in zip(stations, bones, spans):
        factor = np.clip(.5 + (t-pivot) / (2*span), 0., 1.)
        if factor > 0:
            weights = {key: val*(1-factor) for key, val in weights.items() if factor < 1}
            weights[bone] = float(factor)
    return weights


def _palm(skin):
    # Palm section at the wrist and the metacarpal arch, in descending order.
    profile = [(-18, 45, 37), (-12, 47, 39), (-5, 46, 38), (1, 45, 36),
               (6, 47, 36), (12, 48, 34), (20, 49, 33), (32, 51, 32),
               (44, 53, 31), (53, 55, 30), (62, 55, 29), (69, 55, 28),
               (75, 54, 26), (82, 54, 23), (88, 54, 20), (94, 53, 17),
               (99, 53, 15)]
    points = ([(i,0) for i in range(16)] + [(16,i) for i in range(4)]
              + [(i,4) for i in range(16,0,-1)] + [(0,i) for i in range(4,0,-1)])
    rows = []
    for t, width, depth in profile:
        row = {}
        for i,j in points:
            if 6 < len(rows) < 10 and i == 0 and 0 < j < 4:
                continue
            u, v = i/8-1, 1-j/2
            a,b = _disk(u,v)
            flat = np.clip((t-65)/34, 0, 1)
            x = width * (a*(1-flat) + u*flat)
            z = depth * (b*(1-flat) + v*flat) + (3.5-5*u*u)*flat
            y = t + flat*(-6-6*u*u - 2*max(u,0))
            row[i,j] = skin.add(WRIST + X*x + DOWN*y + Z*z, {'hand': 1.})
        rows.append(row)
    for r, (a,b) in enumerate(zip(rows,rows[1:])):
        for k,p in enumerate(points):
            if 6 <= r < 10 and p[0] == points[k-1][0] == 0:
                continue
            prev = points[k-1]
            skin.faces.append((a[prev], b[prev], b[p], a[p]))
    saddle = ([rows[6][0,j] for j in range(4,0,-1)]
              + [rows[r][0,0] for r in range(6,10)]
              + [rows[10][0,j] for j in range(4)]
              + [rows[r][0,4] for r in range(10,6,-1)])
    web = rows[-1]
    for i in (4,8,12):
        for j in range(1,4):
            a, b = skin.vertices[web[i,0]], skin.vertices[web[i,4]]
            web[i,j] = skin.add(a + (b-a)*j/4, {'hand': 1.})
    return web, saddle


def _digit(skin, ring, origin, across, along, dorsal, radius, lengths, bones, thumb=False):
    a, b, c = lengths
    end = a+b+c
    pivots = (0, a, a+b)
    spans = (23, 14, 10)
    # Paired compression rows leave a deeper fold on the palm side.
    profile = [(17, 1.0), (20, .99), (a-14, .98),
               (a-10, .97), (a-6, 1.), (a-3, .96), (a, .93),
               (a+3, .96), (a+6, .98), (a+10, .94), (a+14, .93),
               (a+b-8, .9), (a+b-4, .91), (a+b, .88), (a+b+4, .89),
               (end-12, .88), (end-8, .84), (end-4, .67), (end-1, .41)]
    if thumb:
        profile = [(14, 1.17), (24, 1.06)] + profile[2:]
    if thumb:
        root = [ring]
        flare = []
        for p in ring:
            v = skin.vertices[p]
            flare.append(skin.add(v-X*7 + DOWN*(v[1]+662)*.19, {'hand': 1.}))
        skin.join(ring, flare)
        ring = flare
        root.append(ring)
    for t, scale in sorted(dict(profile).items()):
        new = []
        for i,j in _perimeter(4):
            u,v = _disk(i/2-1, 1-j/2)
            depth = scale * radius * v * 1.09
            width = scale * radius * u
            point = origin + along*t + across*width + dorsal*depth
            if thumb:
                point -= X * max(0, 34-t)*.18
            weights = _blend(t, pivots, bones, spans)
            if thumb and t < 24:
                point -= DOWN*5
                fraction = .3 + .15*i/4
                weights = {'hand': 1-fraction, bones[0]: fraction}
            new.append(skin.add(point, weights))
        skin.join(ring, new)
        ring = new
        if thumb and t < 32:
            root.append(ring)
    if thumb:
        # Round the thenar transition with a restrained fairing pass.
        for _ in range(3):
            contour = np.array(skin.vertices)[root]
            relaxed = (np.roll(contour,1,axis=1)+np.roll(contour,-1,axis=1)
                       +np.roll(contour,1,axis=0)+np.roll(contour,-1,axis=0))*.25
            for i in range(1,4):
                for j,p in enumerate(root[i]):
                    skin.vertices[p] += (relaxed[i,j]-contour[i,j])*.6
    def apex(u,v):
        x,z = _disk(u,v)
        return origin + along*(end - (x*x+z*z)) + radius*.41*(across*x+dorsal*z*1.09)
    skin.cap(ring, apex)


def _tile(mesh, name, material, bone, point, half_w, half_h, bottom, top, bevel=1.):
    """Closed, chamfered panel. point maps local width, length and relief."""
    part = Surface()
    ring = None
    def face(w, h, z, u, v):
        # Rounded corners without pinching the central quads.
        x = w*u*(1-.18*v*v)
        y = h*v*(1-.18*u*u)
        return point(x,y,z)
    n = 2 if half_w < 3 or half_h < 3 else 4
    for inset, z in [(bevel, bottom), (0, bottom+bevel), (0, top-bevel), (bevel, top)][::-1]:
        w,h = half_w-inset, half_h-inset
        new = [part.add(face(w,h,z,2*i/n-1,1-2*j/n),bone) for i,j in _perimeter(n)]
        if ring is None:
            part.cap(new, lambda u,v: face(w,h,z,u,v), True)
        else:
            part.join(ring,new)
        ring = new
    part.cap(ring, lambda u,v: face(w,h,z,u,v))
    part.send(mesh,name,material,bone)

def _bolt(mesh, name, point):
    for material, radius, z1, z2 in [('slot', 2.4, -.8, .24), ('steel', 1.75, .2, .94)]:
        part = Surface()
        rings = []
        for z in (z1, z2):
            rings.append([part.add(point(radius*np.cos(a),radius*np.sin(a),z), 'hand')
                          for a in np.arange(12)*np.pi/6])
        part.join(*rings)
        # These rings are circular and counterclockwise, unlike the
        # rectangular perimeter used by Surface.cap.
        for ring, z in [(rings[0], z1), (rings[1][::-1], z2)]:
            center = part.add(point(0, 0, z), 'hand')
            for k in range(len(ring)):
                part.faces.append((ring[k-1], ring[k], center))
        part.send(mesh,name+material,material,'hand')
    _tile(mesh,name+'Drive','slot','hand',point,1.23,.33,.90,1.04,.06)


def _shell(mesh):
    # Top plate follows the metacarpal arch. Narrow ribs break the lateral returns.
    def arch(x,t,z):
        height = 36 - .115*(t-14) - .0049*x*x
        return WRIST + X*x + DOWN*t + Z*(height+z)
    def panel(name, material, x, t, w, h, bottom, top, bevel=1.):
        _tile(mesh,name,material,'hand',lambda u,v,z: arch(x+u,t+v,z),
              w,h,bottom,top,bevel)
    panel('Backer','graphite',0,44,51,34,-6,1,2)
    panel('Rim','edge',0,44,50,33,0,3.4)
    panel('Backplate','ceramic',0,44,33,30,2.5,5.5)
    for sign, side in [(-1,'Radial'),(1,'Ulnar')]:
        panel(side+'Seam','slot',sign*33,44,1.7,27,3,4.2,.35)
        panel(side+'Wing','ivory',sign*40,44,6,28,2.6,5.4)
        panel(side+'Lip','ceramic',sign*47,44,2.4,22,2.5,5.2,.7)
        for end, t in [('Root',20),('End',68)]:
            _bolt(mesh,side+end,lambda u,v,z:arch(sign*26+u,t+v,z+5.5))
        for k in range(2):
            panel(side+'Relief'+str(k),'edge',sign*(24-k*4),44,1.1,22,5.1,5.86,.24)
    for end, t in [('Root',13),('End',75)]:
        panel(end+'Brow','ivory',0,t,42,2.3,2.7,6,.7)
    for k in range(3):
        panel('Vent'+str(k),'slot',-15+k*4,21,1.2,3.4,5.4,5.8,.18)
    panel('Latch','steel',14,21,6,3.5,5,6.6,.6)
    panel('Catch','slot',14,21,3.4,1.5,6.4,6.8,.16)
    # The heel and central palm form the two bearing areas on the palm side.
    def palm(x,t,z):
        return WRIST - X*x + DOWN*t - Z*(37.6 - .111*t - .003*x*x + z)
    for name, t, w, h in [('Heel',24,36,16),('Palm',62,41,17)]:
        point = lambda u,v,z: palm(u,t+v,z)
        _tile(mesh,name+'Pad','leather','hand',point,w,h,-5,1,2)
        for k in range(4):
            _tile(mesh,name+'Tread'+str(k),'rubber','hand',
                  lambda u,v,z: point(u,v+6*k-9,z),w-6,2,.6,1.9,.45)


def _digit_armor(mesh, name, origin, across, along, dorsal, radius, lengths, bones):
    a,b,c = lengths
    def cover(t, side=1):
        return lambda x,y,z: (origin + along*(t+y) + across*x*side
                              + dorsal*side*(z - x*x/(2*radius)))
    w = radius*.83
    for label,t,h,depth,bone in [('Knuckle',a*.47,a*.28,1.06,bones[0]),
                                  ('Guard',a+b*.5,b*.32,.99,bones[1])]:
        point = cover(t)
        z = radius*depth
        _tile(mesh,name+label+'Bed','graphite',bone,point,w+1,h+1,z-3,z+1.5)
        _tile(mesh,name+label,'edge' if label == 'Knuckle' else 'ivory',
              bone,point,w,h,z+.8,z+3.3,.86)
        for side in [-1,1]:
            _tile(mesh,name+label+'Seam'+str(side),'slot',bone,
                  lambda x,y,z: point(x+side*w*.7,y,z),.78,h*.71,z+3,z+3.5,.22)
        if label == 'Knuckle':
            _tile(mesh,name+'Ridge','steel',bone,point,w*.5,h*.68,z+3,z+4.1,.4)
    point = cover(a+b+c*.46,-1)
    z = radius*.94
    _tile(mesh,name+'Pad','rubber',bones[2],point,w,c*.35,z-3,z+1.25,1.3)
    for k in range(3):
        _tile(mesh,name+'Grip'+str(k),'leather',bones[2],
              lambda x,y,z: point(x,y+4*k-4,z),w*.72,1.23,z+.8,z+1.7,.31)
    # Black transverse guards above the fingertip.
    _tile(mesh,name+'Nail','leather',bones[2],cover(a+b+c*.4),w,c*.29,z-3,z+1.5,1.1)


def build(mesh, joint):
    skin = Surface()
    web,saddle = _palm(skin)
    for idx,(name,x,t,z,r,lengths,curls) in enumerate(DIGITS):
        origin = WRIST + X*x + DOWN*t + Z*z
        bones = [name+str(i) for i in (1,2,3)]
        parent, offset = 'hand', 0
        for bone,length,angle in zip(bones,lengths,curls):
            joint(bone,parent,origin+DOWN*offset,X,angle)
            offset += length
            parent = bone
        ring = [web[4*idx+i,j] for i,j in _perimeter(4)]
        _digit(skin,ring,origin,X,DOWN,Z,r,lengths,bones)
        _digit_armor(mesh,name.title(),origin,X,DOWN,Z,r,lengths,bones)
    origin = WRIST - X*68 + DOWN*35 - Z*8
    along = np.array([-.57,-.75,-.34])
    along /= np.linalg.norm(along)
    dorsal = np.cross(along,Z)
    dorsal /= np.linalg.norm(dorsal)
    across = np.cross(dorsal,along)
    lengths = (39,28,25)
    bones = ['thumb1','thumb2','thumb3']
    joint('thumb1','hand',origin,[.925,-.115,.361],56)
    joint('thumb2','thumb1',origin+along*39,[.229,-.177,.957],65)
    joint('thumb3','thumb2',origin+along*67,[.939,-.109,-.326],13)
    _digit(skin,saddle,origin,across,along,dorsal,15,lengths,bones,True)
    _digit_armor(mesh,'Thumb',origin,across,along,dorsal,15,lengths,bones)
    skin.send(mesh,'Liner','fabric')
    _shell(mesh)
