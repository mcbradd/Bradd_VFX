"""Rebuild the indexed Rosso body and wheel assemblies. Dimensions in mm from the outer lip."""
import gzip, hashlib, math, re, subprocess
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
raw = subprocess.check_output(['git','show','aa6e74b:studies/rosso.mesh'], cwd=root)
nv, ni = np.frombuffer(raw,'<u4',2)
faces = np.frombuffer(raw,'<u4',ni,8).reshape(-1,3)
verts = np.frombuffer(raw,'<i2',offset=8+4*int(ni)).reshape(-1,7)
verts = verts.copy()
tag = verts[:,6]
keep = (tag < 14*256) | (tag%256 == 10)
# Original LOD0 carries the shut lines as raised black tubes. Remove the
# complete sweeps, including their caps. The paint shader cuts the grooves.
x,y,z = verts[:,:3].astype(float).T/10
ax = abs(x)
for start,end,material in [(11355,14281,2), (45511,46161,258), (46765,47203,258),
                           # Original center fin, middle stay and red bead.
                           (86656,86896,775), (97473,97943,775), (98381,98458,769)]:
    assert np.all(tag[start:end]==material)
    keep[start:end] = False

# Pull only the inboard crown of the front wheel liner below the skin.
# Leave the outer arch and the tire's swept volume unchanged.
liner = (tag==1026) & (z>880) & (ax<700)
verts[liner,1] -= np.rint(10*32*np.clip((y[liner]-700)/150,0,1)).astype(int)
# Replace both the original tube and its lens. Drop the top of the
# outboard splitter stay below the new channel without flattening its bevel.
keep[(tag==4)|(tag==5)] = False
stay = (tag==1031)&(z>1850)&(ax>900)&(y>200)
verts[stay,1] -= np.rint(420*np.clip((y[stay]-200)/175,0,1)).astype(int)
# Fair the nose into the original gently rising LED arc. Anchor the
# lower bonnet boundary, then blend back into the crown and outer cheek.
def smooth(t):
    u = np.clip(t,0,1)
    return u*u*(3-2*u)

def brow(a):
    u = (a-467)/553
    return 369+85*u+26*u*(1-u)

def nose(a):
    d = a-467
    return 2378-.34*d-.000225*d*d-.005*np.maximum(a-1018,0)**2

# Original lower edge of the main skin, from the centerline to the cheek.
edge = verts[49823:49841,:3].astype(float)/10
assert edge[-1,0]==1062.1
old = np.interp(ax,edge[:,0],edge[:,1])
height = y-old
weight = smooth((ax-335)/145)*smooth((z-1890)/155)*smooth((y-265)/75)
weight *= 1-smooth(np.maximum(height,0)/190)
skin = (tag==513)&(weight>0)
trim = (tag==2)&(z>2050)&(y>300)&(ax>390)
# Flatten the reverse curvature at the leading edge. Keep the outboard
# cheek behind its rounded lip and the lower splitter in its original seat.
rise = (brow(ax)-old)*weight
depth = (nose(ax)-.12*height-.0011*height**2-z)*weight
bonnet = np.arange(len(tag))<68000
front = skin & bonnet & (height>-5)
# Blend the two shells through a common displacement across their seam.
rim = smooth((ax-1020)/42)
sweep = smooth((y-250)/215)*(1-smooth((y-470)/75))*smooth((z-1930)/115)
offset = (nose(1062)-2060)*sweep
depth = depth*(1-rim)+rim*offset
side = skin & ~bonnet & (ax>1030)
depth[side] = offset[side]
front |= side
verts[front,1] += np.rint(10*rise[front]).astype(int)
verts[front,2] += np.rint(10*depth[front]).astype(int)
# Tangents of the new surface in the transverse and vertical directions.
slope = .12+.0022*height
lateral = .34+.00045*(ax-467)-slope*(111-52*(ax-467)/553)/553
normal = np.column_stack([np.sign(x)*lateral,slope,np.ones(len(x))])
normal /= np.linalg.norm(normal,axis=1)[:,None]
# Ease the normals around the corner into the sidewall, removing the
# reversed normals on the two previously overlapping return surfaces.
corner = smooth((ax-974)/110)
wall = np.column_stack([np.sign(x),.08*np.ones(len(x)),.16*np.ones(len(x))])
normal += corner[:,None]*(wall-normal)
mix = np.maximum(weight,rim*smooth((z-1960)/100)*(1-smooth((y-520)/80))*smooth((y-270)/130))
blend = normal*mix[:,None]+verts[:,3:6]/32767*(1-mix[:,None])
verts[front,3:6] = np.rint(32767*blend[front]/np.linalg.norm(blend[front],axis=1)[:,None])
# Smooth the reflection across both patch boundaries in physical space.
# Use a shared local tangent field, including the unmodified crown as a
# boundary condition. Work on one half at a time to preserve symmetry.
for sign in (-1,1):
    pool = np.where((tag==513)&(sign*x>180)&(z>1730)&(y>200))[0]
    pos = verts[pool,:3].astype(float)/10
    normals = verts[pool,3:6].astype(float)/32767
    for i in np.where(front & (sign*x>0))[0]:
        delta = (pos-verts[i,:3]/10)/[52,37,43]
        d2 = np.sum(delta*delta,axis=1)
        nearby = d2<9
        mean = np.exp(-.5*d2[nearby])@normals[nearby]
        strength = smooth((ax[i]-310)/180)*smooth((z[i]-1910)/125)*smooth((y[i]-290)/100)
        strength *= 1-smooth((height[i]-80)/110)
        n = strength*mean/np.linalg.norm(mean)+(1-strength)*verts[i,3:6]/32767
        verts[i,3:6] = np.rint(n/np.linalg.norm(n)*32767)
