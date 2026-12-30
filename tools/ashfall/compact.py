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
    small=cv.resize(image,None,fx=.5,fy=.5,interpolation=cv.INTER_AREA)
    if not cv.imwrite(str(target/path.name),small,[cv.IMWRITE_WEBP_QUALITY,89]):
        raise IOError(path)
    return image.size,small.size

if __name__=='__main__':
    target.mkdir(exist_ok=True)
    pages=[root/'basalt-near.webp',root/'basalt-far.webp',root/'atmosphere.webp',root/'hatch-front.webp',*root.glob('suit-*.webp')]
    with ThreadPoolExecutor(3) as pool:
        print('Native and compact chart bytes before driver expansion',*[sum(x) for x in zip(*pool.map(convert,pages))])
