"""Render tileable iron and a printed instrument face with NumPy, Pillow and SciPy."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter

root = Path(__file__).resolve().parents[1] / "studies/lab/assets"
random = np.random.default_rng(4397)
size = (1024, 1024)


def noise(sigma=0, rng=random):
    a = rng.normal(size=size).astype(np.float32)
    if sigma:
        a = gaussian_filter(a, sigma, mode="wrap")
    return (a-a.mean()) / a.std()


def save(name, channels, quality):
    a = np.stack(channels,axis=2).clip(0,255).astype(np.uint8)
    Image.fromarray(a).save(root / ("boiler-" + name + ".webp"), quality=quality, method=5)


def iron():
    # Directional scale runs vertically on the jacket. Pits drive both occlusion
    # and the tangent normal, with isolated fresh scratches cutting the oxide.
    run = noise((48, 3))*.55 + noise((70, 16)) + .25*noise((21, .8))
    pit = np.clip(noise(1.4)+.4*noise(3)+.32*noise(15)-1.9, 0, 1)
    chips = np.clip(noise((.58,8)) + run*.2 - 2.3,0,1)
    grain = noise()
    mill = .35*noise(20) + .61*noise(6) + .5*noise(1)
    scale = np.clip(.23*run+.21*mill+.16*noise(50)-.13,0,1)
    field = 185 + 12*mill - 14*run + 9*grain - 48*pit + 27*chips
    save("casting", [field-6+scale*22, field-scale*29, field+3-scale*57], 85)
    rough = 161 + mill*15+run*12+grain*6+scale*28-42*chips
    save("oxide", [253-pit*93, rough, 220-139*scale-68*pit], 79)
    h = 2*noise(9)+.35*mill+.075*grain-1.24*pit-.33*chips
    dx, dy = [(np.roll(h,1,i)-np.roll(h,-1,i))*.5 for i in (1,0)]
    normal = 127 / np.sqrt(dx**2+dy**2+1)
    save("tooling", [128+dx*normal,128-dy*normal,128+normal], 83)


def dial():
    rng = np.random.default_rng(4397)
    plate = Image.new("RGB", size, (226,216,196))
    draw = ImageDraw.Draw(plate)
    black = (28,26,25)

    def label(x, y, text, height, ink=black, stretch=.79, face="ARIALNB.TTF"):
        font = ImageFont.truetype(face, height)
        a = Image.new("L", (int(font.getlength(text)+12), 2*height))
        ImageDraw.Draw(a).text((6,0), text, 255, font)
        a = a.crop(a.getbbox())
        a = a.resize((int(a.width*stretch), a.height),Image.Resampling.LANCZOS)
        plate.paste(ink, (int(512+x-a.width/2),int(512+y-a.height/2)), a)

    for i in range(61):
        angle = np.deg2rad((i-30)*4.5)
        x, y = np.sin(angle),-np.cos(angle)
        major = i in (0,8,16,24,32,40,48,60)
        r = 369 if major else 412 if i%4==0 else 438
        draw.line((512+482*x,512+482*y,512+r*x,512+r*y), black, 11 if major else 5)
        if major:
            label(x*322, y*322, str(i*4), 94,stretch=.76)
    label(0,-167,"B & M",77,ink=(195,19,16),stretch=.96)
    label(0,139,"lb / in\u00b2",49)
    label(0,405,"No. 0716",32)
    label(211,343,"S T E A M",37)
    yy, xx = (np.arange(1024)-512)[:,None], (np.arange(1024)-512)[None,:]
    radius = np.sqrt(xx**2+yy**2)/512
    edge = np.clip((radius-.69)/.31,0,1)
    soil = .6*noise(26, rng) + .5*noise(7, rng) + .45*noise(1.5, rng)
    aged = np.maximum(0, noise(2.3, rng)+.5*soil-2) * (4+28*edge)
    tone = 1-.56*edge**2 + .25*edge*yy/512
    for x in (-62,62):
        tone -= np.exp(-((xx-x)**2+(yy-246)**2)/450)*.76
    grain = noise(rng=rng)*5 + soil*(5+edge*12) - aged
    rgb = np.array(plate)*tone[:,:,None]
    save("dial", [rgb[:,:,i]+grain-i*3*edge for i in range(3)], 94)


if __name__ == "__main__":
    iron()
    dial()