# Move all three vertices of each intake return section together.
for a in np.unique(ax[trim]):
    section = trim & (ax==a)
    w = smooth((a-335)/145)
    verts[section,1] += round(10*w*(brow(a)-y[section].max()))
    verts[section,2] += round(10*w*(nose(a)-z[section].max()))
used, indices = np.unique(faces[keep[faces].all(axis=1)],return_inverse=True)
vertices = verts[used].tolist()
indices = indices.flatten().tolist()
cache = {}

def center_fin():
    # One shell from the canopy through the center stay. The exposed
    # ridge stays straight and the foot clears the vents at +/-57 mm.
    # Each pair is distance aft and engine cover height in mm.
    aft,deck = np.array([
        (600,1117),(640,1107),(680,1097),(725,1086),(780,1071),(840,1055),
        (925,1031),(1025,1001),(1125,968),(1225,933),(1325,898),(1425,869),
        (1525,843),(1575,829),(1625,811),(1660,797),(1690,782),(1704,776),
        (1730,773),(1770,768),(1810,764),(1850,760),(1880,757),(1903,754),
        (1947,750),(1968,749),(2018,748),(2056,748),(2094,747),(2120,747),
        (2137,746),(2141,746),(2143.4,746)
    ],dtype=float).T
    top = 1042+.051*(1903-aft)
    seat = aft>=1903
    # Round toward the wing to avoid a gap after packing in 0.1 mm units.
    underside = np.interp(aft[seat],[1903,1947,2018,2094,2154],[1042,1041,1051,1068,1085])
    top[seat] = np.ceil(10*underside)/10
    depth = np.maximum(16,top-deck+5)
    flare = 43*smooth((top-deck)/90)
    side = [(5.5,0),(8,.4),(10,2),(11,6)]
    for u in (.12,.3,.5,.65,.78,.88,.95,1):
        side.append((11+flare*(.32*u+.68*u**5),6+u*(depth-6)))
    side.append((10+flare,depth+1))  # roll the buried edge into the floor
    right = np.stack([np.column_stack(np.broadcast_arrays(x,top-drop,-aft))
                      for x,drop in side],axis=1)

    # Sweep the last sections into the old stay's trailing contour. Keep
    # its 34 mm web and rounded rear edge, blending into the wide foot.
    tail = aft>1968
    width,height = right[tail,:,:2].transpose(2,0,1)
    edge = np.interp(height,
        [739.2,752,767.9,786.7,809.9,839,879.4,928.6,976.5,1013,1046.3,1053.1],
        [2000.1,2009,2019.6,2029.8,2040.9,2054,2071.4,2091.7,2111.2,2126,2140.9,2143.4])
    t = (aft[tail,None]-1968)/(edge[:,:1]-1968)
    station = 1968+t*(edge-1968)
    web = 17+37*((top[tail,None]-height)/depth[tail,None])**6
    web[:,:3] -= [5.1,2.8,1]
    web[:,-1] = web[:,-2]-1
    rounded = np.clip((edge-station)/5.1,0,1)
    right[tail,:,0] = width+smooth(t)*(web-width)-5.1*(1-np.sqrt(rounded*(2-rounded)))
    right[tail,:,2] = -station

    along,across = np.gradient(right,axis=(0,1))
    across[:,0] = [1,0,0]
    across[:,-1] = [-1,0,0]
    normals = np.cross(across,along)
    normals[0] = [0,0,1]
    normals[-1] = np.cross(np.gradient(right[-1],axis=0),[-1,0,0])
    normals /= np.linalg.norm(normals,axis=2,keepdims=True)
    def mirror(a):
        return np.concatenate([a,a[:,::-1]*[-1,1,1]],axis=1)

    # Share the ring indices through both caps. The shader paints the
    # narrow strip on part 5 without a second set of boundary vertices.
    rings = []
    for section,normal in zip(mirror(right),mirror(normals)):
        ring = []
        for point,n in zip(section,normal):
            ring.append(len(vertices))
            vertices.append((*np.rint(point*10).astype(int),*np.rint(n*32767).astype(int),5*256+7))
        rings.append(ring)
    for front,back in zip(rings,rings[1:]):
        for j in range(len(front)):
            a,b,c,d = front[j-1],front[j],back[j-1],back[j]
            indices.extend([a,b,c,b,d,c])
    for i in (0,-1):
        ring = rings[i]
        for j in range(1,len(side)):
            a,b,c,d = ring[j-1],ring[j],ring[-j],ring[-j-1]
            indices.extend([a,c,b,b,c,d] if i==0 else [a,b,c,b,d,c])

