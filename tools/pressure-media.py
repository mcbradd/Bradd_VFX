"""Bake optical thickness and top illumination for eight turbulent parcels."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import map_coordinates
import sys

dest = Path(__file__).resolve().parents[1]/'studies/lab/assets'
if len(sys.argv)>1:
    for channel in ['color','normal','orm']:
        Image.open(Path(sys.argv[1])/(channel+'.png')).resize((1024,1024)).save(
            dest/('boiler-'+channel+'.webp'), quality=91)
rng=np.random.default_rng(152)
atlas=Image.new('RGB',(768,384))
z,y,x=np.mgrid[-1:1:72j,-1:1:192j,-1:1:192j].astype('f')
for i in range(8):
    d=1-np.sqrt(x*x+y*y+z*z)*1.4
    for n in [4,8,16,32,64]:
        d+=map_coordinates(rng.normal(size=(n+3,)*3).astype('f'),
            [(a+1)*(.5*n)+1 for a in (z,y,x)],order=1)*.59/n**.45
    d=np.clip(d*3,0,1)*np.clip((1-x*x-y*y)*3,0,1)
    light=np.exp(-.045*d.cumsum(1))
    weight=d*np.exp(-.055*d.cumsum(0))
    rgb=np.stack([d.sum(0)/60,(weight*light).sum(0)/(weight.sum(0)+.001),light.mean(0)],-1)
    atlas.paste(Image.fromarray(np.uint8(np.clip(rgb,0,1)*255)),(i%4*192,i//4*192))
atlas.save(dest/'boiler-cloud.png')
