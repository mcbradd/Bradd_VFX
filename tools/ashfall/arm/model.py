"""Single editable arm assembly. No image plates or camera-space geometry."""
import sys, json, base64, math
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
import sleeve, glove, plating
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from export_suit import BinaryScene

joints={}
parts=[]
def joint(name,parent,origin,axis=(0,0,1),degrees=0):
    assert name not in joints and (parent is None or parent in joints)
    joints[name]=dict(parent=parent,origin=np.array(origin,dtype=float).tolist(),
                      axis=(axis/np.linalg.norm(axis)).tolist(),degrees=float(degrees))

def norm(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-15)

def mesh(name,material,verts,faces,weights,uv=None):
    v=np.array(verts,dtype=float)
    assert v.shape[1]==3 and np.isfinite(v).all() and name not in {p['name'] for p in parts}, name
    rigid=isinstance(weights,str)
    w=([{weights:1.}]*len(v)) if rigid else weights
    assert len(w)==len(v)
    a=np.zeros((len(v),4),np.uint8)
    b=np.zeros((len(v),4),float)
    for i,wt in enumerate(w):
        if isinstance(wt,str):wt={wt:1.}
        assert len(wt)<=4 and abs(sum(wt.values())-1)<.0001 and min(wt.values())>=0,(name,i,wt)
        for k,(key,value) in enumerate(wt.items()):
            a[i,k]=list(joints).index(key)
            b[i,k]=value
    # Two-joint rows share a 1/256 grid. The 16 KiB mobile uniform table
    # also has to hold the independent four-way web and sleeve weights.
    pair=(b[:,1]>0)&(b[:,2]==0)
    b[pair,0]=np.rint(b[pair,0]*256)/256
    b[pair,1]=1-b[pair,0]
    t=[]
    f=[list(map(int,q)) for q in faces]
    used=np.unique([i for face in f for i in face])
    if len(used)<len(v):
        mapping=np.zeros(len(v),int);mapping[used]=np.arange(len(used))
        v,a,b=v[used],a[used],b[used]
        f=[mapping[q].tolist() for q in f]
    edge=set()
    for q in f:
        for x,y in zip(q,q[1:]+q[:1]):edge.add(tuple(sorted([x,y])))
        # Preserve the edit cage, split its faces only in the delivery copy.
        if len(q)==4 and np.linalg.norm(v[q[1]]-v[q[3]])<np.linalg.norm(v[q[0]]-v[q[2]]):
            q=q[1:]+q[:1]
        for i in range(1,len(q)-1):t.append((q[0],q[i],q[i+1]))
    t=np.asarray(t,np.int32)
    p=v[t]
    n=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
    volume=np.einsum('ij,ij->',p[:,0],n)/6
    if volume<0 and not name.startswith(('Pressure_','Backing_','Felled_')):
        t=t[:,::-1].copy()
        f=[q[::-1] for q in f]
        n=-n
    normals=np.zeros_like(v)
    for k in range(3):np.add.at(normals,t[:,k],n)
    normals=norm(normals)
    assert (np.linalg.norm(normals,axis=-1)>.99).all(), (name, 'invalid normals')
    masks=[sum(1<<k for k in range(3) if tuple(sorted([tr[(k+1)%3],tr[(k+2)%3]])) in edge) for tr in t]
    parts.append(dict(name=name,material=material,verts=v,faces=f,triangles=t,normals=normals,
        weights=b,bones=a,rigid=weights if rigid else '',masks=masks))

def build():
    joints.clear();parts.clear()
    sleeve.rig(joint)
    sleeve.build(mesh)
    plating.build(mesh)
    glove.build(mesh,joint)
    print(len(parts),'pieces,',len(joints),'joints,',sum(len(p['triangles']) for p in parts),'triangles',flush=True)

