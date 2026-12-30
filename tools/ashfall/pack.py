"""Life support cassette. Dimensions are in mm, in the rear elevation."""
import numpy as np


def pack(rig):
    points, normals, faces, paint = [], [], [], []
    offset = 0

    def unit(v):
        return v / np.linalg.norm(v, axis=-1, keepdims=True)

    def solid(rings, color, axis=None):
        """Close a sequence of counterclockwise cross sections."""
        nonlocal offset
        rings = np.asarray(rings)
        levels, sides, _ = rings.shape
        idx = np.arange(levels*sides).reshape(levels, sides)
        nxt = np.roll(idx, -1, axis=1)
        triangles = np.concatenate([
            np.stack([idx[:-1], nxt[:-1], idx[1:]], axis=2).reshape(-1,3),
            np.stack([nxt[:-1], nxt[1:], idx[1:]], axis=2).reshape(-1,3),
            np.column_stack([np.full(sides,idx.size), nxt[0], idx[0]]),
            np.column_stack([np.full(sides,idx.size+1), idx[-1], nxt[-1]])
        ])
        vertices = np.vstack([rings.reshape(-1,3), rings[[0,-1]].mean(axis=1)])
        v = vertices[triangles]
        cross = np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])
        n = np.zeros_like(vertices)
        if axis is not None:
            radial = unit(rings-rings.mean(axis=1,keepdims=True))
            tangent = unit(np.diff(rings,axis=0))
            tangent = np.concatenate([tangent[:1],unit(tangent[1:]+tangent[:-1]),tangent[-1:]])
            n[:-2] = unit(np.cross(np.cross(axis,radial),
                                   tangent)).reshape(-1,3)
            n[-2:] = unit(np.stack([cross[-2*sides],cross[-1]]))
        else:
            for col in range(3):
                np.add.at(n,triangles[:,col],unit(cross))
            n = unit(n)
        points.append(vertices)
        normals.append(n)
        faces.append(triangles+offset)
        paint.append(np.full(len(vertices),color,np.uint8))
        offset += len(vertices)

    def chamfer(x,y,depth,w,h,length,corner,bevel,color,angle=0):
        """Cut corners and a narrow rolled lip into a stamped cover."""
        def contour(z,b):
            u,v,c = w/2-b,h/2-b,corner-b*.586
            outline = np.array([[-u+c,-v],[u-c,-v],[u,-v+c],[u,v-c],
                                [u-c,v],[-u+c,v],[-u,v-c],[-u,-v+c]])
            ca,sa = np.cos(angle),np.sin(angle)
            xy = outline @ np.array([[ca,sa],[-sa,ca]])+[x,y]
            return np.column_stack([xy,np.full(8,z)])
        a,b = depth-length/2,depth+length/2
        solid([contour(a,bevel),contour(a+bevel,0),contour(b-bevel,0),
               contour(b,bevel)],color)

    def drum(center,axis,profile,color,segments=24):
        axis = unit(np.array(axis))
        u = unit(np.cross(axis,np.eye(3)[np.argmin(abs(axis))]))
        angle = np.arange(segments)*2*np.pi/segments
        radial = np.cos(angle[:,None])*u+np.sin(angle[:,None])*np.cross(axis,u)
        solid([center+z*axis+r*radial for z,r in profile],color,axis)

    def bolt(x,y,z,size=4):
        drum([x,y,z],[0,0,1],[(-1,size+1),(1,size+1),(2,size)],0,10)
        drum([x,y,z],[0,0,1],[(1,size*.68),(2.6,size*.68)],4,6)

    # Pressure vessel, recessed shoulder interface and insulated perimeter.
    chamfer(0,0,-105,228,308,98,38,12,7)
    chamfer(0,0,-60,356,406,111,51,12,0)
    chamfer(0,0,-6,367,422,168,51,13,2)
    chamfer(0,0,80,357,408,14,46,3,7)
    chamfer(0,0,89,353,404,12,44,3,2)
    chamfer(0,0,96,300,342,7,36,2,0)
    chamfer(0,0,100,294,336,8,34,2,2)

    # Recessed heat exchanger. The louvres sit over a dark fin stack.
    chamfer(0,-9,105,216,190,10,17,3,4)
    chamfer(0,-9,110,211,185,8,16,2,2)
    chamfer(0,-9,114,186,159,6,12,2,1)
    for x in (-43,0,43):
        chamfer(x,-9,117,4,149,5,1,.6,0)
    for i in range(17):
        y = -9+(i-8)*8.6
        width = 172 if i in (0,16) else 181
        chamfer(0,y,120,width,4.6,6,1.5,1,4)
    for x in (-96,96):
        for y in (-87,69):
            bolt(x,y,114,3)

    def latch(x,y,depth):
        chamfer(x,y,depth,51,72,13,8,3,1)
        chamfer(x,y,depth+7,42,62,7,6,2,4)
        chamfer(x,y,depth+11,36,55,4,5,1,0)
        chamfer(x,y+10,depth+16,29,29,10,4,2,4)
        chamfer(x,y-13,depth+15,23,22,7,4,2,7)
        drum([x,y+16,depth+19],[1,0,0],[(-18,5),(18,5)],6,12)
        drum([x,y-11,depth+18],[1,0,0],[(-14,4),(14,4)],4,12)
        chamfer(x,y-18,depth+20,22,4,4,1,.7,5)

    latch(0,142,102)
    for side in (-1,1):
        x = side
        # Impact pads sit across the chamfered edges, clear of the hinges.
        for y in (-1,1):
            angle = -x*y*.71
            chamfer(x*143,y*142,95,42,85,19,13,6,0,angle)
            chamfer(x*143,y*142,105,35,76,10,11,3,1,angle)
            chamfer(x*143,y*142,110,24,61,5,7,1.5,7,angle)
            bolt(x*143,y*142,113,3)
        for y in (-116,-66,86,116):
            bolt(x*(105 if abs(y)==116 else 134),y,104)
        # Side service door, with a steel hinge and visible axial pin.
        chamfer(x*167,15,94,24,98,16,6,3,1)
        chamfer(x*167,15,104,16,83,10,4,2,4)
        drum([x*170,15,108],[0,1,0],[(-34,4.5),(34,4.5)],2,12)
        for y in (-19,49):
            bolt(x*166,y,110,3)
        # Twin retainers for the lower panel and the shoulder mounts.
        latch(x*90,-164,96)
        chamfer(x*78,198,42,53,36,40,7,5,0)
        chamfer(x*78,201,61,44,28,12,6,3,4)
        drum([x*78,201,66],[1,0,0],[(-26,5),(26,5)],6,12)
        # Side fan and concentric annular intake. Vary the depths across
        # the stepped faces, leaving a dark hub behind the perforated lip.
        center = [x*177,96,-6]
        direction = [x,0,0]
        drum(center,direction,[(-10,56),(5,56),(10,53),(12,51)],1,36)
        drum(center,direction,[(9,49),(14,49),(17,46),(17,42),(14,39)],4,36)
        drum(center,direction,[(13,39),(16,39),(16,34),(13,31)],0,36)
        drum(center,direction,[(13,30),(17,30),(20,26),(20,21),(17,17)],4,32)
        drum(center,direction,[(16,16),(19,16),(20,12)],1,24)
        for angle in np.arange(8)*np.pi/4:
            hub = [x*192,96+24*np.cos(angle),-6+24*np.sin(angle)]
            drum(hub,direction,[(-1,2.2),(6,2.2)],0,8)
        # Lower side cartridge, viewed edge-on in the opening shot.
        drum([x*181,-97,-9],direction,[(-5,22),(4,22),(7,19)],0,20)
        drum([x*181,-97,-9],direction,[(5,16),(11,16),(13,13)],4,20)
        drum([x*181,-97,-9],direction,[(12,10),(15,10)],5 if x==1 else 3,20)

    chamfer(0,-165,96,101,67,11,7,2,7)
    chamfer(0,-163,102,96,63,7,6,2,2)
    for x in (-39,39):
        for y in (-185,-141):
            bolt(x,y,106,3)

    transform = np.array([-1.,1.,-1.])
    p = np.concatenate(points)*transform/1000+[0,1.385,-.217]
    n = np.concatenate(normals)*transform
    bones = np.zeros((len(p),4),np.uint16)
    weights = np.zeros((len(p),4),np.float32)
    bones[:,0] = rig['names'].index('chest')
    weights[:,0] = 1
    return p,n,np.concatenate(faces),bones,weights,np.concatenate(paint)
