"""Measure emitted color in the clast's own basis and along the wake.
The file wake.bin holds 65 cross sections per exposure, each four signed
shorts. No projection of the hatch, terrain or intact suit is needed.
"""
from pathlib import Path
import sys
import numpy as np
import cv2 as cv
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter1d
from compare import FLIGHT, SMOKE, ROOT, at

source=Path(sys.argv[1])/'frames'
assets=ROOT/'studies'/'ashfall'
rings=[]
glow=np.zeros((1920,1920,4),np.uint8)
clast=np.zeros((1408,1280,3),np.uint8)
D=128
def cut(im,points):
    return cv.remap(im,points.astype('f'),None,cv.INTER_CUBIC,borderMode=cv.BORDER_REPLICATE)
def grid(n):
    return ((np.arange(n)+.5)/n)*2.-1.
def plume(frame,im,center,r):
    path=at(frame,SMOKE).reshape(-1,2)
    if frame<=181:
        path=np.vstack([center,path])
    # Centripetal polyline sampling keeps the descent steep and the crest
    # horizontal. Merge redundant points during the first few exposures.
    lengths=np.hypot(*np.diff(path,axis=0).T)
    t=np.cumsum(np.r_[0.,lengths])
    use=np.r_[True,lengths>1.]
    p=PchipInterpolator(t[use]/t[-1],path[use],axis=0)(np.linspace(0,1,65))
    p=gaussian_filter1d(p,.98,axis=0,mode='nearest')
    tangent=np.gradient(p,axis=0)
    normal=tangent[:,::-1]*[-1.,1.]
    normal/=np.maximum(.001,np.linalg.norm(normal,axis=1,keepdims=True))
    u=np.linspace(0,1,65)
    limit=np.interp(frame,[111,120,131,144,155,165,174,181,195],[20,42,46,52,61,67,86,103,116])
    radius=limit*(1.-u*.17)
    # A visible opening encloses the end of the glowing clast.
    if frame<182:
        radius+=np.maximum(0.,r*1.35-radius)*np.exp(-u*8.)
    ring=np.column_stack((p,normal*radius[:,None]))
    rings.append(np.rint(ring*16))
    v=(np.arange(384)+.5)/384
    strip=np.stack([np.interp(v,u,col) for col in ring.T],-1)
    pixels=strip[:,None,:2]+grid(96)[None,:,None]*strip[:,None,2:]
    colors=cut(im,pixels)
    across=np.abs(grid(96))[None,:]
    x,y=pixels.transpose(2,0,1)
    opacity=np.clip((1.-across)*3.4,0,1)*np.clip((1-v[:,None])*14,0,1)
    if frame<182:
        dist=np.linalg.norm(pixels-center,axis=2)
        opacity*=np.clip((dist/r-.94)*14.,0,1)
        if frame>=177:
            opacity*=np.clip((x-236.)/53.,0,1)
    else:
        opacity*=np.clip(v[:,None]*17,0,1)*np.clip((x-332.)/80.,0,1)
    opacity*=np.clip((y+1)/4.,0,1)
    opacity*=np.clip((path[-1,1]-y+13.)/26.,0,1)
    # Feather into a padded edge. Black in a transparent gutter would
    # produce dark lines at the base of a bright plume.
    from scipy.ndimage import distance_transform_edt
    near=distance_transform_edt(opacity<.03,return_distances=False,return_indices=True)
    colors=colors[tuple(near)]
    # Store color and optical coverage only in the active cross-section.
    i=frame-111
    x0,y0=i%20*96,i//20*384
    glow[y0:y0+384,x0:x0+96]=np.dstack([colors,np.rint(255*opacity).astype(np.uint8)])
for f,(x,y,r) in FLIGHT.items():
    im=cv.imread(str(source/f'{f:03d}.png'))
    center=np.array([x,y])
    q=np.stack(np.meshgrid(grid(D),grid(D)),axis=2)
    dist=np.linalg.norm(q,axis=2,keepdims=True)
    # The outer gutter repeats the edge and never borrows sky.
    loc=center+r*q/np.maximum(1,dist/.992)
    body=cut(im,loc)
    body[dist[:,:,0]>1.05]=0
    if 181<=f<=191:body[q[:,:,0]<-.74]=0
    if f>=206:body[loc[:,:,1]>705]=0
    i=f-111
    x0,y0=i%10*D,i//10*D
    clast[y0:y0+D,x0:x0+D]=body
    if f<=195:plume(f,im,center,r)
assert cv.imwrite(str(assets/'clast.webp'),clast,[cv.IMWRITE_WEBP_QUALITY,96])
assert cv.imwrite(str(assets/'wake.webp'),glow,[cv.IMWRITE_WEBP_QUALITY,91])
np.asarray(rings,dtype='<i2').tofile(assets/'wake.bin')
