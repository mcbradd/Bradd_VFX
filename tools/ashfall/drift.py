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
        pair.append(np.clip(np.rint(low*4)+128,1,255).astype(np.uint8))
    return np.hstack(pair)

if __name__=='__main__':
    with ThreadPoolExecutor(6) as pool:
        pages=list(pool.map(drift,range(361)))
    grid=np.vstack([np.hstack(pages[i:i+19]) for i in range(0,361,19)])
    grid=np.vstack([grid.reshape(684,19,160,2)[:,:,k:k+80].reshape(684,1520,2) for k in (0,80)])
    assert cv.imwrite(str(OUT/'advection.png'),cv.merge([np.zeros_like(grid[:,:,0]),grid[:,:,1],grid[:,:,0]]),
                      [cv.IMWRITE_PNG_COMPRESSION,9])
