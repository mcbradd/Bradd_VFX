"""Near glove in rest-space millimetres. The palm, webs and thumb share one skin."""
import numpy as np

WRIST = np.array([0., -627., 0.])
X, DOWN, Z = np.array([[1., 0., 0.], [0., -1., 0.], [0., 0., 1.]])
# name, transverse position, knuckle station, thickness offset, radius, lengths, curls
DIGITS = (
    ('index', -45., 88., 1., 14.1, (43, 25, 24), (48, 54, 35)),
    ('middle', -15., 91., 3., 14.5, (46, 28, 26), (50, 56, 36)),
    ('ring', 15., 89., 2., 14.0, (44, 26, 24), (49, 55, 34)),
    ('little', 43.5, 83., -1., 12.7, (37, 22, 22), (45, 46.5, 30)),
)
# Wrist-aligned MPFB male reference, mm. See import_hand.py.
from pathlib import Path
import json
from scipy.interpolate import RBFInterpolator
from scipy.sparse import csr_matrix

with np.load(Path(__file__).with_name('male-hand.npz')) as data:
    HAND, CAGE, RAYS, SKIN = (data[k] for k in ('P','F','J','W'))

def unit(d):
    return d/np.maximum(np.linalg.norm(d,axis=-1,keepdims=True),1e-9)

THUMB=RAYS[0].copy()
THUMB_HINGE=unit(np.cross(THUMB[2]-THUMB[1],X))
JAMB = (0., -694., -54.)
JAMB_RADIUS = 21.7


def _perimeter(n):
    """Clockwise when viewed along the length of a finger."""
    return ([(i, 0) for i in range(n)] + [(n, i) for i in range(n)]
            + [(i, n) for i in range(n, 0, -1)] + [(0, i) for i in range(n, 0, -1)])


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


