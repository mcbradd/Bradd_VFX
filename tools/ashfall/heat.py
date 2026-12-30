"""Rebuild the local vent temperature and density charts from the one take.

Run python tools/ashfall/heat.py PATH_TO_EVIDENCE after building dolly.json.
Only the two active bursts are used, at the original 24 fps.
"""
import json
import re
from pathlib import Path
import sys

import cv2 as cv
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'studies' / 'ashfall'
W, H = 224, 184
Y, X = np.mgrid[-152:32, -112:112]
X, Y = X.astype('float32'), Y.astype('float32')


def ramp(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t*t*(3-2*t)


def chart(im, center, age, late, clast):
    cx, cy = np.floor(np.asarray(center)+.5).astype(int)
    part = im[cy-152:cy+32, cx-112:cx+112].astype('float32')
    if part.shape != (H, W, 3):
        raise ValueError('The tracked mouth is outside the decoded image')
    b, g, r = cv.split(part)
    # The vent spreads asymmetrically after detachment. Keep only the
    # incandescent jets, suspended cinder field and red scattering lobe.
    extent = np.interp(age, [0, 3, 9, 18, 35, 51],
                      [29, 57, 85, 103, 111, 111] if not late else [43, 64, 82, 93, 97, 97])
    height = np.interp(age, [0, 3, 10, 19, 27, 42, 51],
                       [20, 40, 98, 137, 153, 147, 130])
    if late:
        height = min(153, 45+6.8*age)
    dist = np.hypot(X/extent, np.minimum(0,Y)/height)
    lobe = 1-ramp(.83,1.13,dist)
    h = np.maximum(-Y,0)
    # A hotter red-to-blue chroma excess separates lava from the orange
    # sky. The cool, dark cinder spray is connected to the jet shoulders.
    tint = ramp(3,30,g*.61-b)*ramp(120,218,r)
    core = (1-ramp(35,94,h))*(1-ramp(.55,1.04,np.abs(X)/extent))
    wings = np.abs(X) if late else np.abs(X-np.clip((age-31)*.72,0,16))
    slope = .79 if late else .63
    wing = 1-ramp(8,30,np.abs(wings-(h*slope+7)))
    spray = ramp(5,37,h)*wing*(1-ramp(62,124,h))
    warmth = ramp(116,198,r)*ramp(35,98,g)
    density = np.maximum.reduce((core, spray*.94, tint, warmth*wing, .87*ramp(46,14,h)))
    # Retain the scattering around the trailing cloud in the second
    # eruption. Exclude the separate travelling bomb and its long wake.
    if late:
        density = np.maximum(density,.98*(1-ramp(.75,1.12,dist)))
    else:
        density *= 1-ramp(47,103,h)*(1-ramp(4,29,np.abs(X)))*ramp(5,12,age)
    # Upper lip moves across the erupting light as the camera cranes.
    rim = np.interp(age,[0,9,20,25,30,35,41,51],[3,14,19,22,15,4,2,3])
    if late:
        rim = 1.5
    # Preserve tongues crossing the lip but suppress the cold solids.
    lip = rim-.0017*X*X+6*np.exp(-((X-16)/11)**2)
    # Suspended flecks cool faster than the broad rising cloud.
    contrast = np.abs(g-cv.GaussianBlur(g,(7,7),1.6))
    cinders = ramp(5,21,contrast)*ramp(20,42,h)
    density = np.maximum(density, cinders)
    lobe = np.maximum(lobe, cinders*(1-ramp(1.,1.48,dist)))
    density *= lobe*(1-ramp(lip-3,lip+3,Y)*(1-ramp(74,131,g)))
    density *= 1-ramp(lip+5,lip+11,Y)
    density *= 1-ramp(106,111,np.abs(X))
    density *= 1-ramp(145,151,h)
    # Mask the separately modelled clast, including its hot upper rim.
    if clast is not None:
        x, y, radius = clast
        density *= ramp(radius, radius+2, np.hypot(X+cx-x,Y+cy-y))
    # Encode luminous power and temperature separately from density.
    # A one-texel gutter prevents chroma bleed across fine filaments.
    valid = cv.dilate(density, np.ones((3,3),'uint8')) > .01
    return np.rint(np.dstack((255*density, g*valid, r*valid))).astype('uint8')


def generate(root):
    poses = json.loads((OUT/'dolly.json').read_text())['marks']
    code = (OUT/'flight.js').read_text()
    rows = re.search(r"export const flight = (\[.*?\]);", code, re.S)[1]
    path = {f: row for f,*row in json.loads(re.sub(r",\s*\]", "]", rows))}
    atlas = np.zeros((10*H,9*W,3),'uint8')
    for slot, f in enumerate([*range(110,162),*range(331,361)]):
        im = cv.imread(str(root/'frames'/f'{f:03d}.png'))
        if im is None or im.shape != (704,1280,3):
            raise ValueError(f'Invalid source frame {f}')
        tile = chart(im,poses[f][:2],f-(331 if f>=331 else 110),f>=331,path.get(f))
        y, x = slot//9*H, slot%9*W
        atlas[y:y+H,x:x+W] = tile
    if not cv.imwrite(str(OUT/'heat.webp'),atlas,[cv.IMWRITE_WEBP_QUALITY,95]):
        raise IOError('Cannot write vent chart')


if __name__ == '__main__':
    generate(Path(sys.argv[1]))
