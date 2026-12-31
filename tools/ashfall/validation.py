"""Private film/realtime proofs. Reads captures and never serves the reference."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import platform
import subprocess

import cv2 as cv
import numpy as np

from landmarks import image, glove, shape_error

ROOT = Path(__file__).resolve().parents[2]
VIEWS = {
    8: 'Window seating', 16: 'Last brace', 19: 'Release', 20: 'Last fingertip',
    21: 'Clear', 41: 'Step', 83: 'Under the chin', 103: 'Full suit',
    180: 'Intact', 181: 'Fracture', 192: 'Recoil', 275: 'Recovery', 320: 'Bow'
}
DETAILS = {
    'near-hand': (190, 296, 466, 262),
    'far-hand': (224, 108, 332, 248),
    'helmet': (484, 10, 378, 324),
    'shoulder-pack': (540, 170, 468, 484),
}


def digest(p):
    return sha256(p.read_bytes()).hexdigest()


def pair(paths, dest, crop):
    # Planar RGB avoids a YUV round trip and chroma subsampling in the overlay.
    geometry = ''
    if crop:
        x, y, w, h = crop
        geometry = f'crop={w}:{h}:{x}:{y},'
    graph = ''.join(f'[{i}:v]format=gbrp,{geometry}split[a{i}][b{i}];' for i in [0, 1])
    graph += ('[a0][a1]hstack=inputs=2,format=rgb24[pair];'
              '[b0][b1]blend=all_mode=average,format=rgb24[overlay]')
    command = ['ffmpeg', '-v', 'error', '-nostdin', '-y', '-i', str(paths[0]),
               '-i', str(paths[1]), '-filter_complex', graph]
    for mode in ('pair', 'overlay'):
        command += ['-map', f'[{mode}]', '-frames:v', '1', str(dest) + '-' + mode + '.png']
    subprocess.run(command, check=True)
    return [Path(str(dest) + '-' + m + '.png') for m in ('pair', 'overlay')]


def verify(png, a, b):
    side, overlay = [cv.imread(str(p)) for p in png]
    if not np.array_equal(side, np.hstack((a, b))):
        raise ValueError(f'Pair changed source pixels in {png[0]}')
    error = np.abs(overlay.astype(np.int16) * 2 - a - b)
    if int(error.max()) > 1:
        raise ValueError(f'Blend shifted or changed source values in {png[1]}')


def raised_hand(f):
    # One path traced on the film. Never recenter the crop on a candidate.
    frames = [0, 11, 15, 17, 20]
    x = int(np.interp(f, frames, [264, 264, 282, 301, 337]))
    y = int(np.interp(f, frames, [148, 148, 190, 252, 356]))
    return x, y, 231, 186


def build(ref, captures, out, *, release=False):
    out = out.resolve()
    if any(out.is_relative_to(d.resolve()) for d in (ROOT, ref, captures)):
        raise ValueError('Use a separate private directory outside the project and inputs')
    out.mkdir(parents=True, exist_ok=True)
    if any(out.iterdir()) and not (out / 'proof.json').is_file():
        raise ValueError('Choose an empty folder or an earlier proof folder')
    records = {}
    exposures = dict(VIEWS)
    if release:
        for f in range(21):
            exposures.setdefault(f, 'Raised hand')
    for f, label in exposures.items():
        a, b = image(ref, f), image(captures, f)
        key = f'{f:03d}'
        paths = [folder / (key + '.png') for folder in (ref, captures)]
        rec = dict(frame=f, label=label, reference=digest(paths[0]), render=digest(paths[1]))
        if f <= 20:
            rec['fingertip_mask_loss'] = round(shape_error(glove(a), glove(b)), 4)
        views = {key: None} if f in VIEWS else {}
        if f == 8:
            views.update({key + '-' + k: rect for k, rect in DETAILS.items()})
        if release and f <= 20:
            views[key + '-raised-hand'] = raised_hand(f)
        for name, rect in views.items():
            crops = np.s_[:, :]
            if rect:
                x, y, w, h = rect
                crops = np.s_[y:y+h, x:x+w]
            files = pair(paths, out / name, rect)
            verify(files, a[crops], b[crops])
            records[name] = {**rec, 'crop_xywh': rect,
                             'output': {path.name: digest(path) for path in files},
                             'rgb_mae_percent': round(cv.absdiff(a[crops], b[crops]).mean()*100/255, 4)}
    evidence = dict(fps=24, size=[1280, 704], python=platform.python_version(), opencv=cv.__version__,
                    numpy=np.__version__, camera=digest(ROOT / 'studies/ashfall/stage-space.js'),
                    ffmpeg=subprocess.check_output(['ffmpeg', '-version'], text=True).splitlines()[0],
                    views=records)
    if release:
        evidence['raised_hand_rgb_mae_percent'] = {
            label: round(float(np.mean([records[f'{f:03d}-raised-hand']['rgb_mae_percent']
                                        for f in frames])), 4)
            for label, frames in [('hold_0_11', range(12)), ('release_12_20', range(12, 21))]
        }
        print(evidence['raised_hand_rgb_mae_percent'])
    (out/'proof.json').write_text(json.dumps(evidence, indent=2), encoding='utf8')
    (out/'index.html').write_text(PAGE.replace('RECORDS', json.dumps(records)), encoding='utf8')
    print(f'{len(records)} pairs and overlays verified in {out}')


PAGE = """<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ashfall | Camera review</title>
<style>
*{box-sizing:border-box}body{background:#121315;color:#ede9e2;font:16px system-ui;margin:3vw auto;width:94vw;max-width:1800px}
header,nav,footer{display:flex;align-items:center;flex-wrap:wrap;gap:.65em}header{justify-content:space-between}
h1{font-size:clamp(24px,3vw,42px);letter-spacing:-.045em;margin:0}h2{font-size:19px;font-weight:500}
select,button{background:#26282a;color:inherit;font:inherit;border:1px solid #555;border-radius:6px;padding:.6em}
button[aria-pressed=true]{background:#f4e9d9;color:#131414}nav{margin:1.4em 0}
input{accent-color:#ff995e;max-width:45vw}section{position:relative;margin:auto;width:100%}
img{display:block;width:100%}section:not(.pair){max-width:1280px}.float{position:absolute;inset:0}
.pair .float{display:none}small,footer{color:#c2bbb1;font-size:14px}footer{justify-content:space-between;margin-top:1em}a{color:#ffae82}
</style><header><h1>Ashfall / Camera review</h1><small>Private &nbsp; · &nbsp; 24 fps &nbsp; · &nbsp; 1280 × 704</small></header>
<nav><select aria-label="Exposure"></select><button>Side by side</button><button>Wipe</button><button>Overlay</button>
<input aria-label="Reveal realtime render" type="range" min="0" max="100" value="50"></nav>
<h2></h2><section><img alt="Film and realtime comparison"><img class="float" alt=""></section>
<footer><span></span><a href="proof.json">Measurements and hashes</a></footer>
<script>
const data=RECORDS,sel=document.querySelector('select'),bar=document.querySelector('input'),
 buttons=[...document.querySelectorAll('button')],area=document.querySelector('section'),[base,cover]=area.children
let mode=0
for(const [id,v] of Object.entries(data).sort((a,b)=>a[1].frame-b[1].frame||a[0].localeCompare(b[0]))){
 const o=document.createElement('option')
 o.value=id;o.textContent='F'+id.slice(0,3)+'  /  '+(id.slice(4).replaceAll('-',' ')||v.label);sel.append(o)
}
function adjust(){
 cover.style.opacity=mode===2?bar.value/100:1
 cover.style.clipPath=mode===1?'inset(0 0 0 '+(100-bar.value/2)+'%)':'none'
}
function show(){
 const key=sel.value,v=data[key],url=key+'-pair.png'
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)))
 area.className=mode?'':'pair';bar.hidden=!mode
 base.src=cover.src=url
 for(const [i,img] of [base,cover].entries()){
  img.style.width=mode?'200%':'100%';img.style.maxWidth='none'
  img.style.objectFit='fill';img.style.marginLeft=mode&&i?'-100%':'0'
 }
 area.style.overflow='hidden'
 document.querySelector('h2').textContent=['Film on the left  /  WebGL on the right','Film  /  WebGL','WebGL over film'][mode]
 document.querySelector('footer span').textContent='RGB error '+v.rgb_mae_percent.toFixed(2)+'%  ·  Same exposure and crop  ·  Estimated camera'
 adjust()
}
buttons.forEach((b,i)=>b.onclick=()=>{mode=i;show()})
sel.onchange=show;bar.oninput=adjust;sel.value='008';show()
</script></html>"""


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('reference', 'captures', 'private_output'):
        parser.add_argument(name, type=Path)
    parser.add_argument('--release', action='store_true',
                        help='Include the moving raised glove crop at every frame from 0 through 20')
    args = parser.parse_args()
    build(args.reference, args.captures, args.private_output, release=args.release)
