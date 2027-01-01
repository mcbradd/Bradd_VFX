"""Read ash extinction from the final WebGL resolve at several camera depths.

Capture before the highlight shoulder and the independent foreground flakes.
This measures the art-directed optical path, not real volcanic visibility.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from seek import capture, page_for, sync_playwright


def probe(route):
    response = route.fetch()
    src = response.text()
    marker = 'integral.xy*=1.-gas*smoothstep(3.,13.,z);'
    if src.count(marker) != 1 or src.count('air.flakes(s)') != 1:
        raise ValueError('Check the Ashfall resolve pass before measuring extinction')
    src = src.replace(marker, marker + """
 // R stores the foreground extinction before the gas correction.
 // G stores the applied value. B is camera depth in quarter metres.
 vec2 extinction=vec2(total.x/max(.08,weight),integral.x);""")
    target = 'return bed*(1.-flakes.a)+flakes.rgb;'
    if src.count(target) != 1:
        raise ValueError('Check the solid-grain resolve')
    src = src.replace(target, """
 return vec3(mix(extinction,vec2(1.),1.-(1.-hits.a)*(1.-motes.y)),round(z*4.)/255.);""")
    route.fulfill(response=response, body=src)


def measure(browser, folder, site, touch):
    errors = []
    context = browser.new_context(has_touch=touch, reduced_motion="reduce")
    context.route("**/studies/ashfall.js*", probe)

    class Handle:
        def new_page(self, **_):
            return context.new_page()

    page, gpu = page_for(Handle(), site, errors)
    bins = [(0, 4), (4, 8), (8, 12), (12, 18), (18, 64)]
    hist = np.zeros((len(bins), 2, 256), np.int64)
    exposures = [8, 44, 65, 76, 106, 127, 151, 166, 181, 203, 236, 261, 300, 344]
    for frame in exposures:
        img = capture(page, folder / f"{frame:03d}.png", frame)
        z = img[..., 2].astype(np.int32)
        for j, (lo, hi) in enumerate(bins):
            mask = (z >= 4 * lo) & (z < 4 * hi)
            for k in range(2):
                hist[j, k] += np.bincount(img[..., k][mask], minlength=256)
    context.close()
    if errors or not hist.sum(axis=2).all():
        raise RuntimeError(errors or 'Missing depth range')

    def median(h):
        return round(float(np.searchsorted(h.cumsum(), h.sum() / 2)) * 100 / 255, 2)

    result = []
    for (lo, hi), (raw, applied) in zip(bins, hist):
        result.append(dict(cameraZ=f"{lo}–{hi} m" if hi < 64 else "18 m and beyond",
                           pixels=int(raw.sum()), extinctionPct=median(raw), appliedPct=median(applied)))
    return dict(renderer=gpu, coarse=touch, frames=exposures, medians=result)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--site', default='http://127.0.0.1:8273/Bradd_VFX/')
    parser.add_argument('--touch', action='store_true')
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome')
        report = measure(chrome, args.folder, args.site, args.touch)
        chrome.close()
    text = json.dumps(report, indent=2, ensure_ascii=True)
    (args.folder / 'visibility.json').write_text(text, encoding='utf8')
    print(text)
