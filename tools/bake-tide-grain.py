"""Bake a periodic mineral detail tile. Run from the Pages checkout with NumPy and SciPy."""
from pathlib import Path
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image

n = 768
rng = np.random.default_rng(7283)
y, x = np.mgrid[:n, :n] / n

def field(freq, u=x, v=y):
    values = rng.standard_normal((freq, freq))
    return map_coordinates(values, [freq*v, freq*u], order=3, mode='grid-wrap')

def unit(a):
    return (a - a.mean()) / a.std()

def ridge(a, width):
    return np.exp(-np.square(a/width))

def warp():
    return sum(field(f)*amount for f, amount in [(4,.038),(11,.009),(29,.0038),(72,.0016),(190,.0007)])

# An irregular network of faults formed before the light mineral infill.
u, v = x + warp(), y + warp()
host = unit(field(5,u,v) + .7*field(12,u,v) + .35*field(33,u,v))
joint = field(5,u,v) + .28*field(12,u,v)
seam = ridge(joint,.042) * np.clip(.53+.59*field(4), 0, 1)
infill = ridge(field(4,u,v),.079) * np.clip(.49+.84*host, 0, 1)
bands = np.sin(2*np.pi*(u*2+v*9+field(5,u,v)*.26))
grain = unit(field(41,u,v)+.83*field(86,u,v)+.81*field(174,u,v)+.68*field(280))
crystals = np.clip((grain-1.1)*1.25,0,1)
holes = np.clip((-grain-1.0)*1.51,0,1)
sand = rng.standard_normal((n,n))
mottle = .06*host + .034*bands + .046*field(22,u,v)
tone = .49 + mottle + .058*grain + .18*crystals - .13*holes + .061*sand + .38*infill - .47*seam
# Linear R is mineral value, GB are signed slopes. The same faults and pits
# change the slope and value. Central differences wrap across all tile edges.
height = gaussian_filter(4*mottle+.18*grain+.38*crystals-.69*holes+.145*sand+.29*infill-1.31*seam,
                         .52, mode='wrap')
def slope(axis):
    return .5 + (np.roll(height,1,axis) - np.roll(height,-1,axis))*.39

packed = np.stack([tone,slope(1),slope(0)], axis=2).clip(0,1)
file = Path(__file__).resolve().parents[1] / 'studies/lab/assets/tide/grain.webp'
Image.fromarray(np.rint(255*packed).astype('uint8')).save(file, lossless=True, method=6)
print(file, file.stat().st_size)
