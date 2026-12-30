"""Extract the garment and collar from the Salt Circuit portrait GLB."""
from pathlib import Path
import argparse
import io
import json
from PIL import Image
import numpy as np
import cv2
import runpy
import struct
from scipy.ndimage import distance_transform_edt

read=runpy.run_path(str(Path(__file__).with_name('salt-portrait.py')))['read']
center=np.array([.009,-.054,.045])
slope=.19
radius=.180


def clip(pos,uv,faces):
    # The neck coupling slopes down toward the chest. The raised life support
    # pack sits behind the coupling and needs a separate clearance plane.
    x,y,z=pos.T
    zone=np.hypot(x-center[0],z-center[2])
    deck=center[1]-slope*(z-center[2])
    pack=np.clip((-z-.105)/.05,0,1)
    shoulder=np.clip((zone-.18)/.045,0,1)
    limit=deck+pack*np.maximum(0,.032-deck)
    limit=np.where(z<-.12,np.maximum(limit,.032*shoulder),limit)
    height=limit-y
    keep=height>=0
    keep_faces=keep[faces].all(axis=1)
    cuts=faces[(keep[faces].any(axis=1))&~keep_faces]
    parts=faces[keep_faces].tolist()
    vertices=pos.tolist()
    texels=uv.tolist()
    edges={}
    for tri in cuts:
        polygon=[]
        for i,a in enumerate(tri):
            b=tri[(i+1)%3]
            if keep[a]:
                polygon.append(a)
            if keep[a]!=keep[b]:
                pair=tuple(sorted((a,b)))
                if pair not in edges:
                    t=height[a]/(height[a]-height[b])
                    edges[pair]=len(vertices)
                    vertices.append(pos[a]+t*(pos[b]-pos[a]))
                    texels.append(uv[a]+t*(uv[b]-uv[a]))
                polygon.append(edges[pair])
        for k in range(1,len(polygon)-1):
            parts.append([polygon[0],polygon[k],polygon[k+1]])
    idx=np.asarray(parts,np.uint32)
    used,remap=np.unique(idx,return_inverse=True)
    return np.asarray(vertices,'f4')[used],np.asarray(texels,'f4')[used],remap.reshape(-1,3).astype('u4')


def collar(pos,uv,faces):
    # Close the cut with a dark compressible gasket and a clear neck opening.
    # The cap uses a reserved texel and the existing metallic-roughness map.
    n=128
    ring=np.arange(n)*np.pi*2/n
    profile=[(.181,-.014),(.184,-.008),(.183,-.003),(.180,0),(.17,0),(.165,-.005),(.146,-.014),(.142,-.048)]
    p=[]
    for r,h in profile:
        x=center[0]+r*np.cos(ring)
        z=center[2]+r*np.sin(ring)
        y=center[1]-slope*(z-center[2])+h
        p.extend(np.stack((x,y,z),axis=1))
    c=len(pos)
    p.append(center+[0,-.048,0])

    tris=[]
    for j in range(len(profile)-1):
        for i in range(n):
            a=c+j*n+i
            b=c+j*n+(i+1)%n
            tris.extend([[a,a+n,b],[b,a+n,b+n]])

    start=c+(len(profile)-1)*n
    for i in range(n):
        tris.append([start+i,c+len(p)-1,start+(i+1)%n])
    return np.vstack([pos,np.asarray(p,'f4')]),np.vstack([uv,np.full((len(p),2),.5,'f4')]),np.vstack([faces,np.asarray(tris,'u4')])


def bake(source,out):
    doc,data,pos,uv,faces,maps=read(source)
    pos,uv,faces=clip(pos,uv,faces)
    n=maps[0].shape[0]
    mask=np.zeros((n,n),np.uint8)
    points=np.round(uv[faces]*n-.5).astype('i4')
    for triangle in points:
        cv2.fillConvexPoly(mask,triangle,1)
    # Copy only texels with a live garment UV. Extend each island with a
    # bounded gutter reconstructed from the same retained texels.
    distance,nearest=distance_transform_edt(mask==0,return_indices=True)
    print('garment',len(pos),len(faces),'bounds',pos.min(0),pos.max(0))
    rawCount=len(pos)
    pos,uv,faces=collar(pos,uv,faces)
    # Fit a top seal to the pack. The narrow raised lip overlaps the
    # clipped rear face without encroaching on the neck opening.
    packStart=len(pos)
    xi=np.linspace(-.212,.212,40)
    zi=np.linspace(-.222,-.135,24)
    grid=np.array([[x,.022+.010*np.clip((z+.210)/.070,0,1)-.012*(abs(x)/.212)**4,z] for z in zi for x in xi],np.float32)
    plate=[]
    for i in range(len(zi)-1):
        for j in range(len(xi)-1):
            a=packStart+i*len(xi)+j
            b=a+len(xi)
            plate.extend([[a,b,a+1],[b,b+1,a+1]])
    pos=np.vstack([pos,grid])
    uv=np.vstack([uv,np.full((len(grid),2),.5,'f4')])
    faces=np.vstack([faces,np.asarray(plate,'u4')])
    key=np.unravel_index(np.argmax(distance),distance.shape)
    if distance[key]<12:raise ValueError('No clear gasket texel')
    uv[rawCount:packStart]=[(key[1]+.5)/n,(key[0]+.5)/n]
    distance[key[0]-24:key[0]+25,key[1]-24:key[1]+25]=0
    key2=np.unravel_index(np.argmax(distance),distance.shape)
    uv[packStart:]=[(key2[1]+.5)/n,(key2[0]+.5)/n]
    maps_out=[]
    for m,neutral,gasket in zip(maps,[(65,63,60),(255,160,0)],[(38,39,38),(255,149,23)]):
        result=np.zeros_like(m)
        result[:]=neutral
        result[distance<=7]=m[tuple(nearest[:,distance<=7])]
        if len(maps_out)==0:
            # Discard any enamel-color residue from charts split by the cut.
            a=result.astype(np.int16)
            remnants=(a[:,:,0]-a[:,:,2]>73)&(a[:,:,1]>90)&(a[:,:,0]>140)
            result[remnants]=[145,135,121]
        ky,kx=key
        result[ky-8:ky+9,kx-8:kx+9]=gasket
        ky,kx=key2
        result[ky-8:ky+9,kx-8:kx+9]=[196,190,180] if len(maps_out)==0 else [255,160,0]
        maps_out.append(result)
    payload=bytearray()
    for i,arr in enumerate((pos,faces,uv)):
        data=arr.tobytes()
        doc['bufferViews'][i].update(byteOffset=len(payload),byteLength=len(data))
        doc['accessors'][i]['count']=arr.size if i==1 else len(arr)
        payload.extend(data)
    doc['accessors'][0].update(min=pos.min(0).tolist(),max=pos.max(0).tolist())
    for i,m in enumerate(maps_out):
        buf=io.BytesIO()
        Image.fromarray(m).save(buf,'WEBP',lossless=True,method=5)
        data=buf.getvalue()
        doc['bufferViews'][3+i].update(byteOffset=len(payload),byteLength=len(data))
        payload.extend(data+b'\0'*(-len(data)%4))
    doc['buffers'][0]['byteLength']=len(payload)
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(payload),len(header),b'JSON')+header+struct.pack('<I4s',len(payload),b'BIN\0')+payload)
    print(out,out.stat().st_size)


if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('source',type=Path)
    args.add_argument('output',type=Path)
    opt=args.parse_args()
    bake(opt.source,opt.output)
