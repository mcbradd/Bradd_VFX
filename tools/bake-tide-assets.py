"""Offline donor transfer. Run in a separate Python 3.10 venv with
numpy scipy opencv-python-headless libigl xatlas fast-simplification.
"""
from pathlib import Path
import json
import cv2
import fast_simplification as simplify
import igl
import numpy as np
import xatlas
from scipy.ndimage import distance_transform_edt

root=Path(__file__).resolve().parents[1]/'studies/lab/assets'
out=root/'tide'
out.mkdir(exist_ok=True)

def unit(a):
    return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1.e-10)

def basis(v,f,uv,n):
    a,b,c=uv[f].transpose(1,0,2)
    x,y,z=v[f].transpose(1,0,2)
    d,e=b-a,c-a
    det=d[:,0]*e[:,1]-d[:,1]*e[:,0]
    tangents=[]
    for direction in ((y-x)*e[:,1:2]-(z-x)*d[:,1:2], (z-x)*d[:,:1]-(y-x)*e[:,:1]):
        t=np.zeros_like(v)
        np.add.at(t,f.ravel(),np.repeat(unit(direction)*np.sign(det[:,None]),3,axis=0))
        tangents.append(t)
    t=unit(tangents[0]-n*(tangents[0]*n).sum(1,keepdims=True))
    b=np.cross(n,t)
    b*=np.where((b*tangents[1]).sum(1,keepdims=True)<0,-1,1)
    return np.stack([t,b,n],axis=1)

def donor(name):
    d=json.loads((root/(name+'.gltf')).read_text())
    raw=(root/(name+'.bin')).read_bytes()
    m=d['meshes'][0]['primitives'][0]
    def get(i):
        ac=d['accessors'][i]
        view=d['bufferViews'][ac['bufferView']]
        return np.frombuffer(raw, '<f' if ac['componentType']==5126 else '<u2',
            offset=view.get('byteOffset',0),count=view['byteLength']//(4 if ac['componentType']==5126 else 2)).reshape(ac['count'],-1)
    v,n,uv=[get(m['attributes'][key]).astype(float) for key in ['POSITION','NORMAL','TEXCOORD_0']]
    f=get(m['indices']).reshape(-1,3).astype(np.int64)
    colors=get(m['attributes']['COLOR_0'])[:,:3] if 'COLOR_0' in m['attributes'] else np.ones_like(v)
    return v,f,uv,basis(v,f,uv,n),colors

def simplify_mesh(v,f,goal):
    _,index,reverse=np.unique(np.round(v,7),axis=0,return_index=True,return_inverse=True)
    vs,fs=simplify.simplify(v[index],reverse.reshape(-1)[f].astype('i'),target_count=goal,agg=6)
    vs=(vs-vs.min(0))/np.ptp(vs,axis=0)*np.ptp(v,axis=0)+v.min(0)
    fs=fs.astype(np.int64)
    ns=igl.per_vertex_normals(vs,fs)
    atlas=xatlas.Atlas()
    atlas.add_mesh(vs.astype('f'),fs.astype('I'))
    opt=xatlas.PackOptions()
    opt.resolution=768
    opt.padding=7
    atlas.generate(pack_options=opt)
    remap,faces,uv=atlas[0]
    low,normal=vs[remap],ns[remap]
    return low,faces.astype(np.int64),uv.astype(float),basis(low,faces,uv,normal)

def silhouette(v,f,low,tri):
    scores=[]
    center=(v.min(0)+v.max(0))/2
    for a in np.arange(8)*np.pi/4:
        for b in [.05,.65,1.25]:
            axes=np.array([[np.cos(a),0,-np.sin(a)],[-np.sin(a)*np.sin(b),np.cos(b),-np.cos(a)*np.sin(b)]])
            def mask(p,t):
                pix=np.rint((p-center)@axes.T*340/np.ptp(v,axis=0).max()+256).astype('i')
                target=np.zeros((512,512),np.uint8)
                for poly in pix[t]:
                    cv2.fillConvexPoly(target,poly,1)
                return target
            a1,b1=mask(v,f),mask(low,tri)
            scores.append((a1&b1).sum()/(a1|b1).sum())
    return [round(float(q),4) for q in (min(scores),np.mean(scores))]

def jpeg(file,image):
    # Images are RGB throughout sampling and BGR only at the OpenCV boundary.
    pixels=np.rint(np.clip(image,0,1)*255).astype('B')
    assert cv2.imwrite(str(out/file),pixels[:,:,::-1],[cv2.IMWRITE_JPEG_QUALITY,94,
        cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444,
        cv2.IMWRITE_JPEG_PROGRESSIVE,1,cv2.IMWRITE_JPEG_OPTIMIZE,1])

def interpolate(samples,indices,weights):
    return np.einsum('ij,ij...->i...',weights,samples[indices])

def transfer(name,asset,high,low,res):
    v,f,tex,frame,colors=high
    p,faces,uv,local=low
    chart=np.full((res,res),-1,'i')
    for i,poly in enumerate(np.rint((uv[faces]*res-.5)*16).astype('i')):
        cv2.fillConvexPoly(chart,poly,i,shift=4)
    j,k=np.where(chart>=0)
    lowtri=faces[chart[j,k]]
    q=np.stack([k+.5,j+.5],1)/res
    mat=uv[lowtri]
    weights=igl.barycentric_coordinates(q,mat[:,0],mat[:,1],mat[:,2])
    weights=np.clip(weights,0,1)
    weights/=weights.sum(1,keepdims=True)
    samples=interpolate(p,lowtri,weights)
    distance,which,foot=igl.point_mesh_squared_distance(samples,v,f)
    ix=f[which]
    bary=igl.barycentric_coordinates(foot,v[ix[:,0]],v[ix[:,1]],v[ix[:,2]])
    coords=interpolate(tex,ix,bary)
    padding=tuple(distance_transform_edt(chart<0,return_indices=True,return_distances=False))
    for src,dst in [('diff','base'),('nor_gl','normal'),('arm','orm')]:
        img=cv2.imread(str(root/'textures'/f'{name}_{src}_1k.jpg'))[:,:,::-1]
        # Smaller strips keep OpenCV below its signed-short remap dimension limit.
        px=np.concatenate([cv2.remap(img,chunk[:,None,:],None,cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)[:,0]
             for chunk in np.array_split((coords*img.shape[0]-.5).astype('f'),1+len(j)//16000)])/255.
        if src=='nor_gl':
            world=unit(np.einsum('ij,ijk->ik',px*2-1,interpolate(frame,ix,bary)))
            tangent=unit(np.einsum('ik,ijk->ij',world,interpolate(local,lowtri,weights)))
            tangent[:,2]=np.maximum(tangent[:,2],.04)
            px=unit(tangent)*.5+.5
        elif src=='diff':
            px*=np.maximum(interpolate(colors,ix,bary),0)**(1/2.2)
        else:
            px[:,2]=0
        target=np.zeros((res,res,3),dtype='f')
        target[j,k]=np.nan_to_num(px)
        jpeg(asset+'-'+dst+'.jpg',target[padding])
    return round(float(np.sqrt(np.quantile(distance,.95))/np.ptp(v,axis=0).max()),5)

def save(asset,low):
    p,faces,uv,frame=low
    normal=frame[:,2]
    handed=np.where((np.cross(normal,frame[:,0])*frame[:,1]).sum(1,keepdims=True)<0,-1,1)
    tan=np.hstack([frame[:,0],handed])
    raw=bytearray()
    views=[]
    ac=[]
    for data,kind in [(p,'VEC3'),(normal,'VEC3'),(uv,'VEC2'),(tan,'VEC4'),(faces.ravel(),'SCALAR')]:
        idx=kind=='SCALAR'
        b=data.astype('<u2' if idx else '<f').tobytes()
        assert np.isfinite(data).all()
        ac.append(dict(bufferView=len(views),componentType=5123 if idx else 5126,count=len(data),type=kind))
        views.append(dict(buffer=0,byteOffset=len(raw),byteLength=len(b)))
        raw.extend(b)
    ac[0].update(min=p.min(0).tolist(),max=p.max(0).tolist())
    (out/(asset+'.bin')).write_bytes(raw)
    gltf=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],
       meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2,TANGENT=3),indices=4,material=0)])],
       materials=[dict(normalTexture=dict(index=1),occlusionTexture=dict(index=2),pbrMetallicRoughness=dict(
            baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=2),metallicFactor=0))],
       accessors=ac,bufferViews=views,buffers=[dict(uri=asset+'.bin',byteLength=len(raw))],
       textures=[dict(source=i) for i in range(3)],images=[dict(uri=asset+'-'+k+'.jpg') for k in ['base','normal','orm']])
    (out/(asset+'.gltf')).write_text(json.dumps(gltf,separators=(',',':')))