def fit():
    """Fit the male hand to the open glove pattern before adding insulation."""
    # Keep the native CMC, MCP, IP and tip. Open the four finger rays
    # from the stock A-pose to fit the separate padded finger stalls.
    controls = [np.zeros(3),[0,20,0],[-24,0,2],[24,0,2],*THUMB]
    target = list(controls)
    for ray,(_,x,t,z,_,lengths,_) in zip(RAYS[1:],DIGITS):
        controls.extend(ray)
        target.extend([[x,-t-l,z] for l in np.cumsum((0,*lengths))])
    register = RBFInterpolator(np.array(controls),np.array(target),smoothing=12.)
    body = register(HAND)
    # Trim along the first closed forearm loop. Keep the original quads
    # and the finger webs through the fitted liner and its inner hand.
    faces = CAGE[HAND[CAGE,1].max(1)<20]
    used = np.unique(faces)
    f = np.searchsorted(used,faces)
    v = body[used].copy()
    # Landmarks are on the back of the real fingers. Centre the
    # pattern between the pads and the nails, allowing for the web.
    v[:,2]+=np.interp(-v[:,1],[0,55,95,135,185],[0,2,6,5,1])*np.clip((v[:,0]+81)/29,0,1)
    raw = SKIN[used]
    ids = [d+str(k) for d in ('thumb','index','middle','ring','little') for k in (1,2,3)]
    ids += ['palm_index','hand','palm_ring','palm_little']
    # Combine wrist and middle metacarpal. Limit to the four strongest
    # influences for the real-time skin. Normalise on a shared grid.
    a = raw[:,:19].copy()
    a[:,16] += raw[:,19]
    a[:,16] += np.maximum(0,1.-a.sum(1))
    weights=[]
    for row in a:
        k=np.argsort(-row)[:4]
        g=row[k]/row[k].sum()
        n=np.rint(g*32).astype(int)
        n[0]+=32-n.sum()
        weights.append({ids[j]:int(x)/32 for j,x in zip(k,n) if x})
    # Fair over the fingernail rims before building the insulation.
    edges=np.concatenate([f[:,[i,i-1]] for i in range(4)])
    edges=np.unique(np.vstack([edges,edges[:,::-1]]),axis=0)
    i,j=edges.T
    H=csr_matrix((1./np.bincount(i)[i],(i,j)),shape=(len(v),len(v)))
    shell=v.copy()
    def normals(p):
        q=p[f]
        n=np.cross(q[:,2]-q[:,0],q[:,3]-q[:,1])
        r=np.zeros_like(p)
        for k in range(4):np.add.at(r,f[:,k],n)
        return unit(r)
    for k in range(5):
        shell += .38*(H@shell-shell)
    n=normals(shell)
    for k in range(3):n=unit(n+H@n)
    # Reinforce the dorsal metacarpals and carry the heel down
    # to the pressure seal. Use a smaller allowance inside the web.
    depth=-shell[:,1]
    thumb=a[:,:3].sum(1)
    glove=shell.copy()
    side=np.interp(depth,[0,55,83,102,120,150],[14,10,6,2,1.5,4.5])
    side=side*(1-thumb)+thumb*5
    height=np.interp(depth,[0,53,82,108,129,170],[18,21,16,11,10,9])
    height=np.where(n[:,2]<0,np.interp(depth,[0,60,85,105,140,170],[15,12,9,3,3,5]),height)
    height=height*(1-thumb)+thumb*5.2
    glove+=n*np.column_stack((side,side*.59,height))
    # Give the tips a rounded cap and align the sleeves with the
    # finger plates, distributing the slack at each flexion zone.
    for i,(key,x,t,z,r,lengths,_) in enumerate(DIGITS):
        mask=(a[:,3*i+3:3*i+6].sum(1)>.5)
        end=t+sum(lengths)
        xy=shell[:,[0,2]]-[x,z]
        d=np.maximum(0,depth-(end-11))
        radial=unit(np.column_stack((xy[:,0],d,xy[:,1])))
        reach=np.clip((depth-t-17)/22,0,1)*mask
        # Flatten the bearing surface where the traction pad sits.
        breadth=r*np.interp(depth-t,[0,lengths[0]-5,lengths[0],lengths[0]+6,sum(lengths)],[1,.97,1,.96,.90])
        shaped=np.stack((x+radial[:,0]*breadth,
                        -np.minimum(depth,end-11)-radial[:,1]*10,
                        z+radial[:,2]*breadth*np.where(radial[:,2]<0,.91,1.18)),1)
        glove+=reach[:,None]*(shaped-glove)
    for k in range(3):
        glove+=.28*(H@glove-glove)
    # Wind a second layer of insulation around the sidewalls of each
    # finger. Taper it at the webs. Keep the bearing pads and the
    # thickness axis in place where they contact the jamb and glass.
    for i,(_,x,t,_,_,_,_) in enumerate(DIGITS):
        reach=np.clip((depth-t-22)/24,0.,1.)
        mask=(a[:,3*i+3:3*i+6].sum(1)>.82)
        glove[:,0]+=.10*reach*mask*(glove[:,0]-x)
    # The opposed thumb points across the other fingers. Widen the
    # two phalanges along the flexion axis. Delay padding on the web
    # side until it clears the index when pressed against the pane.
    base=THUMB[1]
    axis=unit(THUMB[2]-base)
    u=(shell-base)@axis
    width=(glove-base)@THUMB_HINGE
    web=np.clip((width+2)/8,0.,1.)
    ramp=np.clip((u+4-22*web)/24,0.,1.)*thumb
    ramp=ramp*ramp*(3-2*ramp)
    glove+=(0.235*width*ramp)[:,None]*THUMB_HINGE
    # The glove changes edge lengths in the interdigital webs. Blend
    # across the actual cage, weighting shorter edges more heavily.
    # Pin all shafts, pads and isolated palm rows to their original skin.
    skin=np.array([[row.get(key,0.) for key in ids] for row in weights])
    thumb=skin[:,:3].sum(1)
    web=(thumb>.012)&(thumb<.999)&(skin[:,15]>0)
    rays=skin[:,3:15].reshape(len(skin),4,3).sum(2)
    web|=rays.sum(1)-rays.max(1)>.01
    i,j=edges.T
    length=np.linalg.norm(glove[i]-glove[j],axis=1)
    inv=1/np.maximum(length,1.2)**2
    flow=csr_matrix((inv/np.bincount(i,weights=inv)[i],(i,j)),shape=H.shape)
    for _ in range(3):
        skin[web]+=.70*((flow@skin)[web]-skin[web])
    for idx in np.flatnonzero(web):
        k=np.argsort(-skin[idx])[:4]
        row=skin[idx,k]
        n=np.rint(32*row/row.sum()).astype(int)
        n[0]+=32-n.sum()
        weights[idx]={ids[j]:int(x)/32 for j,x in zip(k,n) if x}
    return v+WRIST,glove+WRIST,f.tolist(),weights


def save_fit(directory):
    v,_,faces,w=fit()
    (directory/'hand-fit.json').write_text(json.dumps(dict(
        verts=v.tolist(),faces=faces,weights=w)))


