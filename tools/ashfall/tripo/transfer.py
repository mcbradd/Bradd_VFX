"""Transfer contact shadow and fine cavity to the supplied UVs. Preserve the artist's normal bake."""
from inputs import *
from numba import njit
from scipy.ndimage import distance_transform_edt
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

@njit
def raster(uv,faces,xyz,normal,size):
    field=np.zeros((size,size,6),np.float32)
    for i,j,k in faces:
        a,b=uv[i]*size-.5
        c,d=uv[j]*size-.5
        e,g=uv[k]*size-.5
        det=(a-e)*(d-g)-(c-e)*(b-g)
        if abs(det)<1.e-6:continue
        for y in range(max(0,int(min(b,d,g))), min(size,int(max(b,d,g))+1)):
            for x in range(max(0,int(min(a,c,e))), min(size,int(max(a,c,e))+1)):
                u=((x-e)*(d-g)-(c-e)*(y-g))/det
                v=((a-e)*(y-g)-(x-e)*(b-g))/det
                w=1-u-v
                if min(u,v,w)<-1.e-5:continue
                for q in range(3):
                    field[y,x,q]=xyz[i,q]*u+xyz[j,q]*v+xyz[k,q]*w
                    field[y,x,q+3]=normal[i,q]*u+normal[j,q]*v+normal[k,q]*w
    return field

def normalize(x):
    return x/np.maximum(1e-8,np.linalg.norm(x,axis=-1,keepdims=True))

def bake(low,high,out):
    suit=Suit(low)
    _,_,attrs,faces=mesh(high,HIGH)
    # Both exports are in the same A-pose with a slight scale disparity.
    positions=attrs['POSITION']*suit.points[:,1].max().astype('f')
    triangles=positions[faces]
    scene=rtcore_scene.EmbreeScene()
    model=TriangleMesh(scene,triangles)
    size=2048
    field=raster(suit.uv,suit.faces,suit.points,suit.normals,size)
    valid=np.linalg.norm(field[:,:,3:],axis=2)>.01
    flat=field[valid]
    print('baking',len(flat),'locations',flush=True)
    values=[]
    for i,part in enumerate(np.array_split(flat,12)):
        p=part[:,:3].copy()
        n=normalize(part[:,3:])
        # Project onto the nearest facing patch inside a bounded cage.
        start=p+8*n
        result=scene.run(start,-n,query='DISTANCE')
        ok=(result>=0)&(result<16)
        pos=np.where(ok[:,None],start-result[:,None]*n,p)+n*.45
        t=normalize(np.cross(n,np.eye(3,dtype='f')[np.argmin(abs(n),axis=1)]))
        bi=np.cross(n,t)
        shadow=np.zeros(len(n),'f')
        for k in range(24):
            r=(k+.5)/24
            phi=k*2.39996323
            ray=(n*np.sqrt(1-r)+np.sqrt(r)*(np.sin(phi)*t+np.cos(phi)*bi)).astype('f')
            distance=scene.run(pos,ray,query='DISTANCE')
            distance=np.where(distance<0,1.e6,distance)
            shadow+=.61*np.maximum(0,1-distance/44)**2+.39*np.maximum(0,1-distance/6)**2
        ao=1-.88*(shadow/24)*np.where(ok,1.,.35)
        values.append(ao)
        print(i,round(ok.mean(),4),np.round(np.percentile(ao,[5,50,95]),3),flush=True)
    orm=np.array(Image.fromarray(suit.rgb(2)).resize((size,size),Image.Resampling.LANCZOS))
    orm[:,:,0]=255
    orm[:,:,0][valid]=np.round(np.concatenate(values)*255).astype('u1')
    # Define the physical visor region in the bind pose, away from straps.
    x,y,z=field[:,:,:3].transpose(2,0,1)
    color=np.asarray(Image.fromarray(suit.rgb(1)).resize((size,size),Image.Resampling.LANCZOS))
    glass=valid&(y>1666)&(y<1898)&(z>69)&(abs(x)<118)&(color.max(2)<70)
    orm[:,:,1][glass]=33
    orm[:,:,2][glass]=120
    dist,near=distance_transform_edt(~valid,return_indices=True)
    pad=(dist>0)&(dist<9)
    orm[pad]=orm[near[0][pad],near[1][pad]]
    Image.fromarray(orm).save(out,quality=96,subsampling=0)
    print('occlusion and visor texels',int(valid.sum()),int(glass.sum()))

if __name__=='__main__':
    bake(*map(Path,sys.argv[1:]))