metrics={}
for name,asset,count,res in [('rock_07','blade',1250,1024),('rock_09','shelf',1100,1024),('rock_09','chip',36,256)]:
    high=donor(name)
    low=simplify_mesh(*high[:2],count)
    score=silhouette(*high[:2],*low[:2])
    error=transfer(name,asset,high,low,res)
    metrics[asset]=dict(original=len(high[1]),faces=len(low[1]),silhouette_min_mean=score,donor_error_p95=error)
    print(asset,metrics[asset],flush=True)
    save(asset,low)
(out/'audit.json').write_text(json.dumps(metrics,indent=2))

# Seamless, material-space sand. Keep the camera and direct light out of the bake.
def sand():
    n=512
    rng=np.random.default_rng(831)
    def periodic(freq):
        a=rng.standard_normal((freq,freq)).astype('f')
        y,x=np.indices((n,n),dtype='f')*freq/n
        return cv2.remap(a,x,y,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
    broad=periodic(6)
    fine=periodic(149)
    powder=periodic(n)
    height=.7*broad+.24*periodic(38)+.19*fine+.09*powder
    dx,dy=[np.roll(height,-1,k)-np.roll(height,1,k) for k in (1,0)]
    normal=unit(np.stack([-dx,dy,np.ones_like(dx)],axis=-1))
    pigment=np.clip(.86+.09*broad+.078*fine+.13*powder,.16,1.2)
    ao=np.clip(.91+.06*fine+.05*powder,.4,1)
    jpeg('sand-base.jpg',pigment[:,:,None]*np.array([.66,.56,.4]))
    jpeg('sand-normal.jpg',normal*.5+.5)
    jpeg('sand-orm.jpg',np.stack([ao,.84+.047*fine,np.zeros_like(ao)],axis=-1))
sand()