def _tile(mesh, name, material, bone, point, half_w, half_h, bottom, top, bevel=1.):
    """Closed, chamfered panel. point maps local width, length and relief."""
    part = Surface()
    ring = None
    def face(w, h, z, u, v):
        # Clip only the corners. Keep the bearing edges straight.
        corner = max(0.,2*(abs(u)+abs(v)-1.5))
        cut = min(w,h)*(.24 if max(w,h)<17 else .13)*corner
        x = u*(w-cut)
        y = v*(h-cut)
        return point(x,y,z)
    n = 2 if half_w < 3 or half_h < 3 else 4
    bevel = min(bevel, .45*(top-bottom))
    if name.endswith("Pad") and half_w<16: n=8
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
    from plating import pressing, blank
    # A rigid dorsal shell rides on the hand. Its two pressed returns
    # wrap the outside of the metacarpals, leaving the MCP row free.
    def crown(x, t, h):
        return WRIST + X*x + DOWN*t + Z*(37.8-.102*t+h)
    def plate(name, mat, frame, outline, lo, hi, bevel=.78):
        pressing(mesh,'Glove_'+name,mat,'hand',frame,outline,lo,hi,bevel)
    plate('Backer','graphite',crown,blank(-40,40,13,88,9),-8,1.7,1.25)
    plate('Rim','edge',crown,blank(-39,39,10,87,7),1,4,1.05)
    plate('Backplate','ceramic',crown,[(-33,17),(-28,12),(28,12),(33,17),
          (33,74),(26,82),(10,85),(-18,85),(-33,78)],3.4,8,.95)
    for sign, side in [(-1,'Radial'),(1,'Ulnar')]:
        def cheek(x,t,h):
            return crown(sign*(33+.79*x+.61*h),t,.79*h-.61*x)
        end = 79 if sign<0 else 74
        plate(side+'Seat','graphite',cheek,blank(-2,29,16,end,6),-5,2.6)
        plate(side+'Wing','ivory',cheek,[(1,16),(18,16),(24,22),(24,end-11),
              (18,end-4),(1,end)],1.6,6.8,1.)
        plate(side+'Lip','edge',cheek,blank(24.4,30,22,end-12,1.7),.5,6)
        plate(side+'Rail','ivory',crown,blank(*sorted((sign*28,sign*34)),18,76,1.9),
              6.6,10.5,.88)
        for pos,t in [('Root',20),('End',74)]:
            _bolt(mesh,side+pos,lambda u,v,z:crown(sign*23+u,t+v,z+8))
        for i in range(2):
            x=sign*(21-4*i)
            plate(side+'Rib'+str(i),'edge',crown,blank(x-1,x+1,32,69,.47),7.7,8.9,.24)
    plate('RootBrow','edge',crown,blank(-26,26,10,14,1.25),5,9)
    plate('EndBrow','ivory',crown,blank(-18,18,80,86,1.8),6,9.5)
    for k in range(3):
        x=-15+k*4
        plate('Vent'+str(k),'slot',crown,blank(x,x+2.4,18,26,.58),7.75,8.55,.22)
    plate('Latch','steel',crown,blank(6,18,18,25,1.8),7.4,9.7)
    plate('Catch','slot',crown,blank(8,16,20,23,.8),9.4,10,.19)
    # The heel and central palm form the two bearing areas on the palm side.
    def palm(x,t,z):
        return WRIST - X*x + DOWN*t - Z*(37.6 - .111*t - .003*x*x + z)
    for name, t, w, h in [('Heel',24,36,16),('Palm',62,35,17)]:
        point = lambda u,v,z: palm(u-6,t+v,z)
        _tile(mesh,name+'Pad','leather','hand',point,w,h,-5,1,2)
        for k in range(4):
            _tile(mesh,name+'Tread'+str(k),'rubber','hand',
                  lambda u,v,z: point(u,v+6*k-9,z),w-6,2,.6,1.9,.45)


