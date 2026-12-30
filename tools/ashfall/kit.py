"""Make the independent suit material library for hidden flanks and endcaps."""
from pathlib import Path
import sys
import cv2 as cv
import numpy as np
src=Path(sys.argv[1])/'frames'
out=Path(__file__).resolve().parents[2]/'studies'/'ashfall'
def chart(frame,quad):
 a=cv.imread(str(src/f'{frame:03}.png'))
 matrix=cv.getPerspectiveTransform(np.float32(quad),np.float32([[0,0],[255,0],[255,255],[0,255]]))
 return cv.warpPerspective(a,matrix,(256,256))
def rect(f,x,y,w,h):
 return chart(f,[(x,y),(x+w,y),(x+w,y+h),(x,y+h)])
tiles=[
 rect(0,612,436,88,83),
 chart(0,[(704,62),(751,66),(683,150),(625,113)]),
 chart(0,[(738,506),(802,492),(815,602),(750,610)]),
 chart(0,[(756,254),(839,296),(769,389),(711,350)]),
 rect(0,548,53,238,224),rect(140,579,427,57,35),
 rect(0,867,327,76,132),rect(0,669,116,105,111),
 rect(0,889,291,64,73),rect(0,599,628,94,68),
 chart(0,[(598,410),(571,536),(436,500),(463,398)]),
 rect(140,574,480,82,64),rect(0,770,614,71,78),
 rect(0,564,132,72,82),rect(140,555,544,122,56),rect(0,275,394,62,48)]
atlas=np.vstack([np.hstack(tiles[i:i+4]) for i in (0,4,8,12)])
cv.imwrite(str(out/'surfaces.webp'),atlas,[cv.IMWRITE_WEBP_QUALITY,96])
