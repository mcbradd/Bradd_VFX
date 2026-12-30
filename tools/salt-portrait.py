"""Rebuild the portrait GLB from the local Pixal mesh and its 1024 px source mask."""
import argparse
import io
import json
from pathlib import Path
import struct
import cv2
import numpy as np
from PIL import Image


def read(path):
    raw=path.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+size])
    data=raw[28+size:]
    def view(i):
        v=doc['bufferViews'][i]
        start=v.get('byteOffset',0)
        return data[start:start+v['byteLength']]
    prim=doc['meshes'][0]['primitives'][0]
    def attr(i,dim):
        a=doc['accessors'][i]
        dt={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
        return np.frombuffer(view(a['bufferView']),dt,offset=a.get('byteOffset',0),count=a['count']*(dim if a['type']!='SCALAR' else 1)).reshape(-1,dim)
    pos=attr(prim['attributes']['POSITION'],3)
    uv=attr(prim['attributes']['TEXCOORD_0'],2)
    triangles=attr(prim['indices'],3)
    maps=[np.asarray(Image.open(io.BytesIO(view(i['bufferView']))).convert('RGB')) for i in doc['images']]
    return doc,data,pos,uv,triangles,maps


from scipy.ndimage import distance_transform_edt


def bake(path,mask_path,output):
    doc,data,pos,uv,faces,maps=read(path)
    if len(pos)!=123744 or len(faces)!=179996 or maps[0].shape!=(2048,2048,3):
        raise ValueError("Expected the Salt Circuit portrait export")

    pos=pos.copy()
    source=cv2.imread(str(mask_path))[:,:,::-1]
    if source.shape != (1024,1024,3):
        raise ValueError('Expected a 1024px source mask')
    # Source coordinates measured on the original mask at 1024px.
    sx=(pos[:,0]-.006)*1019+512
    sy=(.392-pos[:,1])*1019+72
    x,y,z=sx,sy,pos[:,2]
    def ease(t):
        t=t.clip(0,1)
        return t*t*(3-2*t)
    def gauss(cx,cy,wx,wy):
        return np.exp(-((x-cx)/wx)**2-((y-cy)/wy)**2)
    # Reconstruct the facial profile in the original helmet opening.
    skin=ease((z-.10)/.060)*ease((512-y)/44)*ease((y-208)/31)
    skin*=ease((1.32-((x-516)/151)**2-((y-348)/144)**2)/.55)
    surface=.247-.0000037*(x-516)**2-.0000013*(y-327)**2
    surface+=.004*gauss(516,257,80,38)
    surface+=.005*gauss(516,413,44,29)
    surface+=.011*gauss(516,342,19,46)+.015*gauss(516,367,18,20)
    surface+=.011*(gauss(501,376,12,12)+gauss(531,376,12,12))
    surface-=.004*(gauss(503,383,7,6)+gauss(529,383,7,6))
    surface+=.009*gauss(516,419,34,9)+.013*gauss(516,434,30,9)
    surface-=.005*gauss(516,426,35,4)
    surface+=.013*gauss(516,461,49,26)
    for cx in [464,568]:
        surface-=.022*gauss(cx,324,42,34)
        surface+=.015*gauss(cx,326,26,14)
        surface+=.009*gauss(cx,298,39,17)
        surface+=.012*gauss(cx,360,42,25)
    pos[:,2]+=np.clip(surface-z,-.06,.065)*skin
    # Rasterize the original UV charts with interpolated positions.
    n=2048
    atlas=np.zeros((n,n,3),np.float32)
    coords=uv*n-.5
    values=np.column_stack([sx,sy,z]).astype('f4')
    selected=np.where((sx[faces].mean(1)>335)&(sx[faces].mean(1)<697)&(sy[faces].mean(1)>175)&(sy[faces].mean(1)<505)&(z[faces].mean(1)>.11))[0]
    for face in faces[selected]:
        xy=coords[face]
        x0,y0=np.maximum(0,np.floor(xy.min(0))).astype(int)
        x1,y1=np.minimum(n-1,np.ceil(xy.max(0))).astype(int)
        uv0,uv1,uv2=xy
        a,b=uv1-uv0,uv2-uv0
        det=a[0]*b[1]-a[1]*b[0]
        if abs(det)<1e-7:continue
        row,col=np.mgrid[y0:y1+1,x0:x1+1]
        u=((col-uv0[0])*b[1]-(row-uv0[1])*b[0])/det
        v=((row-uv0[1])*a[0]-(col-uv0[0])*a[1])/det
        inside=(u>=-.001)&(v>=-.001)&(u+v<=1.001)
        atlas[row[inside],col[inside]]=values[face[0]]+u[inside,None]*(values[face[1]]-values[face[0]])+v[inside,None]*(values[face[2]]-values[face[0]])
    x,y,z=atlas.transpose(2,0,1)
    # The donor front is close to orthographic, with slight feature offsets.
    pixx=518+(x-516)*.99
    for cx in (464,568):
        # Compress the iris width and turn the gaze toward the far horizon.
        iris=gauss(cx,325,21,13)
        pixx+=iris*(5.4+.14*(x-cx))
    pixy=324+(y-324)*.99+4*np.exp(-((y-409)/62)**2)
    for cx in (464,568):
        pixy-=1.2*gauss(cx,325,33,15)
    pixx-=.09*(x-516)*gauss(516,426,76,32)
    src=cv2.remap(source,pixx,pixy,cv2.INTER_CUBIC)
    # Suppress photographed glare in the sclera and let the reflective
    # clearcoat supply the moving catchlight.
    eyes=gauss(464,325,30,12)+gauss(568,325,30,12)
    src=np.uint8(np.clip(src*(1-.20*eyes[...,None]),0,255))
    src=np.uint8(np.clip(src*(1-.28*gauss(516,241,109,27)[...,None]),0,255))
    # Darken the recessed coif while protecting the helmet's outer ring.
    coif=ease((1.1-((x-518)/112)**2-((y-354)/141)**2)/.22)
    src=np.uint8(np.clip(src*(.66+.34*coif[...,None]),0,255))
    # Preserve dark inner seals and aged enamel around the portrait.
    r=((x-518)/158)**2+((y-348)/153)**2
    weight=ease((1.12-r)/.18)*ease((z-.113)/.042)
    weight*=ease((501-y)/23)
    weight*=ease((y-198)/18)
    weight*=ease((x-350)/32)*ease((684-x)/32)
    mask=weight>.001
    dist,idx=distance_transform_edt(~mask,return_indices=True)
    weight=weight[tuple(idx)]*np.clip(1-(dist-2)/4,0,1)
    src=src[tuple(idx)]
    result=np.uint8(np.clip(maps[0]*(1-weight[...,None])+src*weight[...,None],0,255))
    orm=maps[1].copy()
    orm[:,:,1]=np.uint8(orm[:,:,1]*(1-weight)+weight*141)
    orm[:,:,2]=np.uint8(orm[:,:,2]*(1-weight))
    binary=bytearray(data[:doc['bufferViews'][3]['byteOffset']])
    binary[:pos.nbytes]=pos.tobytes()
    for i,img in enumerate([result,orm]):
        buf=io.BytesIO()
        Image.fromarray(img).save(buf,'WEBP',lossless=True,method=5)
        packed=buf.getvalue()
        doc['bufferViews'][3+i].update(byteOffset=len(binary),byteLength=len(packed))
        doc['images'][i]['mimeType']='image/webp'
        binary.extend(packed+b'\0'*(-len(packed)%4))
    for texture in doc['textures']:
        texture['extensions']={'EXT_texture_webp':{'source':texture.pop('source')}}
    doc['extensionsUsed']=doc['extensionsRequired']=['EXT_texture_webp']
    doc['buffers'][0]['byteLength']=len(binary)
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    out=output
    out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON')+header+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
    print(out,out.stat().st_size)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mesh',type=Path)
    parser.add_argument('mask',type=Path)
    parser.add_argument('output',type=Path)
    args=parser.parse_args()
    bake(args.mesh,args.mask,args.output)