def _digit_armor(mesh, name, origin, across, along, dorsal, radius, lengths, bones):
    a,b,c = lengths
    def cover(t, side=1):
        return lambda x,y,z: (origin + along*(t+y) + across*x*side
                              + dorsal*side*(z - x*x/(2*radius)))
    w = radius*.924
    for label,t,h,depth,bone in [('Knuckle',a*.495,a*.33,1.06,bones[0]),
                                  ('Guard',a+b*.5,b*.387,.99,bones[1])]:
        point = cover(t)
        z = radius*depth + 1.65
        _tile(mesh,name+label+'Bed','graphite',bone,point,w+1,h+1,z-3,z+1.5)
        _tile(mesh,name+label,'edge' if label == 'Knuckle' else 'ivory',
              bone,point,w,h,z+.8,z+3.3,.86)
        for side in [-1,1]:
            _tile(mesh,name+label+'Seam'+str(side),'slot',bone,
                  lambda x,y,z: point(x+side*w*.7,y,z),.78,h*.71,z+3,z+3.5,.22)
        if label == 'Knuckle':
            _tile(mesh,name+'Ridge','steel',bone,point,w*.5,h*.68,z+3,z+4.1,.4)
            # Separate sewn-in hinge welt at the base of each hard finger cap.
            for d in (-1,1):
                _tile(mesh,name+'Flex'+str(d),'rubber',bone,
                      lambda x,y,z:point(x,y+d*(h-2),z),w*.56,.86,z+3.15,z+4.52,.32)
    point = cover(a+b+c*.46,-1)
    z = radius*.94
    # A continuous rubber thimble rolls from the pad around the tip.
    # Keep the same contact surface throughout a fingertip peel.
    def wrap(x,y,h):
        r = h + .34
        t = (y+c*.53)/(c*1.06)
        theta = max(0.,(t-.39)/.61)*1.72
        d = c*.49 + min(0.,t-.39)*c + r*np.sin(theta)
        height = r*np.cos(theta) - .34
        crown = (1.-.53*(x/w)**2)
        return (origin + along*(a+b+d - r*np.sin(theta)*(1.-crown))
                - across*x - dorsal*(height*crown))
    _tile(mesh,name+'Pad','rubber',bones[2],wrap,w,c*.53,z-5.4,z+1.25,1.3)
    for k in range(3):
        _tile(mesh,name+'Grip'+str(k),'leather',bones[2],
              lambda x,y,z: point(x,y+4*k-4,z),w*.72,1.23,z+.8,z+1.7,.31)
    # Black transverse guards above the fingertip.
    _tile(mesh,name+'Nail','leather',bones[2],cover(a+b+c*.4),w,c*.315,z-3,z+3.6,1.1)
    for i in (-1,1):
        _tile(mesh,name+'TipRib'+str(i),'rubber',bones[2],
                  cover(a+b+c*.4+i*2.8),w*.8,1.09,z+3.3,z+4.7,.45)


def build(mesh, joint):
    _,shell,faces,weights=fit()
    # Cupping across the palm is independent of bending the knuckles.
    # The central ray anchors the plate. The outer two rays can roll in.
    for name,x in [('index',-18),('ring',7),('little',18)]:
        joint('palm_'+name,'hand',WRIST+X*x+DOWN*26-Z*2,-DOWN,0)
    for idx,(name,x,t,z,r,lengths,curls) in enumerate(DIGITS):
        origin = WRIST + X*x + DOWN*t + Z*z
        bones = [name+str(i) for i in (1,2,3)]
        parent, offset = ('hand' if name=='middle' else 'palm_'+name), 0
        for bone,length,angle in zip(bones,lengths,curls):
            joint(bone,parent,origin+DOWN*offset,X,angle)
            offset += length
            parent = bone
        _digit_armor(mesh,name.title(),origin,X,DOWN,Z,r,lengths,bones)
    # Thumb pivots come directly from the adult male rig. Its guard
    # and contact pad follow two different axes and rigid owners.
    bones = ['thumb1','thumb2','thumb3']
    joint('thumb1','hand',WRIST+THUMB[0],[0.4551281,-0.1978242,-0.8681728],49.052670)
    joint('thumb2','thumb1',WRIST+THUMB[1],[0.2783425,-0.7898864,0.5464476],37.861662)
    joint('thumb3','thumb2',WRIST+THUMB[2],[0.9608283,-0.1410437,0.2385702],26.353901)
    def thumb_cover(k,side):
        start,end=THUMB[k:k+2]
        ray=unit(end-start)
        out=unit(np.cross(ray,THUMB_HINGE))
        across=np.cross(out,ray)
        return lambda x,y,z: WRIST+(start+end)*.5+ray*y+side*(across*x+out*(z-.031*x*x))
    heel=thumb_cover(1,1)
    _tile(mesh,'ThumbGuardBed','graphite',bones[1],heel,13,15,5,15.5,1)
    _tile(mesh,'ThumbGuard','ivory',bones[1],heel,12,13,15,18,1)
    for i in [-1,1]:
        _tile(mesh,'ThumbGuardSeam'+str(i),'slot',bones[1],
              lambda x,y,z:heel(x+8*i,y,z),.82,9,17.8,18.5,.2)
    # Cut a deep return into the leather, past the rounded stall,
    # so the distal cover stays seated when the knuckle straightens.
    _tile(mesh,'ThumbNail','leather',bones[2],thumb_cover(2,1),12,12,3,13,1.5)
    _tile(mesh,'ThumbPad','rubber',bones[2],thumb_cover(2,-1),12,11,6,15,1.3)
    mesh('Glove_Liner','fabric',shell,faces,weights)
    _shell(mesh)
