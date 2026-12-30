"""Bake periodic turbulent flow for the Pressure volume. Optional enamel input."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter
import sys

dest = Path(__file__).resolve().parents[1]/'studies/lab/assets'
if len(sys.argv)>1:
    for channel in ['color','normal','orm']:
        Image.open(Path(sys.argv[1])/(channel+'.png')).resize((1024,1024)).save(
            dest/('boiler-'+channel+'.webp'), quality=91)

# Three signed curl components and an independent scalar field in RGBA.
# Each octave wraps along every axis, including the central difference stencil.
rng=np.random.default_rng(152)
n=64
velocity=np.zeros((3,n,n,n), np.float32)
density=np.zeros((n,n,n), np.float32)

def field(radius):
    potential=gaussian_filter(rng.standard_normal(density.shape),radius,mode='wrap')
    return potential / potential.std()

def partial(f,i):
    return np.roll(f,-1,2-i)-np.roll(f,1,2-i)

for radius,weight in [(5,1),(2.5,.58),(1.25,.36),(.6,.18)]:
    a,b,c=[field(radius) for _ in range(3)]
    curl=np.stack([partial(c,1)-partial(b,2),
                   partial(a,2)-partial(c,0),
                   partial(b,0)-partial(a,1)])
    velocity+=curl*(weight/curl.std())
    density+=field(radius)*weight

rgba=np.stack([*velocity,density],axis=-1)
np.clip(np.rint(127.5+rgba*37),0,255).astype('u1').tofile(dest/'boiler-flow.rgba')