# Keyed test cycle. The authored jamb hold and release lead into the range tests.
# time, elbow, upper swing, forearm twist, grip, wrist, clavicle, shoulder yaw
CUES=np.array([[0,61,38,0,1.,0,0,0],[15,61,38,0,1.,0,0,0],[16,61.6,38,0,.78,0,0,.08],
 [18,61.5,37,0,.44,0,0,5.5],[22,56,22,-4,.09,0,0,10],[27,52,16,-9,.1,3,1,12],
 [40,20,11,0,.25,0,0,0],[54,0,0,0,0,0,0,0],[72,45,14,0,.35,0,0,0],
 [90,90,14,0,.64,0,0,0],[106,120,14,0,.84,0,0,0],[116,120,14,0,.84,0,0,0],
 [130,90,15.5,65,.56,0,0,0],[148,90,15.5,-65,.56,0,0,0],
 [155,95,8,-39,.47,0,2,25],[166,41,73,7,.12,0,4,24],[180,80,50,12,.44,0,-4,-24],
 [185,82,12,0,.34,0,0,-6],[190,54,21,-2,.22,2,0,12],[195,61,38,0,.44,0,0,6],
 [198,61.6,38,0,.78,0,0,.08],[200,61,38,0,1.,0,0,0]],float)

def control(frame):
    j=np.clip(np.searchsorted(CUES[:,0],frame),1,len(CUES)-1)
    a,b=CUES[j-1],CUES[j]
    u=np.clip((frame-a[0])/(b[0]-a[0]),0,1)
    return (a+(b-a)*u*u*(3-2*u))[1:]

def quat(axis,degrees):
    return Rotation.from_rotvec(np.radians(degrees)*np.asarray(axis))

def pose(params,skeleton=None):
    source=joints if skeleton is None else skeleton
    bend,swing,roll,grip,wrist,clav,yaw=params
    Z=(0,0,1); Y=(0,1,0)
    tracks={}
    for name,j in source.items():
        offset=np.array(j['origin'])-(np.array(source[j['parent']]['origin']) if j['parent'] else 0)
        r=quat(j['axis'],j['degrees']*grip)
        if name=='clavicle':r=quat((1,0,0),clav)
        elif name=='upper':r=quat(Y,yaw)*quat(Z,-swing)
        elif name=='fore':r=quat(Z,-bend)
        elif name.startswith('fold_'):
            _,i,k=name.split('_')
            o,deg=sleeve.bend_transform(int(i),int(k),bend)
            offset+=o;r=quat(Z,deg)
        elif name=='cup':
            r=quat(Z,-bend*.5)
            offset+=r.apply([-34*math.tan(math.radians(bend*.25)),0,0])
        elif name.startswith('twist'):r=quat(Y,roll*int(name[-1])/4)
        elif name=='guard':r=quat(Y,roll*.75)
        elif name=='hand':r=quat(Y,roll)*quat(Z,wrist)
        tracks[name]=(offset,r.as_quat())
    return tracks

def palette(tracks):
    world={};out=[]
    for name,(p,q) in tracks.items():
        x=np.eye(4)
        x[:3,:3]=Rotation.from_quat(q).as_matrix();x[:3,3]=p
        j=joints[name]
        m=world[name]=world.get(j['parent'],np.eye(4))@x
        y=m.copy();y[:3,3]-=m[:3,:3]@j['origin']
        out.append(y)
    return np.array(out)

def skin(p,m):
    q=np.einsum('ij,ijkl->ikl',p['weights'],m[p['bones']])
    return np.einsum('ijk,ik->ij',q[:,:3,:3],p['verts'])+q[:,:3,3]

