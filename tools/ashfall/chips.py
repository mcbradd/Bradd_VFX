"""Fit a cloud of spinning fragment glints to the 33 exposed impact frames.
Only local maxima and their principal axes are retained. Dimensions are
subpixel diameters. Depth is inferred from the fan's expansion and age.
"""
from pathlib import Path
import cv2 as cv
import numpy as np
import sys
from compare import FLIGHT, ROOT
from scipy.ndimage import find_objects

src=Path(sys.argv[1])/'frames'
rows=[]
cuts=[0]
for f in range(181,214):
    im=cv.imread(str(src/f'{f:03}.png'))[:,:557]
    green=im[:,:,1].astype('f')
    y,x=np.mgrid[0:704,0:557]
    age=f-181
    reach=np.interp(age,[0,2,6,14,24],[85,137,213,310,420])
    dist=((x-202)/reach)**2+((y-437)/max(178,reach*1.12))**2
    # An achromatic specular impulse relative to the local background.
    # Reject hot embers, vertical rail seams and the visor.
    bg=cv.morphologyEx(green,cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_ELLIPSE,(17,17)))
    hp=green-bg
    active=(x>143)&(y>64)&(dist<1.42)&(im[:,:,0]>47)&(hp>19)&(green>59)
    active&=(x<502)|(y<454)
    active&=~((x<158)|(np.abs(x-243)<5)&(y<286))
    if f in FLIGHT:
        a,b,r=FLIGHT[f]
        active&=((x-a)**2+(y-b)**2>(r*.93)**2)
    labels=cv.connectedComponents(active.astype('uint8'))[1]
    out=[]
    for i,roi in enumerate(find_objects(labels),1):
        h,w=roi[0].stop-roi[0].start,roi[1].stop-roi[1].start
        if max(h,w)>29 or min(h,w)*6<max(h,w):continue
        ok=labels[roi]==i
        n=np.sum(ok)
        vals=hp[roi][ok]
        if n==1 and vals[0]<40:continue
        px=np.column_stack((x[roi][ok],y[roi][ok]))+.5
        center=np.average(px,axis=0,weights=vals)
        q=px-center
        a,b=np.linalg.eigh((q.T@q)/n)
        theta=np.arctan2(*b[::-1,1])
        long,short=np.sqrt(a[::-1]+.15)*2.38
        light=green[roi][ok].max()
        alpha=np.clip(vals.mean()/max(22,light-27),.1,.92)
        out.append([*center,theta,long,short,light,alpha])
    if out:
        vals=np.asarray(out)
        # Limit tiny isolated glitter when the fan reaches maximum area.
        size=vals[:,3]*vals[:,4]*vals[:,5]
        vals=vals[np.argsort(-size)[:1450]]
        rows.extend(vals.tolist())
    cuts.append(len(rows))
out=ROOT/'studies/ashfall/chips.bin'
with out.open('wb') as file:
    np.asarray(cuts,dtype='<u4').tofile(file)
    data=np.array(rows)
    packed=np.column_stack([data[:,0]*16,data[:,1]*16,data[:,2]*8192,data[:,3]*128,
                            data[:,4]*128,data[:,5],data[:,6]*1024])
    np.rint(packed).astype('<i2').tofile(file)
print(len(rows),'glints, peak',np.max(np.diff(cuts)))
