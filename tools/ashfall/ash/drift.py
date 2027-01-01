"""Isolate the continuous fine ash. Check persistence, depth and local turning."""
import argparse
import json
from pathlib import Path

import numpy as np

from seek import capture, page_for, sync_playwright


def isolate(route):
    response = route.fetch()
    source = response.text()
    marker = 'bed=bed*(1.-motes.y)+vec3(1.,.802,.68)*motes.x;'
    if source.count(marker) != 1:
        raise ValueError('Check the fine-grain resolve')
    # The greyscale plate uses square root for viewing. Undo this when
    # measuring area. Diagnostic frames store linear coverage, depth in
    # quarter metres and signed vertical travel over the shutter interval.
    source = source.replace(marker, """
 if(flow>.5)return vec3(sqrt(motes.y));
 return vec3(motes.y,round(z*4.)/255.,.5+trail.y*704./48.);""")
    route.fulfill(response=response, body=source)


def population(route):
    response = route.fetch()
    source = response.text()
    marker = 'gl.drawArrays(gl.POINTS,0,valleyCount+tracers)'
    if source.count(marker) != 1:
        raise ValueError('Check the continuous particle draw')
    source = source.replace(marker, """
   if(window.population==="valley")gl.drawArrays(gl.POINTS,0,valleyCount)
   else if(window.population==="local")gl.drawArrays(gl.POINTS,valleyCount,tracers)
   else """ + marker)
    route.fulfill(response=response, body=source)


def measure(browser, args):
    errors = []
    context = browser.new_context(has_touch=args.touch, reduced_motion='reduce')
    context.route("**/studies/ashfall.js*", isolate)
    context.route("**/studies/ashfall/air.js*", population)

    class Handle:
        def new_page(self, **_):
            return context.new_page()

    page, gpu = page_for(Handle(), args.site, errors)
    folder = args.folder
    coverage = {}
    for f in range(361) if args.full else (0, 8, 22, 37, 55, 81, 101, 125, 164, 181, 193, 235, 252, 287, 332, 352, 360):
        im = capture(page, folder / f'{f:03d}.png', f)
        coverage[f] = round(100 * float(np.mean((im[:, :, 0] / 255.) ** 2)), 3)
    print('Fine ash mean coverage range (%)', min(coverage.values()), max(coverage.values()), flush=True)

    # Bin by the distance to opaque scenery in the actual film camera.
    # Measure the valley alone so dense local eddies cannot bias the result.
    page.evaluate("window.population='valley'")
    edges = [0, 4, 8, 12, 18, 64]
    hits = np.zeros(len(edges)-1)
    rays = np.zeros(len(edges)-1)
    for f in (0, 22, 37, 55, 101, 164, 181, 193, 235, 252, 310, 332):
        im = capture(page, folder / f'valley-{f:03d}.png', f, amount=.25)
        depth = im[:, :, 1] / 4
        rays += np.histogram(depth, bins=edges)[0]
        hits += np.histogram(depth, bins=edges, weights=im[:, :, 0] / 255.)[0]
    by_depth = np.round(100 * hits / np.maximum(1, rays), 3).tolist()
    print('Valley coverage by camera depth (%)', by_depth, flush=True)

    # Fixed crops on the close-up of the repair. Sample the flow on both
    # sides of a turn, where a uniform screen drift would have one sign.
    page.evaluate("window.population='local'")
    turning = {}
    repair = [capture(page, folder / f'local-{f:03d}.png', f, amount=.25) for f in (28, 37, 43)]
    for name, x0, x1 in [('window', 330, 705), ('suit', 730, 1110)]:
        up = down = total = 0
        for im in repair:
            region = im[45:590, x0:x1]
            valid = region[:, :, 0] >= 12
            speed = region[:, :, 2][valid]
            up += int((speed > 138).sum())
            down += int((speed < 117).sum())
            total += int(valid.sum())
        turning[name] = dict(up=up, down=down, sampled=total)
    print('Local shutter travel above two pixels', turning)
    context.close()
    if errors or min(coverage.values()) < .25:
        raise ValueError(errors or 'Missing ambient grains')
    if not rays.all() or by_depth[-1] < 2 * by_depth[0]:
        raise ValueError('Check depth accumulation')
    for name, row in turning.items():
        if min(row['up'], row['down']) < 1000:
            raise ValueError(f'Check turning air at the {name}')
    return dict(renderer=gpu, touch=args.touch, coverage=coverage, bins_m=edges,
                valley_pct=by_depth, local_motion=turning)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--site', default='http://127.0.0.1:8273/Bradd_VFX/')
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--full', action='store_true', help='Capture all 361 frames for a review plate')
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome')
        report = measure(chrome, args)
        chrome.close()
    (args.folder / 'drift.json').write_text(json.dumps(report, indent=2), encoding='utf8')
