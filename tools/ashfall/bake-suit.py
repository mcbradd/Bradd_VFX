"""Bake the authored mesh with ray traced crevice occlusion. Run from the site root.
Requires Node, Python 3.12, embreex, numpy and scipy. No input footage required.
"""
import argparse, json, tempfile, subprocess, struct, gzip
from pathlib import Path
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

out=Path('studies/ashfall')
def ambient(data,triangles,rays):
    # Spread the arms and legs before baking, so an arm never leaves a
    # permanent black mark on the abdomen when it reaches for the glass.
    p=data[:,:3].copy()
    n=data[:,3:6].copy()
    delta=np.zeros_like(p)
    normal=n.copy()*0
    for side in (-1,1):
        for group,cx,cy,theta in [
            (('upper','fore','bend','palm','fingers','tip','thumb'),.238,-1.483,.58),
            (('thigh','shin','ankle'),.121,-.984,.115)
        ]:
            mask=np.array([k.startswith(group) and k.endswith(str(side)) and
                           (side==1 or k.endswith('-1')) and (side==-1 or not k.endswith('-1')) for k in names])
            a,b=data[:,10:12].astype(int).T
            w=mask[a]*(1-data[:,12])+mask[b]*data[:,12]
            c,s=np.cos(theta),np.sin(theta)*side
            R=np.array([[c,-s,0],[s,c,0],[0,0,1]],np.float32)
            origin=np.array([cx*side,cy,0],np.float32)
            delta+=w[:,None]*((p-origin)@R+origin-p)
            normal+=w[:,None]*(n@R-n)
    n+=normal
    n/=np.maximum(.001,np.linalg.norm(n,axis=1,keepdims=True))
    p+=delta
    scene=rtcore_scene.EmbreeScene()
    geom=TriangleMesh(scene,p[triangles])
    # Deterministic cosine integration. The finite range prevents a
    # raised wrist from shading unrelated parts of the pressure shell.
    tangent=np.cross(n,np.eye(3,dtype=np.float32)[np.argmin(np.abs(n),axis=1)])
    tangent/=np.maximum(.001,np.linalg.norm(tangent,axis=1,keepdims=True))
    v=np.cross(n,tangent)
    origins=np.ascontiguousarray(p+.00068*n)
    result=np.zeros(len(p),np.float32)
    for j in range(rays):
        t=(j+.5)/rays
        angle=j*2.399963229728653
        d=np.sqrt(1-t)*n+np.sqrt(t)*(np.cos(angle)*tangent+np.sin(angle)*v)
        hits=scene.run(origins,np.ascontiguousarray(d,dtype='f4'),query='DISTANCE')
        result+=np.exp(-np.minimum(hits,1)*36)
    return np.clip(1-result/rays,0,1)

def pack(data,idx,ao,mat):
    # 16-bit local position in metres, SNORM8 normal, integer palette keys,
    # two bone ids, UNORM16 weight and UNORM8 ambient visibility. Wire edges
    # get their own unrolled buffer lazily in the viewer.
    dtype=np.dtype([('p','<i2',3),('n','i1',3),('material','u1'),('bone','u1',2),
                    ('weight','<u2'),('ao','u1'),('pad','u1')])
    buf=np.zeros(len(data),dtype)
    center=np.array([0,-1,0])
    fixed=np.rint((data[:,:3]-center)*30000)
    assert abs(fixed).max()<32768 and np.all(np.isfinite(data))
    buf['p']=fixed
    buf['n']=np.rint(data[:,3:6]*127)
    buf['material']=mat
    buf['bone']=data[:,10:12]
    buf['weight']=np.rint(data[:,12]*65535)
    buf['ao']=np.rint(ao*255)
    assert abs(buf['p']/30000+center-data[:,:3]).max()<.000017
    assert abs(buf['weight']/65535-data[:,12]).max()<.000008
    magic=struct.pack('<4I',0x53554954,len(data),idx.size,len(colors))
    payload=magic+np.array(list(colors.values()),'<f4').tobytes()+buf.tobytes()+idx.astype('<u4').tobytes()
    (out/'pressure.bin').write_bytes(gzip.compress(payload,compresslevel=8,mtime=0))
    print(len(data),'vertices',len(idx),'triangles',len(payload),'raw bytes',(out/'pressure.bin').stat().st_size,'compressed bytes')

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--samples',type=int,default=64)
    parser.add_argument('--export',type=Path)
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as d:
        prefix=Path(d)/'undertaking'
        subprocess.run(['node','tools/ashfall/skin.mjs',prefix],check=True)
        rig=json.loads(prefix.with_suffix('.json').read_text())
        raw=np.fromfile(prefix.with_suffix('.raw'),dtype='<f4').reshape(-1,13)
    colors=rig['swatches']
    names=rig['names']
    # Preserve discontinuous smoothing groups, UV-free material boundaries
    # and independent weights across every coincident point.
    raw[:,6:10]=np.repeat(raw[2::3,6:10],3,axis=0)
    data,idx=np.unique(raw,axis=0,return_inverse=True)
    idx=idx.reshape(-1,3)
    mats=np.full(len(data),-1,np.int16)
    for i,swatch in enumerate(colors.values()):
        mats[np.all(data[:,6:10]==np.array(swatch,np.float32),axis=1)]=i
    assert mats.min()>=0 and np.all(np.ptp(mats[idx],axis=1)==0)
    a,b,c=data[idx,:3].transpose(1,0,2)
    reverse=(np.cross(b-a,c-a)*data[idx,3:6].mean(1)).sum(1)<0
    idx[reverse]=idx[reverse,::-1]
    ao=ambient(data,idx,args.samples)
    pack(data,idx,ao,mats)
    if args.export:
        from export_suit import export
        export(args.export,rig,data,idx,ao,mats)