center_fin()

def body_face(points, finish):
    a,b,c,d = np.asarray(points)
    normal = np.cross(c-a,d-b)
    normal = np.rint(normal/np.linalg.norm(normal)*32767).astype(int)
    first = len(vertices)
    for p in points:
        vertices.append((*np.rint(p*10).astype(int), *normal, finish))
    indices.extend(first+j for j in (0,1,2,0,2,3))

def extrusion(rings, finish):
    for a,b in zip(rings,rings[1:]):
        for j in range(len(a)):
            body_face([a[j-1],a[j],b[j],b[j-1]],finish)
    for ring in (rings[0],rings[-1]):
        for j in range(1,len(ring)-2,2):
            body_face([ring[0],ring[j],ring[j+1],ring[j+2]],finish)

# The light and its chamfered graphite channel share each edge.
rail = np.r_[450,467,475,np.linspace(492,995,30),1012,1020,1037]
for side in (-1,1):
    rings = []
    for a in rail:
        b,c = brow(a),nose(a)
        bevel = 2 if a<=467 or a>=1020 else 0
        profile = [(7,2),(9,1),(11+bevel,4),(29-bevel,4),
                   (31,1),(35,5),(35,36),(15,35)]
        rings.append([np.array([side*a,b-h,c-d]) for h,d in profile])
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        for j in range(len(a)):
            lit = j==3 and 0<i<len(rings)-2
            body_face([a[j-1],a[j],b[j],b[j-1]],5 if lit else 3)
    for ring in (rings[0],rings[-1]):
        for j in (1,3,5):
            body_face([ring[0],ring[j],ring[j+1],ring[j+2]],3)
    # Rolled carbon edges on the side duct catch the low service lights.
    for h in (78,134):
        profile = [(900,-4),(934,-4),(938,-1),(938,1),(934,4),(900,4)]
        extrusion([[np.array([side*a,h+b,c]) for a,b in profile]
                   for c in (-144,858)],11*256+3)

def quad(m, points):
    a,b,c,d = np.array(points)
    normal = np.cross(c-a,d-b)
    normal = normal / np.linalg.norm(normal)
    normal[0] *= -side
    normal = tuple(np.rint(normal*32767).astype(int))
    ids = []
    for depth,y,z in points:
        key = (round(side*(lip-depth)*10), round((400+y)*10), round((station+z)*10),
               *normal, m+256*(wheel+(18 if m in (13,17,18,19) else 14)))
        if key not in cache:
            cache[key] = len(vertices)
            vertices.append(key)
        ids.append(cache[key])
    i,j,k,l = ids
    indices.extend([i,j,k,i,k,l])

def sweep(m, rings, closed=False):
    for a,b in zip(rings,rings[1:]+rings[:int(closed)]):
        for k in range(len(a)):
            quad(m,[a[k-1],a[k],b[k],b[k-1]])

def polar(angle,r,t=0):
    return r*math.cos(angle)-t*math.sin(angle),r*math.sin(angle)+t*math.cos(angle)

def ring(m,profile,n=96,center=(0,0)):
    sweep(m,[[(d,center[0]+r*math.cos(a),center[1]+r*math.sin(a)) for d,r in profile]
             for a in np.arange(n)*math.tau/n],True)

def arm(angle,sections):
    rings=[]
    for r,t,w,d in sections:
        rings.append([(d+x,*polar(angle,r,t+y)) for x,y in
                      [(0,-w+3),(0,w-3),(3,w),(22,w-2),(26,w-5),(26,5-w),(22,2-w),(3,-w)]])
    sweep(14,rings)

