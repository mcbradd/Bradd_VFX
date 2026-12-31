"""Pack a Tripo Smart Low Poly export for the two opaque laboratory fittings.
First run Blender on unpack_lab.py. No original film data enters this build.
"""
import argparse, struct
from pathlib import Path
import numpy as np
from PIL import Image

def unit(n):
    return n/np.maximum(1.e-9,np.linalg.norm(n,axis=1,keepdims=True))

def mount(pos, name):
    # The local basis is along the instrument wall, up, out.
    if name=='bezel':
        x,y,z=pos.T
        return np.stack([-.142-1.266*z,1.565+1.49*y,.47*x-.042],axis=1)
    x,y,z=pos.T
    return np.stack([-1.13+x*3.53,.073+(y+.5)*2.44,-1.245+z*2.21],axis=1)

def pack(path,name,folder):
    data=np.load(path)
    a=data['p']
    a=(a-a.min(0))/np.ptp(a,axis=0)-.5 if name!='bezel' else a
    v=mount(a,name)
    # Preserve both hard and soft split normals through non-uniform scaling.
    base=mount(np.zeros((1,3)),name)
    linear=mount(np.eye(3),name)-base
    if name!='bezel':linear/=np.ptp(data['p'],axis=0)[:,None]
    n=unit(data['n']@np.linalg.inv(linear).T)
    uv=data['uv'].astype('f8')
    assert uv.min()>=-.0005 and uv.max()<=1.0005
    # Quantize to tenths of a millimetre. Expand from indices on load to
    # regenerate exact barycentrics for the portfolio wireframe mode.
    vals=np.column_stack((10000*v,32767*n,65535*uv.clip(0,1)-32768))
    assert vals.min()>=-32768 and vals.max()<=32767
    packed,inverse=np.unique(np.rint(vals).astype('<i2'),axis=0,return_inverse=True)
    assert len(packed)<65536
    indices=inverse.ravel()[data['f']].astype('<u2')
    (folder/(name+'.bin')).write_bytes(struct.pack('<II',len(packed),indices.size)+packed.tobytes()+indices.tobytes())
    # Texture indices, in semantic order, come from the GLB material.
    indices=np.asarray(data['maps'] if 'maps' in data else [1,0,2])
    images=[Image.open(path.with_name(path.stem+'_'+str(i)+'.img')).convert('RGB') for i in indices]
    size=1536 if name=='bezel' else 1024
    base,normal,mr=[im.resize((size,size),Image.Resampling.LANCZOS) for im in images]
    base.save(folder/(name+'.webp'),quality=90,method=6)
    # Tangent XY, roughness, metal
    Image.merge('RGBA',(*normal.split()[:2],*mr.split()[1:])).save(folder/(name+'-pbr.webp'),quality=86,method=6)
    print(name,len(packed),'vertices',len(data['f']),'triangles',v.min(0),v.max(0))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('name',choices=['bezel','module'])
    args=parser.parse_args()
    pack(args.source,args.name,Path(__file__).resolve().parents[2]/'studies/ashfall')
