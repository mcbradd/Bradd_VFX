"""Render tileable iron and a printed instrument face with NumPy, Pillow and SciPy."""
from pathlib import Path
import numpy as np
import sys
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

    # Seven readable intervals, nine short divisions on the longer arcs.
    # Reference the engraved zero and end stops to the pin, not the case.
    divisions = [0,9,17,25,33,41,49,60]
    angles = [-135,-96,-60,-19,17,56,96,135]
    for i in range(61):
        angle = np.deg2rad(np.interp(i,divisions,angles))
        x, y = np.sin(angle),-np.cos(angle)
        major = i in divisions
        r = 383 if major else 433 if i%2 else 441
        draw.line((512+470*x,512+470*y,512+r*x,512+r*y), black, 10 if major else 4)
        if major:
            label(x*327, y*327, str(divisions.index(i)*40), 97, stretch=.675)
    # Print the instrument maker's stamp with a small concentric trade mark.
    red = (184,13,18)
    label(-49,-161,"BR",76,ink=red,stretch=.79)
    label(50,-161,"DD",76,ink=red,stretch=.79)
    for radius in (18,12):
        draw.ellipse((512-radius,354-radius,512+radius,354+radius),outline=red,width=4)
    label(0,-158,"A",19,ink=red,stretch=.82)
    label(0,136,"LB./SQ.IN.",46,stretch=.64)
    label(0,416,"No. 07018",32,stretch=.72)
    label(210,348,"BOILER",45,stretch=.64)
    # The glazing channel catches iron dust. Fine crescent scuffs disturb the
    # outer enamel without embedding highlights or the moving hand in the map.
    for i in range(360):
        r = int(rng.integers(435,508))
        start = rng.integers(0,360)
        c = int(rng.integers(135,247))
        draw.arc((512-r,512-r,512+r,512+r),start,start+rng.uniform(.25,7.8),(c,c-10,c-29))
    yy, xx = (np.arange(1024)-512)[:,None], (np.arange(1024)-512)[None,:]
    radius = np.sqrt(xx**2+yy**2)/512
    edge = np.clip((radius-.69)/.31,0,1)
    soil = .6*noise(26, rng) + .5*noise(7, rng) + .45*noise(1.5, rng)
    aged = np.maximum(0, noise(2.3, rng)+.5*soil-2) * (4+28*edge)
    tone = 1-.40*edge**2 + .25*edge*yy/512 - .23*np.exp(-((radius-.925)/.0045)**2)
    for x in (-62,62):
        tone -= np.exp(-((xx-x)**2+(yy-246)**2)/279)*.58
    lacquer = noise(3, rng)*.74 + .42*noise((.9,6), rng)
    grain = noise(rng=rng)*4 + soil*(3+edge*13) + lacquer*(2+edge*5) - aged
    rgb = np.array(plate)*tone[:,:,None]
    save("dial", [rgb[:,:,i]+grain-i*3*edge for i in range(3)], 94)


if __name__ == "__main__":
    if "--dial-only" not in sys.argv:
        iron()
    dial()
