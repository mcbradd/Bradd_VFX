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
for start,end,material in [(11355,14281,2), (45511,46161,258), (46765,47203,258)]:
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
used, indices = np.unique(faces[keep[faces].all(axis=1)],return_inverse=True)
vertices = verts[used].tolist()
indices = indices.flatten().tolist()
cache = {}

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

# Trace the intake return stations in the pinned LOD0. Its underside
# starts 7 mm below and 2 mm behind the leading edge. Use that same
# edge for the lamp flange, with a recessed luminous face between bevels.
trim = set(map(tuple,verts[(tag==2)&(x>435)&(x<1030)&(z>2050)&(y>310),:3]))
rail = sorted((a,b,c) for a,b,c in trim if (a,b-70,c-20) in trim)
assert len(rail)>17
for side in (-1,1):
    rings = []
    for a,b,c in np.array(rail)/10:
        size = np.clip(min((a-450)/145,(1040-a)/85),.32,1.)
        profile = [(7,2),(10,1),(13,4),(13+16*size,4),
                   (16+16*size,1),(20+16*size,5),(20+16*size,36),(15,35)]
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
