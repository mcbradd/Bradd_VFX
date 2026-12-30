"""Lower residency material charts for coarse pointers and smaller GPUs.
Build from the native material pages after performer.py and valley.py.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import cv2 as cv

root=Path(__file__).resolve().parents[2]/'studies'/'ashfall'
target=root/'compact'
def convert(path):
    image=cv.imread(str(path),cv.IMREAD_UNCHANGED)
    # Preserve thin radial fissures and recover micro-contrast lost when
    # the offline area filter and bilinear sampler act on the same texels.
    hatch=path.name=='hatch-front.webp'
    scale=.75 if hatch else .5
    small=cv.resize(image,None,fx=scale,fy=scale,interpolation=cv.INTER_AREA)
    if path.name!='atmosphere.webp':
        gain=.32 if hatch else .61
        rgb=small[:,:,:3].copy()
        small[:,:,:3]=cv.addWeighted(rgb,1+gain,cv.GaussianBlur(rgb,(5,5),.78),-gain,0)
    if max(small.shape[:2])>2048:
        raise ValueError(f'Compact texture exceeds baseline dimensions {path.name}')
    if not cv.imwrite(str(target/path.name),small,[cv.IMWRITE_WEBP_QUALITY,89]):
        raise IOError(path)
    return image.size,small.size

if __name__=='__main__':
    target.mkdir(exist_ok=True)
    pages=[root/'basalt-near.webp',root/'basalt-far.webp',root/'atmosphere.webp',root/'hatch-front.webp',*root.glob('suit-*.webp')]
    with ThreadPoolExecutor(3) as pool:
        print('Native and compact chart bytes before driver expansion',*[sum(x) for x in zip(*pool.map(convert,pages))])
