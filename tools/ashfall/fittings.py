"""Closed pressure fittings in the operator's metre-scale bind pose."""
import numpy as np


def fittings(rig):
    names = rig['names']
    positions, normals, faces, bones, weights, materials = [], [], [], [], [], []
    count = 0

    def unit(v):
        return v / np.linalg.norm(v, axis=-1, keepdims=True)

    def shell(centers, radii, axes, directions, material, bindings, segments):
        """Sweep a profile, cap both ends and preserve the sealing ridges."""
        nonlocal count
        centers = np.asarray(centers)
        radii = np.asarray(radii)
        axes = np.broadcast_to(axes, centers.shape)
        directions = np.broadcast_to(directions, centers.shape)
        angle = np.arange(segments) * (2*np.pi/segments)
        radial = (np.cos(angle)[None,:,None] * directions[:,None,:] +
                  np.sin(angle)[None,:,None] * np.cross(axes,directions)[:,None,:])
        surface = centers[:,None,:] + radial*radii[:,None,None]
        delta = np.diff(surface, axis=0)
        tangent = unit(delta)
        tangent = np.concatenate([tangent[:1], unit(tangent[1:]+tangent[:-1]), tangent[-1:]])
        normal = unit(np.cross(np.cross(axes[:,None,:],radial), tangent))
        positions.extend([surface.reshape(-1,3), centers[[0,-1]]])
        normals.extend([normal.reshape(-1,3), np.stack([-axes[0],axes[-1]])])
        m = np.broadcast_to(material, len(centers)).astype(np.uint8)
        materials.extend([np.repeat(m,segments),m[[0,-1]]])
        tracks = np.zeros((len(centers),4),np.uint16)
        values = np.zeros_like(tracks,dtype=float)
        for row,bind in enumerate(bindings):
            for col,(key,w) in enumerate(bind.items()):
                tracks[row,col] = names.index(key)
                values[row,col] = w
        bones.extend([np.repeat(tracks,segments,axis=0),tracks[[0,-1]]])
        weights.extend([np.repeat(values,segments,axis=0),values[[0,-1]]])
        ring = np.arange(len(centers)*segments).reshape(-1,segments)+count
        nxt = np.roll(ring,-1,axis=1)
        count += ring.size
        faces.extend([np.stack([ring[:-1],nxt[:-1],ring[1:]],axis=-1).reshape(-1,3),
                      np.stack([ring[1:],nxt[:-1],nxt[1:]],axis=-1).reshape(-1,3)])
        faces.extend([np.column_stack([np.full(segments,count),nxt[0],ring[0]]),
                      np.column_stack([np.full(segments,count+1),ring[-1],nxt[-1]])])
        count += 2

    def turned(base, axis, profile, key, segments=32):
        axis = unit(np.asarray(axis))
        direction = unit(np.cross(axis,np.eye(3)[np.argmin(abs(axis))]))
        h, r, m = np.asarray(profile).T
        if key=="head":
            r=r*.86
        if key=="chest":
            r=r*.74
            h=h*.69
        shell(base + h[:,None]*axis*.001,r*.001,axis,direction,m,
              [{key:1.0}]*len(h),segments)

    for side in (-1,1):
        # The sloping communications plate is widest just ahead of the ear.
        base = np.array([side*.132,1.79,-.038])
        axis = unit(np.array([side,0,.045]))
        turned(base,axis,[
            (-12,68,1),(3,72,1),(14,72,0),(18,69,0),(19,66,2),
            (24,66,2),(28,62,2),(29,55,2),(28,52,0),(29,50,3),
            (32,48,3),(32,42,3),(31,40,1),(34,38,4),(35,35,4),
            (35,33,0),(33,31,0),(34,26,1),(35,24,4),(38,23,4),
            (39,20,0),(39,17,6),(42,16,6),(43,13,4)],'head',40)
        for a in np.arange(8)*np.pi/4:
            direction = np.array([0.,1.,0.])*np.cos(a)+np.cross(axis,[0,1,0])*np.sin(a)
            turned(base+.049*direction,axis,[(27,3.6,0),(29.5,3.6,4),(30.4,2.6,6)],
                   'head',8)
        for a in np.arange(12)*np.pi/6:
            direction = np.array([0.,1.,0.])*np.cos(a)+np.cross(axis,[0,1,0])*np.sin(a)
            turned(base+.028*direction,axis,[(33,1.7,0),(35.5,1.7,4)],'head',6)
    # Breathing selector and protected purge key on the front of the suit.
    for side in (-1,1):
        center = np.array([side*.028,1.46,.195])
        turned(center,[0,0,1],[
            (-12,32,0),(14,32,0),(17,30,4),(19,27,4),(18,25,1),
            (20,22,1),(22,19,3 if side==1 else 0),(26,17,3 if side==1 else 0),
            (27,13,5 if side==1 else 4)],'chest',32)
    return tuple(np.concatenate(arr) for arr in
                 (positions,normals,faces,bones,weights,materials))