def sector(m,profile,span):
    # Both pairs trail the axle. Taper both shoulders.
    rings=[]
    for f in np.linspace(-1,1,21):
        end=max(0,(abs(f)-.8)*5)
        rings.append([(d,*polar(angle+f*span,r+(223-r)*end**2*.42)) for d,r in profile])
    sweep(m,rings)
    for edge in rings[::len(rings)-1]:
        for k in range(1,len(edge)//2):
            quad(m,[edge[k-1],edge[k],edge[-k-1],edge[-k]])

for wheel in range(4):
    side = 1 if wheel%2==0 else -1
    station,lip = (1335,1078) if wheel<2 else (-1335,1080.5)
    angle = -1.45
    # Dark barrel, diamond-cut outer step, dished five-lug center.
    back = 300 if wheel<2 else 335
    ring(3,[(8,310),(21,291),(back-9,291),(back,304),(back,315),(back-6,318),(back-12,308)])
    ring(14,[(0,307),(3,300),(9,296),(18,290),(21,294),(7,316),(2,318),(0,315)])
    ring(14,[(27,38),(23,46),(22,91),(25,100),(45,104),(61,85),(61,34)])
    ring(3,[(18,1),(18,38),(22,42),(35,42),(35,1)],48)
    ring(14,[(16,1),(16,29),(18,33),(20,33),(20,1)],48)
    for j in range(5):
        a=math.tau*j/5
        lug=polar(a+math.pi/5,70)
        ring(3,[(19,1),(19,19),(24,22),(26,1)],24,lug)
        ring(9,[(10,1),(10,11),(13,14),(22,14),(22,1)],6,lug)
        arm(a,[(84,0,38,23),(108,0,32,19),(132,0,25,12),(146,0,23,9)])
        # Narrow satin recess in the face of the forged root.
        quad(9,[(21,*polar(a,92,-9)),(21,*polar(a,92,9)),
                (9,*polar(a,135,6)),(9,*polar(a,135,-6))])
        for s in (-1,1):
            arm(a,[(144,11*s,12,9),(157,16*s,12,7),(177,26*s,11,5),
                   (245,61*s,10,3),(275,76*s,11,4),(288,83*s,16,5)])
    # Carbon-ceramic friction faces and separate hat.
    ring(15,[(96,120),(96,251),(99,254),(105,254),(105,244),(115,244),
             (115,254),(121,254),(124,251),(124,120)])
    ring(16,[(57,1),(57,107),(65,117),(90,121),(96,139),(110,139),(110,1)],64)
    # Fixed opposed-piston caliper, bridge outside disc OD and two sliding pads.
    sector(13,[(48,182),(43,191),(41,238),(46,260),(57,272),(78,272),(84,258),(84,181)],.59)
    sector(13,[(76,259),(76,276),(83,281),(145,281),(155,273),(155,259)],.52)
    sector(13,[(136,181),(136,269),(165,269),(174,252),(174,194),(165,181)],.57)
    sector(17,[(82,180),(82,249),(94,249),(94,180)],.54)
    sector(18,[(126,180),(126,249),(138,249),(138,180)],.54)
    # Raised ribs at the piston bores and recessed steel bridge fasteners.
    for f in (-.28,0,.28):
        angle+=f
        sector(13,[(40,193),(37,200),(37,234),(40,241),(45,241),(45,193)],.095)
        angle-=f
    for f in (-.43,.43):
        ring(19,[(39,1),(39,7),(46,8),(46,1)],12,polar(angle+f,218))

v=np.array(vertices,dtype='<i2')
idx=np.array(indices,dtype='<u4')
header=np.array([len(v),len(idx)],dtype='<u4').tobytes()
mesh=header+idx.tobytes()+v.tobytes()
def delta(a):
    d=np.diff(a.astype(np.int64),axis=0,prepend=0).astype('i'+str(a.itemsize)).astype(np.int64)
    code=((d<<1)^(d>>63)).astype(a.dtype)
    return code.T.copy().view('u1').reshape(-1,len(a),a.itemsize).transpose(0,2,1).tobytes()
packed=gzip.compress(header+delta(idx)+delta(v),mtime=0)
(root/'studies/rosso.mesh').write_bytes(mesh)
(root/'studies/rosso.bfx').write_bytes(packed)
shader=root/'studies/redline-car.js'
shader.write_bytes(re.sub(rb"const meshDigest='[a-f0-9]+'",
    b"const meshDigest='"+hashlib.sha256(mesh).hexdigest().encode()+b"'", shader.read_bytes()))
print(len(v),len(idx),len(packed),hashlib.sha256(mesh).hexdigest())
