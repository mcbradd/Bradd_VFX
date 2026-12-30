"""Tileable data map. R dirt and pitting, G scratches, B warp and weave."""
from pathlib import Path
import numpy as np,cv2
rng=np.random.default_rng(71442)
N=1024
y,x=np.mgrid[:N,:N].astype(np.float32)
def noise(n):
    values=rng.normal(size=(n,n)).astype(np.float32)
    return cv2.remap(values,x*n/N,y*n/N,cv2.INTER_CUBIC,borderMode=cv2.BORDER_WRAP)
field=sum(noise(2**i)*w for i,w in enumerate([0,0,0,.25,.31,.43,.46,.54,.5,.5,.54]))
dust=.50+field*.144
wear=np.zeros((N,N),np.uint8)
for i in range(510):
    a,b=rng.integers([0,0],[N,N])
    theta=rng.random()*np.pi
    length=rng.uniform(1,8)**2
    dx,dy=np.array([np.cos(theta)*length,np.sin(theta)*length],int)
    for j in range(rng.integers(1,5)):
        q,r=rng.integers(-6,7,2)
        color=int(rng.uniform(.25,1)*255)
        for u in (-N,0,N):
            for v in (-N,0,N):
                p=(a+q+u,b+r+v)
                if -66<p[0]<N+66 and -66<p[1]<N+66:
                    cv2.line(wear,p,(p[0]+dx,p[1]+dy),color,1,cv2.LINE_AA)
wear=wear.astype(float)/255
for _ in range(4):
    holes=field>rng.uniform(2.28,2.63)
    wear=np.maximum(wear,holes*cv2.dilate((noise(128)>.45).astype(np.float32),np.ones((4,4))))
warp=np.pi*.5*(x+y)
weft=np.pi*.5*(x-y)
fabric=.5+.22*(np.sin(warp)+np.cos(weft))+.036*field
rgb=np.stack([dust,wear,fabric],axis=-1)
path=Path('studies/ashfall/surface-detail.webp')
assert cv2.imwrite(str(path),np.clip(rgb[:,:,::-1]*255,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,92])
print(path,path.stat().st_size)