def machined(p,source,indices,uv):
    """Group corners on the authored cage, independent of atlas seams.

    A triangulation diagonal must never divide a face. Small rolling changes
    share a fan. At a folded return the two faces get independent normals.
    Split only the delivery vertices. Keep skin weights and UVs coincident.
    """
    if not p['rigid'] or p['material'] in ('fabric','hood','leather','stitch','rubber'):
        return source,indices,uv,p['normals'][source]
    faces=p['faces']
    tr=p['triangles']
    xyz=p['verts'][tr]
    f=np.repeat(np.arange(len(faces)),[len(q)-2 for q in faces])
    area=np.zeros((len(faces),3))
    np.add.at(area,f,np.cross(xyz[:,1]-xyz[:,0],xyz[:,2]-xyz[:,0]))
    direction=norm(area)
    limit=np.cos(np.radians(32 if p['material']=='visor' else 26))
    # One union per end of a smooth edge. Preserve distinct fans at a corner.
    fans={}
    edges={}
    for i,face in enumerate(faces):
        for v in face:fans[i,v]=len(fans)
    root=list(range(len(fans)))
    def find(i):
        while root[i]!=i:
            root[i]=root[root[i]]
            i=root[i]
        return i
    for i,face in enumerate(faces):
        for a,b in zip(face,face[1:]+face[:1]):
            k=(min(a,b),max(a,b))
            j=edges.setdefault(k,i)
            if i==j or direction[i]@direction[j]<limit:continue
            for v in (a,b):
                root[find(fans[i,v])]=find(fans[j,v])
    sums=np.zeros((len(root),3))
    for k,idx in fans.items():
        root[idx]=find(idx)
        sums[root[idx]]+=area[k[0]]
    corner=np.array([root[fans[i,v]] for i,face in zip(f,tr) for v in face])
    unique,back=np.unique(np.column_stack((indices.ravel(),corner)),axis=0,return_inverse=True)
    take,fan=unique.T
    normals=norm(sums[fan])
    assert (np.linalg.norm(normals,axis=1)>.99).all(),p['name']
    return source[take],back.reshape(indices.shape).astype(np.uint32),uv[take],normals

def unwrap():
    import xatlas
    atlas=xatlas.Atlas()
    for p in parts:
        atlas.add_mesh(p['verts'].astype('f'),p['triangles'].astype(np.uint32),p['normals'].astype('f'))
    chart=xatlas.ChartOptions();chart.max_iterations=2;chart.normal_deviation_weight=3
    pack=xatlas.PackOptions();pack.resolution=2048;pack.padding=7;pack.bilinear=True
    atlas.generate(chart,pack)
    print('UV packing',atlas.width,atlas.height,atlas.chart_count,flush=True)
    assert atlas.atlas_count==1
    return split(atlas)

def split(atlas):
    """Apply new or checkpointed UV charts to the current authored cage."""
    out=[]
    for i,p in enumerate(parts):
        v,t,uv=atlas[i]
        assert np.array_equal(v[t],p['triangles']),p['name']
        v,t,uv,n=machined(p,v,t,uv)
        a={k:p[k][v] for k in ('verts','bones','weights')}
        a['normals']=n
        a.update(triangles=t,uv=uv,name=p['name'],material=p['material'],rigid=p['rigid'],masks=p['masks'],source=v)
        # Tangents on the final triangulation, respecting sign on UV islands.
        x=a['verts'][t];y=uv[t]
        d=x[:,1:]-x[:,:1];du=y[:,1:]-y[:,:1]
        det=np.linalg.det(du)
        raw=(d[:,0]*du[:,1,1,None]-d[:,1]*du[:,0,1,None])*np.sign(det[:,None])
        bit=(d[:,1]*du[:,0,0,None]-d[:,0]*du[:,1,0,None])*np.sign(det[:,None])
        n=a['normals']
        ta=np.zeros_like(n);bi=np.zeros_like(n)
        for k in range(3):
            np.add.at(ta,t[:,k],norm(raw));np.add.at(bi,t[:,k],norm(bit))
        ta=norm(ta-n*np.sum(n*ta,axis=1,keepdims=True))
        h=np.where(np.sum(np.cross(n,ta)*bi,axis=1)<0,-1.,1.)
        a['tangents']=np.column_stack((ta,h))
        out.append(a)
    return out
