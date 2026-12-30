"""Fit a cloud of spinning fragment glints to the 33 exposed impact frames.
Only local maxima and their principal axes are retained. Dimensions are
subpixel radii. Depth is inferred from the fan's expansion and age.
"""
from pathlib import Path
import cv2 as cv
import numpy as np
import sys
from compare import FLIGHT, ROOT

src=Path(sys.argv[1])/'frames'
rows=[]
cuts=[0]
for f in range(181,214):
    im=cv.imread(str(src/f'{f:03}.png'))[:,:557]
    green=im[:,:,1].astype('f')
    y,x=np.mgrid[0:704,0:557]
    age=f-181
    reach=np.interp(age,[0,2,6,14,24],[85,166,252,330,420])
    dist=((x-202)/reach)**2+((y-437)/max(178,reach*1.12))**2
    # An achromatic specular impulse relative to the local background.
    # Reject hot embers, vertical rail seams and the visor.
    bg=cv.morphologyEx(green,cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_ELLIPSE,(17,17)))
    # Narrow the filter inside packed showers. Wider isolated splinters
    # retain their silhouette against the darker sky.
    close=cv.morphologyEx(green,cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_ELLIPSE,(7,7)))
    bg=np.maximum(bg,close*.76)
    hp=green-bg
    active=(x>143)&(y>64)&(dist<1.69)&(im[:,:,0]>34)&(hp>13)&(green>44)
    active&=(x<502)|(y<454)
    # Bronze rails and the horizon are strong static peaks. Do not emit
    # fragments from the roof line, sunset or nearby glove.
    active&=(y>245)|(x>328)
    active&=~((x>486)&(y<379)&(im[:,:,0].astype('f')<.57*im[:,:,2]))
    active&=~((x<158)|(np.abs(x-243)<5)&(y<286))
    if f in FLIGHT:
        a,b,r=FLIGHT[f]
        active&=((x-a)**2+(y-b)**2>(r*.93)**2)
    # A single connected patch in the spray can contain dozens of glints.
    # Find their optical peaks first, then accumulate a principal ellipsoid
    # for each peak. This keeps thin glints separate from the powder veil.
    response=cv.GaussianBlur(hp,(3,3),.64)
    peaks=(response==cv.dilate(response,np.ones((5,5),'uint8')))&active&(response>16)
    if not peaks.any():
        cuts.append(len(rows))
        continue
    distance,labels=cv.distanceTransformWithLabels(np.uint8(~peaks),cv.DIST_L2,5,labelType=cv.DIST_LABEL_PIXEL)
    peak=np.zeros(labels.max()+1,'f')
    peak[labels[peaks]]=hp[peaks]
    valid=active&(distance<10)&(hp>peak[labels]*.31)
    iy,ix=np.nonzero(valid)
    label=labels[valid]
    weight=hp[valid]
    def sums(v):
        return np.bincount(label,v,minlength=len(peak))
    mass=np.maximum(sums(weight),1)
    def moment(v):
        return sums(v*weight)/mass
    cx,cy=moment(ix+.5),moment(iy+.5)
    dx,dy=ix+.5-cx[label],iy+.5-cy[label]
    a,b,c=moment(dx*dx),moment(dx*dy),moment(dy*dy)
    angle=.5*np.arctan2(2*b,a-c)
    spread=np.hypot(a-c,2*b)
    major=2.41*np.sqrt(.5*(a+c+spread)+.2)
    minor=2.14*np.sqrt(.5*(a+c-spread)+.17)
    light=np.zeros(len(peak))
    np.maximum.at(light,label,green[valid])
    alpha=np.clip(moment(weight)/np.maximum(20,light-39),.13,.83)
    alpha*=np.clip((peak+16)/69,.44,1)
    score=major*minor*peak
    keep=(peak>18)&(minor*8>major)&(mass>38)&(peak>.13*light)
    selected=np.nonzero(keep)[0]
    selected=selected[np.argsort(-score[selected])[:2200]]
    vals=np.stack((cx,cy,angle,major,minor,light,alpha),axis=1)
    rows.extend(vals[selected].tolist())
    cuts.append(len(rows))
out=ROOT/'studies/ashfall/chips.bin'
with out.open('wb') as file:
    np.asarray(cuts,dtype='<u4').tofile(file)
    data=np.array(rows)
    packed=np.column_stack([data[:,0]*16,data[:,1]*16,data[:,2]*8192,data[:,3]*128,
                            data[:,4]*128,data[:,5],data[:,6]*1024])
    np.rint(packed).astype('<i2').tofile(file)
print(len(rows),'glints, peak',np.max(np.diff(cuts)))
