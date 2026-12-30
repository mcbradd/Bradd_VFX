"""Fit the local Pixal head in helmet coordinates. Bake skin and diffusion attributes."""
from pathlib import Path
import numpy as np,cv2,sys,runpy,struct,json,io
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt
from PIL import Image
read=runpy.run_path(str(Path(__file__).with_name('salt-portrait.py')))['read']

def ease(a):
    a=np.clip(a,0,1)
    return a*a*(3-2*a)

def unit(v):
    return v/np.maximum(1e-10,np.linalg.norm(v,axis=1,keepdims=True))

def bake(mesh,photo,out):
    doc,data,raw,uv,faces,images=read(mesh)
    assert raw.shape==(137184,3) and faces.shape==(224994,3)
    x,y,z=raw.T
    p=np.stack([.01+(x-.005)*.508,.145+(y-.033)*.433,.107+z*.54],axis=-1)
    # Preserve the cranium and nape behind the collar.
    p[:,2]-=.025*ease((-.16-y)/.17)*ease(z/.2)
    p[:,0]=.01+(p[:,0]-.01)*(1-.34*ease((-.352-y)/.14))
    X,Y,Z=p.T
    # Keep the eye bed just behind the sclera, with a continuous orbital rim.
    for side in [-1,1]:
        u=(X-.01)*side-.047
        v=Y-.145-side*.0009
        r=np.hypot(u,v)
        bed=.184+np.sqrt(np.maximum(.00001,.032**2-r*r))-.00042-.18*u
        blend=ease((1-(u/.031)**2-(v/.023)**2)/.53)*ease((z-.105)/.065)
        Z+=blend*(bed-Z)
    unique,rev=np.unique(p,axis=0,return_inverse=True)
    rev=rev.ravel()
    tri=rev[faces]
    a,b,c=unique[tri].transpose(1,0,2)
    normals=np.cross(b-a,c-a)
    vertex=np.zeros_like(unique)
    for j in range(3):np.add.at(vertex,tri[:,j],normals)
    vertex=unit(vertex)
    tree=cKDTree(unique)
    def diffuse(sigma):
        # Geometric neighbourhood in scan metres. Reject opposing walls.
        accum=[]
        for i in range(0,len(unique),4096):
            points=unique[i:i+4096]
            dist,ind=tree.query(points,k=64,workers=4)
            adjacent=vertex[ind]
            facing=np.sum(adjacent*vertex[i:i+4096,None],axis=2)
            weight=np.exp(-.5*(dist/sigma)**2)*ease((facing-.025)/.44)
            accum.append(unit(np.sum(adjacent*weight[...,None],axis=1)))
        return np.concatenate(accum)[rev].astype('<f4')
    binary=bytearray(data[:doc['bufferViews'][3]['byteOffset']])
    binary[:p.nbytes]=p.tobytes()
    doc['accessors'][0].update(min=p.min(0).tolist(),max=p.max(0).tolist())
    for key,arr in [('NORMAL',vertex[rev]),('_SHALLOW',diffuse(.0021)),('_DEEP',diffuse(.0057))]:
        doc['meshes'][0]['primitives'][0]['attributes'][key]=len(doc['accessors'])
        doc['accessors'].append(dict(bufferView=len(doc['bufferViews']),componentType=5126,count=len(p),type='VEC3'))
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=arr.nbytes,target=34962))
        binary.extend(arr.tobytes())
    # Project the neutral portrait into the scan UV charts, keeping the rear bake.
    n=2048
    atlas=np.zeros((n,n,3),np.float32)
    coords=uv*n-.5
    selected=np.flatnonzero((z[faces].max(1)>.11)&(y[faces].min(1)<.26)&(y[faces].max(1)>-.31))
    for face in faces[selected]:
        xy=coords[face]
        x0,y0=np.maximum(0,np.floor(xy.min(0))).astype(int)
        x1,y1=np.minimum(n-1,np.ceil(xy.max(0))).astype(int)
        origin=xy[0]
        a,b=xy[1:]-origin
        det=a[0]*b[1]-a[1]*b[0]
        if abs(det)<1e-7:continue
        row,col=np.mgrid[y0:y1+1,x0:x1+1]
        i=((col-origin[0])*b[1]-(row-origin[1])*b[0])/det
        j=((row-origin[1])*a[0]-(col-origin[0])*a[1])/det
        inside=(i>=-.001)&(j>=-.001)&(i+j<=1.001)
        v0,v1,v2=raw[face]
        atlas[row[inside],col[inside]]=v0+i[inside,None]*(v1-v0)+j[inside,None]*(v2-v0)
    x,y,z=atlas.transpose(2,0,1)
    sx=510+(x-.005)*1235
    sy=489+(.033-y)*1315
    source=np.array(Image.open(photo).convert('RGB'))
    assert source.shape==(1024,1024,3)
    Y,X=np.mgrid[:1024,:1024]
    # Remove the baked catchlight and eye colour under the independent lids.
    t=(np.abs(X-509)-113)/50
    arc=np.clip(1-t*t,0,1)**.85
    seam=498-4*t-np.sign(X-509)*1.8
    sockets=(abs(t)<1.06)&(Y>seam-24*arc-2)&(Y<seam+13*arc+1)
    # Remap actual upper and lower lid colour into two continuous ribbons.
    V,U=np.mgrid[0:128,0:512].astype('f')
    t=(U%256)/127.5-1
    arc=np.clip(1-t*t,0,1)**.83
    sign=np.where(U<256,-1,1)
    axis=509+(113+48*t)*sign
    edge=496.8-4*t-1.9*sign
    shift=np.where(V<64,-22*arc-(64-V)*.40,14*arc+(V-64)*.39)
    lids=cv2.remap(source,axis.astype('f'),(edge+shift).astype('f'),cv2.INTER_CUBIC)
    # Reconstruct the inner lid surface from the fold, avoiding stretched lashes.
    skin=cv2.GaussianBlur(lids[9:35],(9,9),2.1)
    for j in range(20,64):
        k=ease((j-20)/32)
        lids[j]=np.clip(lids[j]*(1-k)+k*skin[(j-18)%26]*[1.06,.98,.94],0,255)
    Image.fromarray(lids).save(out.with_name('eyelids.webp'),lossless=True)
    source=cv2.inpaint(source,np.uint8(sockets)*255,4,cv2.INPAINT_TELEA)
    # Remove low frequency illumination bias, retain freckles and local lip colour.
    lum=cv2.cvtColor(source,cv2.COLOR_RGB2GRAY).astype('f')
    low=cv2.GaussianBlur(lum,(0,0),29)
    flat=np.clip((166/np.maximum(60,low))**.62,.74,1.40)
    detail=np.clip(lum-cv2.GaussianBlur(lum,(0,0),1.4),-14,14)
    rgb=np.clip((source.astype(float)+detail[...,None]*.30)*flat[...,None]*[.96,.937,.922],0,255).astype('uint8')
    albedo=cv2.remap(rgb,sx,sy,cv2.INTER_CUBIC)
    w=ease((z-.12)/.069)*ease((.214-abs(x-.005))/.046)*ease((.245-y)/.08)*ease((y+.253)/.058)*ease((z-.178)/.039+.90*ease((y+.167)/.058))
    dist,idx=distance_transform_edt(w<=0,return_indices=True)
    w=w[tuple(idx)]*np.clip(1-(dist-2)/3,0,1)
    # Remove desaturated light patches on the brow and at the jaw seam.
    mixed=images[0].astype('f')
    grey=(mixed[:,:,0]-mixed[:,:,1]<23)&(mixed[:,:,0]>92)
    mixed[grey]*=np.array([.81,.56,.46])
    brow=ease((y-.033)/.032)*ease((.138-y)/.037)*ease((abs(x-.005)-.126)/.026)*ease((.224-abs(x-.005))/.043)*ease((z-.10)/.065)
    mixed*=1-brow[...,None]*[.17,.24,.27]
    base=np.uint8(np.clip(mixed*(1-w[...,None])+albedo[tuple(idx)]*w[...,None],0,255))
    orm=images[1].copy()
    orm[:,:,1]=np.uint8(orm[:,:,1]*(1-w)+w*149)
    orm[:,:,2]=0
    for i,img in enumerate([base,orm]):
        buf=io.BytesIO()
        Image.fromarray(img).save(buf,'WEBP',quality=96,method=5)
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
    out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON')+header+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
    print(out,len(p),len(faces),out.stat().st_size)
if __name__=='__main__':bake(*map(Path,sys.argv[1:]))
