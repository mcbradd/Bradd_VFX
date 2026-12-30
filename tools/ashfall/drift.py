"""Calibrate the material motion of clinker and molten filaments between relief surveys.
Run after valley.py with the same evidence directory. Exports only two pairs
of offsets per grid point, in units of 1/4 pixel on the half-size relief chart.
"""
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from threading import local
from valley import chart, skyline, keys, DIR, OUT, cv, np

cv.setNumThreads(1)
work=local()

def surface(f):
    im=cv.imread(str(DIR/'frames'/f'{f:03}.png'),cv.IMREAD_GRAYSCALE)
    uv=chart(im,skyline(f),288,640)
    return cv.createCLAHE(2,(10,6)).apply(uv)

@lru_cache(maxsize=40)
def base(f):
    return surface(f)

# Refine bright flow features on the actual runtime lattice. Track
# subpixel motion along both banks, discounting particles and occlusions.
grid=np.stack(np.meshgrid(np.arange(640,dtype='f'),np.arange(288,dtype='f')),axis=-1)
def register(src,ref,low):
    def gather(fields):
        return cv.resize(cv.GaussianBlur(fields,(9,9),2.25),(80,36),interpolation=cv.INTER_AREA)
    image=np.dstack([ref,cv.Sobel(ref,cv.CV_32F,1,0,scale=.125),cv.Sobel(ref,cv.CV_32F,0,1,scale=.125)])
    for i in range(4):
        xy=grid+cv.resize(low,(640,288))
        sample=cv.remap(image,xy,None,cv.INTER_LINEAR,borderMode=cv.BORDER_REPLICATE)
        err=src-sample[:,:,0]
        u,v=sample[:,:,1],sample[:,:,2]
        # Robust weights keep the white-hot edges attached to their forks.
        w=(.58+src*.004)/(1+(err/(34-4*i))**2)
        a,b,c=cv.split(gather(cv.merge([u*u*w,u*v*w,v*v*w])))
        x,y=cv.split(gather(cv.merge([u*err*w,v*err*w])))
        a+=5
        c+=5
        den=a*c-b*b
        off=cv.merge([(c*x-b*y)/den,(a*y-b*x)/den])
        low+=.86*np.clip(off,-.92,.92)
    return low

def drift(f):
    if f in keys:
        return np.full((36,160,2),128,np.uint8)
    if not hasattr(work,'tracker'):
        work.tracker=cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_MEDIUM)
        work.tracker.setFinestScale(0)
    i=np.searchsorted(keys,f)
    src=surface(f)
    pair=[]
    for ref in keys[i-1:i+1]:
        v=work.tracker.calc(src,base(ref),None)
        low=cv.resize(v,(80,36),interpolation=cv.INTER_AREA)
        # Clipping keeps large foreground occlusions local. Smooth erroneous
        # motion around the border of the independently animated rig.
        for k in range(2):
            low[:,:,k]=.68*low[:,:,k]+.32*cv.medianBlur(low[:,:,k],3)
        low=register(src,base(ref),low)
        pair.append(np.clip(np.rint(low*4)+128,1,255).astype(np.uint8))
    return np.hstack(pair)

if __name__=='__main__':
    with ThreadPoolExecutor(6) as pool:
        pages=list(pool.map(drift,range(361)))
    grid=np.vstack([np.hstack(pages[i:i+19]) for i in range(0,361,19)])
    grid=np.vstack([grid.reshape(684,19,160,2)[:,:,k:k+80].reshape(684,1520,2) for k in (0,80)])
    assert cv.imwrite(str(OUT/'advection.png'),cv.merge([np.zeros_like(grid[:,:,0]),grid[:,:,1],grid[:,:,0]]),
                      [cv.IMWRITE_PNG_COMPRESSION,9])
